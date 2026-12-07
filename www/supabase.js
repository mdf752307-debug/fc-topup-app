(function() {
  const SUPABASE_URL = 'https://hyedmuhjmlzllkjnvbty.supabase.co';
  const SUPABASE_ANON_KEY = '';
  const lib = window.supabase;
  if (lib && typeof lib.createClient === 'function' && SUPABASE_ANON_KEY) {
    const client = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true
      }
    });
    window.supabase = client;
    window.sb = client;
  }
})();
