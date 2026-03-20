// src/db.js — Supabase client (singleton)
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  throw new Error('SUPABASE_URL болон SUPABASE_SERVICE_KEY .env-д байх ёстой');
}

// service_role key ашиглана — RLS-г bypass хийнэ (зөвхөн backend!)
export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false },
});
