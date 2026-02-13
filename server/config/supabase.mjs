import { createClient } from '@supabase/supabase-js';
import process from 'node:process';

// Some imports can execute before app.mjs runs process.loadEnvFile(), so load here as a fallback.
if ((!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // Ignore when .env is not present.
  }
}

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY; // Use service key for server-side

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase environment variables. Ensure SUPABASE_URL and SUPABASE_SERVICE_KEY are set in .env'
  );
}

const supabase = createClient(supabaseUrl, supabaseKey);

export default supabase;
