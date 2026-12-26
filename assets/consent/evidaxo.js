(() => {
  const { ga, clarity } = document.currentScript.dataset;
  const manager = window.silktideConsentManager;
  if (!manager || !document.querySelector('meta[name="pe-showcase"]')) return;

  // New destinations require a fresh choice, even for an existing visitor.
  const namespace = ['evidaxo1', ga, clarity].join('-');
  const prefix = 'stcm.' + namespace + '.';
  const expiry = prefix + 'expires';
  const active = new Set();
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  const path = canonical ? new URL(canonical).pathname : location.pathname;
  const noRecording = ['/roi/', '/confidentialite/', '/mentions-legales/'].includes(path) ||
    path.startsWith('/assets/essai/') || !!document.querySelector('input, textarea, select');
  const optional = ['statistics', 'audience', 'navigation'];

  function removeCookies(pattern) {
    for (const pair of document.cookie.split(';')) {
      const key = pair.trim().split('=')[0];
      if (!pattern.test(key)) continue;
      for (const scope of ['', '; Domain=evidaxo.com']) {
        document.cookie = key + '=; Max-Age=0; Path=/' + scope;
      }
    }
  }
  const googleCookies = /^_ga($|_)/;
  const clarityCookies = /^_(clck|clsk)$/;
  try {
    if (!(Number(localStorage.getItem(expiry)) > Date.now())) {
      for (const key of ['hasConsented', 'consent.essential', ...optional.map(id => 'consent.' + id)]) {
        localStorage.removeItem(prefix + key);
      }
      localStorage.removeItem(expiry);
      removeCookies(googleCookies);
      removeCookies(clarityCookies);
    }
  } catch { /* Silktide supports browsing with local storage disabled. */ }

  function load(name, url) {
    if (active.has(name)) return;
    active.add(name);
    const script = document.createElement('script');
    script.async = true;
    script.src = url;
    script.referrerPolicy = 'origin';
    document.head.appendChild(script);
  }
  let reloading = false;
  function revoke(name, pattern) {
    removeCookies(pattern);
    if (active.delete(name) && !reloading) {
      reloading = true;
      setTimeout(() => location.reload(), 0);
    }
  }
  const types = [{
    id: 'essential', required: true, label: 'Fonctionnement du site',
    description: 'Mémoriser vos choix pendant 180 jours dans ce navigateur.'
  }, {
    id: 'statistics', label: 'Statistiques Evidaxo', defaultValue: false,
    description: 'Compter les clics et les rubriques consultées, sans cookie ni contenu de formulaire.',
    onAccept() { active.add('statistics'); },
    onReject() { active.delete('statistics'); }
  }];
  if (ga) types.push({
    id: 'audience', label: 'Google Analytics', defaultValue: false,
    description: 'Mesurer les visites, les pages consultées et les clics, sans personnalisation publicitaire.',
    onAccept() {
      if (active.has('ga')) return;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied' });
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      window.gtag('js', new Date());
      window.gtag('config', ga, {
        allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: canonical || location.origin + location.pathname,
        page_referrer: document.referrer ? new URL(document.referrer).origin : '',
        cookie_expires: 180 * 86400, cookie_update: false
      });
      load('ga', 'https://www.googletagmanager.com/gtag/js?id=' + ga);
    },
    onReject() {
      if (active.has('ga')) window['ga-disable-' + ga] = true;
      revoke('ga', googleCookies);
    }
  });
  if (clarity) types.push({
    id: 'navigation', label: 'Microsoft Clarity', defaultValue: false,
    description: 'Enregistrer la navigation, les clics et les défilements sur la vitrine. Les textes sont masqués.',
    onAccept() {
      // No recordings of the simulator, personal data pages or arbitrary URL parameters.
      if (noRecording || location.search || active.has('clarity')) return;
      window.clarity = window.clarity || function () { (window.clarity.q ||= []).push(arguments); };
      window.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
      load('clarity', 'https://www.clarity.ms/tag/' + clarity);
    },
    onReject() {
      if (active.has('clarity')) window.clarity('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
      revoke('clarity', clarityCookies);
    }
  });

  // No event queue. A click before consent must never be replayed after acceptance.
  window.evidaxoAllows = service => active.has(service) && !reloading;
  const purposes = ['compter les clics'];
  if (ga) purposes.push('mesurer les visites avec Google Analytics');
  if (clarity) purposes.push('enregistrer la navigation avec Microsoft Clarity');
  const explanation = new Intl.ListFormat('fr').format(purposes);
  manager.init({
    namespace, consentTypes: types, prompt: { position: 'bottomRight' },
    autoShow: !['/confidentialite/', '/mentions-legales/'].includes(path),
    text: {
      prompt: {
        accessibleLabel: 'Choix des cookies',
        description: '<p><strong>Vos choix de cookies</strong>Avec votre accord, Evidaxo peut ' +
          explanation + '. <a href="/confidentialite/">En savoir plus</a></p>',
        acceptAllButtonText: 'Tout accepter', acceptAllButtonAccessibleLabel: 'Tout accepter',
        rejectNonEssentialButtonText: 'Tout refuser', rejectNonEssentialButtonAccessibleLabel: 'Tout refuser',
        preferencesButtonText: 'Personnaliser', preferencesButtonAccessibleLabel: 'Personnaliser'
      },
      preferences: {
        title: 'Vos choix de cookies', description: '<p>Vous pouvez changer d’avis à tout moment. <a href="/confidentialite/">Données personnelles</a></p>',
        saveButtonText: 'Enregistrer', saveButtonAccessibleLabel: 'Enregistrer mes choix',
        creditLinkText: 'Gestion par Silktide', creditLinkAccessibleLabel: 'Gestion par Silktide'
      }
    }
  });
  const root = document.getElementById('stcm-wrapper');
  if (!root) return;
  const prompt = root.querySelector('#stcm-banner');
  if (prompt) {
    // The prompt is non-modal. Keep keyboard navigation available without forcing a choice.
    if (prompt.contains(document.activeElement)) document.activeElement.blur();
    prompt.addEventListener('keydown', event => {
      if (event.key === 'Tab') event.stopImmediatePropagation();
    }, true);
  }
  const icon = root.querySelector('#stcm-icon');
  icon.title = 'Gérer mes cookies';
  icon.setAttribute('aria-label', icon.title);
  root.querySelector('.stcm-modal-close').setAttribute('aria-label', 'Fermer les préférences');
  root.querySelector('.stcm-logo')?.setAttribute('aria-label', 'Gestion des cookies par Silktide');
  for (const type of types) {
    root.querySelector('#consent-' + type.id).setAttribute('aria-label', type.label);
  }
  for (const label of root.querySelectorAll('.stcm-toggle-off')) label.textContent = 'Non';
  for (const label of root.querySelectorAll('.stcm-toggle-on')) label.textContent = 'Oui';
  for (const button of document.querySelectorAll('[data-cookie-settings]')) {
    button.hidden = false;
    button.addEventListener('click', () => manager.getInstance().toggleModal(true));
  }
  root.addEventListener('click', event => {
    if (event.target.closest('.stcm-accept-all,.stcm-reject-all,.stcm-modal-save,.stcm-modal-reject-all')) {
      try { localStorage.setItem(expiry, String(Date.now() + 180 * 86400000)); } catch { /* Session only. */ }
    }
  }, true);
  // Stop the previous session when preferences are changed in a different tab.
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === expiry) location.reload();
  });
})();
