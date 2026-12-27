import {download as saveFile} from '../download.js';
import {navigation,enhance} from './commun.js';
navigation();
enhance();
const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const group=document.body.dataset.group;
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function select(btn){
 for(const el of btn.parentElement.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===btn));
}
const model=$('#template-table');
if(model){
 // The table is the only source of the example. Exclude visual mobile headers.
 const csvCell=cell=>{
  const text=cell.lastChild.textContent.trim().replaceAll('\u00a0',' ');
  const safe=/^[=+@-]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 const rows=[...model.rows].map(row=>[...row.cells].map(csvCell).join(';'));
 for(const button of all('[data-model]')){
  button.addEventListener('click',()=>{
   const type=button.dataset.model;
   const contents=type==='vierge'?[rows[0]]:rows;
   saveFile('evidaxo-'+document.body.dataset.entry+'-'+type+'.csv','text/csv;charset=utf-8','\ufeff'+contents.join('\r\n')+'\r\n');
  });
 }
 $('.model-files').hidden=false;
}
const guides=$('.guide-search');
if(guides){
 const localOnly=guides.hasAttribute('data-private-filter');
 const box=guides.querySelector('[type=search]'), count=guides.querySelector('[role=status]');
 const role=guides.elements.namedItem('role'),sector=guides.elements.namedItem('sector');
 const toggle=guides.querySelector('.toggle-guides');
 const storeFilters=()=>{
  if(localOnly)return;
  const filters=[box.value.slice(0,200),role?.value||'',sector?.value||''];
  try{history.replaceState({...history.state,guideFilters:filters},'')}catch{/* Back still works without filter persistence. */}
 };
 const words=value=>fold(value).replace(/\br\s*&\s*d\b/g,'recherchedeveloppement').replace(/[^\p{L}\d]+/gu,' ').trim();
 const items=all('.post-card').map(a=>[a,words([a.innerText,a.dataset.search,a.dataset.role,a.dataset.sector].join(' '))]);
 function filterGuides(){
  const terms=words(box.value).split(' ').filter(Boolean);
  let total=0;
  for(const [a,text] of items){
   const ok=(!role?.value||role.value===a.dataset.role)&&(!sector?.value||a.dataset.sector==='Tous secteurs'||sector.value===a.dataset.sector);
   a.hidden=!ok||!terms.every(t=>text.includes(t));
   if(!a.hidden)total++;
  }
  const selected=[role?.value,sector?.value].filter(Boolean).length;
  toggle.textContent=selected?'Filtres ('+selected+')':'Filtres';
  count.textContent=total+(localOnly?' article':' guide')+(total>1?'s':'');
  $('.empty-guides').hidden=total>0;
  guides.querySelector('[type=reset]').hidden=!(box.value||role?.value||sector?.value);
 }
 function updateGuides(){filterGuides();storeFilters()}
 toggle.addEventListener('click',()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true')));
 guides.addEventListener('input',updateGuides);
 guides.addEventListener('change',updateGuides);
 guides.addEventListener('reset',ev=>{
  ev.preventDefault();box.value='';
  if(role)role.value='';
  if(sector)sector.value='';
  updateGuides();box.focus();
 });
 guides.addEventListener('submit',ev=>{ev.preventDefault();$('.post-card:not([hidden])')?.focus()});
 window.addEventListener('pageshow',filterGuides);
 guides.hidden=false;
 const previous=!localOnly&&history.state?.guideFilters;
 if(Array.isArray(previous)){
  box.value=previous[0]||'';
  if(role)role.value=previous[1]||'';
  if(sector)sector.value=previous[2]||'';
 }
 filterGuides();
}
const finder=$('.finder');
if(finder){
 finder.hidden=false;
 for(const btn of all('[data-filter]'))btn.onclick=()=>{
  select(btn);
  const filter=btn.dataset.filter;
  for(const card of all('[data-state]')){
   card.hidden=filter==='test'?card.dataset.state==='À venir':Boolean(filter&&card.dataset.state!==filter);
  }
 };
 if(group==='secteurs'){
  for(const btn of all('[data-mode]'))btn.onclick=()=>{
   select(btn);
   for(const card of all('.directory-card')){
    const direct=btn.dataset.mode==='demo';
    const key=card.dataset.case;
    card.href=direct?'/espace/?demo='+key+'&visite=1':'/secteurs/'+card.dataset.key+'/';
    card.querySelector('.open-label').textContent=direct?'Tester la démo →':'Explorer le secteur →';
   }
  };
 }
 const input=finder.querySelector('input');
 if(input){
  input.oninput=()=>{
   const words=fold(input.value).split(/\s+/);
   for(const card of all('.directory-card'))card.hidden=!words.every(word=>fold(card.textContent).includes(word));
   $('.no-match').hidden=Boolean($('.directory-card:not([hidden])'));
  };
  $('.no-match button').onclick=()=>{input.value='';input.oninput();input.focus()};
 }
}
for(const block of all('[data-switch]')){
 const panels=[...block.querySelectorAll('.switch-pane')];
 block.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
  select(btn);panels.forEach((p,j)=>p.hidden=j!==i);
 });
}
for(const btn of all('[data-kind]'))btn.onclick=()=>{
 select(btn);all('[data-doc]').forEach(row=>row.hidden=btn.dataset.kind!=='all'&&row.dataset.doc!==btn.dataset.kind);
};
const quiz=$('.mini-quiz');
if(quiz)quiz.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
 select(btn);
 const output=quiz.querySelector('output');
 const ok=i===Number(quiz.dataset.correct);
 output.dataset.result=ok?'valid':'retry';
 output.textContent=(ok?'Bonne réponse. ':'À revoir. ')+output.dataset.reason;
});
const todo=$('.todo');
if(todo){
 const fields=all('.todo input');
 const sync=()=>{
  const count=fields.filter(c=>c.checked).length;
  todo.querySelector('output').value=count+' / '+fields.length;
  todo.querySelector('progress').value=count;
 };
 todo.onchange=sync;
 todo.onreset=()=>requestAnimationFrame(sync);
 window.addEventListener('pageshow',sync);
 const download=todo.querySelector('[data-export]');
 download.hidden=false;
 download.onclick=()=>{
  const lines=['Evidaxo · Fiche de préparation', $('h1').innerText, todo.querySelector('b').textContent,'',
   ...fields.map(c=>(c.checked?'[x] ':'[ ] ')+c.parentElement.textContent.trim()),'',
   'Indicateur', $('.worksheet h3 + p').textContent,'','Référence publique', ...all('.proofline a[target]').map(a=>a.href),
   '','Exercice sur dossier fictif. Relecture humaine indispensable. Cette fiche ne vaut pas validation.'];
  saveFile('Evidaxo-'+document.body.dataset.entry+'.txt','text/plain;charset=utf-8',lines.join('\n'));
 };
}

