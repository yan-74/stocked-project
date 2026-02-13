import { createClient } from '@supabase/supabase-js';
import process from 'node:process';

// .env is already loaded by app.mjs; no need to call loadEnvFile() again -Riad
process.loadEnvFile();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY; // Use service key for server-side

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase environment variables. Ensure SUPABASE_URL and SUPABASE_SERVICE_KEY are set in .env'
  );
}

const supabase = createClient(supabaseUrl, supabaseKey);

export default supabase;
