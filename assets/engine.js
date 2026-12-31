// Evidaxo engine: classification, signals, revisions and the extractive copilot.
import {fmtDate, nf} from './format.js';
export {fmtDate, nf};
// Pure functions over portfolio.json, snapshot.json and claims.json. No language model.

export const MAT = { 1: 'Signal préliminaire', 2: 'Hypothèse', 3: 'Synthèse ou avis à évaluer', 4: 'Décision officielle' };
export const DIMS = [
  ['scientifique', 'Scientifique'], ['securite', 'Sécurité'], ['reglementaire', 'Réglementaire'],
  ['clinique', 'Clinique'], ['innovation', 'Innovation'],
];
export const DIM_LABEL = Object.fromEntries(DIMS);
export const STATE_LABEL = { ras: 'Aucun signal suivi', veille: 'Veille', revue: 'Revue', decision: 'Décision' };
export const RESULT_LABEL = { favorable: 'Effet favorable', nul: 'Sans effet significatif', mixte: 'Résultats mixtes', nd: 'Non déterminé' };

// Europe PMC relevance filters, kept identical to scripts/build_snapshot.py
export const HUMAN = '(TITLE_ABS:supplement* OR TITLE_ABS:randomi* OR TITLE_ABS:trial OR TITLE_ABS:"meta-analysis" OR TITLE_ABS:"systematic review" OR TITLE_ABS:patients OR TITLE_ABS:participants OR TITLE_ABS:volunteers OR TITLE_ABS:adults OR TITLE_ABS:"case report")';
export const ANIMAL = 'NOT (TITLE:rat OR TITLE:rats OR TITLE:mice OR TITLE:mouse OR TITLE:murine OR TITLE:"in vitro" OR TITLE:piglets OR TITLE:broiler OR TITLE:broilers OR TITLE:fish OR TITLE:cattle OR TITLE:cows OR TITLE:pigs OR TITLE:poultry OR TITLE:hens OR TITLE:zebrafish OR TITLE:dogs OR TITLE:sheep OR TITLE:salmon OR TITLE:trout OR TITLE:chickens OR TITLE:calves OR TITLE:lambs OR TITLE:horses OR TITLE:rabbits OR TITLE:goats OR TITLE:cats OR TITLE:rodents OR TITLE:swine OR TITLE:aquaculture)';

const D = {
  protocol: ['Protocole', 0, 1], scope: ['Revue de portée', 1, 1], umbrella: ['Revue de revues', 2, 1],
  ma: ['Méta-analyse', 5, 3], sr: ['Revue systématique', 4, 3], ecr: ['Essai randomisé', 3, 2], ec: ['Essai clinique', 2, 2],
  obs: ['Étude observationnelle', 2, 1], cas: ['Cas clinique', 1, 1], rev: ['Revue narrative', 1, 1], na: ['Type non indexé', 0, 1],
};
const BY_TYPE = [
  ['Meta-Analysis', 'ma'], ['Systematic Review', 'sr'], ['Randomized Controlled Trial', 'ecr'], ['Clinical Trial', 'ec'],
  ['Observational Study', 'obs'], ['Case Reports', 'cas'], ['Review', 'rev'],
];
const BY_TEXT = [
  [/mendelian randomi[sz]ation/i, 'obs'], [/meta-?analys|meta analys/i, 'ma'], [/systematic review/i, 'sr'],
  [/randomi[sz]ed|placebo-controlled|double-blind/i, 'ecr'], [/case report|\ba case of\b|case series/i, 'cas'],
  [/cohort|cross-sectional|case-control|observational|population-based/i, 'obs'], [/\btrial\b|pilot study|open-label/i, 'ec'],
  [/\breview\b/i, 'rev'],
];
// Client-side guard for animal studies the Europe PMC exclusion list misses
export const ANIMAL_RX = /\b(rats?|mice|mouse|murine|rodents?|piglets?|pigs?|sows|gilts|swine|broilers?|chickens?|hens|poultry|quail|ducks?|fish|salmon|trout|tilapia|carp|shrimp|zebrafish|aquaculture|cattle|cows|calves|dairy|lambs?|sheep|ewes|goats?|horses?|equine|dogs?|canine|cats?|feline|rabbits?|drosophila|elegans|in vitro|weaned|weaning|seabass|sea bass|rams?|broiler|livestock|hamsters?|silkworms?|bombyx|insects?|brassica|oryza sativa|arabidopsis|seedlings?|phytotoxicity|microalga\w*|chlorella|streptococcus|escherichia|bacillus|soil)\b/i;
// Routes outside oral supplementation (anaesthesia, infusion, critical care) are out of scope for a food supplement portfolio
export const NONORAL_RX = /\b(intravenous|parenteral|intrathecal|epidural|infusions?|nerve blocks?|anesthe\w*|anaesthe\w*|sedation|intubation|cardiac surgery|critically ill|peribulbar|emergency department)\b/i;
export const offScope = title => ANIMAL_RX.test(title || '') || NONORAL_RX.test(title || '');

const design = (key, by) => ({ key, label: D[key][0], rank: D[key][1], mat: D[key][2], by });

export function classify(p) {
  // A protocol can be indexed with the type of the future analysis.
  const title = p.title || '';
  if (/\b(protocol|study design|rationale and design|protocoles?)\b/i.test(title)) return design('protocol', 'titre');
  if (/\b(scoping[- ]review|revue de portée)\b/i.test(title)) return design('scope', 'titre');
  if (/\b(umbrella[- ]review|(?:overview|review) of (?:systematic )?reviews|revue de revues)\b/i.test(title)) return design('umbrella', 'titre');
  for (const [t, k] of BY_TYPE) if ((p.types || []).includes(t)) return design(k, 'MEDLINE');
  for (const [rx, k] of BY_TEXT) if (rx.test(p.title)) return design(k, 'titre');
  const head = (p.abstract || '').slice(0, 420);
  for (const [rx, k] of BY_TEXT.slice(0, 6)) if (rx.test(head)) return design(k, 'résumé');
  return design('na', '');
}

const RX = {
  safeT: /hepatotox|liver injury|drug-induced|hepatitis|rhabdomyolysis|adverse (event|effect|reaction)s? (of|associated|after|following|with|related)|poisoning|overdose|intoxication|toxicity (of|associated|after|following|from|induced)|neurotox|serotonin syndrome|thyrotoxicosis|drug interaction|herb-drug/i,
  safeA: /hepatotoxicity|drug-induced liver injury|liver injury|rhabdomyolysis|serotonin syndrome|thyrotoxicosis/i,
  nul: /no (statistically )?significant (difference|effect|improvement|change|benefit|association|reduction)s?|did not (significantly )?(improve|reduce|differ|affect|change|alter|increase|decrease|enhance)|(was|were) not (significantly )?(associated|different|improved)|no (clear |meaningful |significant )?(benefit|effect)s?\b|failed to (show|demonstrate|improve|reduce)|not superior to placebo|no evidence (of|for|that)|comparable to placebo/i,
  pos: /significantly (improved|reduced|increased|decreased|lowered|enhanced|attenuated|alleviated)|significant (improvement|reduction|increase|decrease|benefit|enhancement)s?|(was|were) (effective|superior)|beneficial effects?|improved [^.]{0,60}compared (to|with) (placebo|control)/i,
  cert: /(low|very low)[- ](certainty|quality)|high risk of bias|substantial heterogeneity|high heterogeneity/i,
  innov: /liposom|nanopartic|nano-|nanoformul|novel formulation|new formulation|bioavailab|delivery system|microencapsul|phytosom|sustained[- ]release|prolonged[- ]release|nanoemulsion/i,
};

