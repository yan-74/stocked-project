import * as chai from "chai";
import sinon from "sinon";
import request from "supertest";
import express from "express";

import transactionsRouter from "../routes/transactions.mjs";
import supabase from "../config/supabase.mjs";
import { cache60 } from "../middleware/cache-60.mjs";
import { streakService } from "../services/streak.mjs";

const expect = chai.expect;

function makeEqChain(terminals = {}) {
  const chain = {
    eq: sinon.stub().callsFake(() => chain),
    ...terminals,
  };
  return chain;
}

describe("Transactions API", () => {
  let app;
  let recordUserActivityStub;

  before(() => {
    app = express();
    app.use(express.json());
    app.use("/transactions", transactionsRouter);
  });

  beforeEach(() => {
    cache60.flushAll();
    sinon.stub(globalThis, "fetch").resolves({
      json: async () => ({ c: 100 }),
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
    const fromStub = sinon.stub(supabase, "from");

    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .send({ quant: 1 });

    expect(res.status).to.equal(401);
    expect(fromStub.called).to.equal(false);
  });

  it("POST /transactions/buy/:symbol -> 404 for invalid parameters", async () => {
    const fromStub = sinon.stub(supabase, "from");

    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 0 });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: "Error in Parameters" });
    expect(fromStub.called).to.equal(false);
  });

  it("POST /transactions/sell/:symbol -> 404 for invalid parameters", async () => {
    const fromStub = sinon.stub(supabase, "from");

    const res = await request(app)
      .post("/transactions/sell/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 0 });

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ Error: "Error in Parameters" });
    expect(fromStub.called).to.equal(false);
  });

  it("POST /transactions/buy/:symbol -> 200 when portfolio row exists (updates quantity)", async () => {
    const fromStub = sinon.stub(supabase, "from");
    const queue = [
      {
        table: "profiles",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { balance: 1000 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () =>
            makeEqChain({
              maybeSingle: async () => ({ data: { quantity: 2, last_valuation: 200 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () => ({
            eq: async () => ({ data: [{ last_valuation: 500 }], error: null }),
          }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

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
    const fromStub = sinon.stub(supabase, "from");
    const queue = [
      {
        table: "profiles",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { balance: 1000 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () =>
            makeEqChain({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          insert: async () => ({ data: null, error: null }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () => ({
            eq: async () => ({ data: [{ last_valuation: 100 }], error: null }),
          }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app)
      .post("/transactions/buy/TSLA")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 1 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Bought 1 of TSLA");
    expect(queue.length).to.equal(0);
  });

  it("POST /transactions/buy/:symbol -> 500 when balance is insufficient", async () => {
    const fromStub = sinon.stub(supabase, "from");
    fromStub.callsFake((table) => {
      expect(table).to.equal("profiles");
      return {
        select: () =>
          makeEqChain({
            single: async () => ({ data: { balance: 50 }, error: null }),
          }),
      };
    });

    const res = await request(app)
      .post("/transactions/buy/NVDA")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 1 });

    expect(res.status).to.equal(500);
    expect(res.body.Error).to.equal("Insufficient User Balance");
  });

  it("POST /transactions/buy/:symbol -> 200 when balance exactly matches cost", async () => {
    const fromStub = sinon.stub(supabase, "from");
    const queue = [
      {
        table: "profiles",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { balance: 100 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () =>
            makeEqChain({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          insert: async () => ({ data: null, error: null }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () => ({
            eq: async () => ({ data: [{ last_valuation: 100 }], error: null }),
          }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app)
      .post("/transactions/buy/AAPL")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 1 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Bought 1 of AAPL");
    expect(queue.length).to.equal(0);
  });

  it("POST /transactions/sell/:symbol -> 200 when user has enough shares (update remaining)", async () => {
    const fromStub = sinon.stub(supabase, "from");
    recordUserActivityStub.rejects(new Error("streak write failed"));
    const warnStub = sinon.stub(console, "warn");
    const queue = [
      {
        table: "profiles",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { balance: 500 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { quantity: 10, last_valuation: 1000 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () => ({
            eq: async () => ({ data: [{ last_valuation: 600 }], error: null }),
          }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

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
    const fromStub = sinon.stub(supabase, "from");
    const queue = [
      {
        table: "profiles",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { balance: 500 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { quantity: 5, last_valuation: 500 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          delete: () => makeEqChain(),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () => ({
            eq: async () => ({ data: [], error: null }),
          }),
        },
      },
      {
        table: "profiles",
        builder: {
          update: () => makeEqChain(),
        },
      },
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app)
      .post("/transactions/sell/GOOG")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 5 });

    expect(res.status).to.equal(200);
    expect(res.body.Message).to.include("Sold 5 of GOOG");
    expect(queue.length).to.equal(0);
  });

  it("POST /transactions/sell/:symbol -> 400 when user tries to sell too many shares", async () => {
    const fromStub = sinon.stub(supabase, "from");
    const queue = [
      {
        table: "profiles",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { balance: 500 }, error: null }),
            }),
        },
      },
      {
        table: "portfolios",
        builder: {
          select: () =>
            makeEqChain({
              single: async () => ({ data: { quantity: 2 }, error: null }),
            }),
        },
      },
    ];

    fromStub.callsFake((table) => {
      const next = queue.shift();
      expect(next.table).to.equal(table);
      return next.builder;
    });

    const res = await request(app)
      .post("/transactions/sell/AMZN")
      .set("Authorization", "Bearer test-token")
      .send({ quant: 3 });

    expect(res.status).to.equal(400);
    expect(res.body.Error).to.include("You do not own this many stocks");
  });
});