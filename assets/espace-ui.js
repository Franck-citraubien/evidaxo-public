import {download} from './download.js';
export {download};
// Shared components. All strings coming from records, forms and the API are escaped.
export {icon} from './icons.js';
import {icon} from './icons.js';
export const e = v => String(v ?? '').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
export const url = v => /^https:\/\//i.test(v || '') ? e(v) : '';
export const $ = (s, r=document) => r.querySelector(s);
export const $$ = (s, r=document) => [...r.querySelectorAll(s)];
export const num = n => new Intl.NumberFormat('fr-FR').format(Number(n)||0);
export const day = value => {
  if(!value) return 'Date non indiquée';
  const date = new Date(String(value).length===10?value+'T12:00:00':value);
  return isNaN(date)?e(value):date.toLocaleDateString('fr-FR',{day:'numeric', month:'short',year:'numeric'});
};
export const resources='<footer class="resources"><a href="/modules/">Modules</a><a href="/sources/">Sources</a><a href="/ia/">IA et contrôle humain</a><a href="/securite/">Sécurité</a><a href="/#tarifs">Tarifs</a></footer>';
export const roleNames={admin:'Administrateur du laboratoire',lead:'Responsable scientifique',expert:'Expert scientifique',regulatory:'Responsable réglementaire',trainer:'Responsable formation',member:'Collaborateur',auditor:'Auditeur'};
export const sectors={pharma:'Pharmaceutique',nutrition:'Micronutrition et compléments',dermo:'Dermocosmétique',ingredients:'Fabricant d’ingrédients',recherche:'Recherche scientifique'};
export const frequency={daily:'Quotidienne',weekly:'Hebdomadaire',monthly:'Mensuelle'};
export const statuses={review:'En révision',pending:'En attente',approved:'Approuvé',closed:'Clôturé',rejected:'Écarté',contradiction:'Contradiction',obsolete:'Obsolète',draft:'Brouillon',open:'Ouvert',read:'Lu',new:'Nouveau',sandbox:'Environnement de test',trialing:'Essai en cours',active:'Actif',inactive:'Inactif',canceled:'Résilié',past_due:'Paiement à régulariser',unpaid:'Impayé',incomplete:'Incomplet',low:'Faible',medium:'Moyen',high:'Élevé',critical:'Critique',publication:'Publication',trial:'Essai',regulatory:'Texte officiel',topic:'Thème',product:'Produit',course:'Formation',doc:'Document',signal:'Signal',document:'Document',decision:'Décision',quiz:'Quiz',source:'Source'};
export const label = v => Object.hasOwn(statuses,v)?statuses[v]:String(v||'À vérifier');
export const brand = `<a class="brand" href="/" aria-label="Evidaxo, accueil"><img src="/assets/favicon.svg" width="32" height="32" alt=""><b>Evi<span>daxo</span></b></a>`;
export const optionList = (pairs,selected='') => (Array.isArray(pairs)?pairs:Object.entries(pairs)).map(pair=>{
  const [v,t] = Array.isArray(pair)?pair:[pair,pair];
  return `<option value="${e(v)}" ${String(v)===String(selected)?'selected':''}>${e(t)}</option>`;
}).join('');
export const button=(text,action,value='',tone='',ic='')=>`<button class="btn ${tone}" data-action="${action}" data-value="${e(value)}" type="button">${ic?icon(ic,17):''}${e(text)}</button>`;
export const submit=(text,tone='primary')=>`<button class="btn ${tone}" type="submit">${e(text)}</button>`;
export const input=(key,title,value='',opts='')=>`<label class="field"><span>${e(title)}</span><input name="${key}" value="${e(value)}" ${opts}></label>`;
export const hidden=(key,value)=>`<input type="hidden" name="${key}" value="${e(value)}">`;
export const area=(key,title,value='',opts='')=>`<label class="field"><span>${e(title)}</span><textarea rows="3" name="${key}" ${opts}>${e(value)}</textarea></label>`;
export const select=(key,title,values,val,attributes='')=>`<label class="field"><span>${e(title)}</span><select name="${key}" ${attributes}>${optionList(values,val)}</select></label>`;
export const ext=(href,text)=>url(href)?`<a class="external" target="_blank" rel="noopener noreferrer" href="${url(href)}">${e(text)} ${icon('arrow-up-right',14)}</a>`:e(text);
export const title=(h,p='',actions='')=>`<header class="heading"><div><h1>${e(h)}</h1>${p?`<p>${e(p)}</p>`:''}</div>${actions?`<div class="actions">${actions}</div>`:''}</header>`;
export const tag=(value,tone='')=>`<span class="tag ${tone||(/^(approved|active|connecté|closed)$/i.test(value)?'green':/critique|alerte|bloqué|dégradé|obsolète|contradiction|obsolete|rejected/i.test(value)?'warn':'')}">${e(label(value))}</span>`;
export const empty=(text,actions='',ic='search')=>`<section class="empty">${icon(ic,25)}<p>${e(text)}</p>${actions}</section>`;
export const link=(href,text,tone='',ic='')=>`<a class="btn ${tone}" href="${e(href)}">${ic?icon(ic,17):''}${e(text)}</a>`;
export const price=p=>`${p?.id==='private'||p?.id==='pilot'?'Dès ':''}${num(p?.price)} € HT / ${e(p?.period||'mois')}`;
export const loading=msg=>`<p class="loading" role="status">${e(msg)}</p>`;
export const refLink=(ref,text,style='text-link')=>ref?`<a class="${style}" href="#fiche/${encodeURIComponent(ref)}">${e(text)}</a>`:e(text);
export const reviewLabels={unreviewed:'Non évalué par un expert',approved:'Approuvé par un expert',review:'En révision',rejected:'Écarté par un expert',contradiction:'Contradiction signalée'};
export const reviewTag=v=>v?tag(reviewLabels[v]||v,v==='approved'?'green':v==='unreviewed'?'':'warn'):'';
export const stageLabels={extracted:'Extrait automatiquement',checked:'Référence contrôlée',assessed:'Preuve évaluée',approved:'Approuvé',distributed:'Diffusé'};
export const stageTag=v=>stageLabels[v]?`<span class="tag ${v==='approved'||v==='distributed'?'green':v==='extracted'?'warn':''}" data-stage="${v}">${stageLabels[v]}</span>`:'';
const citeLink=c=>`<a class="text-link" href="#fiche/${encodeURIComponent(c.id)}" data-cite="${e(c.id)}" data-version="${e(c.version)}" data-passage="${e(c.passage)}">${e(c.title||c.id)}</a>`;
export function citation(c){
 const excerpt=c.passage&&c.passage.trim()!==(c.title||'').trim();
 const caution=['review','rejected','contradiction'].includes(c.review);
 return `<article class="citation">
 <div class="meta">${tag(c.evidence||c.source||'Référence')} ${day(c.date)} · ${c.pmid?'PMID ':''}${e(c.id)} ${c.trialLabel?tag(c.trialLabel):''}${c.manual?tag('Saisie manuelle'):''}${caution?reviewTag(c.review):''}</div>
 <h3>${citeLink(c)}</h3>
 ${c.trialContext?`<p class="small trial-context">${e(c.trialContext)}</p>`:''}
 <details><summary>${excerpt?'Extrait et source':'Source et vérification'}</summary>
 <div class="stack"><div class="meta">${e(c.source)} ${caution?'':reviewTag(c.review)} ${stageTag(c.stage)}</div>
 ${excerpt?`<blockquote>${e(c.passage)}</blockquote>`:''}
 ${[c.licenceNote,(!c.licenceNote||c.comparator)&&c.locator,c.attribution].filter(Boolean).map(t=>`<p class="small">${e(t)}</p>`).join('')}
 ${ext(c.url,'Source originale')}</div></details></article>`;
}
export const errorBox=msg=>`<div class="notice warning" role="alert">${icon('circle-alert',18)}<span>${e(msg)}</span></div>`;
export const statusLine=(text,style='')=>`<div class="notice ${style}">${icon('shield-check',18)}<span>${e(text)}</span></div>`;
export const planFor=s=>s.plans.find(p=>p.id===s.org?.plan);
export const has=(s,key)=>planFor(s)?.features.includes(key);
export const isAdmin=s=>s.user.role==='admin';
export const canEdit=s=>['admin','lead','expert','regulatory','trainer'].includes(s.user.role);
export const canReview=s=>['admin','lead','expert','regulatory'].includes(s.user.role);
export function locked(feature){
  return title(feature)+empty('Cette fonction nécessite une autre offre. Comparez les modules inclus avant toute modification.',link('#offres','Voir les offres','primary'),'lock');
}
export function csv(name,lines){
  const cell=v=>'"'+String(v??'').replace(/^\s*[=+@-]/,v=>"'"+v).replace(/[\n\r]+/g,' ').replaceAll('"','""')+'"';
  download(name+'.csv','text/csv;charset=utf-8','\ufeff'+lines.map(items=>items.map(cell).join(';')).join('\r\n'));
}
export function modal(heading,body){
  const dlg=$('#dialog');
  dlg.innerHTML=`<div class="row"><h2 id="dialog-title">${e(heading)}</h2><button class="icon-btn" type="button" aria-label="Fermer" data-action="close">${icon('x',20)}</button></div><div class="stack">${body}</div>`;
  if(!dlg.open)dlg.showModal();
}
let timeout;
export function toast(text){
  clearTimeout(timeout);
  $('#toast').textContent=text;
  timeout=setTimeout(()=>{$('#toast').textContent='';},4400);
}
export function graph(nodes,active=0) {
  // Incoming node 0 -> substance node 1 -> all actual relations.
  const rowCount=Math.max(1,nodes.length-2), bottom=100*rowCount, center=bottom/2;
  const curves=nodes.slice(2).map((_,i)=>`<path d="M500 ${center} C605 ${center}, 592 ${50+100*i}, 711 ${50+100*i}" class="${active===i+2?'highlight':''}"/>`).join('');
  return `<div class="relation-map" style="--rows:${rowCount}">
    <svg aria-hidden="true" viewBox="0 0 1000 ${bottom}" preserveAspectRatio="none">
      <path d="M250 ${center}H500"/>${curves}
    </svg>
    ${nodes.map((n,i)=>`<button type="button" class="node" data-action="node" data-value="${i}" style="grid-column:${Math.min(i+1,3)};grid-row:${i<2?'1 / -1':i-1}" aria-pressed="${i===active}">
      <span>${icon(n.icon||'file-text',15)} ${e(label(n.kind))}</span><b>${e(n.title)}</b></button>`).join('')}
   </div><div class="node-detail" aria-live="polite">${graphDetail(nodes[active])}</div>`;
}
export function graphDetail(n){
  return `<div><strong>${e(label(n.kind))} · ${e(n.title)}</strong><p>${e(n.reason)}</p></div>
    ${n.href?link(n.href,'Examiner','sm'):n.url?ext(n.url,'Source'):''}`;
}
export function exploreNode(nodes,value){
  const index=Number(value);
  if(!nodes?.[index])return;
  $$('.node').forEach((el,k)=>el.setAttribute('aria-pressed',k===index));
  $$('.relation-map svg>path').forEach((el,k)=>el.classList.toggle('highlight',k===index-1));
  $('.node-detail').innerHTML=graphDetail(nodes[index]);
}