function sampleSize(a) {
  const k = a.match(/(\d{1,3}(?:,\d{3})*|\d+)\s+(?:randomi[sz]ed controlled trials|RCTs|randomi[sz]ed trials|studies|trials|articles)\b/i);
  if (k) return { v: +k[1].replace(/,/g, ''), unit: 'études' };
  const all = [...a.matchAll(/\b[nN]\s*=\s*(\d{1,3}(?:,\d{3})*|\d+)/g), ...a.matchAll(/(\d{1,3}(?:,\d{3})*|\d+)\s+(?:participants|patients|subjects|adults|volunteers|individuals|women|men|children|athletes)\b/gi)]
    .map(m => +m[1].replace(/,/g, '')).filter(x => x >= 5 && x < 5e6);
  return all.length ? { v: Math.max(...all), unit: 'participants' } : null;
}

// The active treats or prevents a harm caused by something else (a drug, a disease): not a safety signal of the active
const GENERIC_CAUSE = /^(drug|herb|herbal|supplement|dietary|product)s?$/i;
function otherAgent(title, activeId) {
  const al = ALIASES[activeId]; if (!al) return false;
  const isActive = w => al.some(x => norm(w).includes(x.split(' ').pop()));
  const causes = [...title.matchAll(/([\w]+)[- ](?:induced|related|associated)\b/gi)].map(m => m[1])
    .concat([...title.matchAll(/adverse (?:effects?|events?|reactions?) (?:of|associated with|due to) ([\w-]+)/gi)].map(m => m[1]));
  const blamed = new RegExp(`(due to|caused by|associated with|induced by|following|after) [^.]{0,40}(${al.map(escRx).join('|')})`, 'i').test(title);
  return !blamed && causes.some(w => !GENERIC_CAUSE.test(w) && !isActive(w));
}

// Signals a single publication raises, shared by the radar and the retro-test
export function pubSignals(p) {
  if (p.f.retract || p.f.correction) return [{ kind: p.f.retract ? 'ret' : 'cor', dim: 'scientifique', mat: 1,
    why: p.f.retract ? 'Rétractation détectée. Référence exclue des synthèses.' : 'Correction ou réserve éditoriale. Référence suspendue en attente de relecture.' }];
  const out = [];
  if (p.f.official) out.push({ kind: 'efsa', dim: 'securite', mat: 3, why: 'Avis scientifique de l\'EFSA sur la sécurité de l\'actif' });
  else if (p.f.safety) out.push({ kind: 'sec', dim: 'securite', mat: p.d.key === 'cas' ? 1 : Math.min(p.d.mat, 2), why: 'Terme de sécurité dans le titre ou le résumé' });
  if (p.d.rank >= 3 && (p.res === 'nul' || p.res === 'mixte')) out.push({ kind: 'sci', dim: 'scientifique', mat: p.res === 'nul' ? p.d.mat : 2, why: p.res === 'nul' ? `${p.d.label} sans effet significatif` : `${p.d.label} aux résultats mixtes` });
  if (p.f.innov) out.push({ kind: 'inn', dim: 'innovation', mat: 1, why: 'Formulation ou technologie nouvelle' });
  return out;
}

export function analyze(p) {
  const a = p.abstract || '', t = p.title || '';
  p.d = classify(p);
  const editorial = [...(p.types || []), ...(p.notices || []).map(x => x.type)].join(' ');
  const retract = /retract|withdrawn/i.test(editorial) || /^\s*(retraction|retracted|withdrawn)\b/i.test(t);
  const correction = /erratum|corrigendum|correct|expression of concern/i.test(editorial)
    || /^\s*(errat|corrigendum|correction|expression of concern)/i.test(t)
    || /(?:[:.\-–—]|\[|\()\s*(?:erratum|corrigendum|correction|expression of concern)\s*[.)\]]*$/i.test(t);
  const pos = RX.pos.test(a.replace(/\b(?:no|without|not a) (?:statistically )?significant /gi, ' ')), nul = RX.nul.test(a);
  p.res = pos && nul ? 'mixte' : pos ? 'favorable' : nul ? 'nul' : 'nd';
  p.f = {
    safety: (RX.safeT.test(t) || (p.d.key === 'cas' && RX.safeA.test(a)) || RX.safeA.test(t)) && !otherAgent(t, p.active),
    official: /^EFSA J/i.test(p.journal || '') && /\b(safety|tolerable upper intake|scientific opinion)\b/i.test(t) && !/feed additive|animal species|animal nutrition/i.test(t),
    cert: RX.cert.test(a), innov: RX.innov.test(t), retract, correction,
  };
  if (retract || correction) { p.d = design('na', 'avis éditorial'); p.res = 'nd'; }
  p.n = sampleSize(a);
  p.url = p.pmid ? `https://europepmc.org/article/MED/${p.pmid}` : p.doi ? `https://doi.org/${p.doi}` : '';
  return p;
}

