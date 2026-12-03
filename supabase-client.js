(function () {
  const url = window.GRABEN_SUPABASE_URL;
  const key = window.GRABEN_SUPABASE_ANON_KEY;
  const isConfigured = url && key
    && !url.includes('VOTRE-PROJET')
    && !key.includes('COLLEZ_ICI');

  if (!isConfigured) {
    window.grabenCloud = { client: null, isConfigured: false };
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    window.grabenCloud = {
      client: null,
      isConfigured: true,
      error: 'La bibliothèque Supabase n’a pas pu être chargée. Vérifiez votre connexion internet.'
    };
    return;
  }

  window.grabenCloud = {
    client: window.supabase.createClient(url, key),
    isConfigured: true
  };
})();
