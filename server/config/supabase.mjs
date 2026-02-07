import { createClient } from '@supabase/supabase-js';
import process from 'node:process';

process.loadEnvFile();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY; // Use service key for server-side

const supabase = createClient(supabaseUrl, supabaseKey);

export default supabase;
