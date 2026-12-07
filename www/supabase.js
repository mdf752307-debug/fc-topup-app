(function() {
  const SUPABASE_URL = 'https://wwdblwkdjyfmugvykail.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_Rn3PmnAe_F3xbBmCqLjAeQ_QC41_S5a';
  window.__SUPABASE_ANON_KEY__ = SUPABASE_ANON_KEY;

  function ensureClient() {
    const lib = window.supabase;
    if (lib && typeof lib.createClient === 'function') {
      if (!window.__fcSupabaseClient) {
        window.__fcSupabaseClient = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            flowType: 'pkce',
            detectSessionInUrl: true,
            persistSession: true,
            autoRefreshToken: true
          }
        });
      }
      window.supabase = window.__fcSupabaseClient;
      window.sb = window.__fcSupabaseClient;
      return window.__fcSupabaseClient;
    }
    return null;
  }

  window.getFcSupabase = ensureClient;
  ensureClient();
  document.addEventListener('DOMContentLoaded', ensureClient);
  window.addEventListener('load', ensureClient);
})();