// Text helpers
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const plural = (n, one, many) => `${nf(n)} ${n > 1 ? many : one}`;
const list = arr => arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} et ${arr[arr.length - 1]}`;
export function doseMg(value) {
  const match = String(value).trim().match(/^(\d+(?:[.,]\d+)?)\s*(µg|μg|mcg|mg|g)(?:\s+(?:de monacolines|d['’]EGCG|d['’]extrait))?$/i);
  if (!match) return null;
  const unit = match[2].toLowerCase();
  return Number(match[1].replace(',', '.')) * (unit === 'g' ? 1000 : unit === 'mg' ? 1 : .001);
}

export const RULE_VERSION = 'PE-2.1';
export const eligible = p => p.d?.key !== 'protocol' && !(p.f?.retract || p.f?.correction) && !!p.url;
export function distinct(pubs) {
  const seen = new Set();
  return pubs.filter(p => {
    const keys = [`id:${p.pmid || p.id}`];
    if (p.doi) keys.push(`doi:${p.doi.trim().toLowerCase().replace(/^(https?:\/\/(dx\.)?doi.org\/|doi:\s*)/, '')}`);
    const duplicate = keys.some(k => seen.has(k));
    keys.forEach(k => seen.add(k));
    return !duplicate;
  });
}

const ALIASES = {
  fer: ['fer', 'iron'], iode: ['iode', 'iodine'], b9: ['b9', 'folate', 'acide folique'], b12: ['b12', 'cobalamine'],
  vitc: ['vitamine c', 'vitamin c', 'acide ascorbique'], calcium: ['calcium'], k2: ['k2', 'menaquinone'],
  safran: ['safran', 'saffron', 'crocus sativus'], valeriane: ['valeriane', 'valerian'],
  omega3: ['omega-3', 'omega 3', 'omega3', 'epa', 'dha'], collagene: ['collagene', 'collagen'],
  lgg: ['lgg', 'rhamnosus gg'], tryptophane: ['tryptophan','tryptophane'], theanine: ['theanine'], glycine: ['glycine'], taurine: ['taurine'], glutamine: ['glutamine'],
  nac: ['n-acetylcysteine', 'n-acetyl-cysteine', 'acetylcysteine', 'nac'], carnitine: ['carnitine'], creatine: ['creatine'],
  magnesium: ['magnesium'], b6: ['vitamine b6', 'vitamin b6', 'b6', 'pyridoxine', 'pyridoxal'], vitd: ['vitamine d', 'vitamin d', 'd3','vitamine d3','vitamin d3'],
  zinc: ['zinc'], selenium: ['selenium'], melatonine: ['melatonin','melatonine'], curcumine: ['curcumine', 'curcumin', 'curcuma', 'turmeric'], ashwagandha: ['ashwagandha', 'withania'],
  'riz-rouge': ['riz rouge', 'red yeast', 'monacolin','monacoline','monacolines'], 'the-vert': ['the vert', 'green tea', 'egcg', 'epigallocatechin'],
};
export const TOPICS = {
  sommeil: { fr: /sommeil|dorm|endorm|insomn/, en: /sleep|insomni/i, q: '(TITLE_ABS:sleep OR TITLE_ABS:insomnia)' },
  stress: { fr: /stress|anxi|tension/, en: /stress|anxi|cortisol/i, q: '(TITLE_ABS:stress OR TITLE_ABS:anxiety)' },
  humeur: { fr: /humeur|depress|moral/, en: /mood|depress/i, q: '(TITLE_ABS:mood OR TITLE_ABS:depression)' },
  cognition: { fr: /cognit|memoire|attention|concentration/, en: /cogniti|memory|attention/i, q: '(TITLE_ABS:cognition OR TITLE_ABS:cognitive OR TITLE_ABS:memory)' },
  fatigue: { fr: /fatigue|energie|epuis/, en: /fatigue|tired|energy/i, q: '(TITLE_ABS:fatigue)' },
  'immunité': { fr: /immun|defense|infection|rhume/, en: /immun|infection|respiratory/i, q: '(TITLE_ABS:immune OR TITLE_ABS:infection)' },
  sport: { fr: /sport|performance|muscl|recuperation|endurance/, en: /exercise|athlet|performance|muscle|strength|endurance/i, q: '(TITLE_ABS:exercise OR TITLE_ABS:athletes OR TITLE_ABS:muscle)' },
  foie: { fr: /foie|hepat/, en: /liver|hepat/i, q: '(TITLE_ABS:liver OR TITLE_ABS:hepatotoxicity)' },
  articulations: { fr: /articul|arthros|genou/, en: /joint|osteoarthritis|knee|arthritis/i, q: '(TITLE_ABS:osteoarthritis OR TITLE_ABS:joint)' },
  'cholestérol': { fr: /cholesterol|lipid|ldl/, en: /cholesterol|ldl|lipid/i, q: '(TITLE_ABS:cholesterol OR TITLE_ABS:LDL)' },
  os: { fr: /\bos\b|osseu|fracture/, en: /bone|fracture|osteopor/i, q: '(TITLE_ABS:bone OR TITLE_ABS:fracture)' },
  peau: { fr: /\bpeau\b|cutan|derma/, en: /skin|derma/i, q: '(TITLE_ABS:skin)' },
  'thyroïde': { fr: /thyro/, en: /thyro/i, q: '(TITLE_ABS:thyroid)' },
  poids: { fr: /poids|minceur|obesi/, en: /weight|obes/i, q: '(TITLE_ABS:weight OR TITLE_ABS:obesity)' },
};
const INTENTS = [
  ['training', /\bformations?\b|\bformer\b|entrain|quiz|apprendre|reviser mes/],
  ['claims', /allegation|alleguer|affirm|\b(?:re)?ecrire\b|claim|marketing|revendiqu|communiquer/],
  ['review', /\brevis|dossier|mettre a jour|obsolete/],
  ['regulatory', /reglement|regulat|efsa|anses|dgccrf|interdi|restriction/],
  ['summary', /trimestre|principaux|direction generale|risques et (les )?opportunites/],
  ['promising', /prometteu|opportunit|innovation|piste|nouvelles? molecule/],
  ['risk', /risque|remettre en (question|cause)|securite|toleran|toxic|danger|signa(?:l|ux)|alerte|indesirable|contredi/],
  ['trials', /essai|clinicaltrials|recrut/],
];
const LIMITS = { 'reg-2022-860': { active: 'riz-rouge', max: 3, unit: 'mg de monacolines' }, 'reg-2022-2340': { active: 'the-vert', max: 800, unit: "mg d'EGCG" }, 'efsa-2023-b6': { active: 'b6', max: 12, unit: 'mg' } };

// ---------------------------------------------------------------- model
export function prepare(portfolio, snapshot, claims) {
  const M = { portfolio, snap: snapshot, claims, A: {}, P: {}, docs: portfolio.documents, roles: Object.fromEntries(portfolio.roles.map(r => [r.id, r])) };
  for (const a of portfolio.actives) M.A[a.id] = { ...a, pubs: [], trials: {}, count12m: 0, synth3y: 0 };
  for (const s of snapshot.actives) {
    const a = M.A[s.id]; if (!a) continue;
    Object.assign(a, { count12m: s.count12m, synth3y: s.synth3y, trials: s.trials });
    a.pubs = distinct(s.pubs).filter(p => !offScope(p.title)).map(p => analyze({ ...p, active: s.id })).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  }
  for (const p of portfolio.products) M.P[p.id] = p;
  M.productsOf = id => portfolio.products.filter(p => p.composition.some(c => c.active === id));
  M.events = portfolio.regulatory;
  M.limitChecks = limitChecks(M);
  M.signals = buildSignals(M);
  M.cells = buildCells(M);
  M.revisions = buildRevisions(M);
  return M;
}

export function addPubs(M, id, pubs) {
  const a = M.A[id], before = a.pubs.length;
  const fresh = pubs.filter(p => !offScope(p.title)).map(p => analyze({ ...p, active: id }));
  a.pubs = distinct([...fresh, ...a.pubs]);
  const added = Math.max(0, a.pubs.length - before);
  a.pubs.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  return added;
}
export function refreshDerived(M) { M.signals = buildSignals(M); M.cells = buildCells(M); M.revisions = buildRevisions(M); }

export function monacolins(day, mg, lawfulMarketDate = null) {
  const valid = date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
  if (!valid(day) || day < '2022-06-22') return 'Date à vérifier';
  if (day < '2026-12-29') return !Number.isFinite(mg) || mg < 0 ? 'Teneur à vérifier' :
    mg < 3 ? 'Sous le seuil historique. Sécurité non établie, étiquette à vérifier. Réexaminer le lot avant le 29/12/2026.' : 'Seuil atteint ou dépassé. Bloquer et vérifier.';
  if (!Number.isFinite(mg) || mg < 0) return 'Teneur à vérifier. Bloquer le lot.';
  if (day <= '2027-12-29' && valid(lawfulMarketDate) && lawfulMarketDate >= '2022-06-22' && lawfulMarketDate < '2026-12-29' && mg >= 3)
    return 'Teneur incompatible avec la restriction applicable à la date déclarée. Bloquer le lot.';
  if (day <= '2027-12-29' && valid(lawfulMarketDate) && lawfulMarketDate < '2026-12-29')
    return 'Maintien éventuel de ce lot jusqu’au 29/12/2027. Vérifier les justificatifs de mise sur le marché licite.';
  return 'Utilisation alimentaire interdite. Bloquer et contrôler la date de mise sur le marché et les justificatifs du lot.';
}
function limitChecks(M) {
  const out = [];
  for (const ev of M.events) {
    const L = LIMITS[ev.id]; if (!L) continue;
    for (const p of M.productsOf(L.active)) {
      const c = p.composition.find(x => x.active === L.active), v = doseMg(c.dose);
      const notice = L.active === 'riz-rouge' ? monacolins(new Date().toLocaleDateString('sv-SE', {timeZone:'Europe/Paris'}),v) : '';
      out.push({ notice, ev, product: p, dose: c.dose, value: v, max: L.max, unit: L.unit, ok: v === null ? null : v < L.max, margin: v !== null ? +(L.max - v).toFixed(2) : null });
    }
  }
  return out;
}

const STOP_RISK = /\b(?:safety|adverse|toxic|toxicity|side effects?)\b/i;
const STOP_DENIAL = /\b(?:no|not|non|without|unrelated|absence of|neither)\b.{0,60}\b(?:safety|adverse|toxic|toxicity|side effects?)\b/i;
const STOP_EXCLUDED = /\b(?:safety|adverse events?|toxicity|side effects?)\b.{0,40}\b(?:not|unrelated|ruled out|excluded|never)\b/i;
const STOP_ADMIN = /\b(?:routine safety monitoring|(?:data and )?safety monitoring (?:board|committee)|safety reporting (?:requirements|obligations))\b/gi;
/** A reading cue only. The original sponsor text remains visible in the registry view. */
export function stoppedForSafety(why) {
  const clauses = String(why || '').split(/[.;\n]|\b(?:but|however|although)\b/i);
  return clauses.map(part => part.replace(STOP_ADMIN, '')).some(part =>
    STOP_RISK.test(part) && !STOP_DENIAL.test(part) && !STOP_EXCLUDED.test(part));
}

function buildSignals(M) {
  const sig = [], start = M.snap.start12;
  for (const a of Object.values(M.A)) {
    for (const p of a.pubs) {
      if ((p.date || '') < start && !p.f.retract && !p.f.correction) continue;
      for (const g of pubSignals(p)) sig.push({ id: `${g.kind}:${a.id}:${p.id}`, active: a.id, dim: g.dim, mat: g.mat, auto: true, title: p.title, pub: p, date: p.date, why: g.why, src: 'Europe PMC' });
    }
    const st = (a.trials.stoppedList || []).filter(t => stoppedForSafety(t.why));
    for (const t of st) sig.push({ id: `cli:${a.id}:${t.nct}`, active: a.id, dim: 'clinique', mat: 1, auto: true, title: `Essai arrêté : ${t.title}`, date: t.updated, why: `Motif déclaré : ${t.why}`, src: 'ClinicalTrials.gov', url: `https://clinicaltrials.gov/study/${t.nct}`, ref: t.nct });
  }
  for (const ev of M.events) sig.push({ id: `off:${ev.id}`, active: ev.active, dim: ev.dimension, mat: ev.maturity, auto: false, official: true, title: ev.title, date: ev.date, why: ev.kind, src: ev.issuer, url: ev.url, ref: ev.ref, ev });
  for (const s of sig) {
    // Only the clinical cue changed. Do not invalidate unrelated local reviews.
    s.version = s.id.startsWith('cli:') ? RULE_VERSION : 'PE-2.0';
    s.sourceId = s.pub?.pmid ? `PMID ${s.pub.pmid}` : s.ref || s.pub?.doi || s.pub?.id;
    s.products = M.productsOf(s.active).map(p => p.code);
    s.revision = [s.version, s.pub?.revised || s.date, s.title, s.why].join('|');
  }
  return sig.sort((x, y) => y.mat - x.mat || (y.date || '').localeCompare(x.date || ''));
}

