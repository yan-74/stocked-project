import * as chai from "chai";
import sinon from "sinon";
import request from "supertest";
import express from "express";

import transactionsRouter from "../routes/transactions.mjs";
import supabase from "../config/supabase.mjs";
import { cache60 } from "../middleware/cache-60.mjs";
import { streakService } from "../services/streak.mjs";

const expect = chai.expect;

function makeJsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
  });
}

function configureFetchQueue(fetchStub, queue) {
  fetchStub.callsFake(async (url) => {
    const requestUrl = String(url);

    if (requestUrl.includes("finnhub.io/api/v1/quote")) {
      return makeJsonResponse({ c: 100 });
    }

    const next = queue.shift();
    expect(next, `Unexpected REST call URL: ${requestUrl}`).to.exist;
    expect(requestUrl).to.include(`/rest/v1/${next.table}`);

    if (next.status === 204) {
      return new Response(null, { status: 204 });
    }

    return makeJsonResponse(next.body ?? {}, next.status ?? 200, next.headers ?? {});
  });
}

describe("Transactions API", () => {
  let app;
  let recordUserActivityStub;
  let fetchStub;

  before(() => {
    process.env.SUPABASE_URL ||= "https://example.supabase.co";
    process.env.SUPABASE_ANON_KEY ||= "test-anon-key";
    process.env.FINNHUB_API_KEY ||= "test-finnhub-key";

    app = express();
    app.use(express.json());
    app.use("/transactions", transactionsRouter);
  });

  beforeEach(() => {
    cache60.flushAll();
    fetchStub = sinon.stub(globalThis, "fetch").callsFake(async () => {
      throw new Error("Unexpected fetch call");
    });
    recordUserActivityStub = sinon.stub(streakService, "recordUserActivity").resolves();
    sinon.stub(supabase.auth, "getUser").callsFake(async (token) => {
      if (token === "test-token") {
        return { data: { user: { id: "user-1" } }, error: null };
      }
      return { data: null, error: new Error("Invalid token") };
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it("POST /transactions/buy/:symbol -> 401 without Authorization header", async () => {
    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .send({ quant: 1 });

    expect(res.status).to.equal(401);
    expect(fetchStub.called).to.equal(false);
  });

  it("POST /transactions/buy/:symbol -> 404 for invalid parameters", async () => {
    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 0 });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: "Error in Parameters" });
    expect(fetchStub.called).to.equal(false);
  });

  it("POST /transactions/sell/:symbol -> 404 for invalid parameters", async () => {
    const res = await request(app)
      .post("/transactions/sell/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 0 });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: "Error in Parameters" });
    expect(fetchStub.called).to.equal(false);
  });

  it("POST /transactions/buy/:symbol -> 200 when portfolio row exists (updates quantity)", async () => {
    const queue = [
      { table: "profiles", body: { balance: 1000 } },
      { table: "portfolios", body: { quantity: 2, last_valuation: 200 } },
      { table: "portfolios", status: 204 },
      { table: "profiles", status: 204 },
      { table: "portfolios", body: [{ last_valuation: 500 }] },
      { table: "profiles", status: 204 },
      { table: "portfolio_valuation_history", body: { user_id: "user-1", snapshot_date: "2026-03-12", total_value: 1200, holdings_value: 500, cash_balance: 700 } },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 3 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Bought 3 of AAPL");
    expect(queue.length).to.equal(0);
    expect(recordUserActivityStub.calledOnceWithExactly("user-1", "trade")).to.equal(true);
  });

  it("POST /transactions/buy/:symbol -> 200 when portfolio row does not exist (inserts row)", async () => {
    const queue = [
      { table: "profiles", body: { balance: 1000 } },
      { table: "portfolios", body: [] },
      { table: "portfolios", status: 201 },
      { table: "profiles", status: 204 },
      { table: "portfolios", body: [{ last_valuation: 100 }] },
      { table: "profiles", status: 204 },
      { table: "portfolio_valuation_history", body: { user_id: "user-1", snapshot_date: "2026-03-12", total_value: 1000, holdings_value: 100, cash_balance: 900 } },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post("/transactions/buy/TSLA")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 1 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Bought 1 of TSLA");
    expect(queue.length).to.equal(0);
  });

  it("POST /transactions/buy/:symbol -> 500 when balance is insufficient", async () => {
    configureFetchQueue(fetchStub, [{ table: "profiles", body: { balance: 50 } }]);

    const res = await request(app)
      .post("/transactions/buy/NVDA")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 1 });

    expect(res.status).to.equal(500);
    expect(res.body.Error).to.equal("Insufficient User Balance");
  });

  it("POST /transactions/buy/:symbol -> 200 when balance exactly matches cost", async () => {
    const queue = [
      { table: "profiles", body: { balance: 100 } },
      { table: "portfolios", body: [] },
      { table: "portfolios", status: 201 },
      { table: "profiles", status: 204 },
      { table: "portfolios", body: [{ last_valuation: 100 }] },
      { table: "profiles", status: 204 },
      { table: "portfolio_valuation_history", body: { user_id: "user-1", snapshot_date: "2026-03-12", total_value: 100, holdings_value: 100, cash_balance: 0 } },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 1 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Bought 1 of AAPL");
    expect(queue.length).to.equal(0);
  });

  it("POST /transactions/sell/:symbol -> 200 when user has enough shares (update remaining)", async () => {
    recordUserActivityStub.rejects(new Error("streak write failed"));
    const warnStub = sinon.stub(console, "warn");
    const queue = [
      { table: "profiles", body: { balance: 500 } },
      { table: "portfolios", body: { quantity: 10, last_valuation: 1000 } },
      { table: "portfolios", status: 204 },
      { table: "profiles", status: 204 },
      { table: "portfolios", body: [{ last_valuation: 600 }] },
      { table: "profiles", status: 204 },
      { table: "portfolio_valuation_history", body: { user_id: "user-1", snapshot_date: "2026-03-12", total_value: 1500, holdings_value: 600, cash_balance: 900 } },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post("/transactions/sell/MSFT")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 4 });

    await Promise.resolve();

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Sold 4 of MSFT");
    expect(queue.length).to.equal(0);
    expect(recordUserActivityStub.calledOnceWithExactly("user-1", "trade")).to.equal(true);
    expect(warnStub.called).to.equal(true);
  });

  it("POST /transactions/sell/:symbol -> 200 and delete portfolio row when remaining = 0", async () => {
    const queue = [
      { table: "profiles", body: { balance: 500 } },
      { table: "portfolios", body: { quantity: 5, last_valuation: 500 } },
      { table: "portfolios", status: 204 },
      { table: "profiles", status: 204 },
      { table: "portfolios", body: [] },
      { table: "profiles", status: 204 },
      { table: "portfolio_valuation_history", body: { user_id: "user-1", snapshot_date: "2026-03-12", total_value: 1000, holdings_value: 0, cash_balance: 1000 } },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post("/transactions/sell/GOOG")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 5 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Sold 5 of GOOG");
    expect(queue.length).to.equal(0);
  });

  it("POST /transactions/sell/:symbol -> 400 when user tries to sell too many shares", async () => {
    const queue = [
      { table: "profiles", body: { balance: 500 } },
      { table: "portfolios", body: { quantity: 2 } },
    ];
    configureFetchQueue(fetchStub, queue);

    const res = await request(app)
      .post("/transactions/sell/AMZN")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 3 });

    expect(res.status).to.equal(400);
    expect(res.body.Error).to.include("You do not own this many stocks");
  });
});