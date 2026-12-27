import {guideButton,dashboardGuide,closeGuide} from './produit/guide.js';
import {loadMedicines, isMedicine, medicinePage, syncMedicineRows} from './medicaments.js';
// Evidaxo prototype: views, routing and session state.
import { icon } from './icons.js';
import {
  RULE_VERSION, distinct, eligible, MAT, DIMS, DIM_LABEL, STATE_LABEL, RESULT_LABEL, HUMAN, ANIMAL, offScope, TOPICS,
  prepare, addPubs, refreshDerived, detect, answer, analyze, buildQuiz, visibleDocs, statusLabel, fmtDate, nf, norm, claimsFor, claimCaveat,
} from './engine.js';

{
  const KEY = 'pharmaevidence:v1';
  const publicDemo = !!document.querySelector('meta[name="pe-showcase"]');
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mark = (lvl, label) => `<span class="mkw"><span class="mk mk${lvl}" role="img" aria-label="${MAT[lvl]}" title="${MAT[lvl]}"></span>${label === undefined ? '' : esc(label)}</span>`;
  const ext = (url, text, cls = '') => /^https:\/\//i.test(url || '') ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : `<span class="${cls}">${esc(text)}</span>`;
  const now = () => { const d = new Date(); return { iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${d.toTimeString().slice(0, 8)}`, label: d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }; };
  const resultTag = r => r === 'favorable' ? `<span class="tag line">${RESULT_LABEL[r]}</span>` : r === 'nul' || r === 'mixte' ? `<span class="tag watch">${RESULT_LABEL[r]}</span>` : '';
  const sizeTxt = n => !n ? '' : n.unit === 'études' ? `${nf(n.v)} études` : `n = ${nf(n.v)}`;

  const S = {
    M: null, quiz: null, route: 'pharma', live: null, liveBusy: false, liveMsg: '',
    feed: { f: 'all', a: '', limit: 20 },
    radar: { cell: null, st: 'todo' },
    cop: { q: '', ans: null, busy: false, msg: '' },
    saved: { role: 'dirsci', reviews: {}, audit: [], history: [], quiz: { i: 0, picks: {} } },
  };
  let traceObserver = null, pendingFocus = null, askSeq = 0;

  const save = () => { if (publicDemo) return; try { localStorage.setItem(KEY, JSON.stringify(S.saved)); } catch { /* storage unavailable */ } };
  const role = () => S.M.roles[S.saved.role] || S.M.roles.dirsci;
  const log = (action, detail, signal) => { const t = now(); S.saved.audit.unshift({ at: t.iso, label: t.label, role: role().label, action, detail, signal }); S.saved.audit = S.saved.audit.slice(0, 200); save(); };

  // ------------------------------------------------------------ data
  function checkReviews() {
    const current = new Map(S.M.signals.map(s => [s.id, s.revision]));
    for (const [id, review] of Object.entries(S.saved.reviews)) {
      if (current.get(id) !== review?.revision) delete S.saved.reviews[id];
    }
  }

  async function load() {
    const get = async f => { const r = await fetch(`data/${f}`); if (!r.ok) throw new Error(`${f} : ${r.status}`); return r.json(); };
    const [portfolio, snapshot, claims] = await Promise.all([get('portfolio.json'), get('snapshot.json'), get('claims.json'), loadMedicines()]);
    S.M = prepare(portfolio, snapshot, claims);
    S.run = await get('veille.json').catch(() => null);
    checkReviews();
    S.retro = await get('retrotest.json').catch(() => null);
    S.quiz = buildQuiz(S.M);
  }

  function boot(hot) {
    let stored = null;
    if (!publicDemo) try { stored = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { stored = null; }
    const src = hot && hot.saved ? hot.saved : stored;
    if (src && typeof src === 'object') S.saved = { ...S.saved, ...src, quiz: { i: 0, picks: {}, ...(src.quiz || {}) } };
    if (hot && hot.q) S.cop.q = hot.q;
    window.claude?.hot?.snapshot?.(() => ({ saved: S.saved, q: S.cop.q }));
    document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon, Number(el.dataset.iconSize) || 18); });
    load().then(() => {
      if (!Object.hasOwn(S.M.roles, S.saved.role)) S.saved.role = 'dirsci';
      const sel = $('#role');
      sel.innerHTML = S.M.portfolio.roles.map(r => `<option value="${esc(r.id)}">${esc(r.label)}</option>`).join('');
      sel.value = S.saved.role;
      $('#snapline').textContent = `Les dossiers médicament proviennent de sources publiques. Les produits et documents du parcours nutrition sont fictifs.`;
      route();
    }).catch(e => { $('#view').innerHTML = `<p class="empty">Les données n'ont pas pu être chargées (${esc(e.message)}). Ouvrez la page via un serveur web local.</p>`; });
  }

  // ------------------------------------------------------------ routing
  const ROUTE_TITLE = { plateforme: 'Modules', veille: 'Veille scientifique', copilote: 'Copilote scientifique', academie: 'Académie scientifique', radar: 'Radar des actifs', gouvernance: 'Gouvernance' };
  const proofUrl = item => '#preuve-' + encodeURIComponent(item.id);
  const proofFor = route => S.M.signals.find(item => item.auto && proofUrl(item).slice(1) === route);
  function route(focusMain = false) {
    const prev = S.route, h = (location.hash || '#pharma').slice(1);
    S.route = h.startsWith('preuve-') && proofFor(h) ? h : isMedicine(h) ? h : /^actif-/.test(h) && Object.hasOwn(S.M.A,h.slice(6)) ? h : ['plateforme', 'veille', 'copilote', 'academie', 'radar', 'gouvernance'].includes(h) ? h : h === 'connecteurs' ? 'gouvernance' : 'veille';
    const base = S.route.startsWith('preuve-') ? 'veille' : isMedicine(S.route) ? 'pharma' : S.route.startsWith('actif-') ? 'radar' : S.route;
    document.querySelectorAll('.nav a').forEach(a => { if (a.dataset.route === base) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = `${isMedicine(S.route) ? 'Veille médicament' : S.route.startsWith('actif-') ? `Fiche ${S.M.A[S.route.slice(6)].label}` : (ROUTE_TITLE[S.route] || 'Fiche de preuve')} · Evidaxo`;
    navCount();
    $('#side').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false');
    render();
    window.scrollTo(0, 0);
    if (focusMain && S.route !== prev) $('#main').focus({ preventScroll: true });
  }

  function navCount() { $('#nav-count').textContent = nf(S.M.signals.filter(s => s.auto && !S.saved.reviews[s.id]).length); }

  const focusKey = el => {
    if (!el) return null;
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.dataset?.act) {
      const parts = [`[data-act="${CSS.escape(el.dataset.act)}"]`];
      for (const k of ['id', 'a', 'd', 'v', 'q']) if (el.dataset[k] !== undefined) parts.push(`[data-${k}="${CSS.escape(el.dataset[k])}"]`);
      return parts.join('');
    }
    return null;
  };

  function render() {
    closeGuide();
    const v = $('#view'), active = document.activeElement;
    if (active && v.contains(active)) pendingFocus = focusKey(active);
    else if (active && active !== document.body) pendingFocus = null;
    traceObserver?.disconnect(); traceObserver = null;
    if (isMedicine(S.route)) { v.innerHTML = medicinePage(S.route); syncMedicineRows(); }
    else if (S.route.startsWith('preuve-')) v.innerHTML = proofPage(proofFor(S.route));
    else if (S.route.startsWith('actif-')) v.innerHTML = viewActif(S.route.slice(6));
    else v.innerHTML = { plateforme: viewPlateforme, veille: viewVeille, copilote: viewCopilote, academie: viewAcademie, radar: viewRadar, gouvernance: viewGouvernance }[S.route]();
    if (S.route.startsWith('actif-')) drawTrace();
    if(!document.querySelector('[data-guide]'))$('.topbar-right').insertAdjacentHTML('afterbegin',guideButton);
    // Never include a visitor’s search, question or arbitrary URL fragment in the subject.
    const demoTopic = isMedicine(S.route) ? 'Veille médicament' : ROUTE_TITLE[S.route] || 'Veille scientifique';
    for (const anchor of document.querySelectorAll('[data-demo-contact]')) {
      anchor.href = 'mailto:contact@evidaxo.com?subject=' + encodeURIComponent('Démo Evidaxo · ' + demoTopic);
    }
    dashboardGuide(S.route);
    if (pendingFocus) {
      const el = v.querySelector(pendingFocus);
      if (!el) pendingFocus = null;
      else if (!el.disabled) { pendingFocus = null; el.focus({ preventScroll: true }); }
    }
  }

  // ------------------------------------------------------------ veille
  function feedPubs() {
    const M = S.M, f = S.feed.f;
    let P = Object.values(M.A).flatMap(a => a.pubs).filter(p => (p.date || '') >= M.snap.start12);
    if (S.feed.a) P = P.filter(p => p.active === S.feed.a);
    if (f === 'syn') P = P.filter(p => p.d.mat === 3);
    if (f === 'ecr') P = P.filter(p => p.d.key === 'ecr' || p.d.key === 'ec');
    if (f === 'sec') P = P.filter(p => p.f.safety);
    if (f === 'inn') P = P.filter(p => p.f.innov);
    if (f === 'edit') P = P.filter(p => p.f.retract || p.f.correction);
    return distinct(P).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  }

  // ------------------------------------------------------------ plateforme
  // The navigation reflects what can be tested here. Connected features keep their own access checks.
  const PILLARS = [
    ['veille-scientifique','veille','Veille scientifique','Disponible','Filtrez les publications et les essais, puis exportez une sélection.','#pharma','Trier les références'],
    ['copilote','copilote','Copilote','Bêta','Posez une question sur le corpus nutrition et vérifiez les citations.','#copilote','Poser une question'],
    ['academie','academie','Académie','Bêta','Testez un quiz et retrouvez le motif de chaque correction.','#academie','Faire un quiz'],
    ['radar-et-impacts','radar','Radar et impacts','Bêta','Repérez les signaux à qualifier dans les dossiers nutrition.','#radar','Examiner les signaux'],
    ['bibliotheque','bibliotheque','Bibliothèque','Expérimental','Examinez les versions d’une fiche technique fictive.','/espace/?demo=ingredients&etape=3','Voir le dossier'],
    ['revue-scientifique','revue','Revue scientifique','Bêta','Formulez un avis simulé sur le protocole ROXI-APEX.','/espace/?demo=pharma&etape=5','Préparer un avis'],
    ['veille-innovation','innovation','Veille innovation','À venir','Découvrez le cas R&D envisagé. Aucun flux de brevets actif.',null,null],
    ['gouvernance','gouvernance','Gouvernance','Bêta','Comparez les profils simulés et les événements de la démo.','#gouvernance','Voir les droits']
  ];
  function viewPlateforme() {
    return `
    <div class="head"><div><h1>Les modules</h1><p>Choisissez une action à tester. Les références sont publiques et les dossiers sont fictifs.</p></div></div>
    <div class="pillars">
      ${PILLARS.map(([slug,art,name,status,lead,url,action]) => `<section class="card pad pillar">
        <div class="pillar-h"><img src="/assets/produit/pictos/${art}.svg" width="56" height="56" alt=""><span class="tag ${url?'ok':'line'}">${status}</span><h2>${name}</h2></div>
        <p class="soft">${lead}</p>
        <div class="pillar-options">${url?`<a class="pillar-link" href="${esc(url)}">${action} →</a>`:''}
        <a class="more-module" href="/modules/${slug}/">${url?'Détails du module':'Découvrir le projet'} ↗</a></div>
       </section>`).join('')}
    </div>
    <div class="public-info"><a href="/ia/">IA et relecture humaine ↗</a><a href="/securite/">Sécurité et accès ↗</a><a href="/sources/">Sources et limites ↗</a></div>`;
  }

  function runStatus(compact=false) {
    const snap = S.M.snap, report = S.run;
    const stale = Date.now() - Date.parse(snap.generatedAt) > 48 * 3600000;
    // The static showcase publishes a dated snapshot: there is no run to check.
    const snapshotOnly = !!document.querySelector('meta[name="pe-showcase"]');
    const failed = !snapshotOnly && report?.state === 'error';
    const mismatch = !snapshotOnly && (!report || report.finished !== snap.generatedAt);
    const label = failed ? 'Collecte interrompue' : stale ? 'Données de plus de 48 h' : mismatch ? 'Collecte à vérifier' : snapshotOnly ? 'Sélection de démonstration datée' : 'Dernière collecte';
    const date = new Date(snap.generatedAt).toLocaleString('fr-FR', {dateStyle:'short', timeStyle:'short'});
    return `<aside class="run ${failed || stale || mismatch ? 'attention' : ''}" role="status">${icon('activity',18)}
      <div><strong>${label}</strong> · ${failed ? 'Dernier lot conservé du ' : ''}${esc(date)}
      ${snap.run && !compact ? ` · ${nf(snap.run.stored)} références en détail · ${nf(snap.run.added)} ajouts au lot` : ''}</div>
      <a href="#gouvernance">Sources et limites</a></aside>`;
  }

  function evidenceDocs(item) {
    const products = S.M.productsOf(item.active);
    return visibleDocs(S.M, S.saved.role).filter(d =>
      d.actives?.includes(item.active) || products.some(p => d.products?.includes(p.id)));
  }

  const decisionLabels = {pending:'À examiner', pertinent:'Pertinent', propose:'Révision proposée', approuve:'Révision approuvée', ecarte:'Écarté'};
  const decision = item => S.saved.reviews[item.id]?.state || 'pending';
  function worklist() {
    const signals = S.M.signals.filter(x => x.auto);
    const open = signals.filter(x => decision(x) === 'pending');
    const pending = signals.filter(x => ['pertinent','propose'].includes(decision(x)));
    const docs = new Map();
    for (const item of [...pending,...open]) {
      for (const doc of evidenceDocs(item)) {
        if (!docs.has(doc.id)) docs.set(doc.id, [item, doc.title, doc.kind+' · version '+doc.version]);
      }
    }
    const selected = S.queue || 'studies';
    const studies = [...new Map(open.filter(x => x.pub).map(x => [x.sourceId,x])).values()];
    const tabs = [['studies','Études',studies.length],['documents','Documents',docs.size],['decisions','Décisions',pending.length]];
    const start = open.filter(x=>x.pub).find(x => x.products.length && evidenceDocs(x).length && x.pub.f.correction) || studies[0];
    const rows = selected === 'documents' ? [...docs.values()] : (selected === 'decisions' ? pending : studies).map(x => [x,x.title,selected === 'decisions' ? decisionLabels[decision(x)] : x.pub.f.correction || x.pub.f.retract ? 'Avis éditorial' : x.pub.d.label]);
    return `<section class="card inbox" aria-label="Revue du portefeuille">
      ${start && !S.saved.started ? `<div class="first-case"><div><strong>Votre première revue</strong><p>${start.pub.f.correction?'Un avis éditorial est à vérifier. ':''}Consultez la source et les fiches liées, puis décidez.</p></div><a class="btn primary" href="${proofUrl(start)}">Commencer · ${esc(S.M.A[start.active].label)} →</a></div>` : ''}
      <div class="inbox-body"><h2>À traiter</h2><div class="queue-tabs" role="group" aria-label="File de travail">${tabs.map(([id,name,n])=>`<button type="button" data-act="queue" data-v="${id}" aria-pressed="${selected===id}">${name} <b>${nf(n)}</b></button>`).join('')}</div>
      <p class="soft" aria-live="polite">${selected==='documents'?'Liens possibles par actif ou produit. Vérifiez chaque impact.':selected==='decisions'?'Signaux pertinents ou en attente d’approbation.':'Ouvrez une référence pour voir les produits concernés.'}</p>
      ${rows.slice(0,S.queueLimit || 3).map(([x,title,kind])=>`<a class="proof-row" href="${proofUrl(x)}"><span><strong>${esc(S.M.A[x.active].label)}</strong><small>${esc(x.products.join(', ') || 'Veille seule')}</small></span><span><span class="proof-title">${esc(title)}</span><small>${esc(kind)} · ${esc(x.sourceId)}</small></span><b>Ouvrir →</b></a>`).join('') || '<p>Aucun élément en attente dans cette file.</p>'}
      ${rows.length>(S.queueLimit||3)?'<button class="btn sm" data-act="more-proof" type="button">Afficher la suite</button>':''}</div></section>`;
  }

  function proofPage(item) {
    if (!item) return '<a href="#veille">Source modifiée. Revenir à la veille</a>';
    const docs = evidenceDocs(item), products = S.M.productsOf(item.active);
    const history = S.saved.audit.filter(a => a.signal === item.id);
    const state = decision(item);
    if (state === 'pertinent' || state === 'propose') S.queue = 'decisions';
    const actions = signalItem(item,true);
    return `<div class="proof-page">
      <a href="#veille">← Retour à la veille</a>
      <div class="head"><div><h1>${esc(S.M.A[item.active].label)}</h1><p>Fiche de preuve · ${publicDemo ? 'Décisions effacées au rechargement.' : 'Décisions enregistrées dans ce navigateur.'}</p></div><button class="btn" type="button" data-act="print">Imprimer</button></div>
      <div class="proof-layout"><div>
      <section class="card pad"><h2>1. Vérifier la source</h2>
      <p class="proof-note"><strong>${item.pub?.f.correction || item.pub?.f.retract ? 'Avis éditorial' : 'Motif du signal'}</strong><br>${esc(item.why)}</p>
      <h3>${esc(item.title)}</h3>
      <p class="proof-meta">${esc(item.pub?.journal || item.src)} · ${fmtDate(item.date)}</p>
      <p><strong>Niveau de preuve</strong> · ${esc(item.pub?.f.correction || item.pub?.f.retract ? 'Non applicable à cet avis' : item.pub?.d.label || 'Registre d’essai')}</p>
      ${ext(item.pub?.url || item.url,'Ouvrir la source · '+item.sourceId,'btn')}
      ${(item.pub?.notices||[]).filter(n=>/^\d+$/.test(n.pmid)).map(n=>ext('https://pubmed.ncbi.nlm.nih.gov/'+n.pmid+'/','Avis lié · PMID '+n.pmid)).join(' ')}</section>
      <section class="card pad"><h2>2. Examiner les supports liés</h2><p>${products.map(p=>esc(p.code+' · '+p.name)).join('<br>') || 'Aucun produit associé.'}</p>
      ${docs.map(d=>`<p class="proof-doc">${esc(d.title)}<small>${esc(d.kind)} · version ${esc(d.version)}</small></p>`).join('') || '<p>Aucun document associé visible pour ce profil.</p>'}
      <a href="#actif-${esc(item.active)}">Voir la carte des relations →</a></section></div>
      <div><section class="card pad"><h2>3. Décider de la suite</h2>${state==='pending'?'<p class="tag accent">À examiner</p>':''}
      <p>${state==='pending'?'Cette source mérite-t-elle une revue pour votre portefeuille ?':state==='pertinent'?'Proposez une révision si un support doit évoluer.':'Consultez le détail dans l’historique.'}</p>
      <div class="actions">${actions}</div></section>
      <section class="card pad"><h2>Historique de la fiche</h2>${history.map(a=>`<p class="proof-doc"><strong>${esc(a.action)}</strong><small>${esc(a.role)} · ${esc(a.label)}</small></p>`).join('') || '<p>Aucune décision enregistrée.</p>'}
      <small>Règle ${esc(item.version)} · Journal local limité aux 200 dernières actions.</small></section></div></div></div>`;
  }

  function viewVeille() {
    const M = S.M, A = Object.values(M.A);
    const months = M.snap.monthly, full = months.filter(m => !m.partial), last = full[full.length - 1], prev = full[full.length - 2];
    const max = Math.max(...months.map(m => m.count)), top = Math.ceil(max / 50) * 50 || 50;
    const mlabel = m => { const [y, mo] = m.month.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'short' }); };
    const mlong = m => { const [y, mo] = m.month.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
    const delta = prev && prev.count ? Math.round((last.count - prev.count) / prev.count * 100) : 0;
    const synth = A.reduce((s, a) => s + (a.synth3y || 0), 0), ongoing = A.reduce((s, a) => s + (a.trials.ongoing || 0), 0);
    const todo = M.signals.filter(s => s.auto && !S.saved.reviews[s.id]).length;
    const ranked = [...A].sort((x, y) => y.count12m - x.count12m), rmax = ranked[0].count12m || 1;
    const P = feedPubs(), shown = P.slice(0, S.feed.limit);
    const chips = [['all', 'Toutes'], ['syn', 'Synthèses'], ['ecr', 'Essais'], ['sec', 'Sécurité'], ['inn', 'Formulation'], ['edit', 'Avis éditoriaux']];
    return `
    <div class="head watch-head"><div><h1>Veille en micronutrition</h1>
      <p>${nf(A.length)} actifs suivis · MEDLINE via Europe PMC et ClinicalTrials.gov${S.live ? ` · complété le ${esc(S.live)}` : ''}</p></div></div>
    ${runStatus(true)}
    ${worklist()}
    <div class="head review-tools"><div class="actions"><a class="btn primary" href="#radar">Ouvrir le radar →</a><a href="#actif-riz-rouge" class="btn">Cas pratique · Levure de riz rouge ${icon('chevron-right')}</a><button class="btn" type="button" data-act="live" ${S.liveBusy ? 'disabled' : ''}>${icon('refresh-cw')}Compléter en direct</button></div></div>
    ${S.liveMsg ? `<p class="inline-msg" role="status">${esc(S.liveMsg)}</p>` : ''}
    <h2 class="watch-volumes">Volume de la veille</h2>
    <div class="stats">
      <div class="card stat"><div class="k">Publications sur 12 mois</div><div class="v">${nf(M.snap.unique12m)}</div><div class="d">Références trouvées depuis le ${fmtDate(M.snap.start12)}</div></div>
      <div class="card stat"><div class="k">Synthèses depuis ${Number(M.snap.end.slice(0, 4)) - 3}</div><div class="v">${nf(synth)}</div><div class="d">Méta-analyses et revues systématiques, somme par actif</div></div>
      <div class="card stat"><div class="k">Essais cliniques en cours</div><div class="v">${nf(ongoing)}</div><div class="d">Recrutement ou actifs, somme par actif</div></div>
      <a class="card stat key" href="#radar" style="text-decoration:none"><div class="k">Signaux à qualifier</div><div class="v">${nf(todo)}</div><div class="d">Préliminaires, en attente d'un relecteur</div></a>
    </div>
    <div class="grid2">
      <section class="card pad">
        <div class="cardhead"><div><h2>Publications par mois</h2><div class="sub">Requête MEDLINE sur l’ensemble du portefeuille</div></div>
          <div class="figline"><span class="v">${nf(last.count)}</span><span class="soft">en ${mlong(last)}, ${delta >= 0 ? '+' : '−'}${Math.abs(delta)} % par rapport à ${mlong(prev)}</span></div></div>
        <div class="chart" role="img" aria-label="Publications par mois, de ${mlong(months[0])} à ${mlong(months[months.length - 1])}">
          ${[1, 0.5].map(f => `<div class="gl" style="bottom:${f * 100}%"><span>${nf(Math.round(top * f))}</span></div>`).join('')}
          ${months.map(m => `<div class="bar ${m === last ? 'hl' : ''} ${m.partial ? 'part' : ''}" title="${esc(mlong(m))} : ${nf(m.count)}${m.partial ? ' (mois en cours)' : ''}">${m === last ? `<b style="bottom:calc(${m.count / top * 100}% + 4px)">${nf(m.count)}</b>` : ''}<i style="height:${m.count / top * 100}%"></i></div>`).join('')}
        </div>
        <div class="axis">${months.map(m => `<span class="${m === last ? 'hl' : ''}">${esc(mlabel(m))}</span>`).join('')}</div>
        <p class="note">Le contour indique un mois incomplet. Les derniers mois sont sous-estimés : MEDLINE indexe les articles avec plusieurs semaines de décalage.</p>
      </section>
      <section class="card pad">
        <div class="cardhead"><div><h2>Actifs les plus publiés</h2><div class="sub">Références MEDLINE sur 12 mois</div></div></div>
        <ul class="rank">${ranked.slice(0, 9).map(a => `<li><a href="#actif-${esc(a.id)}">${esc(a.label)}</a><span class="n">${nf(a.count12m)}</span><span class="track"><i style="width:${a.count12m / rmax * 100}%"></i></span></li>`).join('')}</ul>
        <p class="note"><a href="#radar">Voir les ${nf(A.length)} actifs dans le radar</a></p>
      </section>
    </div>
    <section class="card pad">
      <div class="toolbar"><div><h2>Dernières publications</h2><div class="sub">${nf(P.length)} dans l'instantané pour ce filtre, les plus récentes d'abord. Sélection non exhaustive, filtrage automatique</div></div>
        <div class="chips" role="group" aria-label="Filtrer par type"><button class="btn sm" type="button" data-act="csv" ${P.length ? '' : 'disabled'}>Exporter en CSV</button>${chips.map(([k, l]) => `<button type="button" class="chip" data-act="feed-f" data-v="${k}" aria-pressed="${S.feed.f === k}">${l}</button>`).join('')}
          <label class="sr" for="feed-a">Actif</label><select id="feed-a" data-act="feed-a"><option value="">Tous les actifs</option>${A.map(a => `<option value="${esc(a.id)}" ${S.feed.a === a.id ? 'selected' : ''}>${esc(a.label)}</option>`).join('')}</select></div></div>
      <ul class="feed" id="feed">${shown.map(feedItem).join('') || '<li><span class="muted">Aucune publication pour ce filtre.</span></li>'}</ul>
      ${P.length > shown.length ? `<button class="btn more" type="button" data-act="feed-more">Afficher ${nf(Math.min(20, P.length - shown.length))} de plus</button>` : ''}
      <p class="note">Le type d'étude vient de MEDLINE quand il est indexé, sinon du titre ou du résumé. Le résultat est lu par règles sur le résumé et reste à vérifier.</p>
    </section>`;
  }

  const feedItem = p => `<li>
      <div class="dz">${mark(p.d.mat, p.d.label)}</div>
      ${ext(p.url, p.title, 't')}
      <div class="r">${p.f.retract ? '<span class="tag review">Rétractation · exclue</span>' : p.f.correction ? '<span class="tag watch">Correction · exclue</span>' : resultTag(p.res)}${p.f.safety && eligible(p) ? '<span class="tag review">Sécurité</span>' : ''}</div>
      <div class="m"><a href="#actif-${esc(p.active)}">${esc(S.M.A[p.active].label)}</a><span>${esc(p.journal || '—')}</span><span>PMID ${esc(p.pmid)} · ${eligible(p) ? 'À évaluer' : 'Hors synthèse'}</span><span class="num">${fmtDate(p.date)}</span>${p.n ? `<span class="num">${sizeTxt(p.n)}</span>` : ''}${p.d.by && p.d.by !== 'MEDLINE' ? `<span>type lu dans le ${esc(p.d.by)}</span>` : ''}</div>
    </li>`;

  // ------------------------------------------------------------ radar
  function radarCell(active, dimension, cell, selected) {
    const pressed = selected?.a === active.id && selected.d === dimension;
    const label = STATE_LABEL[cell.state];
    const count = cell.n || '';
    const name = [label, count].filter(Boolean).join(' ');
    return `<td><button type="button" class="cell ${cell.state}" data-act="cell"
        data-a="${esc(active.id)}" data-d="${dimension}" aria-pressed="${Boolean(pressed)}"
        aria-label="${name} · ${esc(active.label)}, ${DIM_LABEL[dimension]}"
        ${cell.hint ? `title="${esc(cell.hint)}"` : ''}>
        <span>${label}</span> <span class="c">${count}</span>
      </button></td>`;
  }

  function viewRadar() {
    const M = S.M, A = Object.values(M.A), R = S.saved.reviews;
    const vis = visibleDocs(M, S.saved.role);
    const revs = M.revisions.filter(r => vis.includes(r.doc));
    const todo = M.signals.filter(s => s.auto && !R[s.id]).length;
    const dec = M.events.filter(e => e.maturity === 4).length;
    const sel = S.radar.cell;
    let L = M.signals;
    if (sel) L = L.filter(s => s.active === sel.a && s.dim === sel.d);
    if (S.radar.st === 'todo') L = L.filter(s => s.auto && !R[s.id]);
    if (S.radar.st === 'done') L = L.filter(s => s.official || R[s.id]);
    const sts = [['todo', 'À qualifier'], ['done', 'Qualifiés et officiels'], ['all', 'Tous']];
    return `
    <div class="head"><div><h1>Radar des actifs</h1>
      <p>Signaux par actif et par dimension. Un signal automatique reste préliminaire tant qu'un relecteur ne l'a pas qualifié ; seule la direction scientifique approuve une révision.</p></div>
      <div class="actions"><span class="tag line">Données publiques</span></div></div>
    <div class="stats">
      <div class="card stat"><div class="k">Actifs surveillés</div><div class="v">${nf(A.length)}</div><div class="d">${nf(M.portfolio.products.length)} produits, ${nf(M.docs.length)} documents internes</div></div>
      <div class="card stat key"><div class="k">Signaux à qualifier</div><div class="v">${nf(todo)}</div><div class="d">Détectés par règles sur 12 mois</div></div>
      <div class="card stat"><div class="k">Règlements suivis</div><div class="v">${nf(dec)}</div><div class="d">Sélection manuelle · EUR-Lex</div></div>
      <div class="card stat"><div class="k">Documents à réviser</div><div class="v">${nf(revs.length)}</div><div class="d">${nf(revs.filter(r => r.prio === 2).length)} antérieurs à un texte officiel</div></div>
    </div>
    <div class="grid2">
      <section class="card pad">
        <div class="cardhead"><div><h2>Carte des signaux</h2><div class="sub">Cliquez une case pour filtrer la file de qualification</div></div>${sel ? `<button class="btn sm ghost" type="button" data-act="cell-clear">${icon('x')}Tout afficher</button>` : ''}</div>
        <div class="matrix-wrap"><table class="matrix"><thead><tr><th>Actif</th>${DIMS.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
        ${A.map(a => `<tr><td class="a"><a href="#actif-${esc(a.id)}">${esc(a.label)}</a><span>${esc(a.family)}</span></td>${DIMS.map(([d]) => radarCell(a, d, M.cells[a.id][d], sel)).join('')}</tr>`).join('')}
        </tbody></table></div>
      </section>
      <section class="card pad">
        <div class="cardhead"><div><h2>Documents à réviser</h2><div class="sub">Calculés depuis les dates de validation</div></div></div>
        <ul class="list">${revs.slice(0, 7).map(r => `<li>${mark(Math.max(...r.reasons.map(x => x.mat)))}<div class="t">${esc(r.doc.title)} ${esc(r.doc.version)}</div><div class="m">${r.reasons.slice(0, 2).map(x => `<span>${esc(x.text)}</span>`).join('')}</div><div class="x">${r.prio === 2 ? '<span class="tag review">Haute</span>' : '<span class="tag">Normale</span>'}</div></li>`).join('')}</ul>
        ${revs.length > 7 ? `<p class="note">${nf(revs.length - 7)} autres documents dans la file.</p>` : ''}
      </section>
    </div>
    <section class="card pad">
      <div class="toolbar"><div><h2>File de qualification</h2><div class="sub">${sel ? `${esc(M.A[sel.a].label)}, ${DIM_LABEL[sel.d]} : ` : ''}${nf(L.length)} ${L.length > 1 ? 'éléments' : 'élément'}</div></div>
        <div class="chips" role="group" aria-label="Statut">${sts.map(([k, l]) => `<button type="button" class="chip" data-act="radar-st" data-v="${k}" aria-pressed="${S.radar.st === k}">${l}</button>`).join('')}</div></div>
      <ul class="list" id="signals">${L.slice(0, 40).map(item => signalItem(item)).join('') || '<li><span></span><span class="muted">Rien dans cette vue.</span></li>'}</ul>
      ${L.length > 40 ? `<p class="note">${nf(L.length - 40)} autres signaux, filtrez par case pour les voir.</p>` : ''}
      <p class="note">Les signaux préliminaires sont calculés sur des publications réelles par des règles simples (termes de sécurité, absence d'effet significatif, nouvelle formulation). Le rétro-test ci-dessous mesure ce qu'elles auraient vu avant les décisions passées.</p>
    </section>
    ${retroCard()}`;
  }

  // Retro-test of the frozen rules against past decisions (scripts/retro_test.mjs, manual review)
  function retroCard() {
    const R = S.retro; if (!R) return '';
    const mo = n => `${nf(n)} mois`;
    const dec = R.decisions.map(d => `<tr><td class="w">${esc(d.kind)}<span class="j">${esc(d.label)} · ${fmtDate(d.date)} · ${nf(d.pubs)} publications</span></td><td class="num">${d.leadMonths !== null ? mo(d.leadMonths) : 'Manqué'}</td><td class="num">${nf(d.relevantSafety)} / ${nf(d.counts.securite)}</td><td class="w">${d.safety.filter(s => s.relevant).slice(0, 1).map(s => `${ext(s.url, s.title)}<span class="j">${fmtDate(s.date)} · ${esc(s.design)}</span>`).join('') || '—'}</td></tr>`).join('');
    const ctl = R.controls.filter(c => !c.error).map(c => `<tr><td>${esc(c.label)}</td><td class="num">${nf(c.pubs)}</td><td class="num">${nf(c.relevantSafety)} / ${nf(c.counts.securite)}</td></tr>`).join('');
    const caught = R.decisions.filter(d => d.leadMonths !== null).length;
    return `<section class="card pad" style="margin-top:12px"><div class="cardhead"><div><h2>Rétro-test historique</h2><div class="sub">${nf(caught)} décisions sur ${nf(R.decisions.length)} précédées d'un signal pertinent · ${nf(R.review.relevant)} signaux pertinents sur ${nf(R.review.signals)} · fenêtre de ${nf(R.months)} mois${R.previous ? ` · ${nf(R.previous.relevant)} sur ${nf(R.previous.signals)} avec les ${esc(R.previous.label)}` : ''}</div></div></div>
      <div class="tbl-wrap" role="region" aria-label="Signaux par décision" tabindex="0"><table class="ev"><thead><tr><th>Décision</th><th>Avance</th><th>Pertinents / sécurité</th><th>Premier signal pertinent</th></tr></thead><tbody>${dec}</tbody></table></div>
      <h3 style="margin:20px 0 8px;font-size:14px;font-weight:500">Actifs témoins, sans décision, 12/2019 à 11/2022</h3>
      <div class="tbl-wrap" role="region" aria-label="Publications par actif" tabindex="0"><table class="ev"><thead><tr><th>Actif</th><th>Publications</th><th>Pertinents / sécurité</th></tr></thead><tbody>${ctl}</tbody></table></div>
      ${R.wide ? `<p class="note">Sur ${nf(R.wide.months)} mois : ${nf(R.wide.relevant)} signaux pertinents sur ${nf(R.wide.signals)}. ${R.wide.decisions.map(d => `${esc(d.label)} : ${d.leadMonths !== null ? `${nf(d.leadMonths)} mois d'avance` : 'manqué'}${d.first ? `, ${ext(d.first.url, d.first.official ? 'avis EFSA' : 'premier signal')} du ${fmtDate(d.first.date)}` : ''}`).join(' ; ')}. L'avis EFSA de 2018 sur les catéchines du thé vert reste manqué : la requête de l'actif ne couvre pas « green tea catechins ».</p>` : ''}
      <p class="note">Relecture manuelle du 20/12/2026. Ces versions antérieures ne mesurent pas la performance des règles actuelles.</p>
    </section>`;
  }

  function signalItem(s, actionsOnly=false) {
    const M = S.M, st = S.saved.reviews[s.id], r = role();
    let x = '';
    if (s.official) x = s.mat === 4 ? '<span class="tag decision">Décision officielle</span>' : '<span class="tag watch">Avis scientifique</span>';
    else if (!st) x = `<button class="btn sm" type="button" data-act="qualify" data-id="${esc(s.id)}" data-v="pertinent">${icon('check')}Pertinent</button><button class="btn sm ghost" type="button" data-act="qualify" data-id="${esc(s.id)}" data-v="ecarte">Écarter</button>`;
    else if (st.state === 'pertinent') x = `<span class="tag accent">Pertinent</span><button class="btn sm" type="button" data-act="qualify" data-id="${esc(s.id)}" data-v="propose">Proposer une révision</button>`;
    else if (st.state === 'ecarte') x = `<span class="tag">Écarté</span><button class="btn sm ghost" type="button" data-act="qualify" data-id="${esc(s.id)}" data-v="">Annuler</button>`;
    else if (st.state === 'propose') x = `<span class="tag watch">Révision proposée</span>${r.approve ? `<button class="btn sm" type="button" data-act="qualify" data-id="${esc(s.id)}" data-v="approuve">Approuver</button>` : `<span class="muted">${icon('lock', 14)} Approbation par la direction scientifique</span>`}`;
    else if (st.state === 'approuve') x = `<span class="tag ok">Approuvée par ${esc(st.by)}</span>`;
    if (actionsOnly) return x;
    const url = s.pub ? s.pub.url : s.url;
    const meta = [M.A[s.active].label, DIM_LABEL[s.dim], s.pub ? (s.pub.journal || 'Europe PMC') : s.src, fmtDate(s.date), s.auto ? 'Signal à examiner' : MAT[s.mat], s.sourceId, s.version, s.products.join(' · ') || 'Veille seule'];
    return `<li>${mark(s.mat)}<div class="t">${ext(url, s.title)}</div>
      <div class="m">${meta.map(m => `<span>${esc(m)}</span>`).join('')}<span>${esc(s.why)}</span></div><div class="x">${s.auto ? `<a class="btn sm" href="${proofUrl(s)}">Fiche de preuve</a>` : ''}${x}</div>
      ${s.ev ? `<div class="q">${esc(s.ev.quote || s.ev.detail)}</div>` : ''}
      ${(s.pub?.notices || []).filter(n => /^\d+$/.test(n.pmid)).map(n => `<div class="q">${ext('https://pubmed.ncbi.nlm.nih.gov/' + n.pmid + '/', 'Référence liée · PMID ' + n.pmid)}</div>`).join('')}</li>`;
  }

  // ------------------------------------------------------------ fiche actif
  function viewActif(id) {
    const M = S.M, a = M.A[id], prods = M.productsOf(id);
    const vis = visibleDocs(M, S.saved.role);
    const related = M.docs.filter(d => (d.actives || []).includes(id) || (d.products || []).some(p => prods.some(x => x.id === p)));
    const docs = related.filter(d => vis.includes(d)), hidden = related.length - docs.length;
    const fiche = docs.find(d => d.kind === 'Fiche actif');
    const cl = claimsFor(M, a.id);
    const evs = M.events.filter(e => e.active === id).sort((a,b) => b.date.localeCompare(a.date)), checks = M.limitChecks.filter(c => c.ev.active === id);
    const pubs = a.pubs.filter(eligible).sort((x, y) => y.d.rank - x.d.rank || (y.date || '').localeCompare(x.date || '')).slice(0, 8);
    const T = a.trials || {};
    // Prefer the reason that concerns the active on screen, then the most severe one
    const flag = d => {
      const r = M.revisions.find(x => x.doc === d); if (!r) return null;
      const best = [...r.reasons].sort((x, y) => (y.active === id) - (x.active === id) || y.prio - x.prio)[0];
      return { cls: best.prio === 2 ? 'flag' : 'watch', text: best.text + (r.reasons.length > 1 ? ` · ${nf(r.reasons.length - 1)} autre${r.reasons.length > 2 ? 's' : ''} motif${r.reasons.length > 2 ? 's' : ''}` : '') };
    };
    const prodDocs = p => docs.filter(d => (d.products || []).includes(p.id));
    const direct = docs.filter(d => !(d.products || []).some(p => prods.some(x => x.id === p)));
    return `
    <div class="head"><div><p class="muted" style="margin:0 0 4px"><a href="#radar">Radar des actifs</a></p><h1>${esc(a.label)}</h1>
      <p>${esc(a.family)} · ${fiche ? `${esc(fiche.title)} ${esc(fiche.version)} · ${statusLabel(fiche.status)} · ${fmtDate(fiche.date)}` : 'Aucune fiche accessible'} · ${nf(a.count12m)} publications sur 12 mois</p></div>
      <div class="actions"><button type="button" class="btn" data-act="print">Imprimer la fiche</button><a class="btn primary" href="#copilote" data-act="ask-about" data-q="Quelles études concernent ${esc(a.label)} ?">${icon('message-square-text')}Interroger le copilote</a></div></div>
    <section class="card pad" style="margin-bottom:12px">
      <div class="cardhead"><div><h2>Trace d'impact</h2><div class="sub">Produits et documents liés à cet actif · scénario fictif</div></div>${hidden ? `<span class="tag line">${icon('lock', 14)}&nbsp;${nf(hidden)} hors de votre périmètre</span>` : ''}</div>
      <div class="trace" id="trace">
        <svg aria-hidden="true"></svg>
        <div class="col"><h4>Actif</h4><div class="node root" data-n="root">${esc(a.label)}<small>${nf(a.count12m)} publications sur 12 mois</small></div></div>
        <div class="col"><h4>Produits</h4>${prods.map(p => `<div class="node" data-n="p-${esc(p.id)}">${esc(p.code)} ${esc(p.name)}<small>${esc(p.composition.find(c => c.active === id).dose)} par portion</small></div>`).join('') || '<div class="node">Aucun produit<small>Actif suivi en veille</small></div>'}</div>
        <div class="col"><h4>Documents</h4>${[...prods.flatMap(prodDocs), ...direct].filter((d, i, arr) => arr.indexOf(d) === i).map(d => { const f = flag(d); return `<div class="node ${f ? f.cls : ''}" data-n="d-${esc(d.id)}" data-from="${esc((d.products || []).filter(p => prods.some(x => x.id === p)).map(p => 'p-' + p).join(' ') || 'root')}">${esc(d.title)} ${esc(d.version)}<small>${f ? esc(f.text) : `${esc(d.kind)}, ${statusLabel(d.status).toLowerCase()} le ${fmtDate(d.date)}`}</small></div>`; }).join('') || '<div class="node">Aucun document visible</div>'}</div>
      </div>
    </section>
    <div class="grid2b" style="margin-bottom:12px">
      <section class="card pad"><div class="cardhead"><div><h2>Allégations à vérifier</h2><div class="sub">${ext(M.claims.url, "Annexe de 2012")} · ${esc(({extracted:'Extrait à évaluer',unverified:'Non vérifié',verified_absent:'Absence dans l’annexe',verified_botanical:'Extrait botanique',withdrawn:'Retirée'})[cl.status])}</div></div></div>
        ${cl.list.length ? claimGroups(cl.list) : `<p class="${cl.status === 'withdrawn' ? 'caveat' : 'soft'}">${esc(cl.note)}</p>`}
        ${id==='creatine'?'<p class="caveat">Extrait non exhaustif. Distinguer les efforts intenses de courte durée et la musculation régulière après 55 ans. Ne pas étendre à la cognition. <a href="https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:02012R0432-20250820">Liste consolidée</a></p>':''}
        <p class="note">Contrôler la version en vigueur et la portion journalière avec les affaires réglementaires.</p>
      </section>
      <section class="card pad"><div class="cardhead"><div><h2>Réglementation et sécurité</h2><div class="sub">Textes et avis sélectionnés manuellement</div></div></div>
        ${evs.length ? `<ul class="list">${evs.map(ev => `<li>${mark(ev.maturity)}<div class="t">${ext(ev.url, ev.kind)}</div><div class="m"><span>${esc(ev.issuer)}</span><span>${fmtDate(ev.date)}</span><span>${esc(ev.ref)}</span></div><div class="q">${esc(ev.quote || ev.detail)}</div></li>`).join('')}</ul>` : '<p class="soft">Aucun texte de restriction ou avis d\'agence suivi pour cet actif : les allégations autorisées figurent ci-dessus, le cas échéant. La nutrivigilance ANSES n\'est pas encore collectée.</p>'}
        ${checks.length ? `<dl class="kv" style="margin-top:12px">${checks.map(c => `<dt>${esc(c.product.code)}</dt><dd>${c.notice ? esc(c.notice) : `${esc(c.dose)} pour une limite de ${nf(c.max)} ${esc(c.unit)} : ${c.ok === null ? 'Unité à vérifier' : c.ok ? '<span class="tag line">Sous le repère</span>' : '<span class="tag review">À examiner</span>'}`}</dd>`).join('')}</dl>` : ''}
      </section>
    </div>
    <div class="grid2b">
      <section class="card pad"><div class="cardhead"><div><h2>Publications à évaluer</h2><div class="sub">Classées par type d'étude puis par date</div></div></div>
        <ul class="list">${pubs.map(p => `<li>${mark(p.d.mat)}<div class="t">${ext(p.url, p.title)}</div><div class="m"><span>${esc(p.d.label)}</span><span>${esc(p.journal || '—')}</span><span>${fmtDate(p.date)}</span>${p.n ? `<span>${sizeTxt(p.n)}</span>` : ''}</div><div class="x">${resultTag(p.res)}</div></li>`).join('') || '<li><span></span><span class="muted">Aucune publication dans l\'instantané.</span></li>'}</ul>
      </section>
      <section class="card pad"><div class="cardhead"><div><h2>Essais cliniques</h2><div class="sub">ClinicalTrials.gov, ${nf(T.total || 0)} essais au total</div></div></div>
        <dl class="kv"><dt>En cours</dt><dd class="num">${nf(T.ongoing || 0)}</dd><dt>Arrêtés ou retirés depuis ${Number(M.snap.end.slice(0, 4)) - 2}</dt><dd class="num">${nf(T.stopped || 0)}</dd></dl>
        <ul class="list" style="margin-top:8px">${(T.ongoingList || []).map(t => `<li>${mark(2)}<div class="t">${ext(`https://clinicaltrials.gov/study/${t.nct}`, t.title)}</div><div class="m"><span class="mono">${esc(t.nct)}</span><span>${esc((t.status || '').replace(/_/g, ' ').toLowerCase())}</span><span>début ${fmtDate(t.start)}</span></div></li>`).join('')}
        ${(T.stoppedList || []).map(t => `<li>${mark(1)}<div class="t">${ext(`https://clinicaltrials.gov/study/${t.nct}`, t.title)}</div><div class="m"><span class="mono">${esc(t.nct)}</span><span>${esc((t.status || '').toLowerCase())}</span><span>${esc(t.why || 'motif non déclaré')}</span></div></li>`).join('')}</ul>
      </section>
    </div>`;
  }

  // Claims sharing the same condition of use are listed under it once
  function claimGroups(cl) {
    const G = new Map();
    cl.forEach(c => { const k = [c.conditions, c.restrictions].filter(Boolean).join(' '); if (!G.has(k)) G.set(k, []); G.get(k).push(c.text); });
    return [...G].map(([cond, texts]) => `<div class="claim-group"><ul class="claims">${texts.map(x => `<li>« ${esc(x)} »</li>`).join('')}</ul><p class="cond">${texts.length > 1 ? `Condition commune aux ${nf(texts.length)} allégations : ` : 'Condition : '}${esc(cond)}</p></div>`).join('');
  }

  function drawTrace() {
    const box = $('#trace'); if (!box) return;
    const svg = box.querySelector('svg');
    const draw = () => {
      if (getComputedStyle(svg).display === 'none') return;
      const B = box.getBoundingClientRect();
      const pos = el => { const r = el.getBoundingClientRect(); return { l: r.left - B.left, r: r.right - B.left, t: r.top - B.top, b: r.bottom - B.top, y: r.top - B.top + r.height / 2 }; };
      const node = k => box.querySelector(`[data-n="${k}"]`);
      const root = node('root'), paths = [];
      const curve = (a, b, hot) => { const mx = (a.r + b.l) / 2; paths.push(`<path class="${hot ? 'hot' : ''}" d="M${a.r},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.l},${b.y}"/>`); };
      const prods = [...box.querySelectorAll('[data-n^="p-"]')].map(pos);
      prods.forEach(p => curve(pos(root), p, false));
      // Documents attached to the active itself go around the product column, not behind it
      const around = (a, b, hot) => {
        const rr = 8, x0 = (a.l + a.r) / 2, gx = (Math.max(...prods.map(p => p.r)) + b.l) / 2;
        let lane = Math.max(a.b, ...prods.map(p => p.b)) + 12, top = false;
        if (lane > B.height - 6) { lane = Math.min(a.t, ...prods.map(p => p.t)) - 12; top = true; }
        const y0 = top ? a.t : a.b, s1 = top ? -1 : 1, s2 = b.y < lane ? -1 : 1;
        const tail = Math.abs(b.y - lane) < 2 * rr ? `H${gx} V${b.y} H${b.l}` : `H${gx - rr} Q${gx},${lane} ${gx},${lane + s2 * rr} V${b.y - s2 * rr} Q${gx},${b.y} ${gx + rr},${b.y} H${b.l}`;
        paths.push(`<path class="${hot ? 'hot' : ''}" d="M${x0},${y0} V${lane - s1 * rr} Q${x0},${lane} ${x0 + rr},${lane} ${tail}"/>`);
      };
      box.querySelectorAll('[data-n^="d-"]').forEach(d => {
        const hot = d.classList.contains('flag');
        (d.dataset.from || 'root').split(' ').forEach(k => { const f = node(k); if (!f) return; if (k === 'root' && prods.length) around(pos(f), pos(d), hot); else curve(pos(f), pos(d), hot); });
      });
      svg.setAttribute('viewBox', `0 0 ${B.width} ${B.height}`);
      svg.innerHTML = paths.join('');
    };
    draw();
    traceObserver = new ResizeObserver(draw);
    traceObserver.observe(box);
  }

  // ------------------------------------------------------------ copilote
  const SUGG = [
    ['reg', 'Quelles allégations pour CAR-30 ?'],
    ['dirsci', 'Quelles nouvelles publications pourraient remettre en question notre portefeuille ?'],
    ['marketing', 'Quelles allégations pouvons-nous utiliser pour SOM-30 ?'],
    ['reg', 'Quelles évolutions réglementaires concernent nos ingrédients ?'],
    ['qualite', 'Quels dossiers scientifiques nécessitent une révision ?'],
    ['rd', 'Quelles molécules présentent des résultats prometteurs dans notre domaine de recherche ?'],
    ['pharmacien', 'Quelles études concernent la L-théanine ?'],
    ['formation', 'Prépare-moi un entraînement sur les dernières études concernant les acides aminés.'],
    ['dg', 'Quels sont les principaux risques et opportunités scientifiques du trimestre ?'],
    ['rd', 'La taurine améliore-t-elle le sommeil ?'],
    ['marketing', 'Quelles affirmations disposent de références scientifiques internes validées ?'],
  ];

  function viewCopilote() {
    const sug = (SUGG.find(s => s[0] === S.saved.role) || SUGG[0])[1];
    if (!S.cop.ans) S.cop.ans = answer(S.cop.q || sug, S.saved.role, S.M);
    if (!S.cop.q) S.cop.q = S.cop.ans.q;
    const mine = SUGG.filter(s => s[0] === S.saved.role), rest = SUGG.filter(s => s[0] !== S.saved.role);
    return `
    <div class="head"><div><h1>Copilote scientifique</h1>
      <p>Posez une question sur un actif et vérifiez les sources citées. ${publicDemo ? 'Historique temporaire, effacé au rechargement. Utilisez des exemples publics ou fictifs.' : 'Historique local, données publiques uniquement.'} <a href="/ia/">Comprendre l’IA et ses limites ↗</a></p></div></div>
    <div class="cop">
      <section class="card pad c-form">
        <form id="askform" autocomplete="off"><h2><label for="q">Votre question</label></h2>
          <div class="quick-queries" role="group" aria-label="Préremplir la question">
            <button type="button" data-act="fill" data-q="Quelles études concernent la créatine ?">Créatine</button>
            <button type="button" data-act="fill" data-q="La taurine améliore-t-elle le sommeil ?">Sommeil</button>
            <button type="button" data-act="fill" data-q="Quelles allégations pour CAR-30 ?">Allégations</button>
          </div>
          <textarea id="q" spellcheck="false" class="input" required rows="3" maxlength="400">${esc(S.cop.q)}</textarea>
          <label class="online"><input type="checkbox" id="web" ${S.cop.web ? 'checked' : ''}> Inclure Europe PMC en direct</label>
          ${publicDemo ? '<p class="note">En direct, Europe PMC reçoit votre adresse IP et les mots-clés du catalogue retenus pour la recherche. <a href="/confidentialite/#demo">Détails</a></p>' : ''}
          <div class="row"><span class="tag">${icon('user-round', 14)}&nbsp;${esc(role().label)}</span><button class="btn primary" id="ask-submit" type="submit" ${S.cop.busy ? 'disabled' : ''}>${icon('arrow-up')}Interroger</button></div>
        </form>
      </section>
      <div id="answer" class="c-ans" tabindex="-1" role="region" aria-label="Réponse du copilote">${S.cop.busy ? '<div class="card ans"><p class="soft">Recherche dans les sources</p></div>' : renderAnswer(S.cop.ans)}</div>
      <section class="card pad c-sugg"><h2>Questions types</h2><div class="sub" style="margin-bottom:8px">Choisissez une question pour commencer</div>
        <ul class="sugg">${[...mine, ...rest].map(([r, q]) => `<li><button type="button" data-act="sugg" data-q="${esc(q)}"><span class="p">${esc(S.M.roles[r].label)}</span><span class="s">${esc(q)}</span></button></li>`).join('')}</ul>
      </section>
      ${S.saved.history.length ? `<section class="card pad c-hist"><h2>Historique</h2><ul class="hist" style="margin-top:8px">${S.saved.history.slice(0, 6).map(h => `<li><button type="button" data-act="sugg" data-q="${esc(h.q)}">${esc(h.q)}</button></li>`).join('')}</ul></section>` : ''}
    </div>`;
  }

  function renderAnswer(A) {
    const M = S.M;
    const ext1 = A.rows.length + A.items.filter(i => i.url).length;
    const scope = A.live === 'ok' ? 'Instantané et recherche en direct Europe PMC' : A.live === 'fail' ? `Instantané du ${fmtDate(M.snap.end)} (connexion directe indisponible ici)` : `Instantané du ${fmtDate(M.snap.end)}`;
    const split = A.split ? `<div class="split">
        <div><h3>Ce que disent les sources</h3><ul>${A.split.sources.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
        <div class="write"><h3>Allégations à vérifier</h3><ul>${A.split.write.map(w => w.none !== undefined && w.none ? `<li><strong>${esc(w.head)}</strong> : ${esc(w.none)}</li>` : `<li><strong>${esc(w.head)}</strong>${w.check ? `<span class="cond">${esc(w.check)}</span>` : ''}${(w.claims || []).map(c => `<span class="cond">« ${esc(c)} »</span>`).join('')}${w.more ? `<span class="cond">et ${nf(w.more)} autres</span>` : ''}</li>`).join('')}</ul></div>
      </div>` : '';
    const items = A.items.length ? `<section class="sec"><h3>Éléments à examiner <span class="muted">${nf(A.items.length)}</span></h3><ul class="list">${A.items.map(i => `<li>${mark(i.mat)}<div class="t">${i.href ? `<a href="${esc(i.href)}">${esc(i.title)}</a>` : ext(i.url, i.title)}</div><div class="m">${(i.meta || []).map(m => `<span>${esc(m)}</span>`).join('')}</div>${i.detail ? `<div class="q">${esc(i.detail)}</div>` : ''}</li>`).join('')}</ul></section>` : '';
    const rows = A.rows.length ? `<section class="sec"><h3>Sources <span class="muted">${nf(A.rows.length)} affichées</span></h3><div class="tbl-wrap" role="region" aria-label="Niveaux de preuve des publications" tabindex="0"><table class="ev"><thead><tr><th>Niveau</th><th>Publication</th><th>Date</th><th>Type</th><th>Effectif</th><th>Résultat</th></tr></thead><tbody>
        ${A.rows.map(r => `<tr><td>${mark(r.mat)}</td><td class="w">${ext(r.url, r.title)}<span class="j">${esc(r.journal || '—')} · PMID ${esc(r.pmid)} · ${esc(M.A[r.active]?.label || '')}</span></td><td class="num">${fmtDate(r.date)}</td><td>${esc(r.design)}${r.by && r.by !== 'MEDLINE' ? `<span class="j">lu dans le ${esc(r.by)}</span>` : ''}</td><td class="num">${esc(sizeTxt(r.n) || '—')}</td><td>${esc(RESULT_LABEL[r.result])}</td></tr>`).join('')}
      </tbody></table></div></section>` : '';
    const bl = (t, arr) => arr.length ? `<section class="sec"><h3>${t}</h3><ul class="bul">${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : '';
    const val = A.validation.docs.length || A.validation.excluded ? `<section class="sec"><h3>Statut de validation interne</h3><ul class="bul">${A.validation.docs.map(d => `<li>${esc(d.title)} ${esc(d.version)} : ${statusLabel(d.status).toLowerCase()} le ${fmtDate(d.date)}</li>`).join('')}${A.validation.excluded ? `<li>${icon('lock', 14)} ${nf(A.validation.excluded)} ${A.validation.excluded > 1 ? 'documents hors' : 'document hors'} de votre périmètre d'accès, non consulté${A.validation.excluded > 1 ? 's' : ''}</li>` : ''}</ul></section>` : '';
    const act = { review: `<button class="btn" type="button" data-act="propose">Proposer une révision</button>`, training: `<a class="btn" href="#academie">${icon('graduation-cap')}Ouvrir le quiz</a>`, radar: `<a class="btn" href="#radar">${icon('radar')}Ouvrir le radar</a>`, academy: `<a class="btn primary" href="#academie">${icon('graduation-cap')}Ouvrir l'entraînement</a>` };
    return `<article class="card ans enter" aria-live="polite">
      <h2>${esc(A.q)}</h2>
      <div class="meta"><span>Profil : ${esc(A.role)}</span><span>${esc(scope)}</span><span>${ext1 ? `${nf(ext1)} sources externes citées` : A.intent === 'claims' ? 'Annexe historique de 2012' : 'Sources internes uniquement'}</span></div>
      <p class="lead ${A.insufficient ? 'insuf' : ''}">${esc(A.lead)}</p>
      ${A.paras.map(p => `<p class="para">${esc(p)}</p>`).join('')}
      ${A.split ? `<p class="note">Lecture automatique à évaluer · ${ext(M.claims.url, 'Texte historique de 2012')} · aucune validation du produit.</p>` : ''}
      ${split}${items}${rows}
      ${bl('Contradictions', A.contradictions)}${bl('Limites', A.limits)}${val}
      ${S.cop.msg && S.route === 'copilote' ? `<p class="inline-msg" role="status" style="margin-top:16px">${esc(S.cop.msg)}</p>` : ''}
      <div class="ansfoot"><p class="note">Réponse extractive du prototype, sans modèle de langage : chaque phrase est calculée à partir des éléments listés.</p>
        <div class="chips">${A.actions.map(a => act[a]).join('')}<button class="btn ghost" type="button" data-act="copy">${icon('copy')}Copier</button></div></div>
    </article>`;
  }

  const answerText = A => [`# ${A.q}`, `Profil : ${A.role}`, '', 'Lecture automatique à évaluer · ' + RULE_VERSION + ' · ' + fmtDate(S.M.snap.end), A.lead, ...A.paras, '',
    ...(A.split ? ['## Ce que disent les sources', ...A.split.sources.map(s => `- ${s}`), '', '## Allégations à vérifier', ...A.split.write.map(w => `- ${w.head} : ${w.none || [w.check, ...(w.claims || [])].filter(Boolean).join(' · ')}`), ''] : []),
    ...(A.items.length ? ['## Éléments', ...A.items.map(i => `- ${i.title}${i.url ? ` (${i.url})` : ''}${i.detail ? ` : ${i.detail}` : ''}`), ''] : []),
    ...(A.rows.length ? ['## Sources', ...A.rows.map(r => `- ${r.title}, ${r.journal || ''}, ${fmtDate(r.date)}, ${r.design}, ${RESULT_LABEL[r.result]}${r.url ? ` (${r.url})` : ''}`), ''] : []),
    ...(A.contradictions.length ? ['## Contradictions', ...A.contradictions.map(x => `- ${x}`), ''] : []),
    ...(A.limits.length ? ['## Limites', ...A.limits.map(x => `- ${x}`)] : [])].join('\n');

  const txt = s => { const d = new DOMParser(); const once = d.parseFromString(String(s || ''), 'text/html').documentElement.textContent || ''; return (d.parseFromString(once, 'text/html').documentElement.textContent || '').replace(/\s+/g, ' ').trim(); };
  const trimAbs = t => t.length <= 1660 ? t : `${t.slice(0, 1100).replace(/\s\S*$/, '')} […] ${t.slice(-520).replace(/^\S*\s/, '')}`;
  const livePub = r => ({ id: r.pmid || r.id, pmid: r.pmid, doi: r.doi, title: txt(r.title), journal: r.journalInfo?.journal?.isoabbreviation || r.journalInfo?.journal?.title, date: r.firstPublicationDate, types: r.pubTypeList?.pubType || [], notices: (r.commentCorrectionList?.commentCorrection || []).map(x => ({type:x.type, pmid:x.id})), revised:r.dateOfRevision, authors: txt(r.authorString).slice(0, 90), abstract: trimAbs(txt(r.abstractText)), cited: r.citedByCount || 0 });

  async function epmc(query, size) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const u = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${new URLSearchParams({ query, format: 'json', pageSize: size, resultType: 'core', sort: 'P_PDATE_D desc' })}`;
      const r = await fetch(u, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error(String(r.status));
      return (await r.json()).resultList.result.map(livePub).filter(p => p.title && /^\d+$/.test(p.pmid) && /^\d{4}-\d{2}-\d{2}$/.test(p.date));
    } finally { clearTimeout(timer); }
  }

  async function ask(q) {
    q = q.trim(); if (!q) return;
    const seq = ++askSeq;
    S.cop.q = q; S.cop.msg = ''; S.cop.busy = true;
    if (S.route !== 'copilote') { location.hash = 'copilote'; } else render();
    const ctx = detect(q, S.M), extra = {};
    if (S.cop.web && ctx.intent === 'knowledge' && ctx.actives.length && ctx.actives.length <= 3) {
      try {
        const topicQ = ctx.topics.map(t => TOPICS[t].q).join(' OR ');
        const lists = await Promise.all(ctx.actives.map(id => epmc(`${S.M.A[id].epmc} AND SRC:MED AND ${HUMAN}${topicQ ? ` AND (${topicQ})` : ''} AND FIRST_PDATE:[${S.M.snap.start12} TO ${now().iso.slice(0,10)}] ${ANIMAL}`, 15)
          .then(L => L.filter(p => !offScope(p.title)).map(p => ({ ...p, active: id })))));
        if (seq !== askSeq) return;
        extra.livePubs = lists.flat().map(p => analyze(p));
        extra.live = 'ok';
      } catch { if (seq !== askSeq) return; extra.live = 'fail'; }
    }
    if (seq !== askSeq) return;
    S.cop.ans = answer(q, S.saved.role, S.M, extra);
    S.cop.busy = false;
    const A = S.cop.ans;
    S.saved.history = [{ q, at: now().iso }, ...S.saved.history.filter(h => h.q !== q)].slice(0, 12);
    log('Question au copilote', `${q} · ${A.rows.length + A.items.length} éléments cités · ${A.validation.excluded} document(s) exclu(s) par les droits`);
    if (S.route === 'copilote') {
      render();
      const result = document.getElementById('answer');
      result.focus({preventScroll:true});
      const top = result.getBoundingClientRect().top;
      if (top > innerHeight / 2 || top < 0) result.scrollIntoView({block:'start'});
    }
  }

  // ------------------------------------------------------------ académie
  function viewAcademie() {
    const Q = S.quiz, st = S.saved.quiz, i = Math.min(st.i, Q.length), done = i >= Q.length;
    const score = Object.entries(st.picks).filter(([k, v]) => Q[k] && Q[k].a === v).length;
    const aa = Object.values(S.M.A).filter(a => norm(a.family).includes('acide amine'));
    const reads = aa.flatMap(a => a.pubs.filter(p => p.d.mat === 3)).sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 4);
    let main;
    if (done) {
      const miss = Q.map((q, k) => ({ q, k })).filter(({ q, k }) => st.picks[k] !== q.a);
      main = `<section class="card quiz enter"><p class="muted">Parcours terminé</p><h2 tabindex="-1">${nf(score)} bonnes réponses sur ${nf(Q.length)}</h2>
        <div class="progress"><i style="transform:scaleX(${score / Q.length})"></i></div>
        ${miss.length ? `<h3 style="font-size:15px;font-weight:500;margin-bottom:8px">À revoir</h3><ul class="bul">${miss.map(({ q }) => `<li>${esc(q.q)}</li>`).join('')}</ul>` : '<p class="soft">Aucune erreur. Le parcours suivant est en préparation.</p>'}
        <div class="qnav"><span></span><button class="btn primary" type="button" data-act="quiz-reset">Recommencer</button></div></section>`;
    } else {
      const q = Q[i], picked = st.picks[i];
      const opt = (o, k) => { const cls = picked === undefined ? '' : k === q.a ? 'right' : k === picked ? 'wrong' : ''; return `<button type="button" class="opt ${cls}" data-act="quiz-pick" data-v="${k}" ${picked !== undefined ? 'disabled' : ''}><span class="l">${'ABC'[k]}</span><span>${esc(o)}</span></button>`; };
      main = `<section class="card quiz enter">
        <div class="row" style="display:flex;justify-content:space-between;gap:8px"><span class="muted">Question ${nf(i + 1)} sur ${nf(Q.length)}</span>${mark(q.mat, MAT[q.mat])}</div>
        <div class="progress"><i style="transform:scaleX(${i / Q.length})"></i></div>
        <h2 tabindex="-1">${esc(q.q)}</h2>
        <div class="opts">${q.o.map(opt).join('')}</div>
        ${picked !== undefined ? `<div class="why" role="status"><strong>${picked === q.a ? 'Bonne réponse' : 'Ce n\'est pas la bonne réponse'}</strong><span>${esc(q.why)}</span>${q.src[0] ? `<span class="src">${icon('book-open', 14)}${q.src[1] ? ext(q.src[1], q.src[0]) : esc(q.src[0])}</span>` : ''}</div>` : ''}
        <div class="qnav"><button class="btn ghost" type="button" data-act="quiz-prev" ${i === 0 ? 'disabled' : ''}>Précédente</button><button class="btn primary" type="button" data-act="quiz-next" ${picked === undefined ? 'disabled' : ''}>${i === Q.length - 1 ? 'Voir le résultat' : 'Question suivante'}</button></div>
      </section>`;
    }
    return `
    <div class="head"><div><h1>Académie scientifique</h1><p>Quiz de démonstration. Chaque correction indique sa référence ou la règle de lecture utilisée.</p></div></div>
    <div class="acad">
      ${main}
      <div class="stack">
        <section class="card pad"><h2>Parcours</h2><ul class="paths" style="margin-top:8px">
          <li class="on"><span class="p1">Acides aminés : preuves et allégations</span><span class="p2">${nf(Q.length)} questions · ${nf(Object.keys(st.picks).length)} répondues</span></li>
          <li><span class="p1">Lire un essai randomisé</span><span class="p2">En projet</span></li>
          <li><span class="p1">Vigilance et signalement</span><span class="p2">En projet</span></li></ul></section>
        <section class="card pad"><h2>Lectures de la veille</h2><div class="sub" style="margin-bottom:4px">Synthèses récentes sur les acides aminés</div>
          <ul class="list">${reads.map(p => `<li>${mark(p.d.mat)}<div class="t">${ext(p.url, p.title)}</div><div class="m"><span>${esc(S.M.A[p.active].label)}</span><span>${fmtDate(p.date)}</span></div></li>`).join('') || '<li><span></span><span class="muted">Aucune synthèse récente.</span></li>'}</ul></section>
      </div>
    </div>`;
  }

  // ------------------------------------------------------------ gouvernance
  const COMMIT = [
    ['Hébergement européen', 'Environnement de démonstration sans engagement d’hébergement', 'Non'],
    ['Cloisonnement entre laboratoires', 'Un seul espace de démonstration', 'Non'],
    ['Habilitations par rôle', '8 profils simulés, filtrage des documents et de l\'approbation', 'Non'],
    ['Traçabilité', publicDemo ? 'Journal temporaire, effacé au rechargement' : 'Journal des questions et décisions, stocké dans ce navigateur', 'Non'],
    ['Non-entraînement des modèles', 'Aucun modèle de langage utilisé', 'Sans objet'],
    ['Tiers et traceurs', 'Polices et scripts auto-hébergés, aucun traceur', 'Non'],
    ['SOC 2, ISO 27001, ISO 42001', 'Aucun contrôle audité', 'Non'],
  ];
  const SRC_STATE = { connecte: 'Connecté', verifie: 'Relu manuellement', bloque: 'Bloqué', absent: 'Non connecté', demo: 'Simulé' };

  function viewGouvernance() {
    const M = S.M;
    return `
    <div class="head"><div><h1>Gouvernance</h1><p>Comparez les droits des profils simulés et les sources de la démo. Les autorisations du laboratoire sont contrôlées dans l’espace connecté.</p></div></div>
    <section class="card pad" style="margin-bottom:12px"><h2>Veille médicament</h2>
      <p class="soft">Pour chaque molécule, Europe PMC fournit jusqu’à 12 notices sur 12 mois. ClinicalTrials.gov fournit jusqu’à six essais récemment mis à jour. La sélection est partielle. Les liens vers trois dossiers EMA sont choisis manuellement.</p>
      <p class="note">La démo affiche uniquement les dossiers publics. Les suivis de votre laboratoire se consultent dans le portefeuille après connexion. Les marques de lecture de la démo restent ${publicDemo ? 'en mémoire jusqu’au rechargement' : 'dans ce navigateur'}. Les nouvelles recherches sont limitées aux noms publics anglais d’un mot reconnus par RxNorm, avec au moins une notice et un essai.</p>
      <p class="note">Ce produit utilise les données publiques de la National Library of Medicine (NIH, États-Unis), qui n’assume aucune responsabilité et ne recommande pas ce produit. <a href="https://lhncbc.nlm.nih.gov/RxNav/TermsofService.html" target="_blank" rel="noopener">Conditions RxNorm</a></p>
    </section>
    ${runStatus()}
    <section class="card pad" style="margin-bottom:12px"><h2>Couverture de la veille en micronutrition</h2>
      <p class="soft">Moteur ${RULE_VERSION} · dernier renouvellement complet le ${fmtDate(M.snap.fullDate)}. Les compteurs couvrent les requêtes. Les synthèses utilisent une sélection de notices, sans reproduction des résumés.</p>
      <p class="note">Les résultats de la veille sont des pistes à évaluer. Les validations de révision sont simulées dans ce navigateur et ne publient aucun texte. Les allégations de ${Object.keys(M.A).filter(id => claimsFor(M,id).unverified).length} actifs restent à vérifier.</p></section>
    <div class="grid2b gov" style="margin-bottom:12px">
      <section class="card pad" id="connecteurs"><div class="cardhead"><div><h2>Connecteurs &amp; sources</h2><div class="sub">Sélection publique au ${fmtDate(M.snap.end)}</div></div></div>
        <ul class="list">${M.portfolio.sources.map(s => `<li><span class="dot ${esc(s.state)}" aria-hidden="true"></span><div class="t">${esc(s.name)}</div><div class="m"><span>${esc(s.use)}</span><span>${esc(s.access)}</span></div><div class="x"><span class="tag ${s.state === 'bloque' ? 'review' : s.state === 'connecte' ? 'ok' : ''}">${SRC_STATE[s.state]}</span></div><div class="q">${esc(s.note)}</div></li>`).join('')}</ul>
      </section>
      <section class="card pad"><div class="cardhead"><div><h2>Engagements</h2><div class="sub">Distinguer ce qui est conçu, en place et attesté</div></div></div>
        <div class="tbl-wrap" role="region" aria-label="Exigences et garanties du prototype" tabindex="0"><table class="ev"><thead><tr><th>Exigence</th><th>Dans ce prototype</th><th>Attesté</th></tr></thead><tbody>
        ${COMMIT.map(c => `<tr><td>${esc(c[0])}</td><td class="soft">${esc(c[1])}</td><td>${esc(c[2])}</td></tr>`).join('')}</tbody></table></div>
      </section>
    </div>
    <section class="card pad" style="margin-bottom:12px"><div class="cardhead"><div><h2>Profils et droits</h2><div class="sub">Changez de profil dans la barre latérale pour voir le copilote et le radar se restreindre</div></div></div>
      <div class="tbl-wrap" role="region" aria-label="Accès par profil" tabindex="0"><table class="ev"><thead><tr><th>Profil</th><th>Études internes R&amp;D</th><th>Brouillons</th><th>Approuve les révisions</th></tr></thead><tbody>
      ${M.portfolio.roles.map(r => `<tr><td>${esc(r.label)}${r.id === S.saved.role ? ' <span class="tag accent">actif</span>' : ''}</td><td>${r.access.includes('rd') ? 'Oui' : 'Non'}</td><td>${r.drafts ? 'Oui' : 'Non'}</td><td>${r.approve ? 'Oui' : 'Non'}</td></tr>`).join('')}</tbody></table></div>
    </section>
    <section class="card pad"><div class="toolbar"><div><h2>Journal d'audit</h2><div class="sub">${nf(S.saved.audit.length)} événements dans ce navigateur</div></div>
      <div class="chips"><button class="btn sm" type="button" data-act="copy-audit">${icon('copy')}Copier</button><button class="btn sm ghost" type="button" data-act="clear-audit">Vider</button></div></div>
      ${S.saved.audit.length ? `<div class="tbl-wrap" role="region" aria-label="Historique des actions" tabindex="0"><table class="ev"><thead><tr><th>Date</th><th>Profil</th><th>Action</th><th>Détail</th></tr></thead><tbody>
      ${S.saved.audit.slice(0, 60).map(e => `<tr><td class="num mono">${esc(e.label)}</td><td>${esc(e.role)}</td><td>${esc(e.action)}</td><td class="soft">${esc(e.detail)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="soft">Aucun événement. Posez une question au copilote ou qualifiez un signal dans le radar.</p>'}
    </section>`;
  }

  // ------------------------------------------------------------ live refresh
  // Runs tasks with a concurrency cap and keeps going when one fails
  async function settledPool(items, size, task) {
    const out = new Array(items.length); let next = 0;
    const worker = async () => { while (next < items.length) { const i = next++; try { out[i] = { ok: true, v: await task(items[i]) }; } catch (err) { out[i] = { ok: false, err }; } } };
    await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
    return out;
  }

  async function liveRefresh() {
    if (S.liveBusy) return;
    const M = S.M, A = Object.values(M.A);
    S.liveBusy = true; S.liveMsg = `Interrogation d'Europe PMC pour les ${nf(A.length)} actifs`; render();
    const since = M.snap.start12, today = now().iso.slice(0, 10);
    const res = await settledPool(A, 4, a => epmc(`${a.epmc} AND SRC:MED AND ${HUMAN} AND FIRST_PDATE:[${since} TO ${today}] ${ANIMAL}`, 25).then(L => addPubs(M, a.id, L)));
    const done = res.filter(r => r.ok), failed = A.filter((a, i) => !res[i].ok);
    if (!done.length) {
      console.warn('Live refresh failed', res[0]?.err);
      S.liveMsg = `Connexion directe à Europe PMC indisponible dans cet environnement. L'instantané du ${fmtDate(M.snap.end)} reste affiché.`;
    } else {
      refreshDerived(M); checkReviews();
      const added = done.reduce((s, r) => s + r.v, 0);
      S.live = now().label;
      S.liveMsg = `${added ? `${nf(added)} références ajoutées à cette session` : 'Aucune nouvelle publication depuis l\'instantané'}${failed.length ? `. Sans réponse : ${failed.map(a => a.label).join(', ')}` : ''}.`;
      log('Actualisation en direct', `${added} publications ajoutées, ${done.length}/${A.length} actifs interrogés`);
    }
    S.liveBusy = false; navCount(); render();
  }

  // ------------------------------------------------------------ events
  const focusQuiz = () => { pendingFocus = null; document.querySelector('.quiz h2')?.focus({ preventScroll: true }); };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act, R = S.saved.reviews;
    if (act === 'queue' || act === 'more-proof') {
      if (act === 'queue') { S.queue = t.dataset.v; S.queueLimit = 3; }
      else S.queueLimit = (S.queueLimit || 3) + 10;
      render();
      const target = act === 'queue' ? $('.queue-tabs [aria-pressed=true]') : document.querySelectorAll('.proof-row')[S.queueLimit - 10];
      target?.focus({preventScroll:true});
    }
    else if (act === 'feed-f') { S.feed.f = t.dataset.v; S.feed.limit = 20; render(); }
    else if (act === 'feed-more') { const before = S.feed.limit; S.feed.limit += 20; render(); if (!document.querySelector('[data-act="feed-more"]')) { pendingFocus = null; document.querySelector(`#feed li:nth-child(${before + 1}) a`)?.focus({ preventScroll: true }); } }
    else if (act === 'live') liveRefresh();
    else if (act === 'print') window.print();
    else if (act === 'csv') {
      const rows = feedPubs().map(p => [S.M.A[p.active].label, p.title, p.date, p.pmid, p.doi, p.url, p.d.label,
        p.f.retract ? 'Rétractation' : p.f.correction ? 'Correction' : 'À évaluer', RULE_VERSION, S.M.snap.end]);
      const cell = v => '"' + String(v ?? '').replace(/^[\s]*[=+@-]/, a => "'" + a).replaceAll('"','""') + '"';
      const text = [['Actif','Titre','Date','PMID','DOI','URL','Type','Statut','Règles','Lot'], ...rows].map(r => r.map(cell).join(';')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + text], {type:'text/csv;charset=utf-8'}));
      a.download = `Evidaxo-${S.feed.a || 'veille'}-${S.M.snap.end}.csv`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      log('Export CSV', `${rows.length} références publiques`);
    }
    else if (act === 'cell') { const sel = { a: t.dataset.a, d: t.dataset.d }; S.radar.cell = S.radar.cell && S.radar.cell.a === sel.a && S.radar.cell.d === sel.d ? null : sel; S.radar.st = 'all'; render(); document.getElementById('signals')?.scrollIntoView({ block: 'nearest' }); }
    else if (act === 'cell-clear') { const prev = S.radar.cell; S.radar.cell = null; render(); pendingFocus = null; if (prev) document.querySelector(`[data-act="cell"][data-a="${CSS.escape(prev.a)}"][data-d="${CSS.escape(prev.d)}"]`)?.focus({ preventScroll: true }); }
    else if (act === 'radar-st') { S.radar.st = t.dataset.v; render(); }
    else if (act === 'qualify') {
      const id = t.dataset.id, v = t.dataset.v, s = S.M.signals.find(x => x.id === id);
      const allowed = { todo: ['pertinent', 'ecarte'], ecarte: [''], pertinent: ['propose'], propose: role().approve ? ['approuve'] : [] };
      if (!s?.auto || !allowed[R[id]?.state || 'todo']?.includes(v)) return;
      if (!v) delete R[id]; else R[id] = { revision: s.revision, state: v, by: role().label, at: now().iso };
      const L = { pertinent: 'Signal qualifié pertinent', ecarte: 'Signal écarté', propose: 'Révision proposée', approuve: 'Révision approuvée', '': 'Qualification annulée' };
      const next = t.closest('li')?.nextElementSibling?.querySelector('[data-act="qualify"]')?.dataset.id;
      S.saved.started = true;
      if (S.route.startsWith('preuve-')) S.queue = v === 'pertinent' || v === 'propose' ? 'decisions' : 'studies';
      log(L[v], `${S.M.A[s.active].label} · ${s.sourceId} · ${s.version} · ${s.title}`, id); save(); navCount(); render();
      const q = x => x && document.querySelector(`[data-act="qualify"][data-id="${CSS.escape(x)}"]`);
      (q(id) || q(next))?.focus({ preventScroll: true });
    }
    else if (act === 'fill') {
      const field = document.getElementById('q');
      field.value = S.cop.q = t.dataset.q;
      field.focus();
    }
    else if (act === 'sugg') { ask(t.dataset.q); }
    else if (act === 'ask-about') { e.preventDefault(); ask(t.dataset.q); }
    else if (act === 'propose') { log('Révision proposée depuis le copilote', S.cop.ans.q); S.cop.msg = 'Proposition enregistrée dans le journal d\'audit. Elle attend l\'approbation de la direction scientifique.'; render(); }
    else if (act === 'copy') { navigator.clipboard?.writeText(answerText(S.cop.ans)).then(() => { S.cop.msg = 'Réponse copiée.'; render(); }, () => { S.cop.msg = 'La copie a été refusée par le navigateur.'; render(); }); }
    else if (act === 'copy-audit') { navigator.clipboard?.writeText(S.saved.audit.map(a => `${a.at}\t${a.role}\t${a.action}\t${a.detail}`).join('\n')).catch(() => {}); }
    else if (act === 'clear-audit') { S.saved.audit = []; save(); render(); }
    else if (act === 'quiz-pick') { const i = S.saved.quiz.i; if (S.saved.quiz.picks[i] === undefined) { S.saved.quiz.picks[i] = +t.dataset.v; save(); render(); pendingFocus = null; document.querySelector('[data-act="quiz-next"]:not([disabled])')?.focus({ preventScroll: true }); } }
    else if (act === 'quiz-next') { S.saved.quiz.i++; if (S.saved.quiz.i >= S.quiz.length) log('Parcours terminé', `Acides aminés : ${Object.entries(S.saved.quiz.picks).filter(([k, v]) => S.quiz[k].a === v).length}/${S.quiz.length}`); save(); render(); focusQuiz(); }
    else if (act === 'quiz-prev') { S.saved.quiz.i = Math.max(0, S.saved.quiz.i - 1); save(); render(); focusQuiz(); }
    else if (act === 'quiz-reset') { S.saved.quiz = { i: 0, picks: {} }; save(); render(); focusQuiz(); }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'web') S.cop.web = e.target.checked;
    if (e.target.id === 'feed-a') { S.feed.a = e.target.value; S.feed.limit = 20; render(); }
    if (e.target.id === 'role') {
      S.saved.byRole ||= {};
      S.saved.byRole[S.saved.role] = {quiz:S.saved.quiz, history:S.saved.history};
      S.saved.role = e.target.value;
      const previous = S.saved.byRole[S.saved.role];
      S.saved.quiz = previous?.quiz || {i:0,picks:{}};
      S.saved.history = previous?.history || [];
      askSeq++; S.cop = {q:'',ans:null,busy:false,msg:''};
      log('Changement de profil', role().label); save();
      route();
    }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'askform') { e.preventDefault(); ask(document.getElementById('q').value); } });
  document.addEventListener('input', e => { if (e.target.id === 'q') S.cop.q = e.target.value; });
  document.querySelector('.skip')?.addEventListener('click', e => { e.preventDefault(); $('#main').focus({ preventScroll: true }); });
  document.getElementById('menu').addEventListener('click', () => { const o = document.getElementById('side').classList.toggle('open'); document.getElementById('menu').setAttribute('aria-expanded', String(o)); });
  window.addEventListener('hashchange', () => { if (S.M) route(true); });
  addEventListener('claude:export', e => {
    if (!S.M || !document.getElementById('feed')) return;
    e.detail.setRows('#feed', feedPubs().map(p => ({ Publication: p.title, Actif: S.M.A[p.active].label, Revue: p.journal || '', Date: fmtDate(p.date), Type: p.d.label, Résultat: RESULT_LABEL[p.res], Lien: p.url })));
  });

  const H = window.claude?.hot;
  if (H?.ready) H.ready(boot); else boot(H?.data ?? {});
}
