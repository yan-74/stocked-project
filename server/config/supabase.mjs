import { createClient } from '@supabase/supabase-js';
import process from 'node:process';
import "./env.mjs";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY; // Use service key for server-side

// let supabase;

// if (process.env.NODE_ENV === "test") {
//   // Return a minimal mockable object
//   supabase = {
//     from: () => {
//       throw new Error("Supabase should be stubbed in tests.");
//     },
//   };
// } else {
//   const supabaseUrl = process.env.SUPABASE_URL;
//   const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

//   if (!supabaseUrl || !supabaseKey) {
//     throw new Error(
//       "Missing Supabase environment variables."
//     );
//   }

//   supabase = createClient(supabaseUrl, supabaseKey);
// }

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Missing Supabase environment variables. Ensure SUPABASE_URL and SUPABASE_SERVICE_KEY are set."
  );
}

if (process.env.NODE_ENV === "test") {
  // Return a minimal mockable object
  supabase = {
    from: () => {
      throw new Error("Supabase should be stubbed in tests.");
    },
  };
}

export default createClient(supabaseUrl, supabaseKey);

// export default supabase;
