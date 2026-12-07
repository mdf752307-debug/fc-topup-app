(function() {
  const SUPABASE_URL = 'https://hyedmuhjmlzllkjnvbty.supabase.co';
  const SUPABASE_ANON_KEY = '';

  function initClient() {
    const lib = window.supabase;
    if (lib && typeof lib.createClient === 'function' && SUPABASE_ANON_KEY) {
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

  window.getFcSupabase = initClient;
  initClient();
  document.addEventListener('DOMContentLoaded', initClient);
  window.addEventListener('load', initClient);
})();
