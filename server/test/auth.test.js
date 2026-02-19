import * as chai from "chai";
import sinon from "sinon";
import chaiAsPromised from "chai-as-promised";
import request from "supertest";
import express from "express";

import authRouter, { supabaseAdmin } from "../routes/auth.mjs";

chai.use(chaiAsPromised);
const expect = chai.expect;

describe("GET /api/auth/email-exists", () => {
  let app;

  before(() => {
    app = express();
    app.use("/api/auth", authRouter);
  });

  afterEach(() => {
    sinon.restore();
  });

  it("should return 400 if email query param is missing", async () => {
    const res = await request(app).get("/api/auth/email-exists");
    expect(res.status).to.equal(400);
    expect(res.body).to.have.property("error");
  });

  it("should return 400 if email is invalid", async () => {
    const res = await request(app).get("/api/auth/email-exists?email=not-an-email");
    expect(res.status).to.equal(400);
    expect(res.body).to.have.property("error");
  });

  it("Attempt 1: should return exists=true when schema query finds user", async () => {
    const schemaStub = sinon.stub(supabaseAdmin, "schema").returns({
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  limit: async () => ({ data: [{ id: "123" }], error: null }),
                };
              },
            };
          },
        };
      },
    });

    const res = await request(app).get("/api/auth/email-exists?email=test@gmail.com");
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ exists: true });
    expect(schemaStub.calledOnce).to.equal(true);
  });

  it("Attempt 1: should return exists=false when schema query returns empty", async () => {
    sinon.stub(supabaseAdmin, "schema").returns({
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  limit: async () => ({ data: [], error: null }),
                };
              },
            };
          },
        };
      },
    });

    const res = await request(app).get("/api/auth/email-exists?email=nope@gmail.com");
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ exists: false });
  });

  it("Attempt 1 error -> fallback Attempt 2: should return exists=true if listUsers finds email on first page", async () => {
    sinon.stub(supabaseAdmin, "schema").returns({
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  limit: async () => ({ data: null, error: new Error("blocked") }),
                };
              },
            };
          },
        };
      },
    });

    const listStub = sinon.stub(supabaseAdmin.auth.admin, "listUsers").resolves({
      data: { users: [{ email: "a@a.com" }, { email: "test@gmail.com" }] },
      error: null,
    });

    const res = await request(app).get("/api/auth/email-exists?email=test@gmail.com");
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ exists: true });
    expect(listStub.calledOnce).to.equal(true);
  });

  it("Attempt 1 throws -> fallback Attempt 2: should return exists=true if found on second page", async () => {
    sinon.stub(supabaseAdmin, "schema").throws(new Error("boom"));

    const listStub = sinon.stub(supabaseAdmin.auth.admin, "listUsers");
    listStub.onCall(0).resolves({
      data: { users: new Array(1000).fill(0).map((_, i) => ({ email: `u${i}@x.com` })) },
      error: null,
    });
    listStub.onCall(1).resolves({
      data: { users: [{ email: "test@gmail.com" }] },
      error: null,
    });

    const res = await request(app).get("/api/auth/email-exists?email=test@gmail.com");
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ exists: true });
    expect(listStub.callCount).to.equal(2);
  });

  it("Attempt 2: should return exists=false when users < perPage (end reached)", async () => {
    sinon.stub(supabaseAdmin, "schema").returns({
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  limit: async () => ({ data: null, error: new Error("blocked") }),
                };
              },
            };
          },
        };
      },
    });

    sinon.stub(supabaseAdmin.auth.admin, "listUsers").resolves({
      data: { users: [{ email: "someone@x.com" }] }, // < 1000 => stop
      error: null,
    });

    const res = await request(app).get("/api/auth/email-exists?email=test@gmail.com");
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ exists: false });
  });

  it("Attempt 2: should return 500 if listUsers returns an error", async () => {
    sinon.stub(supabaseAdmin, "schema").returns({
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  limit: async () => ({ data: null, error: new Error("blocked") }),
                };
              },
            };
          },
        };
      },
    });

    sinon.stub(supabaseAdmin.auth.admin, "listUsers").resolves({
      data: null,
      error: { message: "Supabase admin error" },
    });

    const res = await request(app).get("/api/auth/email-exists?email=test@gmail.com");
    expect(res.status).to.equal(500);
    expect(res.body).to.have.property("error", "Supabase admin error");
  });

  it("Attempt 2: should scan up to 10 pages then return exists=false", async () => {
    sinon.stub(supabaseAdmin, "schema").returns({
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  limit: async () => ({ data: null, error: new Error("blocked") }),
                };
              },
            };
          },
        };
      },
    });

    const listStub = sinon.stub(supabaseAdmin.auth.admin, "listUsers").resolves({
      data: { users: new Array(1000).fill(0).map((_, i) => ({ email: `u${i}@x.com` })) },
      error: null,
    });

    const res = await request(app).get("/api/auth/email-exists?email=test@gmail.com");
    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({ exists: false });
    expect(listStub.callCount).to.equal(10);
  });
});

/**
 * EXPETCED OUTPUT:
 *   GET /api/auth/email-exists
    ✔ should return 400 if email query param is missing
    ✔ should return 400 if email is invalid
    ✔ Attempt 1: should return exists=true when schema query finds user
    ✔ Attempt 1: should return exists=false when schema query returns empty
    ✔ Attempt 1 error -> fallback Attempt 2: should return exists=true if listUsers finds email on first page
    ✔ Attempt 1 throws -> fallback Attempt 2: should return exists=true if found on second page
    ✔ Attempt 2: should return exists=false when users < perPage (end reached)
    ✔ Attempt 2: should return 500 if listUsers returns an error
    ✔ Attempt 2: should scan up to 10 pages then return exists=false
 */