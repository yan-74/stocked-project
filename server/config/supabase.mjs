import { createClient } from '@supabase/supabase-js';
import process from 'node:process';
import "./env.mjs";

let supabase;

// Check for test mode first, before validating env vars
if (process.env.NODE_ENV === "test") {
  // Return a minimal mockable object for tests
  supabase = {
    // leave `from` present so tests can stub it
    from: () => {
      throw new Error("Supabase should be stubbed in tests.");
    },
    // provide `auth.getUser` so tests can stub auth behavior
    auth: {
      getUser: async () => {
        throw new Error("Supabase auth.getUser should be stubbed in tests.");
      },
    },
  };
} else {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY; // Use service key for server-side

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Missing Supabase environment variables. Ensure SUPABASE_URL and SUPABASE_SERVICE_KEY are set."
    );
  }

  supabase = createClient(supabaseUrl, supabaseKey);
}

export default supabase;
