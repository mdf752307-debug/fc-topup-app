import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL =
  (typeof window !== "undefined" && window.__SUPABASE_URL__) ||
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_SUPABASE_URL) ||
  "";

const SUPABASE_ANON_KEY =
  (typeof window !== "undefined" && window.__SUPABASE_ANON_KEY__) ||
  (typeof import.meta !== "undefined" && import.meta.env && (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)) ||
  "";

export const supabase = (SUPABASE_URL && SUPABASE_ANON_KEY)
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : {
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        signInWithOAuth: async () => ({
          data: null,
          error: new Error("Supabase URL or Key is not configured")
        }),
        resetPasswordForEmail: async () => ({ error: new Error("Supabase not configured") }),
        updateUser: async () => ({ error: new Error("Supabase not configured") })
      }
    };