function buildCells(M) {
  const cells = {};
  for (const a of Object.values(M.A)) {
    cells[a.id] = {};
    for (const [dim] of DIMS) {
      const L = M.signals.filter(s => s.active === a.id && s.dim === dim);
      let state = 'ras';
      if (dim === 'clinique') {
        const stopped = a.trials.stopped || 0;
        state = L.length ? 'revue' : stopped > 0 ? 'veille' : 'ras';
        cells[a.id][dim] = { state, n: L.length || stopped, hint: `${plural(stopped, 'essai arrêté ou retiré', 'essais arrêtés ou retirés')} depuis ${Number(M.snap.end.slice(0, 4)) - 2}` };
        continue;
      }
      if (L.some(s => s.mat === 4)) state = 'decision';
      else if (dim === 'innovation') state = L.length >= 3 ? 'revue' : L.length ? 'veille' : 'ras';
      else if (L.some(s => s.mat >= 3) || L.length >= 2) state = 'revue';
      else if (L.length) state = 'veille';
      cells[a.id][dim] = { state, n: L.length };
    }
  }
  return cells;
}

function docActives(M, doc) {
  const s = new Set(doc.actives || []);
  for (const pid of doc.products || []) for (const c of M.P[pid].composition) s.add(c.active);
  return [...s];
}

function buildRevisions(M) {
  const out = [], start = M.snap.start12;
  for (const doc of M.docs) {
    const reasons = [];
    for (const id of docActives(M, doc)) {
      for (const ev of M.events.filter(e => e.active === id && e.date > doc.date)) reasons.push({ prio: 2, active: id, mat: ev.maturity, text: `À revoir depuis le ${fmtDate(ev.date)} · ${ev.kind} (${M.A[id].label})`, url: ev.url, date: ev.date });
      if (['Fiche actif', 'Dossier scientifique'].includes(doc.kind)) {
        const syn = M.A[id].pubs.filter(p => p.d.mat === 3 && (p.date || '') > doc.date && (p.date || '') >= start);
        if (syn.length) reasons.push({ prio: 1, active: id, mat: 3, text: `${plural(syn.length, 'synthèse publiée', 'synthèses publiées')} depuis la validation (${M.A[id].label})`, pubs: syn });
      }
    }
    if (doc.status === 'revision') reasons.push({ prio: 1, mat: 2, text: `Marquée en révision depuis le ${fmtDate(doc.date)}` });
    reasons.sort((a,b) => b.prio - a.prio || (b.date || '').localeCompare(a.date || ''));
    if (reasons.length) out.push({ id: `rev:${doc.id}`, doc, reasons, prio: Math.max(...reasons.map(r => r.prio)) });
  }
  return out.sort((x, y) => y.prio - x.prio || y.reasons.length - x.reasons.length);
}

// ---------------------------------------------------------------- access control
export function visibleDocs(M, roleId) {
  const r = M.roles[roleId];
  if (!r?.access) return [];
  return M.docs.filter(d => r.access.includes(d.access) && (r.drafts || d.status !== 'brouillon'));
}
const STATUS = { validee: 'Validée', revision: 'En révision', brouillon: 'Brouillon' };
export const statusLabel = s => STATUS[s] || s;

// ---------------------------------------------------------------- copilot
export function detect(q, M) {
  const n = norm(q);
  const actives = new Set();
  for (const [id, al] of Object.entries(ALIASES)) if (M.A[id] && al.some(x => new RegExp(`(^|[^a-z0-9])${escRx(x)}(?=$|[^a-z0-9])`).test(n))) actives.add(id);
  if (/acides? amines?/.test(n)) Object.values(M.A).filter(a => norm(a.family).includes('acide amine')).forEach(a => actives.add(a.id));
  const products = M.portfolio.products.filter(p => new RegExp(`\\b${p.code.toLowerCase().replace('-', '[- ]?')}\\b`).test(n)).map(p => p.id);
  const topics = Object.keys(TOPICS).filter(t => TOPICS[t].fr.test(n));
  const hit = INTENTS.find(([, rx]) => rx.test(n));
  const intent = hit ? hit[0] : (actives.size || products.length) ? 'knowledge' : 'unknown';
  return { actives: [...actives], products, topics, intent };
}

const row = p => ({ pmid: p.pmid, doi: p.doi, mat: p.d.mat, title: p.title, url: p.url, journal: p.journal, date: p.date, design: p.d.label, by: p.d.by, n: p.n, result: p.res, active: p.active });
const byEvidence = (x, y) => y.d.rank - x.d.rank || (y.date || '').localeCompare(x.date || '');

function validation(M, roleId, ids, productIds = []) {
  const vis = visibleDocs(M, roleId), all = M.docs.filter(d => (d.actives || []).some(a => ids.includes(a)) || (d.products || []).some(p => productIds.includes(p)));
  const shown = all.filter(d => vis.includes(d));
  return { docs: shown.map(d => ({ title: d.title, version: d.version, date: d.date, status: d.status })), excluded: all.length - shown.length };
}

