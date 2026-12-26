import {download} from '../download.js';
import {navigation,enhance} from '../produit/commun.js';
import {icon} from '../icons.js';

const page=document.body.dataset.page;
const $=s=>document.querySelector(s);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const mark=icon('arrow-up-right',18);
const arrow=`<i aria-hidden="true">${icon('arrow-up',18)}</i>`;
const routes={index:'Accueil',parcours:'Démos',metiers:'Métiers',veille:'Veille',confiance:'Contrôles',pilote:'Pilote'};
const cases=[
 ['nutrition','Micronutrition','Créatine','Quelle étude citer en formation ?','Vérifiez la population étudiée et reliez la publication au support de formation concerné.','Publication','Support de formation','micronutrition'],
 ['pharma','Pharmaceutique','Apixaban','Quel comparateur figure dans le protocole ?','Repérez les traitements comparés, puis retrouvez la fiche médicale concernée et préparez sa révision.','Protocole clinique','Fiche médicale','pharmaceutique'],
 ['dermo','Dermocosmétique','Extrait de thé vert','La voie d’application correspond-elle au produit ?','Examinez les limites des données sur la peau avant de reprendre une allégation.','Méthode de l’étude','Allégation à vérifier','dermocosmetique'],
 ['ingredients','Ingrédients','Collagène','Les formes étudiées sont-elles comparables ?','Comparez les formes de collagène et identifiez les dossiers techniques à relire avec vos clients.','Forme étudiée','Dossier technique','ingredients'],
 ['recherche','Recherche scientifique','Magnésium','Protocole ou résultats publiés ?','Distinguez la méthode proposée des résultats et documentez votre décision de tri.','Protocole','Grille de sélection','recherche-scientifique'],
];
const link=(url,title)=>`<a class="action" href="${url}">${title} ${arrow}</a>`;
if(page!=='index')document.title=routes[page]+' · Evidaxo';
navigation();
enhance();

