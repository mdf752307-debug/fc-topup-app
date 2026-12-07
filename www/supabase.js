import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL =
  (typeof window !== "undefined" && window.__SUPABASE_URL__) ||
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_SUPABASE_URL) ||
  "https://hyedmuhjmlzllkjnvbty.supabase.co";

const SUPABASE_ANON_KEY =
  (typeof window !== "undefined" && window.__SUPABASE_ANON_KEY__) ||
  (typeof import.meta !== "undefined" && import.meta.env && (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)) ||
  "sb_publishable__bUyI3zJcbhcM__TipyHPw_bMw8DTmX";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