export function claimsFor(M, id) {
  const a = M.A[id], cov = M.claims?.coverage?.actives?.[id];
  if (a.claims === 'pending') return { list: [], status: 'unverified', unverified: true, note: `Statut d'allégation non vérifié pour ${a.label}. Revue réglementaire requise.` };
  if (!cov || cov.claims !== a.claims) return { list: [], note: `Statut d'allégation non vérifié pour ${a.label} : couverture absente de claims.json. Décrire la composition, ne rien affirmer avant vérification.`, status: 'unverified', unverified: true };
  if (a.claims === 'none' || a.claims === 'botanical') {
    const want = a.claims === 'none' ? 'verified_absent' : 'verified_botanical';
    if (cov.status !== want) return { list: [], note: `Statut d'allégation incohérent pour ${a.label} (${cov.status}) : ne rien affirmer avant vérification.`, status: 'unverified', unverified: true };
    return { list: [], note: M.portfolio.claimsNotes[a.claims], status: want };
  }
  const list = M.claims.claims?.[a.claims];
  if (cov.status !== 'extracted' || !Array.isArray(list) || !list.length || list.length !== cov.count || list.some(c => !c.text?.trim() || !c.conditions?.trim())) {
    return { list: [], note: `Allégations non vérifiées pour ${a.label} : clé « ${a.claims} » absente ou incohérente dans l'extraction du règlement (UE) n° 432/2012. Ne rien affirmer avant vérification.`, status: 'unverified', unverified: true };
  }
  if (a.claims === 'monacoline_k') return { list: [], status: 'withdrawn', note: claimCaveat(id), url: M.events.find(ev => ev.id === 'reg-2024-2041')?.url };
  return { list, note: '', status: 'extracted', url: M.claims.url };
}

export const claimCaveat = id => id === 'riz-rouge' ? 'Allégation inutilisable en l’état. Allégation sur la monacoline K supprimée de la liste de l’Union par le règlement (UE) 2024/2041. Ne pas reprendre le libellé de 2012.' : '';

export function checkClaim(M, c) {
  const cl = claimsFor(M, c.active);
  const mg = doseMg(c.dose);
  if (!cl.list.length) return { ...cl, check: cl.note };
  const failed = check => ({ ...cl, list: [], check });
  if (mg === null || mg <= 0) return failed('Dose ou unité à vérifier.');
  if (c.active === 'melatonine') {
    const rows = cl.list.filter(item => /décalage horaire/i.test(item.text) ? mg >= .5 : /endormissement/i.test(item.text) && mg >= 1);
    return { ...cl, list: rows, check: rows.length ? 'Vérifier le moment de prise et les mentions obligatoires.' : 'Dose inférieure aux seuils étudiés.' };
  }
  if (c.active === 'creatine') return mg >= 3000 ? { ...cl, check: 'Vérifier l’apport journalier et le public visé.' } : failed('Apport inférieur à 3 g par jour.');
  if (!Number.isFinite(c.vnr) || c.vnr < 15) return failed('Quantité significative à vérifier.');
  return { ...cl, check: `${c.vnr} % des VNR déclarées. Vérifier la portion et les conditions du texte.` };
}

function productClaimsLead(M, p) {
  const lines = p.composition.map(c => ({ ...checkClaim(M, c), name: M.A[c.active].label }));
  const n = lines.reduce((sum, line) => sum + line.list.length, 0);
  const missing = lines.filter(x => x.unverified).map(x => x.name);
  return [`${p.code} · ${n ? plural(n, 'libellé à examiner', 'libellés à examiner') : 'aucun libellé retenu'} dans l’annexe de 2012. Aucune validation du produit fini.`,
    lines.some(x => x.status === 'withdrawn') ? claimCaveat('riz-rouge') : '',
    missing.length ? `Statut d'allégation non vérifié pour ${list(missing)} : ne rien affirmer avant vérification.` : ''].filter(Boolean).join(' ');
}

function sourcesLine(M, id) {
  const a = M.A[id], recent = a.pubs.filter(p => eligible(p) && p.d.rank >= 3);
  const syn = recent.filter(p => p.d.mat === 3).length, ecr = recent.length - syn, fav = recent.filter(p => p.res === 'favorable').length;
  if (!recent.length) return `${a.label} : aucune synthèse ni essai randomisé dans le périmètre surveillé`;
  const read = recent.some(p => p.res !== 'nd');
  return `${a.label} : ${plural(syn, 'synthèse', 'synthèses')} et ${plural(ecr, 'essai randomisé', 'essais randomisés')} récents, ${read ? `dont ${nf(fav)} avec un effet favorable rapporté` : 'sens des résultats non déterminé'}`;
}

export function answer(q, roleId, M, extra = {}) {
  const ctx = detect(q, M);
  const base = { q, role: M.roles[roleId].label, intent: ctx.intent, ctx, paras: [], rows: [], items: [], limits: [], contradictions: [], validation: { docs: [], excluded: 0 }, split: null, actions: [], live: extra.live || null };
  // Never silently substitute the whole portfolio for an unrecognised target.
  const text = norm(q);
  const scope = ctx.actives.length + ctx.products.length;
  const generic = /\b(portefeuille|trimestre|nos ingredients|nos actifs|nos produits|internes|notre domaine|nos dossiers)\b/.test(text);
  const target = /\b(sur|pour|concernant|au sujet de|lies? a|de la|du|avec|liees? a|chez)\b/.test(text);
  const unknownCode = [...text.matchAll(/\b([a-z]{2,8})-(\d{2,4})\b/g)].some(([code]) => !M.P[code]);
  if (unknownCode || (!scope && !generic && (target || ctx.intent === 'trials' ||
      !/\b(allegations?|dossiers?|veille|alertes?|risques?|formation|entrainement|reglementaires?|revision|opportunites?|securite|innovations?)\b/.test(text)))) {
    base.intent = 'unknown';
    base.insufficient = true;
    return unknown(base, ctx, M);
  }
  const fn = { claims, review, regulatory, summary, promising, risk, trials, training, knowledge, unknown }[ctx.intent];
  return fn(base, ctx, M, roleId, extra);
}

function scopeActives(ctx, M) {
  const ids = new Set(ctx.actives);
  for (const pid of ctx.products) M.P[pid].composition.forEach(c => ids.add(c.active));
  return ids.size ? [...ids] : Object.keys(M.A);
}

function claims(A, ctx, M, roleId) {
  const prods = ctx.products.map(id => M.P[id]);
  const ids = scopeActives(ctx, M);
  const generic = !prods.length && !ctx.actives.length;
  const lines = prods.length ? prods.flatMap(p => p.composition.map(c => ({ c, p }))) : ids.map(active => ({ c: { active } }));
  const write = lines.map(({ c, p }) => {
    const cl = p ? checkClaim(M, c) : claimsFor(M, c.active);
    const head = `${p ? p.code + ' · ' : ''}${M.A[c.active].label}${c.dose ? ' (' + c.dose + ')' : ''}`;
    if (!cl.list.length) return { head, ok: false, none: cl.note || cl.check };
    return { head, ok: false, check: cl.check || 'Extrait historique à vérifier.', claims: cl.list.slice(0, 4).map(x => [x.text, x.conditions, x.restrictions].filter(Boolean).join(' — ')), more: Math.max(0, cl.list.length - 4) };
  });
  A.split = { sources: ids.slice(0, 6).map(id => sourcesLine(M, id)), write };
  const groups = ids.map(id => claimsFor(M, id));
  const pending = ids.filter(id => claimsFor(M, id).unverified);
  A.lead = prods.length ? prods.map(p => productClaimsLead(M, p)).join(' ') : [
    generic ? `${groups.filter(g => g.list.length).length} actifs sur ${ids.length} ont des libellés historiques à examiner.` :
      ids.map(id => `${M.A[id].label} · ${claimsFor(M, id).note || 'Extrait de 2012 à vérifier avant toute communication.'}`).join(' '),
    generic && ids.includes('riz-rouge') ? claimCaveat('riz-rouge') : '',
    generic && pending.length ? `Statut d'allégation non vérifié pour ${list(pending.map(id => M.A[id].label))}.` : ''
  ].filter(Boolean).join(' ');
  A.items.push({ mat: 4, title: M.claims.source, url: M.claims.url, meta: ['CELEX 32012R0432', 'Extraction historique', fmtDate(M.claims.checked)] });
  for (const e of M.events.filter(e => ids.includes(e.active))) A.items.push({ mat: e.maturity, title: e.title, url: e.url, meta: [e.ref, fmtDate(e.date)] });
  if (ids.some(id => M.A[id].claims === 'botanical')) A.items.push({ mat: 4, title: 'CJUE · Novel Nutriology', url: 'https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:62023CJ0386', meta: ['C-386/23', '30/04/2025'] });
  A.limits.push(`Liste issue du texte d'origine du règlement (UE) n° 432/2012 : vérifier les modifications dans le registre de la Commission avant usage.`);
  A.limits.push('Les mentions d\'étiquetage et la portion journalière restent à contrôler sur l\'emballage final.');
  A.validation = validation(M, roleId, ids, ctx.products);
  A.actions = ['review'];
  return A;
}

