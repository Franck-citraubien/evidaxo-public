(() => {
  const { ga, clarity } = document.currentScript.dataset;
  const active = new Set();
  function load(name, url) {
    if (active.has(name)) return;
    active.add(name);
    const script = document.createElement('script');
    script.async = true;
    script.src = url;
    document.head.appendChild(script);
  }
  function revoke(name, pattern) {
    for (const pair of document.cookie.split(';')) {
      const key = pair.trim().split('=')[0];
      if (!pattern.test(key)) continue;
      for (const scope of ['', '; Domain=evidaxo.com']) {
        document.cookie = key + '=; Max-Age=0; Path=/' + scope;
      }
    }
    if (active.has(name)) setTimeout(() => location.reload(), 0);
  }
  const types = [{ id: 'essential', required: true, label: 'Fonctionnement du site',
    description: 'Votre choix est conservé dans ce navigateur.' }];
  if (ga) types.push({
    id: 'audience', label: 'Google Analytics', defaultValue: false,
    description: 'Mesurer les visites et les pages consultées.',
    onAccept() {
      if (active.has('ga')) return;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied' });
      window.gtag('js', new Date());
      window.gtag('config', ga, { allow_google_signals: false, allow_ad_personalization_signals: false });
      load('ga', 'https://www.googletagmanager.com/gtag/js?id=' + ga);
    },
    onReject() {
      if (active.has('ga')) window['ga-disable-' + ga] = true;
      revoke('ga', /^_ga($|_)/);
    }
  });
  if (clarity) types.push({
    id: 'navigation', label: 'Microsoft Clarity', defaultValue: false,
    description: 'Analyser les clics et les défilements et enregistrer les parcours de navigation.',
    onAccept() {
      window.clarity = window.clarity || function () { (window.clarity.q ||= []).push(arguments); };
      window.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
      load('clarity', 'https://www.clarity.ms/tag/' + clarity);
    },
    onReject() {
      if (active.has('clarity')) window.clarity('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
      revoke('clarity', /^_(clck|clsk)$/);
    }
  });
  if (types.length === 1) return;
  window.silktideConsentManager.init({
    consentTypes: types, prompt: { position: 'bottomLeft' },
    text: {
      prompt: {
        accessibleLabel: 'Choix des cookies',
        description: '<p>Avec votre accord, nous utilisons des cookies pour comprendre comment vous consultez Evidaxo. Vous pouvez modifier vos choix à tout moment. <a href="/confidentialite/">En savoir plus</a></p>',
        acceptAllButtonText: 'Tout accepter', acceptAllButtonAccessibleLabel: 'Tout accepter',
        rejectNonEssentialButtonText: 'Tout refuser', rejectNonEssentialButtonAccessibleLabel: 'Tout refuser',
        preferencesButtonText: 'Personnaliser', preferencesButtonAccessibleLabel: 'Personnaliser'
      },
      preferences: {
        title: 'Vos choix de cookies', description: '<p>Choisissez les services autorisés.</p>',
        saveButtonText: 'Enregistrer', saveButtonAccessibleLabel: 'Enregistrer mes choix',
        creditLinkText: 'Gestion des cookies par Silktide', creditLinkAccessibleLabel: 'Silktide'
      }
    }
  });
})();
