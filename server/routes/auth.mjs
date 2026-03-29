// This file defines an Express router for authentication-related endpoints.
// server/routes/auth.mjs


import express from "express";
import { createClient } from "@supabase/supabase-js";
import "../config/env.mjs";
import { ensureAuth } from "../middleware/ensure-auth.mjs";
import { streakService } from "../services/streak.mjs";

const router = express.Router();

export function makeSupabaseAdmin() {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY,
    { auth: { persistSession: false } }
  );
}

// Only create real client in dev/prod. For test environment, export mock object that tests can stub.
export const supabaseAdmin = process.env.NODE_ENV === "test"
  ? {
      schema: () => ({}),
      from: () => ({}),
      auth: { admin: { listUsers: () => ({}) } }
    }
  : makeSupabaseAdmin();

function isValidEmail(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const match = normalized.match(/^([^\s@]+)@([^\s@]+\.[^\s@]+)$/);
  if (!match) {
    return false;
  }

  const localPart = match[1];
  return localPart.length >= 3;
}

// route test: http://localhost:3000/auth/email-exists?email=test@gmail.com

router.get("/email-exists", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: "Valid email query param required." });
    }

    // Attempt 1 (best): query auth.users via schema('auth')
    // Works when service role has access (typically yes).
    try {
      const { data, error } = await supabaseAdmin
        .schema("auth")
        .from("users")
        .select("id")
        .eq("email", email)
        .limit(1);

      if (!error) {
        return res.json({ exists: Array.isArray(data) && data.length > 0 });
      }
      // If this fails (some setups block schema access), fall through to fallback.
    } catch (_) {
      // fall through
    }

    // Attempt 2 (fallback): list users and search
    // Note: listUsers is paginated, so we scan a few pages.
    let page = 1;
    const perPage = 1000;
    for (let i = 0; i < 10; i++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

      if (error) {
        return res.status(500).json({ error: error.message });
      }

      const users = data?.users || [];
      const exists = users.some((u) => (u?.email || "").toLowerCase() === email);
      if (exists) return res.json({ exists: true });

      if (users.length < perPage) break; // no more pages
      page += 1;
    }

    return res.json({ exists: false });
  } catch (e) {
    return res.status(500).json({ error: e?.message || "Server error" });
  }
});

router.post("/rollback-partner-signup", async (req, res) => {
  try {
    const userId = String(req.body?.userId || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!userId || !email || !password) {
      return res.status(400).json({ error: "userId, email, and password are required." });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Valid email is required." });
    }

    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
      return res.status(500).json({ error: "Supabase auth configuration is incomplete." });
    }

    // Verify rollback ownership with real credentials before deleting auth user.
    const authVerifier = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    });

    const { data: signInData, error: signInError } = await authVerifier.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError || !signInData?.user) {
      return res.status(401).json({ error: "Unable to verify the account for rollback." });
    }

    if (signInData.user.id !== userId) {
      return res.status(403).json({ error: "Rollback request does not match the created account." });
    }

    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (deleteError) {
      return res.status(500).json({ error: deleteError.message || "Failed to delete user during rollback." });
    }

    return res.status(200).json({ deleted: true });
  } catch (e) {
    return res.status(500).json({ error: e?.message || "Failed to roll back partner signup" });
  }
});

router.post("/login-activity", ensureAuth, async (req, res) => {
  try {
    await streakService.recordUserActivity(req.user.id, "login");
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: "Failed to record login activity" });
  }
});

router.get("/profile", ensureAuth, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("id, username, account_type, is_partner")
      .eq("id", req.user.id)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    if (!data) {
      return res.status(404).json({ error: "Profile not found" });
    }

    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: e?.message || "Server error" });
  }
});

router.get('/public-profile/:userId', async (req, res) => {
  try {
    const userId = String(req.params.userId || '').trim();
    if (!userId) {
      return res.status(400).json({ error: 'Invalid userId' });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, username, avatar_url, badges, account_type, is_partner, bio')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    if (!data) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: e?.message || 'Server error' });
  }
});

export default router;