// Recalculate the dated example from public identifiers only.
const evidence=$('.evidence');
if(evidence){
 const buttons=all('[data-provider]');
 const records=all('[data-origins]').map(row=>({row,keys:row.dataset.origins.split(' ')}));
 const labels=new Map(buttons.map(b=>[b.dataset.provider,b.firstChild.textContent.trim()]));
 function recount(){
  const selected=new Set(buttons.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.provider));
  for(const button of buttons)button.disabled=selected.size===1&&selected.has(button.dataset.provider);
  let distinct=0,total=0;
  for(const {row,keys} of records){
   const included=keys.filter(k=>selected.has(k));
   row.hidden=!included.length;
   if(!included.length)continue;
   distinct++;
   total+=included.length;
   row.querySelector('span').textContent=included.map(k=>labels.get(k)).join(' · ');
  }
  $('[data-total]').textContent=total;
  $('[data-distinct]').textContent=distinct;
  $('[data-overlap]').textContent=total-distinct;
 }
 for(const button of buttons)button.onclick=()=>{
  button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
  recount();
 };
 evidence.querySelector('.filter').hidden=false;
}

// One prepared study from the public exercise. This is separate from results returned by a live search.
const committee=$('.committee-line');
if(committee){
 const pair=committee.querySelector('[data-pair]');
 const {pmid,registry}=committee.dataset;
 const nct=registry.split('/').pop();
 if(/^[0-9]+$/.test(pmid)&&/^NCT[0-9]{8}$/.test(nct)){
  pair.hidden=false;
  pair.addEventListener('click',()=>{
   const header='Essai;Type;PMID;Registre;Comparateur;Publication;Fiche du registre;Statut';
   const row=['ROXI-APEX','Protocole',pmid,nct,'Apixaban','https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/',registry,'Rapprochement manuel à vérifier'];
   saveFile('Evidaxo-ROXI-APEX.csv','text/csv;charset=utf-8','\ufeff'+header+'\r\n'+row.join(';')+'\r\n');
  });
 }
}

// Export only the published example. No input, network request, storage or tracking.
const caseDownload=$('[data-case-download]');
if(caseDownload){
 caseDownload.hidden=false;
 $('.save-note').hidden=false;
 caseDownload.addEventListener('click',()=>{
  const text=selector=>$(selector).textContent.trim();
  const lines=[
   'Evidaxo · Exercice sur dossier fictif',text('h1'),'',text('.review-sheet figcaption'),
   text('#example-title'),text('.explain p'),'',
   ...all('.review-sheet section').flatMap(section=>[section.querySelector('h3').textContent,section.querySelector('p').textContent,'']),
   text('.review-result p'),'','À tester en équipe',text('.proof-test h2+p'),
   text('.proof-test h3'),text('.proof-test h3+p'),'',
   'Références à vérifier',...all('.proofline a[target]').map(a=>a.href),
   '','Grille à compléter pendant la relecture',
   '[ ] Source retrouvée et version vérifiée','[ ] Réserve identifiée','[ ] Décision motivée',
   'Motif de la décision ________________________','Prochaine vérification ________________________','',
   'Document de travail fictif. La décision appartient à votre équipe.'
  ];
  saveFile('Evidaxo-exercice-'+document.body.dataset.entry+'.txt','text/plain;charset=utf-8','\ufeff'+lines.join('\r\n'));
 });
}