function knowledge(A, ctx, M, roleId, extra) {
  const ids = scopeActives(ctx, M);
  const topics = ctx.topics;
  let pubs = ids.flatMap(id => M.A[id].pubs);
  const candidates = [...(extra.livePubs || []), ...pubs];
  pubs = distinct([...candidates.filter(p => !eligible(p)), ...candidates.filter(eligible)]).filter(eligible);
  if (topics.length) pubs = pubs.filter(p => topics.some(t => TOPICS[t].en.test(`${p.title} ${p.abstract}`)));
  pubs.sort(byEvidence);
  const strong = pubs.filter(p => p.d.rank >= 3), syn = strong.filter(p => p.d.mat === 3);
  const fav = strong.filter(p => p.res === 'favorable'), nul = strong.filter(p => p.res === 'nul'), mix = strong.filter(p => p.res === 'mixte');
  const names = list(ids.map(id => M.A[id].label)), topicTxt = topics.length ? ` (${list(topics)})` : '';
  A.insufficient = strong.length < 2;
  if (A.insufficient) {
    A.lead = 'Les données disponibles sont insuffisantes pour conclure.';
    A.paras.push(`Pour ${names}${topicTxt}, le périmètre surveillé contient ${plural(strong.length, 'synthèse ou essai randomisé', 'synthèses ou essais randomisés')} et ${plural(pubs.length - strong.length, 'autre publication', 'autres publications')}. Il en faudrait au moins deux de niveau essai randomisé ou supérieur pour résumer une tendance.`);
  } else {
    const found = `Pour ${names}${topicTxt}, ${plural(syn.length, 'synthèse', 'synthèses')} et ${plural(strong.length - syn.length, 'essai randomisé', 'essais randomisés')} sont disponibles.`;
    const directions = `${nf(fav.length)} rapportent un effet favorable, ${nf(nul.length)} aucun effet significatif, ${mix.length ? `${nf(mix.length)} ${mix.length > 1 ? 'aux résultats mixtes' : 'au résultat mixte'}` : 'aucun résultat mixte'}.`;
    A.lead = `${found} ${strong.some(p => p.res !== 'nd') ? directions : 'Pour ces références, sens des résultats non déterminé automatiquement : à lire dans les sources.'}`;
    const best = strong[0];
    A.paras.push(`Meilleur niveau disponible : ${best.d.label.toLowerCase()} publiée dans ${best.journal || 'une revue indexée'} le ${fmtDate(best.date)}.`);
  }
  if (fav.length && nul.length) A.contradictions.push(`${plural(fav.length, 'publication favorable', 'publications favorables')} et ${plural(nul.length, 'publication sans effet significatif', 'publications sans effet significatif')} coexistent : à arbitrer par un relecteur scientifique avant toute mise à jour de la fiche.`);
  for (const p of nul.slice(0, 3)) A.contradictions.push(`Sans effet significatif : ${p.title} (${p.journal || '—'}, ${fmtDate(p.date)})`);
  const representatives = [fav[0],nul[0],mix[0]].filter(Boolean);
  A.rows = distinct([...representatives, ...pubs]).slice(0, 12).sort(byEvidence).map(row);
  const certN = strong.filter(p => p.f.cert).length;
  A.limits.push('Lecture automatique des résumés : le texte intégral n\'est pas analysé et le sens du résultat est à vérifier.');
  A.limits.push(`Sélection MEDLINE sur douze mois depuis le ${fmtDate(M.snap.start12)}, complétée par des synthèses et des notices indexées ou mises à jour depuis ${Number(M.snap.end.slice(0, 4)) - 3}${extra.livePubs ? ', complété par une recherche en direct' : ''}.`);
  if (certN) A.limits.push(`${plural(certN, 'publication signale', 'publications signalent')} une certitude faible, une forte hétérogénéité ou un risque de biais élevé.`);
  const small = strong.filter(p => p.n && p.n.unit === 'participants' && p.n.v < 50).length;
  if (small) A.limits.push(`${plural(small, 'essai porte', 'essais portent')} sur moins de 50 participants.`);
  const sp = ids.length <= 3 ? ids : [];
  if (ctx.products.length) A.limits.push('Les publications sur les ingrédients ne démontrent pas l’efficacité du produit fini.');
  if (sp.length) A.split = { sources: sp.map(id => sourcesLine(M, id)), write: sp.map(id => {
    const cl = claimsFor(M, id);
    return { head: M.A[id].label, none: cl.note || 'Consulter les conditions dans la fiche actif. Aucune autorisation déduite des études.' };
  }) };
  for (const ev of M.events.filter(e => ids.includes(e.active))) A.items.push({ mat: ev.maturity, title: `${ev.kind} : ${ev.title}`, detail: ev.quote ? `« ${ev.quote} »` : ev.detail, url: ev.url, meta: [fmtDate(ev.date), ev.ref] });
  A.validation = validation(M, roleId, ids, ctx.products);
  A.actions = ['review', 'training'];
  return A;
}

function risk(A, ctx, M, roleId) {
  const ids = scopeActives(ctx, M);
  const sig = M.signals.filter(s => ids.includes(s.active) && s.dim !== 'innovation');
  const off = sig.filter(s => s.official), auto = sig.filter(s => s.auto);
  const editorial = s => /^(ret|cor):/.test(s.id);
  const ret = auto.filter(editorial), sci = auto.filter(s => s.dim === 'scientifique' && !editorial(s));
  const sec = auto.filter(s => s.dim === 'securite'), cli = auto.filter(s => s.dim === 'clinique');
  const scope = ctx.actives.length || ctx.products.length ? list(ids.map(id => M.A[id].label)) : 'le portefeuille';
  if (!sig.length) A.lead = `Aucun signal suivi ne concerne ${scope} pour l'instant.`;
  else {
    const parts = [];
    if (off.length) parts.push(plural(off.length, 'texte officiel', 'textes officiels'));
    if (sci.length) parts.push(`${plural(sci.length, 'publication', 'publications')} sans effet significatif ou aux résultats mixtes`);
    if (sec.length) parts.push(`${plural(sec.length, 'publication', 'publications')} évoquant un risque`);
    if (cli.length) parts.push(plural(cli.length, 'motif d’arrêt à relire', 'motifs d’arrêt à relire'));
    if (ret.length) parts.push(plural(ret.length, 'avis éditorial', 'avis éditoriaux'));
    A.lead = `${plural(sig.length, 'signal concerne', 'signaux concernent')} ${scope} : ${list(parts)}.`;
  }
  A.paras.push('Seuls les textes officiels ont une portée établie. Les signaux automatiques sont préliminaires : ils doivent être qualifiés dans le radar avant toute révision de fiche.');
  A.items = sig.slice(0, 14).map(s => ({ mat: s.mat, title: s.title, url: s.pub ? s.pub.url : s.url, detail: s.why, meta: [M.A[s.active].label, DIM_LABEL[s.dim], s.pub ? `${s.pub.journal || 'Europe PMC'}` : s.src, fmtDate(s.date)] }));
  if (cli.length) A.limits.push('Consultez le motif déclaré par le promoteur. Un mot lié à la sécurité ne suffit pas à expliquer un arrêt.');
  A.limits.push('Signaux détectés par règles sur titres et résumés : rappel et précision non mesurés à ce stade.');
  A.limits.push('ANSES non collectée automatiquement (accès robot bloqué) : la nutrivigilance française n\'est pas couverte.');
  A.validation = validation(M, roleId, ids, ctx.products);
  A.actions = ['radar'];
  return A;
}

