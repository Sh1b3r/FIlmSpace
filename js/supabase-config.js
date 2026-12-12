(function () {
  const SUPABASE_URL = "https://hrjmogybkmmccshqcziz.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Sb73vLJM44DZ4DN24M_LWg_6iGtqUqX";

  window.FILMSPACE_SUPABASE_URL = SUPABASE_URL;
  window.FILMSPACE_SUPABASE_KEY = SUPABASE_PUBLISHABLE_KEY;

  if (window.supabase && typeof window.supabase.createClient === "function") {
    window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } else {
    window.supabaseClient = null;
  }
})();