function sectors(){
 $('main').innerHTML=`<section class="inner"><div class="heading"><h1>Choisissez votre<br><span>parcours métier</span></h1><p>Explorez un cas en dix étapes guidées, de la publication au quiz. Sources publiques, dossiers fictifs et accès sans compte.</p></div>
 <div class="split"><div class="choices">${cases.map((c,i)=>`<button data-index="${i}"><img src="/assets/produit/pictos/${c[0]==='recherche'?'innovation':c[0]}.svg" width="36" height="36" alt="">${c[1]}${icon('chevron-right',18)}</button>`).join('')}</div>
 <article class="example" aria-live="polite"></article></div></section>`;
 function select(i){
  const [id,sector,name,q,text,from,to,slug]=cases[i];
  document.querySelectorAll('.choices button').forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)));
  $('.example').dataset.sector=id;
  $('.example').innerHTML=`<div class="path">${from} ${icon('chevron-right',16)} ${to}</div><h2>${name}</h2><h3>${q}</h3><p>${text}</p>${link('/espace/?demo='+id+'&amp;visite=1','Commencer la démo')}<a class="sector-explain" href="/secteurs/${slug}/">Découvrir le secteur →</a>`;
 }
 $('.choices').onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.index)};
 select(0);
}
function report(data){
 const ds=data.dossiers;
 const date=esc(data.end.split('-').reverse().join('/'));
 $('main').innerHTML=`<section class="inner"><div class="heading"><h1>Veille <span>médicaments</span></h1><p>Démo publique · Sélection du ${date}. Les résultats ne sont pas exhaustifs.</p></div>
 <div class="filters"><label>Substance<select id="med">${ds.map((d,i)=>`<option value="${i}">${esc(d.name)}</option>`).join('')}</select></label>
 <label>Documents<select id="kind"><option value="">Tous les types</option><option>Publication</option><option>Essai clinique</option></select></label>
 <label>Recherche<input type="search" placeholder="Titre, PMID ou NCT"></label></div>
 <div class="result-head"><h2 aria-live="polite"></h2>${document.querySelector('meta[name="pe-showcase"]')?'':`<a class="plain" href="/espace/?visite=1#veille/collectes">Recherche personnalisée · Connexion ${mark}</a>`}</div><div class="results"></div></section>`;
 if(new URLSearchParams(location.search).get('type')==='trials')$('#kind').value='Essai clinique';
 function list(){
  const d=ds[+$('#med').value], query=$('input').value.trim().toLowerCase();
  const rows=[...d.pubs.map(p=>['Publication',p.title,p.date,'PMID '+p.pmid,'https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(p.pmid)+'/']),
   ...d.trials.studies.map(t=>['Essai clinique',t.title,t.updated,t.nct,'https://clinicaltrials.gov/study/'+encodeURIComponent(t.nct)])]
   .filter(r=>(!$('#kind').value||r[0]===$('#kind').value)&&(r[1]+' '+r[3]).toLowerCase().includes(query)).sort((a,b)=>String(b[2]).localeCompare(String(a[2])));
  $('h2').textContent=d.name+' · '+rows.length+' référence'+(rows.length>1?'s':'');
  $('.results').innerHTML=rows.map(([kind,title,when,id,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer"><small>${kind}<time>${esc(when?.split('-').reverse().join('/'))}</time></small><span lang="en">${esc(title)}</span><b>${esc(id)} ${mark}</b></a>`).join('')||'<p>Aucune référence dans cette sélection. <button class="clear-filters" type="button">Effacer les filtres</button></p>';
 }
 const params=new URLSearchParams(location.search);
 const requested=params.get('substance')||params.get('m');
 $('#med').selectedIndex=Math.max(0,ds.findIndex(d=>d.id===requested));
 $('.results').onclick=event=>{
  if(!event.target.matches('.clear-filters'))return;
  $('#kind').value='';$('input').value='';list();$('input').focus();
 };
 $('.filters').oninput=list;list();
}
if(page==='parcours')sectors();
else if(page==='veille'){
 fetch('/data/pharma.json').then(r=>r.json()).then(report).catch(()=>{
  $('main').innerHTML='<p>Relevé indisponible</p><a href="parcours.html">Voir les parcours métiers</a>';

 });
}

if(page==='pilote'){
 const form=$('.measure'), output=form.querySelector('output'), submit=form.querySelector('[type=submit]');
 const fields=[...form.querySelectorAll('input')];
 const update=()=>{
  const [before,after,read,kept,expected,found]=fields.map(field=>field.valueAsNumber);
  const optional=fields.slice(4).some(field=>field.value!==''||field.validity.badInput);
  const invalid=message=>{submit.disabled=true;output.value=message};
  if(fields.some(field=>field.validity.badInput||field.value&&!Number.isSafeInteger(field.valueAsNumber))){
   return invalid('Utilisez des nombres entiers pour chaque mesure.');
  }
  if(fields.slice(0,4).some(field=>field.value===''))return invalid('Complétez les quatre mesures pour comparer.');
  const invalidField=fields.find(field=>!field.validity.valid);
  if(invalidField)return invalid(invalidField.parentElement.textContent.trim()+' · Minimum '+invalidField.min+'.');
  if(kept>read)return invalid('Le nombre retenu dépasse le nombre examiné.');
  if(optional){
   if(!Number.isFinite(expected)||!Number.isFinite(found))return invalid('Complétez les deux champs facultatifs ou videz-les.');
   if(found>expected||found>read)return invalid('Le nombre retrouvé dépasse le nombre attendu ou examiné.');
  }
  const time=before===after?'Temps identique':Math.abs(before-after)+' min de '+(before>after?'moins':'plus');
  const results=[time,Math.round(100*kept/read)+' % des références retenues'];
  if(optional){
   const missed=expected-found;
   results.push(found+' sur '+expected+' articles clés retrouvés');
   if(missed)results.push(missed+' à rechercher manuellement');
  }
  submit.disabled=false;
  output.value=results.join(' · ');
  return true;
 };
 form.hidden=false;
 form.oninput=update;
 form.onreset=()=>{
  submit.disabled=true;
  form.querySelector('details').open=false;
  requestAnimationFrame(update);
 };
 window.addEventListener('pageshow',update);
 form.onsubmit=event=>{
  event.preventDefault();
  if(!update())return;
  const lines=['Evidaxo · Bilan d’essai',new Date().toLocaleDateString('fr-FR'),'',
   ...fields.filter(field=>field.value!=='').map(field=>field.parentElement.textContent.trim()+' · '+field.value),
   '',output.value,'','Mesures déclarées sur une tâche. La part retenue ne mesure pas l’exhaustivité de la recherche.',
   'À discuter avec le relecteur','[ ] Vérifier les références manquantes ou écartées.', '[ ] Revoir les supports concernés et décider de la suite.'];
  download('Evidaxo-bilan-essai.txt','text/plain;charset=utf-8',lines.join('\n'));
 };
}