function regulatory(A, ctx, M, roleId) {
  const ids = scopeActives(ctx, M);
  const evs = M.events.filter(e => ids.includes(e.active));
  const none = ids.filter(id => { const c = claimsFor(M, id); return c.status === 'verified_absent' || c.status === 'verified_botanical'; });
  const unv = ids.filter(id => claimsFor(M, id).unverified);
  A.lead = evs.length ? `${plural(evs.length, 'texte officiel concerne', 'textes officiels concernent')} ${ctx.actives.length ? list(ids.map(id => M.A[id].label)) : 'vos ingrédients'} : ${list(evs.map(e => `${e.kind} (${M.A[e.active].label})`))}.` : `Aucun texte de restriction ou avis d'agence suivi ne concerne ${list(ids.map(id => M.A[id].label))}.`;
  A.items = evs.map(ev => ({ mat: ev.maturity, title: ev.title, detail: ev.quote ? `« ${ev.quote} »` : ev.detail, url: ev.url, meta: [M.A[ev.active].label, ev.kind, fmtDate(ev.date), ev.ref] }));
  if (ids.some(id => M.A[id].claims === 'botanical')) A.items.push({ mat: 4, title: 'CJUE · Novel Nutriology', detail: M.portfolio.claimsNotes.botanical, url: 'https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:62023CJ0386', meta: ['C-386/23', '30/04/2025'] });
  const checks = M.limitChecks.filter(c => ids.includes(c.ev.active));
  if (checks.length) A.paras.push(`Contrôle des doses du portefeuille : ${list(checks.map(c => c.notice ? c.product.code + ' · ' + c.notice : `${c.product.code} ${c.dose} pour une limite de ${nf(c.max)} ${c.unit} (${c.ok === null ? 'unité non reconnue' : c.ok ? 'sous le repère' : 'à examiner'})`))}.`);
  if (none.length) A.paras.push(`${plural(none.length, 'ingrédient n\'a', 'ingrédients n\'ont')} aucune entrée relevée dans l’annexe d’origine du règlement (UE) n° 432/2012 : ${list(none.map(id => M.A[id].label))}.`);
  if (unv.length) A.paras.push(`Statut d'allégation non vérifié pour ${list(unv.map(id => M.A[id].label))} : ne rien affirmer avant vérification.`);
  A.limits.push('Sélection manuelle de textes EUR-Lex et d’avis EFSA. Pas encore de surveillance automatique du Journal officiel.');
  A.limits.push('ANSES et DGCCRF non connectées.');
  A.validation = validation(M, roleId, ids, ctx.products);
  A.actions = ['review'];
  return A;
}

function review(A, ctx, M, roleId) {
  const vis = visibleDocs(M, roleId);
  let R = M.revisions.filter(r => vis.includes(r.doc));
  if (ctx.actives.length || ctx.products.length) { const ids = scopeActives(ctx, M); R = R.filter(r => docActives(M, r.doc).some(a => ids.includes(a))); }
  const hi = R.filter(r => r.prio === 2);
  A.lead = !R.length ? 'Aucun document de votre périmètre n\'est à réviser.'
    : `${plural(R.length, 'document est à réviser', 'documents sont à réviser')}${hi.length ? `, dont ${plural(hi.length, 'en priorité haute', 'en priorité haute')}${hi.length > 1 ? ' antérieurs' : ' antérieur'} à un texte officiel` : ', aucun en priorité haute'}.`;
  A.items = R.slice(0, 12).map(r => ({ mat: r.reasons[0].mat, url: r.reasons[0].url || r.reasons[0].pubs?.[0]?.url, title: `${r.doc.title} ${r.doc.version}`, detail: r.reasons.map(x => x.text).join(' · '), meta: [r.doc.kind, `${statusLabel(r.doc.status)} · ${fmtDate(r.doc.date)}`, r.prio === 2 ? 'Priorité haute' : 'Priorité normale'] }));
  A.limits.push('Les documents internes de cet espace sont fictifs. Dans un déploiement, ils viendraient de la GED ou de SharePoint avec leur version.');
  A.validation = { docs: [], excluded: M.revisions.length - M.revisions.filter(r => vis.includes(r.doc)).length };
  A.actions = ['radar'];
  return A;
}

function promising(A, ctx, M) {
  const ids = scopeActives(ctx, M), start = M.snap.start12;
  const score = ids.map(id => {
    const P = M.A[id].pubs.filter(p => eligible(p) && (p.date || '') >= start);
    const fs = P.filter(p => p.d.mat === 3 && p.res === 'favorable').length, fe = P.filter(p => p.d.key === 'ecr' && p.res === 'favorable').length, inn = P.filter(p => p.f.innov).length;
    return { id, fs, fe, inn, on: M.A[id].trials.ongoing || 0, s: fs * 3 + fe * 2 + inn };
  }).filter(x => x.s > 0).sort((x, y) => y.s - x.s);
  const top = score.slice(0, 3).map(x => M.A[x.id].label);
  A.lead = top.length ? `À examiner sur douze mois · ${list(top)}. Le classement inclut les travaux de formulation, même sans signal d’efficacité.` : 'Aucun résultat favorable de niveau essai randomisé ou supérieur sur 12 mois dans le périmètre.';
  A.items = score.slice(0, 8).map(x => ({ mat: x.fs ? 3 : x.fe ? 2 : 1, title: M.A[x.id].label, detail: `${plural(x.fs, 'synthèse favorable', 'synthèses favorables')}, ${plural(x.fe, 'essai randomisé favorable', 'essais randomisés favorables')}, ${plural(x.inn, 'publication sur la formulation', 'publications sur la formulation')}`, meta: [`${nf(x.on)} essais en cours (ClinicalTrials.gov)`], href: `#actif-${x.id}` }));
  A.paras.push('« Favorable » désigne un résultat significatif rapporté dans le résumé, lu automatiquement. Cela ne dit rien de l\'ampleur de l\'effet ni du droit à allégation.');
  A.limits.push('Classement indicatif : pondération 3 pour une synthèse, 2 pour un essai randomisé, 1 pour une publication sur la formulation.');
  A.actions = ['radar'];
  return A;
}

