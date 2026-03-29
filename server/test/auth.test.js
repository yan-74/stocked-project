import * as chai from "chai";
import sinon from "sinon";
import chaiAsPromised from "chai-as-promised";
import request from "supertest";
import express from "express";

import authRouter, { supabaseAdmin } from "../routes/auth.mjs";
import supabase from "../config/supabase.mjs";
import { streakService } from "../services/streak.mjs";

chai.use(chaiAsPromised);
const expect = chai.expect;

describe("Auth routes", () => {
  let app;

  before(() => {
    app = express();
    app.use(express.json());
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

  it("POST /api/auth/login-activity -> 401 without Authorization header", async () => {
    const streakStub = sinon.stub(streakService, "recordUserActivity");

    const res = await request(app).post("/api/auth/login-activity");

    expect(res.status).to.equal(401);
    expect(streakStub.called).to.equal(false);
  });

  it("POST /api/auth/login-activity -> 204 and records login activity for authenticated user", async () => {
    sinon.stub(supabase.auth, "getUser").resolves({
      data: { user: { id: "user-1" } },
      error: null,
    });
    const streakStub = sinon.stub(streakService, "recordUserActivity").resolves();

    const res = await request(app)
      .post("/api/auth/login-activity")
      .set("Authorization", "Bearer test-token");

    expect(res.status).to.equal(204);
    expect(streakStub.calledOnceWithExactly("user-1", "login")).to.equal(true);
  });

  it("POST /api/auth/login-activity -> 500 when streak recording fails", async () => {
    sinon.stub(supabase.auth, "getUser").resolves({
      data: { user: { id: "user-1" } },
      error: null,
    });
    sinon.stub(streakService, "recordUserActivity").rejects(new Error("write failed"));

    const res = await request(app)
      .post("/api/auth/login-activity")
      .set("Authorization", "Bearer test-token");

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: "Failed to record login activity" });
  });

  it("GET /api/auth/profile -> 401 without Authorization header", async () => {
    const fromStub = sinon.stub(supabaseAdmin, "from");

    const res = await request(app).get("/api/auth/profile");

    expect(res.status).to.equal(401);
    expect(fromStub.called).to.equal(false);
  });

  it("GET /api/auth/profile -> 200 returns role fields", async () => {
    sinon.stub(supabase.auth, "getUser").resolves({
      data: { user: { id: "user-1" } },
      error: null,
    });

    sinon.stub(supabaseAdmin, "from").withArgs("profiles").returns({
      select() {
        return {
          eq() {
            return {
              maybeSingle: async () => ({
                data: {
                  id: "user-1",
                  username: "partner_user",
                  account_type: "partner",
                  is_partner: true,
                },
                error: null,
              }),
            };
          },
        };
      },
    });

    const res = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", "Bearer test-token");

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      id: "user-1",
      username: "partner_user",
      account_type: "partner",
      is_partner: true,
    });
  });

  it("GET /api/auth/profile -> 500 when profile query fails", async () => {
    sinon.stub(supabase.auth, "getUser").resolves({
      data: { user: { id: "user-1" } },
      error: null,
    });

    sinon.stub(supabaseAdmin, "from").withArgs("profiles").returns({
      select() {
        return {
          eq() {
            return {
              maybeSingle: async () => ({
                data: null,
                error: { message: "db exploded" },
              }),
            };
          },
        };
      },
    });

    const res = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", "Bearer test-token");

    expect(res.status).to.equal(500);
    expect(res.body).to.deep.equal({ error: "db exploded" });
  });

  it("GET /api/auth/public-profile/:userId -> 200 returns limited public profile fields", async () => {
    sinon.stub(supabaseAdmin, "from").withArgs("profiles").returns({
      select() {
        return {
          eq() {
            return {
              maybeSingle: async () => ({
                data: {
                  id: "user-2",
                  username: "regular_user",
                  avatar_url: "https://example.com/avatar.png",
                  badges: ["start", "bronze"],
                  account_type: "regular",
                  is_partner: false,
                },
                error: null,
              }),
            };
          },
        };
      },
    });

    const res = await request(app).get("/api/auth/public-profile/user-2");

    expect(res.status).to.equal(200);
    expect(res.body).to.deep.equal({
      id: "user-2",
      username: "regular_user",
      avatar_url: "https://example.com/avatar.png",
      badges: ["start", "bronze"],
      account_type: "regular",
      is_partner: false,
    });
  });

  it("GET /api/auth/public-profile/:userId -> 404 when profile is missing", async () => {
    sinon.stub(supabaseAdmin, "from").withArgs("profiles").returns({
      select() {
        return {
          eq() {
            return {
              maybeSingle: async () => ({ data: null, error: null }),
            };
          },
        };
      },
    });

    const res = await request(app).get("/api/auth/public-profile/unknown-user");

    expect(res.status).to.equal(404);
    expect(res.body).to.deep.equal({ error: "Profile not found" });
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