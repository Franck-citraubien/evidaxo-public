// Public bibliographic dossiers, independent of the nutrition and claims engine.
import {icon} from './icons.js';
import {fmtDate, nf, readJson} from './format.js';

// The static showcase has no search service and no account.
const showcase=()=>!!document.querySelector('meta[name="pe-showcase"]');
const escape = s => String(s ?? '').replace(/[&<>"']/g, c=>'&#'+c.charCodeAt(0)+';');
const href = (r) => r.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/'+r.pmid+'/' : 'https://clinicaltrials.gov/study/'+r.nct;
const ref = r => r.pmid ? 'PMID '+r.pmid : r.nct;
const version = r => JSON.stringify([r.revised||r.updated||r.date, r.title, r.status, r.notices, r.phase]);
const warning = r => r.notices?.length || [...(r.types||[]),r.title].some(t=>/erratum|retract|correction:|expression of concern|corrigendum/i.test(t));
const status = {RECRUITING:'Recrutement',NOT_YET_RECRUITING:'Recrutement prévu',COMPLETED:'Terminé',ACTIVE_NOT_RECRUITING:'En cours, sans recrutement',TERMINATED:'Arrêté',SUSPENDED:'Suspendu',WITHDRAWN:'Retiré',ENROLLING_BY_INVITATION:'Sur invitation',UNKNOWN:'Inconnu'};
// Only marks for the demonstration corpus may survive in this browser.
const storageKey = 'pharmaevidence:demo:lecture:v2';
const readJSON=async url=>{
  const r=await fetch(url,{cache:'no-store'});
  if(!r.ok) throw Error(url);
  return r.json();
};
let marks={};
let base,report,custom=[],offline=false,query='',busy=false,notice='',sample=null,filter='all',current;
let account=null, generation=0, controller;
export function resetMedicines({keepMarks=false}={}){
  generation++;controller?.abort();
  if(!keepMarks)marks={};
  account=null;custom=[];query='';busy=false;notice='';sample=null;filter='all';current=null;
}
const rows=()=>[...current.pubs,...current.trials.studies];
const key=r=>current.id+':'+ref(r);
const readMark=r=>marks[key(r)]?.version===version(r) ? marks[key(r)] : {};
const filterRows=()=>rows().filter(r=>({all:true,pub:!!r.pmid,trial:!!r.nct,unread:!readMark(r).read,kept:readMark(r).kept})[filter]);
const route=id=>(account?'#portefeuille/':'#')+(id==='apixaban'?'pharma':'pharma-'+id);
const hashRoute=()=>location.hash.slice(1).split('/').pop()||'pharma';
const inView=()=>document.querySelector('#med-watch');

export async function loadMedicines(lab=null){
  const requestId=++generation;
  account=lab;offline=false;
  [base,report]=await Promise.all(['pharma','pharma-status'].map(f=>readJSON('/data/'+f+'.json').catch(()=>null)));
  if(!lab){
    if (!showcase()) try { marks=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}; } catch {}
    return;
  }
  custom=[];
  try{
    const rows=(await lab.api('pharma')).dossiers;
    if(generation===requestId)custom=rows;
  }catch{if(generation===requestId)offline=true;}
}
export const isMedicine=h=>/^pharma(?:-[a-z]{3,48})?$/.test(h);

function showRows(){
  const view=inView(); if(!view||!current) return;
  const results=filterRows();
  const stats={pub:current.pubs.length,trial:current.trials.studies.length,
    kept:rows().filter(r=>readMark(r).kept).length,unread:rows().filter(r=>!readMark(r).read).length};
  const filters={all:'Tout',pub:'Publications',trial:'Essais',unread:'Non lus',kept:'Ma sélection'};
  const list=view.querySelector('#med-feed');
  view.querySelector('#med-count').textContent=nf(results.length)+' référence'+(results.length===1?'':'s');
  view.querySelector('#med-csv').disabled=!results.length;
  view.querySelector('#med-filters').innerHTML=Object.entries(filters).map(([v,label])=>
    `<button type="button" class="chip" data-filter="${v}" aria-pressed="${v===filter}">${label} ${stats[v]??rows().length}</button>`).join('');
  list.innerHTML=results.map(r=>{
    const m=readMark(r);
    const pub=!!r.pmid;
    const type=pub ? (r.types.find(t=>t!=='Journal Article' && !t.startsWith('Research Support'))||'Article') : (status[r.status]||r.status);
    return `<li data-id="${escape(r.pmid||r.nct)}">
      <div class="med-meta"><b>${pub?'Europe PMC':'ClinicalTrials.gov'}</b>
      <span>${pub?'Publié le':'Actualisé le'} ${escape(fmtDate(r.date||r.updated))}</span></div>
      <div class="med-citation">
      <a class="med-title" href="${escape(href(r))}" target="_blank" rel="noopener">${escape(r.title)} ${icon('arrow-up-right',14)}</a>
      <div class="med-info">${escape(ref(r))} · ${escape(type)}${pub ? ' · '+escape(r.journal||'Revue non renseignée') : r.phase?' · '+escape(r.phase):''}
      ${r.doi?` · <a target="_blank" rel="noopener" href="https://doi.org/${escape(r.doi)}">DOI ${escape(r.doi)}</a>`:''}</div>
      ${warning(r)?'<strong class="med-alert">Avis éditorial à vérifier dans la source</strong>':''}
      ${marks[key(r)]&&!m.version?'<strong class="med-alert">Référence modifiée, nouvelle lecture requise</strong>':''}
      </div>
      <div class="med-buttons">
        <button type="button" class="btn sm" data-mark="kept" aria-pressed="${!!m.kept}">${m.kept?'Retenu':'Retenir'}</button>
        <button type="button" class="btn sm ghost" data-mark="read" aria-pressed="${!!m.read}">${m.read?'Lu ✓':'Marquer lu'}</button>
      </div></li>`;
  }).join('') || '<li class="empty">Aucune référence dans ce filtre. Choisissez « Tout » pour retrouver le dossier.</li>';
}
function exportRows(){
  const col=v=>'"'+String(v??'').replace(/^\s*[=+@-]/,s=>"'"+s).replaceAll('"','""').replace(/[\r\n]+/g,' ')+'"';
  const lines=[['Molécule','Source','Référence','Titre','Date de publication ou mise à jour','Lien','DOI','Statut du registre','Alerte éditoriale','Lu','Retenu','Date du lot'],
    ...filterRows().map(r=>[current.name,r.pmid?'Europe PMC':'ClinicalTrials.gov',ref(r),r.title,r.date||r.updated,href(r),r.doi,r.status,warning(r)?'Vérifier':'',readMark(r).read?'Oui':'Non',readMark(r).kept?'Oui':'Non',current.end||base?.end])];
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(row=>row.map(col).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download=`Evidaxo-${current.id}-${filter}-${current.end||base?.end}.csv`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function details(d){
  const standard=base?.dossiers.some(x=>x.id===d.id);
  const known=standard||custom.some(x=>x.id===d.id);
  const finished=d.finished||base?.finished;
  const archived=standard&&!d.finished&&report?.state==='offline'&&report.finished===finished;
  const problem=!showcase()&&(d.error||!finished||(standard&&!d.finished&&!archived&&(report?.state!=='ok'||report.finished!==finished)));
  const stale=Date.now()-Date.parse(finished)>48*3600000;
  const date=finished?new Date(finished).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'Date indisponible';
  return `<aside class="run ${problem||stale?'attention':''}" role="status">${icon('activity',17)}
    <div><strong>${problem?'Collecte à vérifier · dernier lot conservé':stale?'Données de plus de 48 h':archived||showcase()?'Sélection de démonstration datée':known?'Dernière collecte':'Aperçu ponctuel'}</strong> · ${escape(date)}</div>
    <a href="/sources/">Sources et limites</a></aside>
    <section class="card pad med-dossier">
      <div class="cardhead"><div><h2>${escape(d.name)}</h2><div class="sub">${standard?'Dossier public':known?'Suivi du laboratoire':'Aperçu sans suivi'}${d.rxcui?' · RxCUI '+escape(d.rxcui):''}</div></div>
      <div class="med-actions">
        ${d.ema ? `<a class="btn sm" href="${escape(d.ema)}" target="_blank" rel="noopener">EMA · ${escape(d.example)} ${icon('arrow-up-right',14)}</a>`:''}
        ${standard||!account?.edit?'':`<button class="btn sm ${known?'':'primary'}" data-intent="${known?'unfollow':'follow'}" ${busy?'disabled':''}>${known?'Suspendre le suivi':'Suivre cette molécule'}</button>`}
      </div></div>
      <div class="med-numbers">
      <div><strong>${nf(d.count12m)}</strong>résultats sur 12 mois<small>Europe PMC · MEDLINE</small></div>
      <div><strong>${nf(d.pubs.length)}</strong>publications sélectionnées<small>Les plus récentes, après dédoublonnage</small></div>
      <div><strong>${nf(d.trials.studies.length)}</strong>essais sélectionnés<small>Dernières mises à jour sur ${nf(d.trials.total)} résultats</small></div>
      </div>
      ${!standard&&!known?(account?'<p class="note">Les suivis sont associés à votre laboratoire. Les mises à jour nécessitent un service de collecte actif.</p>':'<p class="note">Cette recherche est ponctuelle. <a href="/espace/#portefeuille/pharma">Ouvrir mon portefeuille pour configurer un suivi →</a></p>'):''}
    </section>
    <section class="card pad med-list">
      <div class="cardhead"><div><h2>Revue bibliographique</h2><div id="med-count" class="sub" aria-live="polite"></div></div>
       <button class="btn" id="med-csv" type="button">Exporter en CSV ${icon('file-text',15)}</button></div>
      <div class="chips" id="med-filters" aria-label="Filtrer les références"></div>
      <p class="note">Le CSV reprend le filtre affiché. Les marques de lecture et la sélection restent ${showcase()?'en mémoire jusqu’au rechargement de la page.':account||!standard?'en mémoire jusqu’au rechargement de la page ou à la déconnexion.':'dans ce navigateur.'}</p>
      <ul id="med-feed"></ul>
      <p class="note">Les essais sont triés par mise à jour, toutes périodes confondues. Une substance peut servir de comparateur. Vérifiez le protocole et les résultats dans les sources avant toute conclusion.</p>
    </section>`;
}
export function medicinePage(hash){
  const id=hash.slice(7)||'apixaban';
  const dossiers=[...(base?.dossiers||[]),...custom];
  const active=sample?.id===id?sample:dossiers.find(d=>d.id===id);
  if(current?.id!==active?.id) filter='all';
  current=active;
  if(sample?.id!==id) sample=null;
  return `<div id="med-watch">
    <div class="head"><div><h1>Veille médicament</h1><p>${account?'Consultez les dossiers publics et les suivis de votre laboratoire. <a href="#portefeuille">Retour au portefeuille →</a>':showcase()?'Explorez une sélection publique de molécules.':'Explorez une sélection publique ou recherchez une molécule dans Europe PMC et ClinicalTrials.gov.'}</p></div></div>
    ${showcase()?'':`<form id="med-search" class="card pad">
      <label for="med-term">Nom générique anglais</label>
      <div class="med-input"><input type="text" id="med-term" placeholder="Ex. metformin" value="${escape(query)}" maxlength="48" autocomplete="off" required aria-describedby="med-help" ${busy?'disabled':''}>
      <button class="btn primary" type="submit" ${offline||busy?'disabled':''}>${icon('search',17)}${busy?'Collecte en cours…':'Rechercher'}</button></div>
      <p class="note" id="med-help">La recherche transmet le nom public à RxNorm, Europe PMC et ClinicalTrials.gov. Un seul mot en anglais. Aucune donnée de patient ni information confidentielle.</p>
      <div id="med-message" role="status">${escape(offline?'Service local de recherche indisponible. Les derniers dossiers enregistrés restent consultables.':notice)}</div>
    </form>
    `}
    <nav class="chips med-links" aria-label="Molécules suivies">${dossiers.map(d=>`<a class="chip" href="${route(d.id)}" ${d.id===id?'aria-current="page"':''}>${escape(d.name)}${d.error?' · à vérifier':''}</a>`).join('')}</nav>
    ${active?details(active):'<p class="empty">Ce dossier n’est pas enregistré. Relancez une recherche ou ouvrez une molécule suivie.</p>'}
    </div>`;
}
function update(){
  const el=inView(); if(!el)return;
  el.outerHTML=medicinePage(hashRoute());
  showRows();
}
export const syncMedicineRows=showRows;
async function request(action,term){
  if(busy||offline||(!account?.edit&&action!=='preview'))return;
  const requestId=generation;
  controller=new AbortController();
  if(!/^[a-z]{3,48}$/i.test(term)){
    inView().querySelector('#med-message').textContent='Utilisez un seul nom générique anglais, de 3 à 48 lettres sans accent.';
    return;
  }
  busy=true;notice=action==='unfollow'?'Suspension du suivi…':'Interrogation des sources publiques…';
  const initialHash=location.hash;
  update();
  try{
    const response=await fetch('/api/pharma',{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1]||''},body:JSON.stringify({term,action}),signal:controller.signal});
    const result=await readJson(response);
    if(generation!==requestId)return;
    if(!response.ok||!result.dossier&&action!=='unfollow')throw Error(result.error||'Source indisponible');
    const d=result.dossier;
    if(!inView()||location.hash!==initialHash){notice='';return;}
    if(action==='follow')custom=[...custom.filter(x=>x.id!==d.id),d];
    if(action==='unfollow')custom=custom.filter(x=>x.id!==term);
    sample=d||null;
    query='';
    filter='all';
    notice=action==='unfollow'?'Suivi suspendu. Dernier dossier archivé.':action==='follow'?'Molécule enregistrée pour les prochaines collectes.':'Résultats de la recherche pour '+d.name+'.';
    history.replaceState(null,'',route(d?.id||'apixaban'));
  }catch(e){if(generation!==requestId)return;notice=e instanceof TypeError?'Service inaccessible. Le dernier dossier reste affiché.':e.message;}
  finally{if(generation===requestId){busy=false;update();}}
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='med-search')return;
  e.preventDefault();
  query=document.querySelector('#med-term').value.trim();
  request('preview',query.toLowerCase());
});
document.addEventListener('click',e=>{
  const el=e.target.closest('#med-watch button, #med-watch .med-links a');
  if(!el)return;
  if(el.tagName==='A'){notice='';query='';sample=null;filter='all';if(location.hash===el.hash)update();return;}
  if(el.id==='med-csv'){
    // In the laboratory space the export is recorded first; the public demo has no account.
    if(account)account.api('export-log',{kind:'medicines'}).then(exportRows,err=>{el.textContent=err.message});
    else exportRows();
    return;
  }
  const {filter:next,mark,intent}=el.dataset;
  if(intent){request(intent,current.id);return;}
  if(next){filter=next;showRows();document.querySelector(`[data-filter="${next}"]`)?.focus({preventScroll:true});return;}
  if(!mark)return;
  const id=el.closest('[data-id]').dataset.id;
  const r=rows().find(x=>(x.pmid||x.nct)===id);
  const m=readMark(r);
  marks[key(r)]={...m,version:version(r),[mark]:!m[mark]};
  try{
    if(!showcase()&&!account&&base?.dossiers.some(d=>d.id===current.id)){
      const retained=Object.entries(marks).filter(([id])=>base.dossiers.some(d=>id.startsWith(d.id+':')));
      localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(retained)));
    }
  }catch{document.querySelector('#med-message').textContent='Stockage indisponible. Les choix restent dans cet onglet.';}
  showRows();
  const target=document.querySelector(`[data-id="${id}"] [data-mark="${mark}"]`)||document.querySelector(`[data-filter="${filter}"]`);
  target?.focus({preventScroll:true});
});