function summary(A, ctx, M, roleId) {
  const vis = visibleDocs(M, roleId);
  const ids = scopeActives(ctx, M);
  const hi = M.revisions.filter(r => r.prio === 2 && vis.includes(r.doc) && r.reasons.some(v => v.prio === 2 && ids.includes(v.active)));
  const recent = M.signals.filter(s => ids.includes(s.active) && s.auto && s.dim !== 'innovation' && (s.date || '') >= addDays(M.snap.end, -90));
  const p = promising({ ...A, items: [], paras: [], limits: [] }, ctx, M);
  A.lead = `Trimestre au ${fmtDate(M.snap.end)} : ${plural(hi.length, 'document', 'documents')} à revoir en priorité, ${plural(recent.length, 'signal récent', 'signaux récents')} à qualifier, et des pistes de recherche sur ${p.items.slice(0, 3).map(i => i.title).join(', ') || 'aucun actif'}.`;
  A.items = [
    ...hi.slice(0, 3).map(r => {
      const reason = r.reasons.find(v => v.prio === 2 && ids.includes(v.active));
      return { mat: reason.mat, title: `À relire · ${r.doc.title}`, url: reason.url, detail: reason.text, meta: ['Priorité haute'] };
    }),
    ...recent.slice(0, 3).map(s => ({ mat: s.mat, title: `À qualifier : ${s.title}`, url: s.pub?.url || s.url, detail: s.why, meta: [M.A[s.active].label, DIM_LABEL[s.dim]] })),
    ...p.items.slice(0, 3).map(i => ({ ...i, title: `Opportunité : ${i.title}` })),
  ];
  A.limits.push('Synthèse automatique : les signaux ne sont pas encore qualifiés par la direction scientifique.');
  A.actions = ['radar'];
  return A;
}

function trials(A, ctx, M) {
  const ids = scopeActives(ctx, M);
  A.lead = `${list(ids.map(id => `${M.A[id].label} : ${nf(M.A[id].trials.ongoing || 0)} essais en cours`))}.`;
  A.items = ids.flatMap(id => (M.A[id].trials.ongoingList || []).map(t => ({ mat: 2, title: t.title, url: `https://clinicaltrials.gov/study/${t.nct}`, detail: `${t.status.replace(/_/g, ' ').toLowerCase()}${t.phase ? ` · ${t.phase}` : ''}`, meta: [M.A[id].label, t.nct, `début ${fmtDate(t.start)}`] })));
  A.limits.push('ClinicalTrials.gov seul : le registre européen CTIS n\'est pas encore connecté.');
  return A;
}

function training(A, ctx, M) {
  const ids = scopeActives({ ...ctx, actives: ctx.actives.length ? ctx.actives : Object.values(M.A).filter(a => norm(a.family).includes('acide amine')).map(a => a.id) }, M);
  const reads = ids.flatMap(id => M.A[id].pubs.filter(p => p.d.mat === 3)).sort(byEvidence).slice(0, 4);
  A.lead = 'Entraînement prêt : 8 questions sur les acides aminés, la preuve et les allégations. Les corrections citent un texte ou explicitent une règle de lecture.';
  A.items = reads.map(p => ({ mat: p.d.mat, title: p.title, url: p.url, detail: 'Lecture conseillée avant l\'entraînement', meta: [M.A[p.active].label, p.d.label, fmtDate(p.date)] }));
  A.actions = ['academy'];
  return A;
}

function unknown(A, ctx, M) {
  A.insufficient = true;
  A.lead = 'Aucun actif ni produit du portefeuille n\'est reconnu dans la question.';
  A.paras.push(`Nommez un actif, un produit ou un sujet. Actifs couverts : ${list(Object.values(M.A).map(a => a.label))}. Produits : ${list(M.portfolio.products.map(p => p.code))}.`);
  return A;
}

const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };

// ---------------------------------------------------------------- academy
export function buildQuiz(M) {
  const c = M.claims.claims, eur = M.claims.url;
  const mel = (c.melatonine || []).find(x => /endormissement/.test(x.text));
  const cre = (c.creatine || [])[0];
  const ev = id => M.events.find(e => e.id === id);
  return [
    { q: 'L’annexe d’origine du règlement de 2012 contient-elle une entrée pour la L-théanine ?', o: ['Oui, sur le stress', 'Oui, sur le sommeil', 'Non, aucune entrée dans cette annexe'], a: 2,
      why: 'La théanine n\'apparaît pas dans la liste des allégations autorisées. Une publication favorable, même une méta-analyse, ne crée pas de droit à allégation.', src: ['Règlement (UE) n° 432/2012', eur], mat: 4 },
    { q: 'À quelle condition peut-on écrire « La mélatonine contribue à réduire le temps d\'endormissement » ?', o: ['1 mg de mélatonine par portion, avec l\'information sur la prise peu avant le coucher', 'Au moins 0,5 mg de mélatonine par portion', 'Aucune condition particulière'], a: 0,
      why: mel ? `${mel.conditions}` : 'Condition fixée par le règlement.', src: ['Règlement (UE) n° 432/2012', eur], mat: 4 },
    { q: 'Quel seuil historique s’appliquait aux monacolines de levure de riz rouge en juin 2023 ?', o: ['Moins de 10 mg de monacolines par jour', 'Moins de 3 mg de monacolines par portion journalière', 'Aucune limite, seulement un avertissement'], a: 1,
      why: `${ev('reg-2022-860').quote} Règle historique, remplacée à compter du 29 décembre 2026 par le règlement (UE) 2026/2677.`, src: ['Règlement (UE) 2022/860', ev('reg-2022-860').url], mat: 4 },
    { q: 'Quelle limite supérieure de sécurité l\'EFSA a-t-elle fixée en 2023 pour la vitamine B6 chez l\'adulte ?', o: ['12 mg par jour', '25 mg par jour', '100 mg par jour'], a: 0,
      why: `« ${ev('efsa-2023-b6').quote} ». C'est un avis scientifique : il ne fixe pas à lui seul de teneur maximale réglementaire.`, src: ['EFSA Journal 2023;21(5):8006', ev('efsa-2023-b6').url], mat: 3 },
    { q: 'Quel apport journalier de créatine conditionne l’allégation sur les efforts intenses successifs de courte durée ?', o: ['1 g', '3 g', '5 g'], a: 1,
      why: cre ? `${cre.conditions} ${cre.restrictions}` : 'Condition fixée par le règlement.', src: ['Règlement (UE) n° 432/2012', eur], mat: 4 },
    { q: 'Quelle part de la VNR de 375 mg représentent 150 mg de magnésium ?', o: ['40 %', '100 %', '15 %'], a: 0,
      why: 'La valeur nutritionnelle de référence du magnésium est de 375 mg et le seuil de quantité significative de 15 % (règlement (UE) n° 1169/2011, annexe XIII). 150 / 375 = 40 %. Pour un complément, l\'appréciation par portion journalière est à confirmer par vos affaires réglementaires.', src: ['Règlement (UE) n° 1169/2011', 'https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32011R1169'], mat: 4 },
    { q: 'Dans Evidaxo, comment est classée une méta-analyse récente par rapport à un essai randomisé isolé ?', o: ['Synthèse à évaluer en tenant compte de ses limites', 'Au même niveau qu\'un essai isolé', 'En dessous, car elle ne produit pas de données nouvelles'], a: 0,
      why: 'Les méta-analyses et revues systématiques sont classées « synthèse ou avis à évaluer », un essai isolé « hypothèse ». La certitude et le risque de biais annoncés dans la synthèse restent à lire.', src: ['Règle de classement Evidaxo', ''], mat: 3 },
    { q: 'Un signalement isolé de nutrivigilance suffit-il à établir qu\'un ingrédient a causé l\'effet observé ?', o: ['Oui, s\'il est grave', 'Non, un signalement ne démontre pas à lui seul la causalité', 'Oui, s\'il est publié par une agence'], a: 1,
      why: 'Les données de signalement déclenchent une évaluation ; elles ne permettent pas, à elles seules, d\'établir une causalité. Dans le radar, elles restent au stade « signal préliminaire ».', src: ['Principe de vigilance', ''], mat: 1 },
  ];
}
