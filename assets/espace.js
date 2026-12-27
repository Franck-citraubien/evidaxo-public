import {guideButton,labGuide,closeGuide} from './produit/guide.js';
import { $, resources, $$, e, icon, num, day, roleNames, sectors, frequency, label, brand, button, submit, input, hidden, area, select, ext, title, tag, empty, link, price, loading, refLink, citation, reviewTag, reviewLabels, stageTag, stageLabels, errorBox, statusLine, planFor, has, isAdmin, canEdit, canReview, locked, csv, download, modal, toast, graph, exploreNode } from './espace-ui.js';
import {loadMedicines,medicinePage,resetMedicines,syncMedicineRows,isMedicine} from './medicaments.js';
import {demo} from './espace-demo.js';

const root=$('#app'), params=new URLSearchParams(location.search);
const nav=[
 ['accueil','Aujourd’hui','activity'],
 ['veille','Veille','newspaper','watch'],
 ['copilote','Interroger','message-square-text','copilot'],
 ['avis','Réviser','scale','review'],
 ['academie','Académie','graduation-cap','academy'],
 ['radar','Radar','radar','radar'],
 ['bibliotheque','Référentiel','book-open','hub'],
 ['administration','Gouvernance','user-round'],
 ['portefeuille','Portefeuille','flask-conical','watch'],
 ['impacts','Carte des impacts','git-fork','impact'],
 ['revisions','Points à revoir','list-checks','impact'],
 ['sources','Sources','refresh-cw'],
 ['offres','Abonnement','file-text'],
 ['securite','Sécurité','shield-check']
];
let s, route='', ref='', ticket, returnTo='', epoch=0;
let askSettings={}, query={}, result, comparison=[], filters={}, currentNodes=[], lastAnswer, lastQuiz;
let collecting=false, activeCollection='';
let debtFilters={}, relationFilter='', lastRegister=[];
let radarPage=1, focused=null, cited=null;
const actions={
 logout:'Déconnexion',verify:'Confirmer mon adresse',revoke:'Fermer toutes mes sessions',
 'mfa/start':'Configurer', 'mcp/token':'Créer un jeton', portal:'Gérer dans Stripe test'
};
const email=input('email','Adresse professionnelle','','type="email" required autocomplete="email" maxlength="150" placeholder="prenom@laboratoire.fr"');
const password=input('password','Mot de passe · 12 caractères minimum','','type="password" minlength="12" maxlength="256" required autocomplete="new-password"');
const otp=required=>input('otp',required?'Code temporaire':'Code temporaire si double authentification','','inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" '+(required?'required':''));
const split=v=>String(v||'').split(/[;,]/).map(t=>t.trim()).filter(Boolean);
const dateTime=value=>value?new Date(value).toLocaleString('fr-FR'):'';
const desc=(obj,id)=>obj.find(x=>x.id===id);
const form=(op,fields,cta='',cls='stack')=>`<form data-form="${op}" class="${cls}">${fields}${cta?submit(cta):''}</form>`;
const opButton=(op,text=actions[op],cls='')=>button(text,op,'',cls);
const activePlanFor=state=>state.local&&state.billing.status==='sandbox'||['active','trialing'].includes(state.billing.status);
const activePlan=()=>activePlanFor(s);

async function api(path,body) {
 const opts={cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}};
 if(body!==undefined){
  opts.method='POST';
  opts.headers['X-CSRFToken']=document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1]||'';
  if(body instanceof FormData)opts.body=body;
  else{opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body);}
 }
 const response=await fetch('/api/'+path,opts);
 const payload=await response.json().catch(()=>({error:response.status===403?'Session expirée. Actualisez cette page.':'Service indisponible. Vérifiez le serveur de votre espace.'}));
 if(response.status===401&&s?.user){
  resetSession();s=await api('state');
  navigate('connexion');
 }
 if(!response.ok||payload.error)throw Object.assign(new Error(payload.error||'Demande refusée.'),{status:response.status});
 return payload;
}
function resetSession(){
 refreshPending=false;
 resetMedicines();
 activeCollection='';
 lastAnswer=lastQuiz=result=ticket=null;
 askSettings={};query={};comparison=[];filters={};currentNodes=[];lastRegister=[];returnTo='';debtFilters={};relationFilter='';radarPage=1;focused=cited=null;
 $('#dialog').close();$('#dialog').innerHTML='';root.innerHTML='';
}
function navigate(path){
 if(location.hash==='#'+path)render();
 else location.hash=path;
}
function gate(){
 const register=route==='inscription',forgot=route==='oubli';
 const plan=params.get('plan')||'pilot';
 const confirm=ticket?.op==='verify';
 const heading=ticket?({verify:'Confirmer votre adresse',accept:'Rejoindre votre équipe',reset:'Nouveau mot de passe',sent:'Consultez votre messagerie','sso-code':'Code temporaire','sso-refus':'Connexion SSO refusée'})[ticket.op]:register?'Créer mon espace':forgot?'Retrouver mon accès':'Se connecter';
 let body;
 if(ticket){
  body=`<p>${e(ticket.message||'Ce lien est valable 30 minutes et ne peut servir qu’une fois.')}</p>`;
  if(ticket.op==='sso-code')body+=form('sso-code',otp(true),'Valider');
  if(confirm)body+=opButton('verify',undefined,'primary');
  else if(['reset','accept'].includes(ticket.op))body+=form(ticket.op,password,'Enregistrer mon mot de passe');
 }else if(register){
  body=form('register',input('organization','Laboratoire ou organisation','','required autocomplete="organization" maxlength="100"')+
   select('sector','Secteur',sectors,Object.hasOwn(sectors,params.get('sector'))?params.get('sector'):'nutrition')+email+password+
   select('plan','Formule souhaitée',s.plans.map(p=>[p.id,p.name+' · '+price(p)]),plan)+
   `<p class="small">${s.local?'Essai local, sans débit. Travaillez exclusivement sur des dossiers fictifs.':'Inscription sans débit. L’activation de l’offre se fait séparément.'}</p>`,'Créer mon compte');
 }else if(forgot)body=s.local?statusLine('L’envoi de courriels de récupération est désactivé sur le serveur de test.','warning'):form('forgot',email,'Recevoir un lien');
 else body=form('login',email+input('password','Mot de passe','','type="password" required autocomplete="current-password" maxlength="256"')+otp(false)+`<a href="#oubli">Mot de passe oublié ?</a>`,'Se connecter');
 const swap=register||forgot||ticket?'<a href="#connexion" data-clear>Retour à la connexion</a>':'Pas encore de compte ? <a href="#inscription">Créer un espace</a>';
 return `<header class="public-head">${brand}${link('/assets/essai/parcours.html','Voir les démos','sm primary')}</header>
 <main id="content" class="auth" tabindex="-1">
 <div class="auth-art"><span class="overline">Espace laboratoire</span>
 <h2>De la publication<br><em>à la décision</em></h2>
 <p>Votre veille, vos dossiers et vos formations au même endroit.</p></div>
 <section class="auth-form stack">${s.local?tag('Environnement de test','green'):''}<h1>${heading}</h1>${body}<p class="small">${swap}</p></section></main>${resources}`;
}
function shell(){
 const row=nav.find(n=>n[0]===(route==='fiche'?'veille':route))||nav[0];
 const section=nav.map(([key,name,ic,feature],i)=>`${[0,8,11].includes(i)?`<p class="nav-group">${i===0?'Parcours':i===8?'Dossiers':'Espace'}</p>`:''}<a href="#${key}" ${key===row[0]?'aria-current="page"':''}>${icon(ic,17)}${name}${feature&&!has(s,feature)?icon('lock',13):''}</a>`).join('');
 return `<div class="shell">
 <aside id="sidebar">${brand}<div class="tenant"><strong>${e(s.org.name)}</strong><small>${e(sectors[s.org.sector]||s.org.sector)} · ${e(planFor(s)?.name)}</small></div>
 <nav aria-label="Mon espace">${section}</nav>
 <div class="profile"><b>${e(s.user.email)}</b><small>${e(roleNames[s.user.role])}</small>${opButton('logout',undefined,'ghost sm')}</div></aside>
 <div class="workspace"><header class="topbar"><button class="icon-btn" type="button" aria-controls="sidebar" aria-expanded="false" aria-label="Menu" data-action="menu">${icon('menu',22)}</button><strong>${row[1]}</strong>${s.local?tag('Test local','green'):''}
 <div class="actions">${guideButton}${link('#veille','Rechercher','ghost sm','search')}${link('#securite',s.user.email.slice(0,2).toUpperCase(),'avatar')}</div></header>
 <p id="update-note" class="small" role="status" ${refreshPending?'':'hidden'}>Nouvelles données disponibles. <span>Au prochain changement de page.</span>${button('Actualiser','update-now','','sm')}</p>
 <main tabindex="-1" id="content" class="stack">${loading('Chargement…')}</main>
 <footer>${s.local?'Données publiques et dossiers fictifs uniquement. ':''}<a href="#sources">État des sources</a> · <a href="/securite/">Sécurité</a> · <a href="/ia/">IA et contrôle humain</a> · <a href="/#tarifs">Tarifs</a></footer>
 </div></div>`;
}
async function render(keep=false){
 closeGuide();
 const seq=++epoch;
 resetMedicines({keepMarks:Boolean(s.user)});
 $('#dialog').close();
 const fragment=location.hash.slice(1);
 const token=fragment.match(/^(verify|accept|reset)=([a-zA-Z0-9_-]+)$/);
 if(token){ticket={op:token[1],value:token[2]};history.replaceState(null,'',location.pathname+'#confirmation');}
 else if(fragment==='sso-code'||fragment==='sso-refus'){
  ticket={op:fragment,message:fragment==='sso-code'?'Saisissez le code de votre application d’authentification.':'Connexion SSO refusée. Demandez une invitation à votre administrateur ou utilisez votre mot de passe.'};
  history.replaceState(null,'',location.pathname+'#confirmation');
 }else if(fragment!=='confirmation')ticket=null;
 const parts=location.hash.slice(1).split('/');
 route=parts[0]||'accueil';ref=parts[1]||'';
 if(route!=='fiche')cited=null;
 if(!s.user||ticket){
  if(!s.user&&nav.some(n=>n[0]===route))returnTo=fragment;
  root.innerHTML=gate();
  document.title=$('h1').textContent+' · Evidaxo';
 }else{
  const prevScroll=$('#sidebar')?.scrollTop||0;
  const item=nav.find(n=>n[0]===route);
  if(!item&&route!=='fiche')route='accueil';
  document.title=(item?.[1]||'Mon espace')+' · Evidaxo';
  root.innerHTML=shell();$('[data-guide]').disabled=true;$('#sidebar').scrollTop=prevScroll;
  const view={accueil:home,veille:search,fiche:record,portefeuille:portfolio,copilote:copilot,radar,impacts,revisions:debt,avis:reviews,academie:academy,bibliotheque:documents,sources,administration:admin,offres:plans,securite:security}[route];
  let page;
  try{
   if(!activePlan()&&!['offres','administration','securite','sources'].includes(route))page=title('Activez votre offre')+empty('Votre compte est confirmé. Les modules seront disponibles après activation de votre formule.',link('#offres','Voir mon abonnement','primary'),'lock');
   else if(item?.[3]&&!has(s,item[3]))page=locked(item[1]);
   else if(route==='portefeuille'&&isMedicine(ref)){
    await loadMedicines({api,edit:canEdit(s)});
    if(seq!==epoch)return;
    page=medicinePage(ref);
   }else page=await view();
  }catch(err){page=errorBox(err.message)+link('#veille','Retour à la veille');}
  if(seq!==epoch)return;
  $('#content').innerHTML=page;
  if($('#med-watch')){syncMedicineRows();labGuide('medicaments')}
  else labGuide(route==='veille'&&ref==='collectes'?'collectes':route);
  $('[data-guide]').disabled=false;
  if(ref&&!['fiche','impacts'].includes(route)){
   const picked=$$('[data-entity]').find(el=>encodeURIComponent(el.dataset.entity)===ref);
   if(picked){picked.classList.add('picked');picked.tabIndex=-1;picked.focus({preventScroll:true});picked.scrollIntoView({block:'center'});return;}
  }
 }
 if(!keep){window.scrollTo(0,0);$('#content').focus({preventScroll:true});}
}
function displayError(error,el){
 const panel=el?.closest('form, dialog[open], .auth-form')||$('#content')||root;
 $('.notice[role="alert"]',panel)?.remove();
 panel.insertAdjacentHTML('beforeend',errorBox(error.message||'Échec de la demande.'));
 const alert=$('.notice[role="alert"]',panel);
 if(error.status===409&&/version (?:modifiée|actuelle)|conflit de version/i.test(error.message)){
  alert?.insertAdjacentHTML('beforeend',button('Relire la version actuelle','reload-version','','sm'));
 }
 alert?.scrollIntoView({block:'nearest'});
}
async function guard(el,fn){
 const fields=el.matches('form')?$$('button',el):[el];
 // Disabling drops the keyboard focus: give it back once the action is done.
 const focusedButton=fields.find(x=>x===document.activeElement);
 fields.forEach(x=>x.disabled=true);el.setAttribute('aria-busy','true');
 try{await fn();}catch(err){displayError(err,el.isConnected?el:null);}
 finally{
  fields.forEach(x=>x.disabled=false);el.removeAttribute('aria-busy');
  if(focusedButton?.isConnected){
   const dialog=$('#dialog');
   if(dialog.open&&!dialog.contains(focusedButton))dialog.addEventListener('close',()=>focusedButton.focus(),{once:true});
   else if(document.activeElement===document.body)focusedButton.focus({preventScroll:true});
  }
 }
}
async function mutate(op,d={}){
 if(['verify','accept','reset'].includes(op))d.token=ticket?.value;
 const ret=await api(op,d);
 if(['portal','checkout'].includes(op)){
  const pay=new URL(ret.url);
  if(pay.protocol!=='https:'||!['checkout.stripe.com','billing.stripe.com'].includes(pay.hostname))throw Error('Adresse de paiement refusée.');
  location.assign(pay.href);return;
 }
 if(op==='mfa/start'){
  modal('Double authentification',`<p>Ajoutez cette clé à votre application d’authentification avec un code à six chiffres renouvelé toutes les 30 secondes.</p><code>${e(ret.secret)}</code>${form('mfa/confirm',otp(true),'Confirmer l’activation')}`);return;
 }
 if(op==='mcp/token'){
  modal('Jeton personnel',`<p>Le jeton expire dans huit heures et remplace le précédent. Conservez-le dans votre gestionnaire de secrets.</p><code>${e(ret.token)}</code>`);return;
 }
 const destination=returnTo;
 const next=await api('state');
 if(next.user?.id!==s.user?.id)resetSession();
 refreshPending=false;s=next;
 if(['register','forgot'].includes(op)){
  ticket=ret.token&&s.local?{op:'verify',value:ret.token,message:'Aucun courriel envoyé en mode local. Confirmez directement pour tester votre espace.'}:{op:'sent',message:'Si la demande est recevable, vous recevrez un lien valable 30 minutes.'};
  navigate('confirmation');return;
 }
 if(ret.ssoLogin){location.assign(new URL(ret.ssoLogin).pathname);return;}
 if(['login','accept','verify','sso-code'].includes(op)){ticket=null;navigate(destination||'accueil');return;}
 if(['logout','revoke','reset'].includes(op)){ticket=null;navigate('connexion');return;}
 if(op==='ask'){
  askSettings={scope:d.scope,kind:d.kind,from:d.from,to:d.to};
  lastAnswer=s.history.find(item=>item.answerId===ret.answerId);
 }
 if(op==='quiz')lastQuiz={...ret,id:d.id,choice:Number(d.choice),version:Number(d.version)};
 if(op==='course'||op==='course/edit')lastQuiz=null;
 if(['document','document/status','remove','plan'].includes(op))lastAnswer=null;
 await render(!['ask'].includes(op));
 if(op==='quiz'){
  const result=$('#quiz-result');
  if(result){result.focus();return;}
 }
 if(op==='claim/extract'){
  const target=$$('[data-claim-doc]').find(el=>el.dataset.claimDoc===d.id&&!el.hasAttribute('data-outdated'));
  if(ret.candidates&&target){target.focus({preventScroll:true});target.scrollIntoView({block:'center'});}
  toast(!ret.candidates?'Aucune phrase repérée. Relisez le document.':ret.candidates===1?'Une phrase à examiner':num(ret.candidates)+' phrases à examiner');
  return;
 }
 if(op==='ask'){
  if(lastAnswer)$('#latest-answer')?.focus({preventScroll:true});
  else toast('Cette réponse a changé. Relancez votre question.');
  return;
 }
 if(op==='invite'&&ret.token&&s.local){
  const href=location.origin+'/espace/#accept='+encodeURIComponent(ret.token);
  modal('Invitation locale',`<p>Aucun message envoyé en mode test. Copiez ce lien dans une fenêtre privée pour ouvrir le compte invité. Il expire dans 30 minutes.</p><code>${e(href)}</code>${button('Copier le lien','copy-invite','','primary','copy')}`);return;
 }
 toast(({document:canReview(s)?'Dépôt reçu. Cette version attend une approbation.':'Dépôt reçu. Le texte apparaîtra après approbation.',
 'document/status':d.status==='approved'?'Version approuvée. Le copilote peut la citer.':'Version obsolète. Le copilote ne la citera plus.',
 read:d.read?'Référence marquée comme lue':'Référence marquée comme non lue',invite:s.local?'Lien de test créé':'Invitation envoyée',review:'Revue scientifique enregistrée',quiz:'Prochaine révision le '+day(ret.due),plan:'Offre de test modifiée'})[op]||'Modification enregistrée');
}
function handleForm(event){
 const f=event.target, op=f.dataset.form;
 if(!op)return;
 event.preventDefault();
 guard(f,async()=>{
  const data=new FormData(f), d=Object.fromEntries(data);
  if(op==='claim'&&d.axis==='evidence'&&d.status==='supported'&&!d.refVersion){
   d.ref=d.ref.trim();
   if(!d.ref)throw Error('Indiquez une référence pour étayer cette allégation.');
   const {record:x,approvalBlocked}=await loadRecord(d.ref);
   if(approvalBlocked)throw Error('Source à vérifier. Impossible de la retenir comme preuve.');
   const values=Object.entries({...d,refVersion:x.version}).map(([key,value])=>hidden(key,value)).join('');
   modal('Vérifier la source',`<p>${e(x.id)} · ${e(x.title)}</p><p>${e(d.note)}</p>${form('claim',values+button('Corriger','close','','sm')+submit('Confirmer la source','primary'),'','line')}`);
   return;
  }
  if(op==='collect'){
   if(d.action==='stop')return runCollection(d,f);
   d.term=d.term.trim().replace(/ +/g,' ');
   d.sources=data.getAll('sources');
   d.public=data.has('public');
   if(!/^[\p{L}0-9][\p{L}0-9 '’(),-]{2,79}$/u.test(d.term)||!/\p{L}/u.test(d.term)||/\d{7,}/.test(d.term))throw Error('Saisissez un terme public de 3 à 80 caractères, sans adresse, numéro personnel ni lien.');
   if(!d.sources.length)throw Error('Sélectionnez au moins une source.');
   if(!d.public)throw Error('Confirmez que le terme est public.');
   return runCollection(d,f);
  }
  if(['search','ask'].includes(op)&&d.from&&d.to&&d.from>d.to)throw Error('La date de début doit précéder la date de fin.');
  if(op==='search'){query=d;await render(true);return;}
  if(op==='radar'){filters=d;radarPage=1;await render(true);return;}
  if(op==='debt'){debtFilters=d;await render(true);return;}
  if(op==='impact'){relationFilter='';navigate('impacts/'+encodeURIComponent(d.id));return;}
  if(op==='member')d.active=d.active==='true';
  if(op==='connector'){d.action='save';d.trustEmail=d.trustEmail==='true';d.enforced=d.enforced==='true';}
  if(op==='quiz')d.choice=Number(d.choice);
  if(op==='course/edit'||op==='case')d.audience=data.getAll('audience');
  if(op==='case'||op==='comparison')d.refs=split(d.refs);
  if(op==='comparison')d.refVersions=JSON.parse(d.refVersions);
  if(op==='settings'){d.retention=Number(d.retention);d.reviewDays=Number(d.reviewDays);}
  if(op==='product'||op==='document')d.topics=split(d.topics);
  if(op==='document'){
   if(d.file?.size){
    if(d.file.size>2000000)throw Error('Fichier trop volumineux. Maximum 2 Mo.');
    data.delete('topics');d.topics.forEach(t=>data.append('topics',t));
    return mutate(op,data);
   }
   delete d.file;
   if(!d.text.trim())throw Error('Ajoutez un fichier ou un texte de test.');
  }
  await mutate(op,d);
 });
}
const logExport=kind=>api('export-log',{kind});
async function click(b){
 if(b.dataset.action==='scim-token'){
  const {token}=await api('connector',{action:'scim-token'});
  await render(true);
  modal('Jeton SCIM',`<p>Affiché une seule fois. Enregistrez-le dans votre fournisseur d’identité.</p><code>${e(token)}</code>`);return;
 }
 if(b.dataset.action==='scim-revoke'){await api('connector',{action:'scim-revoke'});await render(true);toast('Jeton révoqué');return;}
 const {action:a,value:v}=b.dataset;
 if(a==='update-now'){
  if($('#content [data-edited]')||collecting||comparison.length){
   toast('Terminez la saisie ou la comparaison avant d’actualiser.');return;
  }
  await changePage();return;
 }
 if(a==='show-queue'){
  filters={queue:v};radarPage=1;navigate('radar');return;
 }
 if(a==='queue'){
  const group=b.closest('#worklist');
  for(const item of $$('[data-action="queue"]',group))item.setAttribute('aria-pressed',String(item===b));
  for(const panel of $$('[data-panel]',group))panel.hidden=panel.dataset.panel!==v;
  return;
 }
 if(a==='menu'){
  const opened=$('.shell').classList.toggle('open');
  b.setAttribute('aria-expanded',String(opened));
  if(opened)$('#sidebar [aria-current]')?.focus();
  else queueMicrotask(()=>{if(b.isConnected&&!b.disabled)b.focus()});
  return;
 }
 if(a==='close'){$('#dialog').close();return;}
 if(a==='copy-invite'){await navigator.clipboard.writeText($('#dialog code').textContent);b.textContent='Copié';return;}
 if(a==='node'){exploreNode(currentNodes,v);return;}
 if(a==='read'||a==='unread'){
  const pos=$$('#queue-read summary').indexOf(b.closest('details')?.querySelector('summary'));
  await mutate('read',{ref:v,read:a==='read'});
  if(pos>=0)($$('#queue-read:not([hidden]) summary')[pos]||$('#queue-read:not([hidden]) summary')||$('#worklist [aria-pressed=true]'))?.focus({preventScroll:true});
  return;
 }
 if(a==='clear-comparison'){comparison=[];await render(true);return;}
 if(a==='search-page'){query.page=Number(v);await render(true);$('#search-results')?.focus();return;}
 if(a==='suggest-query'){query={...query,q:v,page:1};await render(true);$('#search-results')?.focus();return;}
 if(a==='reset-search'){query={};comparison=[];await render(true);return;}
 if(a==='ask-sample'){$('[name=question]').value=v;$('[name=question]').focus();return;}
 if(a==='follow'){modal('Suivre cette substance',topicForm({name:v}));return;}
 if(a==='check-doi'){
  const previous=epoch;
  b.disabled=true;b.textContent='Contrôle en cours…';
  try{
   const data=await api('check-doi',{ref:v});
   if(epoch!==previous)return;
   modal('Vérification du DOI',`<p>${e(data.doi)}</p>${data.sources.map(x=>`<article class="item"><strong>${e(x.name)}</strong><p>${x.metadata?ext(x.metadata.url,'DOI concordant · '+x.metadata.value):'Non vérifié · consulter la source'}</p></article>`).join('')}<small>Ce rapprochement contrôle l’identifiant du document. La qualité scientifique reste à évaluer.</small>`);
  }catch(err){if(previous===epoch)toast(err.message);}
  finally{b.disabled=false;b.textContent='Vérifier avec Crossref et OpenAlex';}
  return;
 }
 if(a==='collect-state'){await render(true);return;}
 if(a==='collect-edit'){
  const x=desc(s.collections,v), f=$('form.collection-form');
  f.dataset.edited='true';
  $('[name=term]',f).value=x.term;
  $('[name=frequency]',f).value=x.frequency;
  $('[name=synonyms]',f).value=x.terms.slice(1).join(', ');
  $$('[name=sources]',f).forEach(box=>box.checked=x.sources.some(src=>src.id===box.value));
  const extra=$('[data-extra-sources]',f);
  extra.open=Boolean($('[name=synonyms]',f).value||$('input:checked',extra));
  const setup=f.closest('details');
  if(setup)setup.open=true;
  confirmCollection(f);
  $('[name=term]',f).focus();f.scrollIntoView({block:'start'});return;
 }
 if(a==='collect-refresh')return runCollection({id:v,action:'refresh'},b.closest('article')).catch(err=>{if(b.isConnected)b.closest('article').insertAdjacentHTML('beforeend',errorBox(err.message));});
 if(a==='collect-stop'){
  const x=desc(s.collections,v);
  modal('Retirer la collecte',`<p>Les recherches pour « ${e(x.term)} » seront arrêtées. Les notices provenant uniquement de cette collecte seront retirées du catalogue du laboratoire.</p>${form('collect',hidden('id',v)+hidden('action','stop'),'Confirmer le retrait')}`);
  return;
 }
 if(a==='collect-results'){query={collection:v,topic:desc(s.collections,v).term,limit:'100'};comparison=[];navigate('veille');return;}
 if(a==='broaden-search'){query={q:v};navigate('veille');return;}
 if(a==='lookup'){query={topic:v};navigate('veille');return;}
 if(a==='edit-topic'){modal('Modifier le suivi',topicForm(desc(s.topics,v)));return;}
 if(a==='edit-product'){modal('Modifier le produit',productForm(desc(s.products,v)));return;}
 if(a==='results-export'){await logExport('references');exportResults();return;}
 if(a==='radar-clear'){filters={};radarPage=1;await render(true);return;}
 if(a==='radar-page'){radarPage=Number(v);await render(true);$('#radar-results')?.focus();return;}
 if(a==='comparison'){await compare();return;}
 if(a==='debt-export'){
  await logExport('revisions');
  csv('pharmaevidence-revisions',[['Catégorie','Titre','Priorité','Raison','Identifiant','Règle'],...filteredDebt().map(x=>[x.kind,x.title,label(x.level),x.reason,x.ref,x.rule])]);return;
 }
 if(a==='reload-version'){
  const inside=b.closest('dialog[open]');
  const hint=`<p>Le formulaire va être remplacé. Copiez votre saisie si vous souhaitez la conserver.</p><div class="actions">${button('Conserver ma saisie',inside?'reload-cancel':'close','','sm')}${button('Recharger','reload-confirm','','primary')}</div>`;
  if(inside){
   b.hidden=true;b.insertAdjacentHTML('afterend',`<div data-reload>${hint}</div>`);
   $('[data-action=reload-cancel]',inside).focus();return;
  }
  modal('Relire la version actuelle',hint);return;
 }
 if(a==='reload-cancel'){
  const hint=b.closest('[data-reload]'),trigger=hint.previousElementSibling;
  hint.remove();trigger.hidden=false;trigger.focus();return;
 }
 if(a==='reload-confirm'){location.reload();return;}
 if(a==='task-close'){
  const task=s.debt.find(t=>t.kind==='Impact'&&t.id===v);
  if(!task){toast('Cette tâche a changé. Actualisez la liste.');return;}
  const context=`<p><strong>${e(task.title)}</strong><br>Source · ${e(task.ref)}</p>`;
  modal('Clôturer la tâche',context+form('task/close',hidden('id',v)+hidden('version',task.version)+area('reason','Motif de clôture','','required maxlength="1000"'),'Confirmer la clôture'));return;
 }
 if(a==='debt-clear'){debtFilters={};await render(true);return;}
 if(a==='history')return showHistory(v);
 if(a==='register')return showRegister();
 if(a==='diff')return showDiff(v);
 if(a==='register-export'){await logExport('decisions');csv('pharmaevidence-decisions',[['Catégorie','Identifiant','Version','Date','Membre',...Object.values(recordNames)],...lastRegister.map(x=>[recordKinds[x.kind],x.id,x.version,x.at,x.actor,...Object.keys(recordNames).map(k=>recordValue(x,k))])]);return;}
 if(a==='claim-extract')return mutate('claim/extract',{id:v,version:s.docs.find(doc=>doc.id===v)?.version});
 if(a==='answer-export'){
  try{
   const {answer:verified}=await api('export-log',{kind:'answer',id:v});
   if(verified?.answerId!==v)throw Error('Réponse indisponible. Actualisez la page.');
   exportAnswer(verified);
  }catch(err){
   if(err.status!==409)throw err;
   s.history=s.history.filter(item=>item.answerId!==v);
   if(lastAnswer?.answerId===v)lastAnswer=null;
   const node=b.closest('.answer-history')||b.closest('#latest-answer');
   if(node)node.remove();
   toast(err.message);
  }
  return;
 }
 if(a==='print'){window.print();return;}
 if(a==='remove'){
  const [kind,id]=v.split('/');
  modal('Confirmer le retrait',`<p>${kind==='doc'?'Toutes les versions de ce document et les réponses qui le citent seront supprimées.':'Cet élément sera retiré du portefeuille et du calcul des impacts.'}</p>${form('remove',hidden('kind',kind)+hidden('id',id),'Confirmer le retrait')}`);return;
 }
 if(a==='revoke'){modal('Révoquer les accès',form('revoke','<p>Cette action ferme toutes vos sessions et révoque vos jetons, y compris sur ce navigateur.</p>','Fermer toutes mes sessions'));return;}
 if(Object.hasOwn(actions,a))return mutate(a);
}
// An idle overview can update in place. Never replace a draft, an open reference
// or an active dialog to announce a new catalogue.
let checking=false, refreshPending=false;
function idleOverview(){
 return ['accueil','sources','veille','radar','administration'].includes(route)&&!document.hidden&&
  !collecting&&!comparison.length&&!$('dialog[open],.pe-tip,.shell.open,#content details[open],#content [data-edited],#content [aria-busy=true]')&&
  !document.activeElement?.matches('#content :is(input,textarea,select,button,a,summary)')&&window.scrollY<12;
}
async function checkUpdates(){
 if(checking||document.hidden||!s?.user||!s.freshness)return;
 checking=true;
 const note=$('#update-note');
 note?.setAttribute('aria-busy','true');
 const before=s, seq=epoch;
 try{
  const stamp=await api('freshness');
  if(before!==s||document.hidden)return;
  if(stamp.access!==s.freshness.access){
   const next=await api('state');
   if(before!==s)return;
   resetSession();s=next;navigate(next.user?'accueil':'connexion');return;
  }
  if(stamp.revision===s.freshness.revision)return;
  if(seq===epoch&&idleOverview()){
   const next=await api('state');
   if(before!==s)return;
   if(next.freshness?.access!==s.freshness.access){
    resetSession();s=next;navigate(next.user?'accueil':'connexion');return;
   }
   if(seq===epoch&&idleOverview()){
    s=next;lastAnswer=null;refreshPending=false;
    await render(true);toast('Données actualisées');return;
   }
  }
  refreshPending=true;
  const current=$('#update-note');
  if(current){
   const draft=Boolean($('#content [data-edited]')||collecting||comparison.length);
   $('[data-action=update-now]',current).hidden=draft;
   $('span',current).hidden=!draft;
   current.hidden=false;
  }
 }catch{ /* Keep the last snapshot. Source health is controlled on the server. */ }
 finally{note?.removeAttribute('aria-busy');checking=false;}
}
async function changePage(){
 relationFilter='';$('#toast').textContent='';
 if(refreshPending&&s.user){
  const before=s, place=location.hash;
  try{
   const next=await api('state');
   if(before!==s||place!==location.hash)return;
   if(next.freshness?.access!==s.freshness?.access){
    resetSession();s=next;navigate(next.user?'accueil':'connexion');return;
   }
   s=next;lastAnswer=null;refreshPending=false;
  }catch{ /* The next visible poll will retry the refresh. */ }
 }
 await render();
}


async function init(){
 $('#skip').onclick=ev=>{ev.preventDefault();$('#content')?.focus();};
 if(params.has('demo')){await demo(params.get('demo'));return;}
 // The static showcase has no account: only the demonstrations run there.
 if($('meta[name="pe-showcase"]')){location.replace('/#contact');return;}
 try{s=await api('state');}catch(err){root.innerHTML=`<main class="public stack">${brand}${errorBox(err.message)}${link('/espace/','Réessayer')}${link('/#secteurs','Voir les démonstrations')}</main>`;return;}
 document.addEventListener('submit',handleForm);
 document.addEventListener('input',ev=>{
  if(ev.target.closest('#content'))ev.target.dataset.edited='true';
  if(ev.target.form?.dataset.form==='collect'&&ev.target.name!=='public'){
   confirmCollection(ev.target.form);return;
  }
  if(ev.target.matches('[data-list-filter]')){
   const field=ev.target,tools=field.closest('.list-tools'),term=fold(field.value.trim());
   const rows=$$(':scope > '+field.dataset.listFilter,tools.parentElement);
   let count=0;
   for(const row of rows){
    const text=$$('h2,h3,.meta,p,summary,span,code',row).map(node=>node.textContent).join(' ');
    row.hidden=!fold(text).includes(term);
    if(!row.hidden)count++;
   }
   $('[role=status]',tools).textContent=count?num(count)+' / '+num(rows.length):'Aucun résultat';
   return;
  }
  if(!ev.target.closest('[data-source-tools]'))return;
  const term=fold($('[name=sourceTerm]').value.trim()),group=$('[name=sourceGroup]').value;
  let count=0;
  for(const row of $$('[data-source-group]')){
   row.hidden=Boolean((group&&group!==row.dataset.sourceGroup)||!fold(row.textContent).includes(term));
   if(!row.hidden)count++;
  }
  $('#source-count').textContent=count?num(count)+' source'+(count===1?'':'s'):'Aucun résultat. Changez de filtre ou de mot-clé.';
 });
 document.addEventListener('click',ev=>{
  const source=ev.target.closest('a[data-cite]');
  if(source)cited={...source.dataset};
  const b=ev.target.closest('button[data-action]');
  if(b?.dataset.action==='menu')click(b);
  else if(b)guard(b,()=>click(b));
  if(ev.target.closest('#sidebar a')){$('.shell').classList.remove('open');$('[data-action=menu]').setAttribute('aria-expanded','false');}
 });
 document.addEventListener('change',ev=>{
  if(ev.target.name==='relation-filter'){
   relationFilter=ev.target.value;
   refreshGraph();
   return;
  }
  if(ev.target.name!=='compare')return;
  const box=ev.target;
  comparison=comparison.filter(i=>i!==box.value);
  if(box.checked&&comparison.length===2){box.checked=false;toast('Retirez une référence avant d’en sélectionner une autre.');}
  else if(box.checked)comparison.push(box.value);
  $('[data-action=comparison]').textContent='Comparer ('+comparison.length+'/2)';
  $('[data-action=clear-comparison]').hidden=!comparison.length;
 });
 const closeMenu=ev=>{
  if(!$('.shell.open')||ev.target.closest('#sidebar,[data-action=menu]'))return;
  $('.shell').classList.remove('open');
  $('[data-action=menu]').setAttribute('aria-expanded','false');
 };
 document.addEventListener('focusin',closeMenu);
 document.addEventListener('pointerdown',closeMenu);
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('.shell.open'))$('[data-action=menu]').click();});
 $('#dialog').addEventListener('close',()=>{if(!$('#dialog').open)$('#dialog').innerHTML='';});
 window.addEventListener('hashchange',changePage);
 document.addEventListener('visibilitychange',checkUpdates);
 window.setInterval(checkUpdates,90000);
 window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload();});
 await render();
}


// Keep the warning visible. Reveal the original wording, source and actions on demand.
function queueEntry(x,rows,decision=false){
 const similar=rows.filter(y=>y.topic===x.topic&&y.kind===x.kind&&y.date===x.date);
 const key=['firstAuthor','journal'].find(k=>x[k]&&x[k].length<=26&&similar.filter(y=>y[k]===x[k]).length===1);
 const distinct=similar.length>1&&(key?x[key]:/^\d+$/.test(x.ref)?'PMID '+x.ref:x.ref);
 const warn=x.radar==='Retraction'||x.recheck||x.kind==='Identifiants discordants';
 const symbol=warn?'circle-alert':x.radar==='Regulatory'?'scale':x.radar==='Clinical'?'flask-conical':'newspaper';
 const type=[x.recheck?'À revérifier':'',x.kind].filter(Boolean).join(' · ');
 const detail=[x.source,x.ref,x.journal,x.evidence].filter(Boolean).join(' · ');
 return `<details class="queue-entry" name="queue-${decision?'decide':'read'}">
 <summary><span class="queue-symbol${warn?' warning':''}">${icon(symbol,17)}</span>
 <strong>${e(x.topic||x.source)}${distinct?`<small>${e(distinct)}</small>`:''}</strong><span class="queue-kind${warn?' warning':''}">${e(type)}</span>
 <span class="queue-date">${day(x.date)}</span>${icon('chevron-right',18)}</summary>
 <div class="queue-detail"><h3>${e(x.title)}</h3>
 <p class="small">${e(detail)}</p>
 <div class="actions">${decision?link(impactUrl(x),'Examiner les impacts','sm primary','git-fork')+tag(signalStatuses[x.status]):
 refLink(x.ref,'Ouvrir la fiche','btn sm primary')+button('Marquer lu','read',x.ref,'sm ghost')}</div></div>
 </details>`;
}

function worklist(){
 if(!has(s,'impact')||(!s.topics.length&&!s.products.length))return '';
 const q=s.workQueue||{references:0,decisions:0,items:[],actions:[]};
 const docs=(s.debt||[]).filter(x=>x.kind==='Document');
 const lists=[
  ['read','Références',q.references,q.items.map(x=>queueEntry(x,q.items)).join(''),'Aucune référence à lire.'],
  ['docs','Documents',docs.length,docs.slice(0,3).map(x=>link(x.entity?'#bibliotheque/'+encodeURIComponent(x.entity):'#revisions',x.title,'ghost','file-text')).join('')+(docs.length>3?link('#revisions','Tous les documents à revoir','sm'):''),'Aucun document à revoir.'],
  ['decide','Décisions',q.decisions,q.actions.map(x=>queueEntry(x,q.actions,true)).join(''),'Aucune décision en attente.']
 ];
 const selected=(lists.find(row=>row[2])||lists[0])[0];
 return `<section class="card" id="worklist" aria-labelledby="queue-title">
 <div class="row"><h2 id="queue-title">À traiter</h2>${link('#radar','Ouvrir le radar','sm')}</div>
 <div class="queue-switch" role="group" aria-label="Afficher les éléments à traiter">
 ${lists.map(([id,label,total])=>`<button type="button" aria-pressed="${selected===id}" aria-controls="queue-${id}" data-action="queue" data-value="${id}">${label} <span>${num(total)}</span></button>`).join('')}</div>
 ${lists.map(([id,label,total,body,empty])=>`<div id="queue-${id}" data-panel="${id}" role="region" aria-label="${label}" ${selected===id?'':'hidden'}>${body||`<p class="small">${empty}</p>`}${id!=='docs'&&total>3?button('Voir les '+num(total)+' '+(id==='read'?'références':'décisions'), 'show-queue',id,'ghost sm'):''}</div>`).join('')}
 </section>`;
}

function home(){
 const count=s.topics.length;
 const steps=[
  [count,'Suivre une substance','portefeuille'],
  [s.products.length,'Ajouter un produit','portefeuille'],
  ...(has(s,'review') && canReview(s)?[[s.reviews.length,'Examiner une référence','veille']]:[])
 ];
 const next = steps.find(row=>!row[0]);
 const shortcuts={
  admin:['administration','Gérer les accès'],lead:['avis','Examiner les avis'],
  expert:['veille','Rechercher une référence'],regulatory:['radar','Qualifier les signaux'],
  trainer:['academie','Préparer les formations'],member:['academie','Mes formations'],
  auditor:['administration','Consulter le journal']
 };
 const [target,text]=shortcuts[s.user.role]||shortcuts.expert;
 const feature=nav.find(n=>n[0]===target)?.[3];
 const primary=next&&canEdit(s)&&!count?link('#'+next[2],next[1],'primary','flask-conical'):
  !feature||has(s,feature)?link('#'+target,text,'primary'):link('#veille','Explorer la veille','primary');
 const cards=[
  ['Publications',s.stats.publications,'veille/publication','newspaper'],
  ['Essais',s.stats.trials,'veille/trial','flask-conical'],
  ...has(s,'impact')?[['Signaux',s.stats.signals,'radar','radar'],['À revoir',s.debt.length,'revisions','list-checks']]:[['Substances',count,'portefeuille','radar'],['Produits',s.products.length,'portefeuille','git-fork']]
 ];
 return `<section class="banner stack"><span class="overline">${e(new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}))}</span>
 <h1>${e(s.org.name)}</h1><p>${count?'Votre veille couvre '+num(count)+' suivi'+(count>1?'s':'')+' et '+num(s.products.length)+' produit'+(s.products.length>1?'s':'')+'.':canEdit(s)?'Ajoutez une substance pour démarrer votre veille.':'Aucune substance suivie par le laboratoire.'}</p>
 <div class="actions">${primary}${link('#sources','État des sources','light','refresh-cw')}</div>
</section>
 ${worklist()}
 <div class="kpis">${cards.map(([name,value,key,ic])=>`<a href="#${key}" class="card kpi"><span>${icon(ic,17)} ${name}</span><b>${num(value)}</b></a>`).join('')}</div>
 ${canEdit(s)&&next?`<section class="card stack"><div class="row"><h2>Premiers pas</h2><span class="small">${num(steps.filter(x=>x[0]).length)} / ${steps.length}</span></div>
 <progress aria-label="Configuration du portefeuille" max="${steps.length}" value="${steps.filter(x=>x[0]).length}"></progress>
 <a class="step" href="#${next[2]}"><span>${steps.indexOf(next)+1}</span>${next[1]} ${icon('chevron-right',15)}</a></section>`:''}
 ${s.digests.length?`<section class="card stack"><h2>Bulletins de veille</h2>${s.digests.map(x=>`<details><summary>${day(x.at)}</summary><p class="pre">${e(x.text)}</p>${x.items?.length?`<ul>${x.items.map(r=>`<li>${refLink(r.id,r.id+' · '+r.title)}</li>`).join('')}</ul>`:(x.refs||[]).map(r=>refLink(r,r)).join(' · ')}</details>`).join('')}</section>`:''}`;
}
const fold=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function listTools(n,label,selector='article'){
 if(n<3)return '';
 return `<div class="line list-tools">${input('listTerm',label,'',`type="search" data-list-filter="${selector}"`)}<span class="small" role="status">${num(n)} / ${num(n)}</span></div>`;
}
const sourceIcons={
 'Europe PMC':'europe-pmc','ClinicalTrials.gov':'clinicaltrials.gov',PubMed:'pubmed.ncbi.nlm.nih.gov',
 EFSA:'efsa.europa.eu',EMA:'ema.europa.eu',ANSM:'ansm.sante.fr',openFDA:'fda','EUR-Lex':'eur-lex.europa.eu',
 Rétractations:'crossref.org',Crossref:'crossref.org',OpenAlex:'openalex.org',MeSH:'meshb.nlm.nih.gov',
 PubChem:'pubchem.ncbi.nlm.nih.gov',ChEMBL:'chem','Registre des allégations UE':'food.ec.europa.eu',
 ANSES:'anses.fr',CTIS:'ctis'
};
function doiCoverage(meta){
 if(!Number.isInteger(meta?.checked)||!Number.isInteger(meta.incomplete))return '';
 const missing=Object.entries(meta.unmatched||{}),waiting=Object.entries(meta.pending||{});
 const total=meta.checked+meta.incomplete+missing.length;
 const agency=doi=>meta.agencies?.[doi]||'';
 const unresolved=missing.filter(([d])=>agency(d)==='unregistered');
 const other=missing.filter(([d])=>agency(d)&&!['crossref','unregistered'].includes(agency(d).toLowerCase()));
 const partial=missing.filter(([d])=>!agency(d)||agency(d).toLowerCase()==='crossref');
 const detail=(rows,label)=>rows.length?`<details class="doi-checks"><summary>${label} · ${num(rows.length)}</summary>
 <ul>${rows.map(([doi,names])=>{
  const id=meta.references?.[doi];
  const caption=agency(doi)==='unregistered'?'Vérifier la notice':agency(doi)&&agency(doi).toLowerCase()!=='crossref'?agency(doi):names.map(name=>({crossref:'Crossref',openalex:'OpenAlex',identifiant:'Format du DOI'})[name]||name).join(', ');
  return `<li>${id?`<a href="#fiche/${encodeURIComponent(id)}">${e(doi)}</a>`:e(doi)} · ${e(caption)}</li>`;
 }).join('')}</ul></details>`:'';
 return `<p class="small">${num(meta.checked)} DOI sur ${num(total)} retrouvés dans les deux index.</p>`+
  detail(unresolved,'DOI non résolus')+detail(other,'Autres agences')+
  detail(partial,'Index incomplets')+detail(waiting,'Contrôles incomplets')+
  (meta.incomplete&&!waiting.length?`<p class="small">Contrôles incomplets · ${num(meta.incomplete)}</p>`:'');
}
function sources(){
 const group=x=>x.mode==='Hors collecte'?'outside':x.status==='connecté'?'ok':'check';
 const groups={check:'Collectes à vérifier',ok:'Connectées',outside:'Hors collecte'};
 const rows=Object.keys(groups).flatMap(key=>s.sources.filter(x=>group(x)===key));
 const options=Object.entries(groups).map(([key,name])=>[key,name+' ('+rows.filter(x=>group(x)===key).length+')']);
 const outside=rows.filter(x=>group(x)==='outside').length, automatic=rows.length-outside;
 const connected=rows.filter(x=>group(x)==='ok').length;
 const situation=connected+' / '+automatic+' flux à jour'+(connected<automatic?' · '+(automatic-connected)+' à vérifier':'')+' · '+outside+' hors collecte';
 return title('État des sources',situation,link('/sources/#couverture','Voir la couverture','sm','arrow-up-right'))+
 `<div class="line card" data-source-tools>${input('sourceTerm','Source ou sujet','','type="search" placeholder="Nom, essais, DOI…"')}${select('sourceGroup','État de la collecte',[['','Toutes les sources'],...options])}<strong role="status" id="source-count">${rows.length} sources</strong></div>
 <div class="card stack">${rows.map(x=>{
  const logo=sourceIcons[x.name],manual=group(x)==='outside';
  const integrity=x.name==='Rétractations'?x.metadata:null;
  const coverage=doiCoverage(integrity);
  return `<article class="source-row" data-entity="${e(x.name)}" data-source-group="${group(x)}">
  <div class="inline">${logo?`<img src="/assets/sources/${logo}.webp" width="32" height="32" alt="">`:icon('book-open',24)}<h2>${e(x.name)}</h2></div>
  <div><p>${e(x.note)}</p>${coverage}${ext(x.url,'Consulter '+x.name)}</div>
  <div>${tag(x.status)}<p class="small">${manual?'Sans mise à jour automatique':(x.mode==='API quotidienne'?'API quotidienne':'Chaque jour · '+e(x.mode))+' · '+(x.updated?e(dateTime(x.updated)):'Aucune date disponible')}</p></div></article>`;
 }).join('')||empty('Aucun connecteur renseigné.')}</div>`;
}
function connectorCard(c){
 const no={false:'Non',true:'Oui'};
 return `<details class="card sso" ${c.pendingDomains.length||c.loginUrl?'open':''}><summary>Connexion SSO et SCIM · expérimental</summary><div class="stack">
 <p>OpenID Connect · Okta, Entra ID ou Google Workspace.</p><p>URI de redirection<br> <code>${e(c.redirectUri)}</code></p>
 ${form('connector',input('issuer','Émetteur (issuer)',c.issuer,'type="url" required maxlength="300"')+input('clientId','Identifiant client',c.clientId,'required maxlength="200"')+
 input('clientSecret',c.hasSecret?'Secret client · laisser vide pour le conserver':'Secret client','','type="password" autocomplete="off" maxlength="500" '+(c.hasSecret?'':'required'))+
 input('domains','Domaines de messagerie autorisés',c.domains,'required maxlength="500" placeholder="laboratoire.fr"')+
 select('enforced','SSO obligatoire (les administrateurs gardent leur mot de passe)',no,String(c.enforced))+
 select('trustEmail','Faire confiance aux adresses sans email_verified (Entra ID)',no,String(c.trustEmail)),'Enregistrer le SSO')}
 ${c.pendingDomains.length?statusLine('Domaines en attente de validation par l’exploitant : '+c.pendingDomains.join(', ')+'. Ils n’ouvrent encore aucun accès.','warning'):''}
 ${c.loginUrl?`<p>Lien de connexion à partager : <code id="sso-login-url">${e(c.loginUrl)}</code></p>`:''}
 <h3>Provisionnement SCIM 2.0</h3><p>URL de base : <code>${e(c.scimUrl)}</code></p>
 <div class="actions">${button(c.scim?'Remplacer le jeton SCIM':'Créer un jeton SCIM','scim-token','','primary')}${c.scim?button('Révoquer le jeton','scim-revoke','','danger'):''}</div></div></details>`;
}
async function admin(){
 const audit=isAdmin(s)||s.user.role==='auditor';
 const connection=isAdmin(s)&&has(s,'sso')&&activePlan()?connectorCard(await api('connector')):'';
 return title('Organisation',s.org.name+' · '+(sectors[s.org.sector]||s.org.sector),link('/api/export','Exporter mes données','sm','file-text'))+
 (isAdmin(s)?`<details class="card invite" ${s.members.length<=1?'open':''}><summary>Inviter un membre · ${s.members.length} / ${planFor(s).seats} sièges utilisés</summary>
 ${form('invite',email+select('role','Rôle',roleNames,'member')+input('team','Équipe','','maxlength="80" placeholder="Affaires médicales"')+
 `<p class="small">${s.local?'Lien de test local, sans envoi de courriel.':'Le lien envoyé expire dans 30 minutes.'}</p>`,'Créer l’invitation')}</details>
 <section class="card stack"><h2>Membres</h2>${s.members.map(m=>`<div class="stack item"><div class="row"><div><h3>${e(m.email)}</h3><p>${e(roleNames[m.role])} ${m.team?'· '+e(m.team):''}</p></div>${tag(m.verified?m.active?'active':'inactive':'Invitation en attente')}</div>
 ${m.id!==s.user.id&&m.verified?`<details class="permissions"><summary>Modifier les accès<span class="sr-only"> de ${e(m.email)}</span></summary>${form('member',hidden('id',m.id)+select('role','Rôle',roleNames,m.role)+input('team','Équipe',m.team,'maxlength="80"')+select('active','Accès',{true:'Actif',false:'Désactivé'},String(m.active)),'Enregistrer','line')}</details>`:''}</div>`).join('')}</section>
 <details class="card settings"><summary>Règles du laboratoire</summary>${form('settings',input('markets','Marchés',s.org.markets,'maxlength="300" placeholder="France, Belgique"')+area('rules','Consignes de revue',s.org.rules,'maxlength="2000"')+input('retention','Conservation des réponses · jours',s.org.retention,'type="number" min="7" max="365" required')+input('reviewDays','Révision des fiches · jours',s.org.reviewDays,'type="number" min="7" max="730" required'),'Enregistrer les règles')}</details>
 ${connection}`:
 `<section class="card stack"><h2>Règles du laboratoire</h2><p>${e(s.org.markets||'Marchés à préciser')}</p><p class="pre">${e(s.org.rules||'Aucune consigne renseignée.')}</p></section>`)+
 (audit?`<details class="card audit" ${isAdmin(s)?'':'open'}><summary>Journal d’activité</summary><div class="stack"><p>150 derniers événements au maximum.</p>${listTools(s.audit.length,'Date, membre ou événement','.list-row')}${s.audit.map(a=>`<div class="row list-row"><span>${e(dateTime(a.at))} · ${a.actor?'Membre '+e(a.actor):'Système'}</span><code>${e(a.event)}</code></div>`).join('')}</div></details>`:'');
}
function security(){
 const mfa=s.user.mfa;
 return title('Sécurité du compte',s.user.email+' · '+roleNames[s.user.role])+
 `<div class="cols"><article class="card stack"><h2>Double authentification</h2>${mfa?tag('Activée','green'):tag('À configurer','warn')}<p>Utilisez un code temporaire fourni par une application d’authentification à chaque connexion.</p>${mfa?'':opButton('mfa/start',undefined,'primary')}</article>
 <article class="card stack"><h2>Sessions</h2><p>Déconnectez tous les appareils et invalidez vos jetons personnels en une seule opération.</p>${opButton('revoke',undefined,'danger')}</article>
 ${canEdit(s)&&has(s,'mcp')&&activePlan()?`<article class="card stack"><h2>Accès MCP</h2>${tag('Expérimental')}<p>Un jeton personnel valable huit heures pour vos outils autorisés. Le créer invalide le précédent.</p>${opButton('mcp/token')}</article>`:''}</div>`;
}
function plans(){
 const plan=planFor(s);
 const labels={watch:'Veille',copilot:'Copilote',review:'Revue',academy:'Académie',impact:'Impacts',radar:'Radar',hub:'Bibliothèque',mcp:'MCP',sso:'SSO et SCIM'};
 const pct=(name,n,total)=>`<div class="stack"><span>${name} · ${num(n)} / ${num(total)}</span><progress max="${Number(total)||1}" value="${Number(n)||0}"></progress></div>`;
 return title('Abonnement','Offre '+plan.name+' · '+label(s.billing.status),isAdmin(s)&&s.billing.portal?opButton('portal'):'')+
 statusLine(s.local?'Simulation locale sans débit. Les changements de formule s’appliquent à l’ensemble du laboratoire.':s.stripe?'Environnement de test Stripe. Aucune transaction réelle.':'Paiement en ligne indisponible. Contactez l’équipe pour une activation.')+
 `<section class="card stack"><h2>Utilisation de l’espace</h2><div class="cols">${isAdmin(s)?pct('Sièges',s.members.length,plan.seats):''}${pct('Suivis',s.topics.length,plan.topics)}${plan.questions?pct('Questions ce mois',s.usage.questions,plan.questions):''}${plan.documents?pct('Documents visibles',s.docs.length,plan.documents):''}</div></section>
 <div class="cols">${s.plans.map(p=>`<article class="card stack plan ${plan.id===p.id?'chosen':''}"><div class="row"><h2>${e(p.name)}</h2>${plan.id===p.id?tag('Offre sélectionnée','green'):p.quote?tag('Sur devis'):''}</div>
 <h3>${price(p)}</h3><p>${num(p.seats)} sièges · ${num(p.topics)} suivis · ${num(p.questions)} questions / mois · ${num(p.documents)} documents</p>
 <details><summary>Fonctionnalités incluses</summary><ul>${p.features.map(x=>`<li>${e(labels[x]||x)}${p.experimental?.includes(x)?' (expérimental)':''}</li>`).join('')}</ul></details>
 <div class="actions">${isAdmin(s)&&s.local&&s.billing.status==='sandbox'&&plan.id!==p.id?form('plan',hidden('plan',p.id),'Tester '+p.name):''}
 ${p.quote||!s.stripe?link('mailto:contact@evidaxo.com?subject=Evidaxo%20'+encodeURIComponent(p.name),'Contacter l’équipe','sm'):isAdmin(s)&&!['active','trialing'].includes(s.billing.status)?form('checkout',hidden('plan',p.id),'Stripe test · '+p.name):''}</div></article>`).join('')}</div>`;
}
// Public examples only. Never copy an internal term into an external lookup.
const examples={
 pharma:['Apixaban','apixaban','Pembrolizumab'],
 nutrition:['Créatine','creatine','Magnésium'],
 dermo:['Extrait de thé vert','green tea extract','Collagène'],
 ingredients:['Collagène','collagen','Extrait de thé vert'],
 recherche:['Magnésium','magnesium','Créatine']
};
const example=()=>Object.hasOwn(examples,s.org.sector)?examples[s.org.sector]:examples.recherche;
const topicForm=(x={})=>form('topic',input('name','Substance ou thème',x.name,`required maxlength="100" placeholder="${example()[0]}"`+(x.id?' readonly':''))+
 input('aliases','Synonymes séparés par des virgules',x.aliases,'maxlength="400"')+select('frequency','Fréquence de synthèse',frequency,x.frequency||'weekly'),x.id?'Enregistrer le suivi':'Ajouter le suivi');
const termsField=(topics=[],required=false)=>input('topics','Substances séparées par des virgules',topics.join(', '),`maxlength="1500" placeholder="${example()[0]}, ${example()[2]}"`+(required?' required':''));
const productForm=(x={})=>form('product',input('name','Nom du produit fictif',x.name,'required maxlength="100" placeholder="Dossier A-17"'+(x.id?' readonly':''))+
 termsField(x.topics,true)+area('formulation','Formulation, dose et voie',x.formulation,'maxlength="1000"'),x.id?'Enregistrer le produit':'Ajouter le produit');
function portfolio(){
 const edit=canEdit(s);
 const list=(items,kind)=>items.map(x=>`<article class="stack item" data-entity="${e(x.id)}"><div class="row"><h3>${e(x.name)}</h3>${tag(kind==='topic'?frequency[x.frequency]:'Version '+x.version)}</div>
 <p>${e(kind==='topic'?x.aliases||'Sans synonyme':x.topics.join(', '))}</p>${x.formulation?`<p>${e(x.formulation)}</p>`:''}
 <div class="actions">${kind==='topic'?button('Références','lookup',x.name,'sm'):''}${edit?historyButton(kind,x.id)+button('Modifier','edit-'+kind,x.id,'sm')+button('Retirer','remove',kind+'/'+x.id,'sm danger'):''}</div></article>`).join('');
 return title('Portefeuille',s.topics.length+' / '+planFor(s).topics+' suivis · '+s.products.length+' produits',link('#portefeuille/pharma','Recherche RxNorm','sm','arrow-up-right')+link('#veille/collectes',edit?'Interroger les sources':'Collectes externes','sm primary','refresh-cw'))+
 statusLine('Vos suivis restent internes. Seule une collecte confirmée interroge les sources externes.')+
 `<div class="cols"><section class="card stack"><h2>Suivis scientifiques</h2>${edit?s.topics.length?`<details class="add-topic"><summary>Ajouter un suivi</summary>${topicForm()}</details>`:topicForm():''}${listTools(s.topics.length,'Filtrer les suivis')}${list(s.topics,'topic')||empty('Aucun suivi configuré.')}</section>
 <section class="card stack"><h2>Produits du laboratoire</h2>${edit?s.products.length?`<details class="add-product"><summary>Ajouter un produit</summary>${productForm()}</details>`:productForm():''}${listTools(s.products.length,'Filtrer les produits')}${list(s.products,'product')||empty('Aucun produit renseigné.')}</section></div>`;
}
init();

const searchKinds={'':'Tous les types',publication:'Publications',trial:'Essais cliniques',regulatory:'Textes officiels',patent:'Brevets'};
const fields={design:'Type d’étude',population:'Population',form:'Forme',dose:'Dose',route:'Voie',duration:'Durée',comparator:'Comparateur',result:'Résultat extrait',limitations:'Limites'};
const flags={preclinical:'Préclinique',instruction:'Contenu suspect',null:'Résultat nul possible',safety:'Sécurité à examiner',regulatory:'Réglementaire',correction:'Correction',retraction:'Rétractation',identifier_conflict:'Identifiant incohérent',preprint:'Preprint non évalué par les pairs',stopped:'Essai interrompu',difference:'Différence signalée',interaction:'Interaction',formulation:'Formulation'};
const sectionRef=x=>`<div class="meta">${tag(x.kind,'green')} ${day(x.date)} · ${e(x.source)} · ${e(x.id)}</div>`;
const statusTag=x=>!x.status||x.status==='À évaluer'&&['assessed','approved','distributed'].includes(x.stage)?'':tag(x.status);
const mini=x=>`<article class="stack item">${sectionRef(x)}<h3>${refLink(x.id,x.title)}</h3><div class="meta">${stageTag(x.stage)} ${tag(x.evidence)}${x.trialLabel?tag(x.trialLabel):''}${statusTag(x)}${(x.flags||[]).map(f=>tag(flags[f]||f,'warn')).join('')} ${e(x.trialContext&&x.trialContext!=='Rôle à vérifier'?x.trialContext:[(x.topics||[]).join(', '),x.trialContext].filter(Boolean).join(' · '))}</div></article>`;
const reviewsByRef=id=>s.reviews.filter(r=>r.ref===id);
const noticeRow=x=>`<article class="record">${mini(x)}<div class="row"><label class="inline"><input name="compare" type="checkbox" value="${e(x.id)}" ${comparison.includes(String(x.id))?'checked':''}>Comparer</label>
 <div class="actions">${x.read?tag('Lu','green'):''}${button(x.read?'Marquer non lu':'Marquer lu',x.read?'unread':'read',x.id,'sm ghost')}${reviewsByRef(x.id).map(r=>tag(r.status)).join('')}${ext(x.url,'Source')}</div></div></article>`;
const providers={epmc:'Europe PMC',trials:'ClinicalTrials.gov',pubmed:'PubMed',efsa:'EFSA via Europe PMC',fda:'openFDA · étiquetage américain',ema:'EMA · spécialités',ansm:'ANSM · avis BDPM',eurlex:'EUR-Lex · actes européens'};
const identifiers={mesh:'MeSH',pubchem:'PubChem',chembl:'ChEMBL'};
const schedules={once:'Ponctuelle',...frequency};
const collectionTime=value=>value?e(new Date(value).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})):'Aucun succès';
const totalRefs=n=>num(n)+(Number(n)===1?' référence':' références');

const sourceChoice=(id,checked=false)=>{
 const name=providers[id]||identifiers[id],short=name.split(/ · | via /)[0],logo=sourceIcons[short];
 return `<label class="inline"><input name="sources" type="checkbox" value="${e(id)}" ${checked?'checked':''}>
 ${logo?`<img width="20" height="20" alt="" src="/assets/sources/${logo}.webp">`:''}${e(name)}</label>`;
};
function collectionForm(){
 return `<form class="stack collection-form" data-form="collect" autocomplete="off">
 <div class="line">${input('term','Substance ou thème public','',`required minlength="3" maxlength="80" placeholder="Ex. ${example()[1]}"`)}
 ${select('frequency','Fréquence',schedules,'once')}</div>
 <fieldset><legend>Publications et essais</legend><div class="actions">${sourceChoice('epmc',true)}${sourceChoice('trials',true)}${sourceChoice('pubmed')}</div></fieldset>
 <details class="narrow-options" data-extra-sources><summary>${icon('chevron-right',15)} Autres sources et synonymes</summary>
 <div class="stack"><fieldset><legend>Agences et textes officiels</legend><div class="actions">${['efsa','fda','ema','ansm','eurlex'].map(id=>sourceChoice(id)).join('')}</div></fieldset>
 <fieldset><legend>Identifiants de substance</legend><div class="actions">${Object.keys(identifiers).map(id=>sourceChoice(id)).join('')}</div>
 <small>Un identifiant ne démontre aucune équivalence de formulation.</small></fieldset>
 ${input('synonyms','Synonymes publics à envoyer (5 au maximum)','','maxlength="400" placeholder="Noms publics séparés par des virgules"')}
 <p class="small">EMA et ANSM demandent un nom exact. Index conservés 12 h. Pour EUR-Lex, utilisez un titre ou un numéro CELEX.</p></div></details>
 <p class="small" data-destinations aria-live="polite">Envoi à Europe PMC et ClinicalTrials.gov.</p>
 <small data-doi-destinations>DOI des publications vérifiés via Crossref, OpenAlex et, si nécessaire, DOI.org.</small>
 <p class="small" data-overwrite hidden>Ces réglages remplaceront la collecte du même nom.</p>
 <label class="inline consent"><input name="public" type="checkbox" required><span>Je confirme que les termes envoyés sont publics, sans donnée personnelle ni confidentielle.</span></label>
 <div class="actions">${submit('Lancer la collecte')}<small>20 demandes par heure</small></div>
 </form>`;
}
function confirmCollection(f){
 const selected=$$('[name=sources]:checked',f).map(c=>(providers[c.value]||identifiers[c.value]).split(/ · | via /)[0]);
 const field=$('[name=term]',f),term=field.value.trim().replace(/ +/g,' ');
 const names=split($('[name=synonyms]',f).value);
 const cadence= $('[name=frequency]',f).value;
 const repeat=cadence==='once'?'': ' · '+({daily:'chaque jour',weekly:'chaque semaine',monthly:'chaque mois'})[cadence];
 $('[data-destinations]',f).textContent=selected.length?
  'Envoi à '+new Intl.ListFormat('fr-FR').format(selected)+repeat+'.'+(names.length?' Synonymes transmis · '+names.join(', '):''):'Sélectionnez une source.';
 $('[data-doi-destinations]',f).hidden=!['epmc','pubmed','efsa'].some(value=>$('[name=sources][value='+value+']',f).checked);
 $('[data-overwrite]',f).hidden=!s.collections?.some(x=>x.term===term);
 $('[name=public]',f).checked=false;
}


function sourceReport(x){
 const failed=x.status==='error';
 const status=failed?'Non vérifié':x.status==='partial'?totalRefs(x.count)+' · '+num(x.pendingDoi)+' DOI à contrôler':x.metadata?'Identifiant trouvé':x.status==='empty'?(identifiers[x.id]?'Aucun identifiant':'Aucune référence'):totalRefs(x.count);
 return `<li><div class="row"><strong>${e(x.name)}</strong>${tag(status,failed||x.status==='partial'?'warn':x.status==='ok'?'green':'')}</div>
 ${x.metadata?`<p>${ext(x.metadata.url,x.metadata.value)}${failed?' · dernier identifiant connu':''}</p>`:''}
 <small>${x.updated?'Dernier succès le '+collectionTime(x.updated):'Aucun succès enregistré'}${failed&&x.count?' · '+totalRefs(x.count)+' en mémoire':''}</small>
 ${failed&&x.error?`<p class="small">${e(x.error)}</p>`:''}
 ${failed&&x.official_url?ext(x.official_url,'Vérifier sur '+x.name):''}</li>`;
}

function collectionResult(x){
 const feeds=x.sources.filter(src=>!identifiers[src.id]);
 if(!feeds.length)return 'Vérification des identifiants uniquement';
 if(!x.updated&&x.running)return 'Recherche en cours';
 const failed=feeds.filter(src=>src.status==='error');
 if(failed.length===feeds.length&&!x.count)return 'Aucun résultat vérifiable';
 if(failed.length){
  if(!x.count)return 'Aucune référence dans les sources vérifiées. Recherche incomplète.';
  return totalRefs(x.count)+(failed.some(src=>src.count)?' dont des résultats antérieurs':' dans les sources vérifiées');
 }
 return totalRefs(x.count)+' après dédoublonnage';
}

function collectionReport(x,open){
 const failures=x.sources.filter(src=>['error','partial'].includes(src.status)).length;
 const late=x.next&&!x.running&&Date.parse(x.next)<Date.now()-120000;
 const warning=!x.updated?'En attente':x.sources.every(src=>src.status==='error')?'Sources indisponibles':'Collecte partielle';
 return `<article class="card stack collection-report" data-collection="${e(x.id)}" tabindex="-1">
 <div class="row"><h3>${e(x.term)}</h3><div class="meta">${tag(schedules[x.frequency])}${x.running?tag('En cours'):failures?tag(warning,'warn'):late?tag('En retard','warn'):tag('Terminée','green')}</div></div>
 <p><strong>${collectionResult(x)}</strong>${x.added?' · '+num(x.added)+' ajout'+(x.added>1?'s':''):''}${x.changed?' · '+num(x.changed)+' mise'+(x.changed>1?'s':'')+' à jour':''}</p>
 <p class="small">${x.updated?(failures?'Dernière tentative le ':'Mis à jour le ')+collectionTime(x.updated):'Première collecte en attente'}${x.next?' · '+(x.retry?'Reprise':'Prochaine collecte')+' le '+collectionTime(x.next):''}</p>
 <details ${open||failures?'open':''}><summary>Résultats par source (${x.sources.length})</summary>
 <p class="small">Requête v${num(x.queryVersion||1)} · ${e((x.terms||[x.term]).join(' OU '))}</p><ul>${x.sources.map(sourceReport).join('')}</ul></details>
 <div class="actions">${x.count?button('Voir les références','collect-results',x.id,'sm primary','search'):''}
 ${canEdit(s)?button('Relancer','collect-refresh',x.id,'sm','refresh-cw')+button('Modifier','collect-edit',x.id,'sm')+historyButton('query',x.id)+button('Retirer','collect-stop',x.id,'sm ghost danger'):''}</div></article>`;
}

async function collections(){
 const fresh=await api('state');
 if(!fresh.user||fresh.user.id!==s.user?.id||!has(fresh,'watch')||!activePlanFor(fresh))throw Error('Accès modifié. Actualisez la page.');
 s=fresh;
 const list=s.collections||[];
 const selected=list.find(x=>x.id===activeCollection);
 const sorted=selected?[selected,...list.filter(x=>x!==selected)]:list;
 const capacity=Math.min(30,planFor(s).topics||30);
 const form=canEdit(s)?(list.length?`<details class="card collection-setup"><summary>Nouvelle collecte</summary>${collectionForm()}</details>`:
  `<section class="card">${collectionForm()}</section>`):'';
 return title('Collectes externes','Les résultats rejoignent le catalogue du laboratoire.',link('#veille','Catalogue','sm','search'))+
 form+(list.length?`<div class="row"><h2>Collectes · ${list.length} / ${capacity}</h2>${button('Actualiser','collect-state','','sm','refresh-cw')}</div>
 ${sorted.map(x=>collectionReport(x,x.id===activeCollection)).join('')}`:canEdit(s)?'':empty('Aucune collecte enregistrée.'));

}

async function runCollection(d,panel){
 if(collecting)throw Error('Une collecte est déjà en cours. Attendez son bilan avant de réessayer.');
 $('.notice[role="alert"]',panel)?.remove();
 collecting=true;
 const user=s.user.id;
 const seq=epoch;
 const status=document.createElement('p');
 status.setAttribute('role','status');
 status.className='loading';
 status.textContent=d.action==='stop'?'Retrait en cours…':'Interrogation des sources en cours…';
 panel.append(status);
 try{
  const ret=await api('collect',d);
  if(user!==s.user?.id||seq!==epoch)return;
  activeCollection=d.action==='stop'?'':ret.id||d.id||'';
  comparison=[];query={};lastAnswer=null;
  await render(true);
  if(d.action==='stop'){toast('Collecte retirée');return;}
  const report=$$('.collection-report').find(x=>x.dataset.collection===String(activeCollection));
  if(report){report.focus({preventScroll:true});report.scrollIntoView({block:'start'});}
 }finally{collecting=false;status.remove();}
}

function filterDetails(fields,active=0,name='Filtres',selection=''){
 return `<details class="narrow-options"><summary>${icon('chevron-right',15)} ${e(name)}${selection&&active===1?' · '+e(selection):active?' · '+num(active)+' actif'+(active>1?'s':''):''}</summary>
 <div class="line filters">${fields}</div></details>`;
}
const pager=(data,action,name)=>data.pages>1?`<nav class="page-steps" aria-label="${e(name)}">
 ${data.page>1?button('Précédents',action,data.page-1,'sm'):'<span></span>'}
 <span>${data.page} / ${data.pages}</span>
 ${data.page<data.pages?button('Suivants',action,data.page+1,'sm'):'<span></span>'}</nav>`:'';
const countFilters=(settings,keys)=>keys.filter(k=>settings[k]).length;
async function search(){
 if(ref==='collectes')return collections();
 if(['publication','trial'].includes(ref)){
  query={kind:ref};comparison=[];
  history.replaceState(null,'','#veille');ref='';
 }
 const qs={limit:'20',...query};
 result=await api('search?'+new URLSearchParams(qs));
 const items=result.results;
 const active=countFilters(qs,['kind','topic','design','unread','from','to']);
 const more=`${select('kind','Type de source',searchKinds,qs.kind)}
 ${input('topic','Substance ou thème',qs.topic,'maxlength="100" list="topics" placeholder="Tous"')}<datalist id="topics">${s.topics.map(x=>`<option value="${e(x.name)}"></option>`).join('')}</datalist>
 ${select('design','Type d’étude',[['','Toutes les méthodes'],...[...new Set([...result.designs,...(qs.design?[qs.design]:[])])].map(x=>[x,x])],qs.design)}${select('unread','Lecture',{'':'Toutes',1:'Non lues'},qs.unread)}
 ${input('from','Du',qs.from,'type="date"')}${input('to','Au',qs.to,'type="date"')}${select('limit','Par page',['20','50','100'],qs.limit)}${submit('Appliquer','sm')}`;
 return title('Veille scientifique','',link('#portefeuille','Mes suivis','sm','flask-conical')+link('#veille/collectes',qs.collection?'Retour aux collectes':canEdit(s)?'Interroger les sources':'Collectes externes','sm primary','refresh-cw'))+
 `${qs.collection?`<p>Collecte <strong>${e(qs.topic)}</strong> · Une nouvelle recherche porte sur tout le catalogue.</p>`:''}<form class="card slim-form" data-form="search">
 <div class="quick-query">${input('q','Rechercher dans le catalogue',qs.q,'type="search" maxlength="250" placeholder="Substance, produit, PMID ou DOI…"')}${submit('Rechercher')}</div>
 ${filterDetails(more,active,'Filtres',qs.topic||qs.design||searchKinds[qs.kind]||(qs.unread?'Non lues':''))}${active||qs.q||qs.limit!=='20'||qs.collection?button('Effacer','reset-search','','ghost sm'):''}
 </form><section class="card stack library-results"><div class="row"><h2 id="search-results" tabindex="-1">${num(result.total)} référence${result.total===1?'':'s'}</h2><div class="actions">
 ${items.length||comparison.length?button('Comparer ('+comparison.length+'/2)','comparison','','sm','scale'):''}<button type="button" class="btn sm ghost" data-action="clear-comparison" ${comparison.length?'':'hidden'}>Vider la comparaison</button>${items.length?button('Exporter cette page','results-export','','sm ghost','file-text'):''}</div></div>
 ${items.map(noticeRow).join('')||empty(result.suggestion?'Aucun résultat pour « '+qs.q+' ».':'Aucun résultat. Essayez un synonyme ou changez de période.',result.suggestion?button('Rechercher « '+result.suggestion+' »','suggest-query',result.suggestion,'sm primary'):qs.topic&&!qs.collection?button('Rechercher ces mots dans tout le corpus','broaden-search',qs.topic,'sm'):link('#veille/collectes','Voir les collectes'))}
 ${pager(result,'search-page','Pages du catalogue')}</section>`;
}
function exportResults(){
 csv('pharmaevidence-references',[['Identifiant','Date','Titre','Source','URL','Type','Preuve','Substances','Version'],...result.results.map(x=>[x.id,x.date,x.title,x.source,x.url,label(x.kind),x.evidence,x.topics.join(', '),x.version])]);
}
function extraction(x,from={}){
 return `<dl class="facts">${Object.entries(fields).map(([k,name])=>`<div><dt>${name}</dt><dd>${e(x[k]||'À vérifier dans la source')}${from[k]?.length?`<details><summary>${from[k].length>1?'Phrases':'Phrase'} d’origine</summary>${from[k].map(t=>`<blockquote>${e(t)}</blockquote>`).join('')}</details>`:''}</dd></div>`).join('')}</dl>`;
}
const loadRecord=id=>api('record?id='+encodeURIComponent(id));
async function compare(){
 if(comparison.length!==2){toast('Sélectionnez deux références avec la case Comparer.');return;}
 // One after the other: parallel reads lock the SQLite development database.
 const refs=[...comparison];
 const pair=[await loadRecord(refs[0]),await loadRecord(refs[1])];
 const versions=Object.fromEntries(pair.map(({record:x})=>[x.id,x.version]));
 const older=s.comparisons.find(item=>Object.keys(item.refs).length===refs.length&&refs.every(id=>Object.hasOwn(item.refs,id)));
 const sourceFields=hidden('refs',refs.join(','))+hidden('refVersions',JSON.stringify(versions))+hidden('version',older?.version||0);
 modal('Comparer les références',`<p>Les extraits nécessitent une relecture. Vérifiez la comparabilité des études dans les articles d’origine.</p><div class="comparison">${pair.map(({record:x,extraction:data,sentences})=>`<div class="stack">${mini(x)}${ext(x.url,'Ouvrir la source')}${extraction(data,sentences)}</div>`).join('')}</div>${has(s,'review')&&canReview(s)?form('comparison',sourceFields+area('comment','Commentaire de comparaison',older&&!older.outdated?older.comment:'','required maxlength="3000"'),'Enregistrer la comparaison'):''}`);
}
const historyButton=(kind,id)=>button('Historique','history',kind+'/'+id,'sm ghost');
const recordKinds={review:'Avis',signal:'Signal',task:'Tâche',change:'Changement',course:'Formation',case:'Étude de cas',comparison:'Comparaison',claim:'Allégation',query:'Requête',doc:'Document',product:'Produit',topic:'Suivi'};
const evidenceStatuses={unassessed:'Non évaluée',supported:'Étayée',insufficient:'Insuffisante',contradicted:'Contredite'};
const legalStatuses={unassessed:'Non évalué',authorised:'Autorisée',not_authorised:'Non autorisée',to_verify:'À vérifier'};
const recordNames={title:'Titre',status:'État',comment:'Commentaire',action:'Action',owner:'Responsable',reason:'Motif',closedReason:'Motif de clôture',intervention:'Intervention',outcome:'Critère',population:'Population',comparator:'Comparateur',term:'Terme',synonyms:'Synonymes envoyés',ref:'Source rattachée',regulation:'Référence réglementaire',nature:'Nature',severity:'Gravité',confidence:'Confiance',question:'Question',statement:'Énoncé',expected:'Réponse attendue',formulation:'Formulation',topics:'Actifs',name:'Nom',aliases:'Synonymes',access:'Accès',evidence:'Preuve',evidenceNote:'Note sur la preuve',legal:'Statut légal',legalNote:'Note juridique',text:'Texte',sourceVersion:'Version de la source'};
function recordValue(v,k){
 const value=v[k];
 if(value===undefined||value===null||value==='')return '';
 if(Array.isArray(value))return value.join(', ');
 if(k==='status')return v.kind==='signal'&&Object.hasOwn(signalStatuses,value)?signalStatuses[value]:label(value);
 const options={evidence:evidenceStatuses,legal:legalStatuses,nature:natures,severity:severities,
  confidence:confidences,access:{experts:'Experts habilités',team:'Toute l’équipe'}}[k];
 return options&&Object.hasOwn(options,value)?options[value]:value;
}
const recordFacts=v=>`<dl class="facts">${Object.entries(recordNames).filter(([k])=>v[k]!==undefined&&v[k]!==null&&String(v[k])!=='').map(([k,name])=>`<div><dt>${name}</dt><dd>${e(recordValue(v,k))}</dd></div>`).join('')}</dl>`;
const recordMeta=v=>`<div class="meta">Version ${e(v.version)} · ${e(dateTime(v.at))} · ${v.actor?'Membre '+e(v.actor):'Système'}${v.current?' '+tag('Dernière version enregistrée'):''}</div>`;
async function showHistory(value){
 const [kind,id]=value.split('/');
 const {versions}=await api('history?'+new URLSearchParams({kind,id}));
 modal('Historique · '+recordKinds[kind],versions.map(v=>`<article class="stack item">${recordMeta(v)}${recordFacts({...v,kind})}</article>`).join(''));
}
async function showRegister(){
 const {register}=await api('decisions');
 modal('Registre des décisions',`<p>${num(register.length)} enregistrements à la date des décisions. Vérifiez le statut actuel sur chaque fiche.</p>${register.length?button('Exporter le registre en CSV','register-export','','sm','file-text'):''}${register.map(v=>`<article class="stack item"><h3>${e(recordKinds[v.kind])} · ${e(v.title||v.name||v.id)}</h3>${recordMeta(v)}${recordFacts(v)}</article>`).join('')}`);
 lastRegister=register;
}
async function showDiff(id){
 const {lines}=await api('diff?'+new URLSearchParams({id}));
 modal('Différences entre les versions',`<p>Les lignes précédées de « - » sont retirées, celles précédées de « + » sont ajoutées.</p><pre class="pre">${lines.map(e).join('\n')||'Aucune différence de texte.'}</pre>`);
}
function changeList(){
 if(!s.changes.length)return '';
 const me=s.user.id;
 return `<section class="card stack"><h2>Contrôle des changements (${s.changes.filter(c=>c.status==='pending').length})</h2>${s.changes.map(c=>`<article class="stack item" data-entity="${e(c.id)}"><div class="meta">${tag(c.status)} ${tag(c.type==='doc'?'Document':'Produit')} Version ${e(c.from)} → ${e(c.to)}</div><h3>${e(c.title)}</h3>
 <p class="small">${c.owner?'Responsable : '+e(s.members.find(m=>m.id===c.owner)?.email||(c.owner===me?s.user.email:'membre '+c.owner)):'Sans responsable'}${c.reason?' · '+e(c.reason):''}</p>
 <p class="small">Éléments partageant un actif : ${c.impacted.map(i=>`<a href="#${{Produit:'portefeuille',Fiche:'avis',Document:'bibliotheque',Formation:'academie'}[i.kind]}/${encodeURIComponent(i.id)}">${e(i.kind+' · '+i.title)}</a>`).join(', ')||'aucun dans votre périmètre'}</p>
 <div class="actions">${button('Voir les différences','diff',c.id,'sm')}${historyButton('change',c.id)}</div>
 ${canReview(s)&&c.status==='pending'?form('change/assign',hidden('id',c.id)+hidden('version',c.version)+(s.members.length?select('owner','Responsable',s.members.filter(m=>m.verified&&m.active).map(m=>[m.id,m.email]),c.owner||me):hidden('owner',me))+submit(s.members.length?'Assigner':'M’assigner','sm'),'','line')+
 form('change/close',hidden('id',c.id)+hidden('version',c.version)+input('reason','Motif de clôture','','required maxlength="1000"')+submit('Clôturer le changement','sm'),'','line'):''}</article>`).join('')||'<p>Aucune nouvelle version à examiner.</p>'}</section>`;
}
function claimList(){
 if(!s.claims?.length||!has(s,'review')||!(canReview(s)||s.user.role==='auditor'))return '';
 const axis=(c,name,title,values,current,note,extra)=>form('claim',hidden('id',c.id)+hidden('version',c.version)+hidden('axis',name)+select('status',title,values,current)+extra+input('note','Justification',note,'required maxlength="1000"')+submit('Enregistrer','sm'),'','line');
 return `<section class="card stack"><h2>Allégations à examiner</h2><p class="small">Repérage par mots-clés. Évaluez séparément la preuve et le statut légal.</p>${s.claims.map(c=>`<article class="stack item" data-claim-doc="${e(c.doc)}" ${c.outdated?'data-outdated':''} tabindex="-1"><div class="meta">${tag('Preuve : '+evidenceStatuses[c.evidence])}${tag('Légal : '+legalStatuses[c.legal])}${c.refOutdated?tag('Source à réexaminer','warn'):''}${c.outdated?tag(c.obsolete?'Document obsolète':'Ancienne version','warn'):''} ${e(c.title)}</div><blockquote>${e(c.text)}</blockquote>
 <div class="cols claim-refs"><div><strong>Source</strong><p>${c.ref?refLink(c.ref,c.refTitle||c.ref):'Aucune source rattachée'}</p></div><div><strong>Référence réglementaire</strong><p>${e(c.regulation||'Aucune référence saisie')}</p></div></div><p class="small">Références affichées côte à côte, sans avis juridique.</p>
 ${canReview(s)&&!c.outdated?axis(c,'evidence','Statut de la preuve',evidenceStatuses,c.evidence,c.evidenceNote,input('ref','Identifiant de source · requis pour « Étayée »',c.ref,'maxlength="128" placeholder="PMID ou identifiant"')):''}
 ${['admin','lead','regulatory'].includes(s.user.role)&&!c.outdated?axis(c,'legal','Statut légal',legalStatuses,c.legal,c.legalNote,input('regulation','Référence réglementaire (facultatif)',c.regulation,'maxlength="300" placeholder="Règlement, article ou CELEX"')):''}
 <div class="actions">${historyButton('claim',c.id)}</div></article>`).join('')||'<p>Aucune allégation repérée.</p>'}</section>`;
}
function comparisonList(){
 return `<section class="card stack"><h2>Comparaisons enregistrées</h2>${(s.comparisons||[]).map(c=>`<article class="stack item"><div class="meta">Version ${e(c.version)} · ${day(c.at)} · ${e(roleNames[c.author]||c.author)}${c.outdated?tag('Source modifiée, à revoir','warn'):''}</div>
 <p>${Object.keys(c.refs).sort().map((r,i)=>refLink(r,r+' · '+(c.titles[i]||''))).join('<br>')}</p><p class="pre">${e(c.comment)}</p>${historyButton('comparison',c.id)}</article>`).join('')||'<p>Aucune comparaison enregistrée. Sélectionnez deux références dans la veille.</p>'}</section>`;
}
function trendCard(){
 const t=s.trends;
 if(!t)return '';
 return `<section class="card stack"><h2>Radar d’innovation</h2>${tag(t.label,'warn')}<p class="small">Publications et essais par année. Le volume ne mesure pas l’efficacité.</p>
 <details><summary>Comptages (${t.rows.length})</summary><p class="small">${e(t.patents.note)}</p>${t.rows.map(r=>`<div class="row list-row"><span>${e(r.topic)} · ${e(r.year)}</span><span>${num(r.publications)} publications · ${num(r.trials)} essais</span></div>`).join('')||'<p>Aucune référence à compter.</p>'}</details></section>`;
}
function reviewRow(r){
 return `<article class="item stack" data-entity="${e(r.id)}"><div class="meta">${tag(r.status)} ${stageTag(r.stage)} Version ${e(r.version)} · ${day(r.at)} · ${e(roleNames[r.author]||r.author)}</div><h3>${refLink(r.ref,r.title||r.ref)}</h3><p class="pre">${e(r.comment)}</p>${r.intervention?`<p>Intervention : ${e(r.intervention)}</p>`:''}${r.outcome?`<p>Critère de jugement : ${e(r.outcome)}</p>`:''}${r.population?`<p>Population : ${e(r.population)}</p>`:''}${r.comparator?`<p>Comparateur : ${e(r.comparator)}</p>`:''}${canReview(s)?`<div class="actions">${historyButton('review',r.id)}</div>`:''}${r.against?refLink(r.against,'Référence comparée · '+r.against):''}${r.reason?statusLine(r.reason,'warning'):''}</article>`;
}
const reviewStatuses={review:'Demander une révision',approved:'Approuver',rejected:'Écarter',contradiction:'Signaler une contradiction'};
function followButton(topic){
 const current=s.topics.find(x=>[x.name,...split(x.aliases||'')].some(name=>fold(name)===fold(topic)));
 return current?button('Modifier le suivi · '+current.name,'edit-topic',current.id,'sm'):button('Suivre '+topic,'follow',topic,'sm');
}
async function record(){
 const {record:x,extraction:data,related,sentences,quotable,approvalBlocked,signals:links=[],read}=await loadRecord(decodeURIComponent(ref));
 // Only for the version that was cited, and under today's licence and editorial flags.
 const shown=cited?.cite===x.id&&cited.version===x.version?cited:null;
 const excerpt=quotable?shown?.passage:'';
 const r=reviewsByRef(x.id)[0];
 const impacts = [...new Set(links.flatMap(y=>y.products))];
 const supports = [...new Set(links.flatMap(y=>y.links.filter(z=>['Document','Formation','Fiche'].includes(z.kind)).map(z=>z.title)))];
 const linkedList=(items,name)=>{
  if(!items.length)return 'Aucun lien visible';
  if(items.length===1&&items[0].length<=56)return e(items[0]);
  return `<details><summary>${num(items.length)} ${name}${items.length===1?'':'s'}</summary><ul>${items.map(item=>'<li>'+e(item)+'</li>').join('')}</ul></details>`;
 };
 const summary = `<section class="card stack" id="proof-summary"><h2>Fiche de preuve</h2>
 <dl class="facts">
 <div><dt>Type de source</dt><dd>${e(x.evidence || 'À vérifier')}</dd></div>
 ${x.trialLabel?`<div><dt>Statut dans le registre</dt><dd>${e(x.trialLabel)}</dd></div>`:''}
 ${x.trialContext?`<div><dt>Rôle dans le registre</dt><dd>${e(x.trialContext)}</dd></div>`:''}
 ${has(s,'impact')?`<div><dt>Produits associés</dt><dd>${linkedList(impacts,'produit')}</dd></div>
 <div><dt>Supports à vérifier</dt><dd>${linkedList(supports,'support')}</dd></div>`:''}
 ${has(s,'review')?`<div><dt>Dernière décision visible</dt><dd>${r?e(label(r.status))+' · '+day(r.at):'En attente de revue'}</dd></div>`:''}
 </dl>${r&&canReview(s)?historyButton('review',r.id):''}</section>`;
 const choices={...reviewStatuses};
 if(approvalBlocked)delete choices.approved;
 const notice=approvalBlocked?statusLine('Approbation suspendue. Vérifiez la source avant de poursuivre.','warning'):
  '<p class="small">Après approbation, l’équipe relit le quiz avant diffusion.</p>';
 const review=has(s,'review')?`<section class="card stack"><h2>Revue scientifique</h2>${r?reviewRow(r):'<p>Aucun avis visible sur cette référence.</p>'}
 ${canReview(s)?form('review',hidden('ref',x.id)+hidden('version',r?.version||0)+hidden('sourceVersion',x.version)+select('status','Décision',choices,choices[r?.status]?r.status:'review')+
  area('comment','Motif et limites',r?.comment,'required maxlength="3000"')+input('population','Population, saisie par l’expert',r?.population,'maxlength="600"')+input('comparator','Comparateur, saisi par l’expert',r?.comparator,'maxlength="600"')+input('intervention','Intervention, saisie par l’expert',r?.intervention,'maxlength="600"')+input('outcome','Critère de jugement, saisi par l’expert',r?.outcome,'maxlength="600"')+input('against','Autre référence, requise en cas de contradiction',r?.against,'maxlength="128" placeholder="PMID ou identifiant du corpus"')+
  notice,'Enregistrer la décision'):''}${r?.status==='approved'&&!approvalBlocked?link('#academie','Ouvrir l’Académie'):''}</section>`:'';
 return `<div class="row">${link('#veille','Retour à la veille','sm')}<div class="actions">${button(read?'Marquer non lu':'Marquer lu',read?'unread':'read',x.id,'sm ghost')}${button('Imprimer','print','','sm')}</div></div><section class="card stack feature">${sectionRef(x)}<h1>${shown&&!excerpt?`<mark>${e(x.title)}</mark>`:e(x.title)}</h1>
 <div class="actions">${stageTag(x.stage)}${tag(x.evidence)}${statusTag(x)}${x.flags.map(f=>tag(flags[f]||f,'warn')).join('')}</div><p>${e(x.topics.concat(x.themes||[]).join(' · '))}</p>
 ${x.integrity?.status==='unmatched'?statusLine('DOI à vérifier sur la notice originale. Référence exclue des synthèses automatiques.','warning'):''}
 ${x.integrity?.status==='registered'?`<p class="small">DOI enregistré chez ${e(x.integrity.agency)}. Couverture Crossref partielle.</p>`:''}
 ${['partial','unchecked'].includes(x.integrity?.status)?statusLine('Contrôle du DOI incomplet. Vérifiez la notice originale avant toute décision.','warning'):''}
 <div class="actions">${ext(x.url,'Référence originale')}${x.integrity?.status==='unmatched'?'<span>DOI déclaré · '+e(x.doi)+'</span>':x.doi?ext('https://doi.org/'+x.doi,'DOI '+x.doi):''}${x.doi&&canEdit(s)?button('Vérifier avec Crossref et OpenAlex','check-doi',x.id,'sm'):''}${canEdit(s)?x.topics.map(followButton).join(''):''}</div><small>Version de la source · ${e(x.version)}</small></section>
 ${summary}
 ${shown?`<section class="card stack" id="cited"><h2>Passage cité</h2>${excerpt?`<blockquote><mark>${e(excerpt)}</mark></blockquote>${shown.attribution?`<p class="small">${e(shown.attribution)}</p>`:''}`:`<p>${quotable?'La notice ne contient aucun extrait à citer.':'La licence ou l’état de cette source ne permet pas d’en citer le texte.'} Le titre surligné tient lieu de passage.</p>`}</section>`:''}
 <div class="cols wide"><div class="stack"><section class="card stack"><h2>Lecture structurée</h2><p>Champs extraits automatiquement de la notice. Toute interprétation exige une vérification du document original.</p>${extraction(data,sentences)}</section>
 ${related.length?`<details class="card"><summary>Sur le même sujet (${num(related.length)})</summary>${related.map(mini).join('')}</details>`:''}</div>
 <div class="stack">${review}${links.length?`<section class="card stack"><h2>Impacts associés</h2>${links.map(y=>signalCard(y,true)).join('')}</section>`:''}</div></div>`;
}
function reviews(){
 return title('Revue scientifique','Avis du laboratoire et décisions de revue.'+(canReview(s)?' Pour donner un avis, ouvrez la fiche de la référence.':''),link('#veille','Consulter la veille','primary')+(canReview(s)||s.user.role==='auditor'?button('Registre des décisions','register','','sm'):''))+
 `<section class="card stack"><h2>${num(s.reviews.length)} avis visible${s.reviews.length>1?'s':''}</h2>${listTools(s.reviews.length,'Filtrer les avis')}${s.reviews.map(reviewRow).join('')||empty('Aucun avis visible. Commencez par examiner une référence.',link('#veille','Choisir une référence'))}</section>`+comparisonList();
}
function cite(x){
 const doc=desc(s.docs,x.id);
 if(!doc)return citation(x);
 const href='/api/document?id='+encodeURIComponent(x.id);
 return `<article class="citation">
 <div class="meta">${tag('Document interne')} ${day(x.date)} ${reviewTag(x.review)||stageTag(x.stage)}</div>
 <h3><a href="${href}" target="_blank" rel="noopener">${e(doc.title)}</a></h3>
 <details><summary>Extrait et version</summary><div class="stack">
 ${x.passage?`<blockquote>${e(x.passage)}</blockquote>`:''}
 <a href="${href}" target="_blank" rel="noopener">Version ${e(x.version)} · Consulter le texte</a>
 </div></details></article>`;
}
function answer(a){
 const n=a.citations.length;
 if(a.action==='sources')return `<article class="stack answer">
 <h3>${e(a.question)}</h3><p>${e(a.text)}</p>
 <div>${link('#sources','Voir les dates par source','sm primary','refresh-cw')}</div></article>`;
 const caution=a.abstain?'Réponse suspendue':num(n)+(n>1?' références à relire':' référence à relire');
 const trial=a.citations.some(c=>c.trialLabel||c.nct);
 const notes=a.highlights||[];
 return `<article class="stack answer">
 <div class="row">${tag(caution,a.abstain?'warn':'')}${button('Exporter le texte','answer-export',a.answerId,'sm')}</div>
 <h3>${e(a.question)}</h3>
 ${a.abstain?`<p class="pre">${e(a.text)}</p>`:`${notes.map(t=>statusLine(t)).join('')}
 <p class="small">${trial?'Statut du registre à confirmer. L’inscription ne prouve pas l’efficacité.':'Sélection partielle, à vérifier avant usage.'}</p>`}
 ${a.citations.map(cite).join('')}
 <details class="answer-method"><summary>${a.abstain?'Limites et méthode':'Synthèse, limites et méthode'}</summary>
 <div class="stack">${a.abstain?'':`<p class="pre">${e(a.text)}</p>`}
 ${(a.limitations||[]).filter(t=>!notes.includes(t)).map(t=>`<p>${e(t)}</p>`).join('')}
 ${a.method?`<p class="small">${e(a.method)}</p>`:''}</div></details></article>`;
}
function exportAnswer(a){
 download('pharmaevidence-reponse.txt','text/plain;charset=utf-8',[a.question,a.text,...a.citations.map(x=>[x.id,x.title,x.source,x.manual?'Saisie manuelle':'',x.date,x.version,reviewLabels[x.review],stageLabels[x.stage],x.passage,x.licenceNote,x.attribution,x.url].filter(Boolean).join(' · ')),...(a.limitations||[]),a.method].join('\n\n'));
}
function copilot(){
 const sample=s.topics[0]?.name||example()[0];
 lastAnswer=lastAnswer&&s.history.find(a=>a.answerId===lastAnswer.answerId);
 const history=s.history.filter(a=>a!==lastAnswer);
 const scopes=has(s,'hub')?{'':'Public et interne',public:'Sources publiques',internal:'Documents internes'}:{public:'Sources publiques'};
 const kinds={'':'Tous les types',publication:'Publications',trial:'Essais cliniques',regulatory:'Textes officiels',...has(s,'hub')?{internal:'Documents internes'}:{}};
 const extra=select('kind','Type de source',kinds,askSettings.kind)+input('from','Du',askSettings.from,'type="date"')+input('to','Au',askSettings.to,'type="date"');
 const command=form('ask',area('question','Votre question','',`required maxlength="500" placeholder="Quelles références sur ${e(sample)} ?"`)+
 `<div class="actions suggestions">${['Quelles études sur '+sample+' ?','Quels essais sur '+sample+' ?'].map(x=>button(x,'ask-sample',x,'sm')).join('')}</div>
 <div class="line">${select('scope','Sources autorisées',scopes,askSettings.scope)}${submit('Interroger le corpus')}</div>
 ${filterDetails(extra,countFilters(askSettings,['kind','from','to']),'Type et période')}
 <small>Ne saisissez aucune donnée personnelle de santé. Relisez les réponses avant usage.</small>`);
 return title('Copilote scientifique','Chaque réponse cite ses sources. Si elles manquent, le copilote le signale.',tag(num(s.usage.questions)+' / '+num(s.usage.limit)+' questions'))+
 (lastAnswer?`<section class="card stack" id="latest-answer" tabindex="-1">${answer(lastAnswer)}</section>`:'')+
 `<section class="card stack ask-question">${lastAnswer?'<h2>Autre question</h2>':''}${command}</section>`+
 (history.length?`<section class="card stack"><h2>Mon historique</h2>${listTools(history.length,'Retrouver une question','details.answer-history') }${history.map(a=>`<details class="answer-history"><summary>${e(a.question)}</summary>${answer(a)}</details>`).join('')}</section>`:'');
}
const channels={Evidence:'Preuves',Safety:'Sécurité',Regulatory:'Réglementation',Innovation:'Innovation',Clinical:'Essais cliniques',Retraction:'Rétractations',Correction:'Corrections',Patent:'Brevets'};
const signalStatuses={pending:'À qualifier',review:'En révision',approved:'Impact confirmé',rejected:'Écarté',false_positive:'Faux positif',closed:'Clôturé'};
const natures={safety:'Sécurité',regulatory:'Réglementaire',efficacy:'Efficacité',interaction:'Interaction',quality:'Qualité',other:'Autre'};
const severities={low:'Faible',medium:'Moyenne',high:'Élevée',critical:'Critique'};
const confidences={low:'Faible',medium:'Moyenne',high:'Élevée'};
const qualifiers=[['nature','Nature',natures],['severity','Gravité',severities],['confidence','Confiance',confidences]];
const qualification=x=>qualifiers.map(([k,name,values])=>name+' : '+(values[x[k]]||'à évaluer')).join(' · ');
const recheckNote=x=>x.recheck?statusLine('La source a changé depuis la décision « '+signalStatuses[x.previous]+' ». Décision reprise à revérifier.','warning'):'';
const impactUrl=x=>'#impacts/'+encodeURIComponent(x.id);
function signalCard(x,compact=false,inbox=false){
 const details=[x.source,x.evidence,qualifiers.some(([k,,values])=>Object.hasOwn(values,x[k]))?qualification(x):''].filter(Boolean).join(' · ');
 const dest=inbox?'#fiche/'+encodeURIComponent(x.ref):impactUrl(x);
 const highlight=x.radar==='Retraction'||x.kind==='Identifiants discordants';
 return `<article class="item stack signal-row">
 <div class="meta">${tag(x.kind,highlight?'warn':'')}<strong>${e(x.topic)}</strong><span>${day(x.date)}</span></div>
 ${compact?'':`<h3><a href="${dest}">${e(x.title)}</a></h3>`}${recheckNote(x)}
 <div class="row">
 ${compact?'':`<details class="signal-context"><summary>${e(signalStatuses[x.status]||x.status)} · Détails</summary><p class="small">${e(details)}</p>
 ${x.products.length?`<p>${e(x.products.join(', '))}</p>`:''}${x.action?'<p>'+e(x.action)+'</p>':''}</details>`}
 ${link(dest,inbox?'Ouvrir la fiche':'Examiner les impacts','sm',inbox?'book-open':'git-fork')}
 </div></article>`;
}
async function radar(){
 const query=page=>api('signals?'+new URLSearchParams({...filters,page,compact:'1'}));
 let data=await query(radarPage);
 if(radarPage>data.pages)data=await query(radarPage=data.pages);
 const items=data.items;
 const queues={'':'Tous les signaux',read:'Références à lire',decide:'Décisions attendues'};
 const active=countFilters(filters,['queue','radar','status','nature','severity','confidence']);
 const more=select('queue','Liste',queues,filters.queue)+select('radar','Canal',{'':'Tous les canaux',...channels},filters.radar)+
  select('status','État',{'':'Tous les états',...signalStatuses},filters.status)+
  qualifiers.map(([k,name,values])=>select(k,name,{'':'Indifférent',...values},filters[k])).join('')+submit('Appliquer','sm');
 const caption=filters.queue?queues[filters.queue]:(data.total===1?'signal':'signaux');
 return title('Radar scientifique','Signal automatique à confirmer. Les déclarations de pharmacovigilance restent séparées.',link('#portefeuille','Mes suivis','sm','flask-conical'))+
 `<form data-form="radar" class="card slim-form">
 <div class="quick-query">${input('term','Rechercher un signal',filters.term,'type="search" placeholder="Substance, titre ou produit…" maxlength="100"')}${submit('Filtrer')}</div>
 ${filterDetails(more,active,'Filtres',channels[filters.radar]||signalStatuses[filters.status]||natures[filters.nature])}${active||filters.term?button('Effacer les filtres','radar-clear','','ghost sm'):''}</form>
 <section class="card stack library-results"><div class="row"><h2 id="radar-results" tabindex="-1">${filters.queue?e(caption)+' · '+num(data.total):num(data.total)+' '+caption}</h2>
 <small>${s.topics.length||s.products.length?'Mon portefeuille':'Corpus public'}</small></div>
 ${items.map(x=>signalCard(x,false,filters.queue==='read')).join('')||empty(filters.radar==='Patent'?'Aucune collecte de brevets active.':'Aucun signal pour ces critères.',link('#sources','État des sources'))}
 ${pager(data,'radar-page','Pages de signaux')}</section>`+trendCard();
}
// A signal beyond the first 120 of the state is read on its own.
async function signalFocus(){
 if(!ref)return s.signals[0];
 const id=decodeURIComponent(ref);
 return desc(s.signals,id)||(await api('signals?'+new URLSearchParams({id}))).items[0];
}
function mapLinks(x){
 const dest={Produit:'#portefeuille',Actif:'#portefeuille',Document:'#bibliotheque',Formation:'#academie',Copilote:'#copilote',Fiche:'#avis'};
 const icons={Produit:'git-fork',Formation:'graduation-cap',Copilote:'message-square-text',Fiche:'book-open'};
 const links=x.links.filter(l=>l.kind!=='Actif').map(l=>({...l,icon:icons[l.kind],href:dest[l.kind]&&dest[l.kind]+(l.id?'/'+encodeURIComponent(l.id):''),reason:l.reason+(l.version?' · version '+l.version:'')}));
 const review=s.reviews.find(r=>r.ref===x.ref);
 if(review)links.push({kind:'Connaissance',title:review.title,reason:label(review.status)+' · '+review.comment,href:'#avis/'+encodeURIComponent(review.id),icon:'book-open'});
 if(x.status!=='pending')links.push({kind:'Décision',title:signalStatuses[x.status],reason:x.owner+' · '+x.action,icon:'shield-check'});
 return links;
}
function relationGraph(x,links){
 const active=x.links.find(l=>l.kind==='Actif');
 currentNodes=[{kind:x.source,title:x.ref,reason:x.title,href:'#fiche/'+encodeURIComponent(x.ref),icon:'newspaper'},
  {kind:'Actif',title:x.topic,reason:active?.reason||'Terme associé à la source.',href:'#portefeuille',icon:'flask-conical'},
  ...links.filter(n=>!relationFilter||n.kind===relationFilter)];
 return graph(currentNodes)+(currentNodes.length===2?statusLine('Aucun autre dossier lié. Ajoutez un produit ou revoyez les termes du portefeuille pour élargir le périmètre.'):'');
}
function refreshGraph(){
 const x=focused;
 $('#relations').innerHTML=relationGraph(x,mapLinks(x));
}
async function impacts(){
 const x=focused=await signalFocus();
 if(!x)return title('Carte des impacts')+empty('Aucun signal disponible pour cette sélection.',link('#radar','Voir le radar'));
 const links=mapLinks(x), kinds=[...new Set(links.map(l=>l.kind))];
 if(!kinds.includes(relationFilter))relationFilter='';
 const reopen=x.status==='closed';
 const choices={...(reopen?{'':'Clôturé · choisir pour rouvrir'}:{}),review:'Demander une révision',approved:'Confirmer l’impact',rejected:'Écarter',false_positive:'Classer en faux positif'};
 if(['approved','rejected','false_positive'].includes(x.status))choices.closed='Clôturer et terminer les tâches';
 return title('Carte des impacts','',link('#radar','Tous les signaux','sm'))+
 form('impact',select('id','Signal à examiner',(s.signals.some(y=>y.id===x.id)?s.signals:[x,...s.signals]).map(y=>[y.id,y.topic+' · '+y.ref+' · '+signalStatuses[y.status]]),x.id),'Afficher','line card')+
 `<section class="card stack"><div class="meta">${tag(x.kind,'green')} ${tag(signalStatuses[x.status])} ${day(x.date)} · ${e(x.evidence)}</div>
 <h2>${e(x.topic)} · ${e(x.ref)}</h2>
 <details><summary>Référence · ${e(x.source)}</summary><p>${refLink(x.ref,x.title)}</p></details>
 <p>${e(x.uncertainty)}</p>
 <div class="row">${select('relation-filter','Liens visibles',[['','Tous les liens ('+links.length+')'],...kinds.map(k=>[k,k+' ('+links.filter(l=>l.kind===k).length+')'])],relationFilter)}
 </div>${qualifiers.some(([k,,values])=>Object.hasOwn(values,x[k]))?`<p>${e(qualification(x))}</p>`:''}${recheckNote(x)}
 <div id="relations" class="stack">${relationGraph(x,links)}</div>
 <div class="row"><small>Règle ${e(x.rule)} · Source ${e(x.sourceVersion)}</small>${canReview(s)&&x.status!=='pending'?historyButton('signal',x.id):''}${ext(x.url,'Ouvrir la source')}</div></section>
 <section class="card stack"><h2>Qualification humaine</h2>
 ${canReview(s)?form('signal',hidden('id',x.id)+hidden('version',x.decisionVersion)+hidden('sourceVersion',x.sourceVersion)+`<div class="cols">${input('owner','Responsable',x.owner,'required maxlength="120"')}${select('status','Décision',choices,reopen?'':x.status,'required')}</div><div class="cols">${qualifiers.map(([k,name,values])=>select(k,name,{'':'À évaluer',...values},x[k])).join('')}</div>`+
 area('action','Action et justification',x.action,'required maxlength="1000"')+
 (reopen?'<p class="small">Une nouvelle décision rouvrira le dossier.</p>':'<p class="small">Confirmer ouvre les tâches liées et peut suspendre les formations. Clôturer termine les tâches.</p>'),reopen?'Rouvrir le dossier':'Enregistrer la qualification'):`<p>${e(x.owner)} · ${e(x.action)}</p>`}
 </section>`;
}
function filteredDebt(){
 const levels={critical:4,high:3,medium:2,low:1};
 return s.debt.filter(x=>(!debtFilters.level||x.level===debtFilters.level)&&(!debtFilters.kind||x.kind===debtFilters.kind)&&(!debtFilters.term||fold([x.title,x.ref,x.topic,x.reason].join(' ')).includes(fold(debtFilters.term)))).sort((a,b)=>levels[b.level]-levels[a.level]);
}
function debt(){
 const ordered=filteredDebt(), kinds=[...new Set(s.debt.map(x=>x.kind))];
 const pct=(name,rows,ready)=>`<div class="coverage"><div class="row"><strong>${name}</strong><small>${rows.length?num(ready)+' / '+num(rows.length):'Pas de données'}</small></div><progress max="${rows.length||1}" value="${ready}"></progress></div>`;
 const approved=rows=>rows.filter(r=>r.status==='approved').length;
 const months=new Map();
 for(const event of s.audit.filter(a=>/^(review|impact|academy)\./.test(a.event))){
   const month=event.at.slice(0,7);
   months.set(month,(months.get(month)||0)+1);
 }
 const routeFor=x=>{
  if(x.signal)return impactUrl({id:x.signal});
  const page={Produit:'portefeuille',Document:'bibliotheque',Formation:'academie',Source:'sources',Changement:'revisions'}[x.kind];
  if(page)return '#'+page+(x.entity?'/'+encodeURIComponent(x.entity):'');
  return x.ref?'#fiche/'+encodeURIComponent(x.ref):'#avis';
 };
 const active=[debtFilters.level,debtFilters.kind].filter(Boolean).length;
 const more=select('level','Priorité',{'':'Toutes',critical:'Critique',high:'Élevée',medium:'Moyenne',low:'Faible'},debtFilters.level)+
  select('kind','Catégorie',[['','Toutes'],...kinds.map(x=>[x,x])],debtFilters.kind)+submit('Appliquer','sm');
 const priorities=ordered.filter(x=>['critical','high'].includes(x.level)).length;
 const labelFor=x=>x.kind==='Alerte'&&x.topic?x.topic+' · '+x.ref:x.title;
 return title('Points à revoir','',link('#avis','Voir les avis','sm'))+
 `<form data-form="debt" class="card stack">
 <div class="line">${input('term','Sujet, dossier ou identifiant',debtFilters.term,'type="search" maxlength="140"')}
 ${submit('Rechercher')}${active||debtFilters.term?button('Effacer','debt-clear','','ghost sm'):''}</div>
 ${filterDetails(more,active,'Filtres',debtFilters.kind||label(debtFilters.level||''))}</form>
 <section class="card stack"><div class="row"><h2>${ordered.length} point${ordered.length===1?'':'s'} ouvert${ordered.length===1?'':'s'}</h2>
 <div class="actions">${priorities?tag(priorities+' prioritaire'+(priorities>1?'s':''),'warn'):''}${ordered.length?button('Exporter en CSV','debt-export','','sm'):''}</div></div>
 ${ordered.map(x=>`<article class="item debt-item"><div class="meta">${tag(x.kind)}${tag(label(x.level),['critical','high'].includes(x.level)?'warn':'')}</div>
 <div><h3><a href="${routeFor(x)}">${e(labelFor(x))}</a></h3><p class="small">${e(x.reason)}</p>
 ${x.title!==labelFor(x)?`<details><summary>Titre de la référence</summary><p>${e(x.title)}</p></details>`:''}</div>
 ${x.kind==='Impact'&&canReview(s)?button('Clôturer la tâche','task-close',x.id,'sm'):''}</article>`).join('')||
 (active||debtFilters.term?empty('Aucun point avec ces filtres.',button('Effacer les filtres','debt-clear','','sm')):empty('Aucun point ouvert.',link('#radar','Examiner le radar')))}</section>
 ${changeList()}
 <details class="card"><summary>Couverture de la revue</summary><div class="stack">
 <div class="cols">${pct('Avis approuvés',s.reviews,approved(s.reviews))}${pct('Formations approuvées',s.courses,approved(s.courses))}${pct('Documents approuvés',s.docs,approved(s.docs))}${pct('Produits couverts',s.products,Math.max(0,s.products.length-s.debt.filter(x=>x.kind==='Produit').length))}</div>
 <p class="small">Périmètre visible. Un produit est couvert quand tous ses actifs ont un avis approuvé.</p>
 ${months.size?`<details><summary>Activité scientifique du laboratoire</summary><p class="small">Actions de revue, qualification et formation dans les 150 derniers événements disponibles.</p>${[...months].map(([month,n])=>`<div class="row list-row"><span>${e(month)}</span>${tag(num(n)+' actions')}</div>`).join('')}</details>`:''}</div></details>`;
}
const audienceField=(selected=[])=>`<fieldset><legend>Public visé · aucun choix : tous les rôles</legend><div class="actions">${Object.entries(roleNames).map(([id,name])=>
 `<label class="inline"><input name="audience" type="checkbox" value="${id}" ${selected.includes(id)?'checked':''}>${e(name)}</label>`).join('')}</div></fieldset>`;
const audienceText=list=>list?.length?list.map(r=>roleNames[r]).join(', '):'Tous les rôles';
const caseForm=(x={})=>form('case',(x.id?hidden('id',x.id)+hidden('version',x.version):'')+input('title','Titre du cas fictif',x.title,'required maxlength="140"')+
 area('statement','Énoncé',x.statement,'required maxlength="3000"')+area('expected','Réponse attendue',x.expected,'required maxlength="3000"')+
 input('refs','Références du corpus, séparées par des virgules',Object.keys(x.refs||{}).join(', '),'required maxlength="600"')+audienceField(x.audience)+submit('Enregistrer le cas','sm'),'','stack');
function caseStudies(){
 return `<section class="card stack"><h2>Études de cas</h2>${s.cases.map(c=>`<article class="stack item" data-entity="${e(c.id)}"><div class="meta">${tag(c.status)} Version ${e(c.version)} · ${e(audienceText(c.audience))}</div>
 <h3>${e(c.title)}</h3><p class="pre">${e(c.statement)}</p><details><summary>Réponse attendue</summary><p class="pre">${e(c.expected)}</p></details>
 <p>${Object.keys(c.refs).map(r=>refLink(r,r)).join(' · ')}</p>${canEdit(s)?`<div class="actions">${historyButton('case',c.id)}</div>`:''}
 ${canEdit(s)?`<details><summary>Modifier le cas</summary>${caseForm(c)}</details>`:''}
 ${canReview(s)?form('case/status',hidden('id',c.id)+hidden('version',c.version)+hidden('status',c.status==='approved'?'review':'approved')+submit(c.status==='approved'?'Renvoyer le cas en révision':'Approuver le cas','sm')):''}</article>`).join('')||'<p>Aucune étude de cas disponible.</p>'}
 ${canEdit(s)?`<details><summary>Rédiger une étude de cas</summary>${caseForm()}</details>`:''}</section>`;
}
function academy(){
 const today=s.courses.filter(c=>c.today);
 const shortCourse=c=>c.topics?.length?c.topics.slice(0,2).join(', ')+' · '+c.ref:c.title;
 const queue=today.length?`<section class="card stack"><h2>À réviser aujourd’hui (${today.length})</h2>${today.map(c=>`<p><a class="text-link" href="#academie/${encodeURIComponent(c.id)}">${e(shortCourse(c))}</a></p>`).join('')}</section>`:'';
 const courses=s.courses.map(c=>{
  const approved=c.status==='approved', feedback=lastQuiz?.id===c.id&&lastQuiz.version===c.version?lastQuiz:null;
  return `<section class="card stack" data-entity="${e(c.id)}"><div class="meta">${tag(c.status)} Version ${e(c.version)} ${c.due?'· Révision le '+day(c.due):''}</div>
  <h2>${e(shortCourse(c))}</h2>
  <details><summary>Référence et version</summary><p>${refLink(c.ref,c.title)}</p>
  <div class="meta">${stageTag(c.stage)} Avis v${e(c.reviewVersion)} ${ext(c.url,'Source de la leçon')}</div></details>
 ${approved?`<details class="flash"><summary>Fiche mémoire · Quelles limites conserver ?</summary><blockquote>${e(c.lesson)}</blockquote></details>`:`<blockquote>${e(c.lesson)}</blockquote>`}
  ${c.refresh?statusLine('Une nouvelle version de cette leçon vous attend. Reprenez le quiz pour actualiser vos acquis.'):''}
  ${approved&&s.user.role!=='auditor'?form('quiz',hidden('id',c.id)+hidden('version',c.version)+`<fieldset class="choices"><legend>${e(c.question)}</legend>${c.options.map((o,i)=>`<label class="choice"><input type="radio" name="choice" value="${i}" required ${feedback?.choice===i?'checked':''}>${e(o)}${feedback?.choice===i?'<small>Votre réponse</small>':''}</label>`).join('')}</fieldset>
  ${feedback?`<div id="quiz-result" tabindex="-1" role="group" aria-labelledby="quiz-explanation quiz-due">
   <div id="quiz-explanation">${statusLine((feedback.correct?'Bonne réponse. ':'À revoir. ')+feedback.explanation,feedback.correct?'':'warning')}</div>
   <small id="quiz-due">Prochaine révision le ${day(feedback.due)}</small>
  </div>`:''}
  ${c.score===null?'':`<small>Dernier résultat · ${e(c.score)} / 1</small>`}`,'Vérifier ma réponse'):`<p>${e(c.question)}</p>`}
  ${c.editor?`<details><summary>Vérifier et adapter la question</summary>${form('course/edit',hidden('id',c.id)+hidden('version',c.version)+
  area('question','Question sur la fiche',c.question,'required maxlength="400"')+
  c.options.map((o,i)=>input('o'+i,'Réponse '+(i+1),o,'required maxlength="260"')).join('')+
  select('correct','Réponse correcte',{'0':'1','1':'2','2':'3'},String(c.editor.correct))+
  area('explanation','Correction justifiée par la source',c.editor.explanation,'required maxlength="1000"')+audienceField(c.audience),'Enregistrer le brouillon')}</details>`:''}
  ${canEdit(s)?`<div class="actions">${historyButton('course',c.id)}</div>`:''}<p class="small">Public visé : ${e(audienceText(c.audience))}${c.editor&&!c.custom?' · Adaptez la question avant approbation.':''}</p>
  ${c.reason?statusLine(c.reason,'warning'):''}
  ${canEdit(s)&&(approved||c.editor&&c.custom&&canReview(s))?form('course',hidden('id',c.id)+hidden('version',c.version)+hidden('status',approved?'review':'approved')+submit(approved?'Renvoyer en révision':'Approuver la formation',approved?'sm':'primary')):''}
</section>`;
 });
 return title('Académie','Les formations sont créées à partir des avis approuvés.',link('#avis','Avis scientifiques','sm'))+
 queue+listTools(courses.length,'Filtrer les formations','section[data-entity]')+(courses.join('')||empty('Aucune formation disponible. L’approbation scientifique d’une fiche produit un premier brouillon.',link('#veille','Examiner une référence'),'graduation-cap'))+caseStudies();
}
function documents(){
 const edit=s.canImport&&canEdit(s);
 const pending=s.pendingUploads||[];
 const receipts=pending.length?`<section class="card stack" data-pending-uploads>
 <h2>Mes dépôts en attente</h2>${listTools(pending.length,'Filtrer mes dépôts')}
 ${pending.map(d=>`<article class="item"><h3>${e(d.title)}</h3><div class="meta">Version ${e(d.version)} · ${day(d.at)} · En relecture</div></article>`).join('')}
 </section>`:'';
 return title('Bibliothèque','Les versions approuvées sont accessibles au copilote selon les droits de chacun.',tag('Expérimental','warn'))+
 statusLine('Documents fictifs uniquement. Excluez les données de santé, les secrets industriels et les dossiers réels.','warning')+
 (edit?`<details class="card add-doc" ${s.docs.length||pending.length?'':'open'}><summary>Déposer une version de test</summary><p>Même titre pour une nouvelle version. ${canReview(s)?'Chaque dépôt nécessite une approbation.':'Seule une version approuvée peut être partagée.'}</p>
 ${form('document',`<div class="cols">${input('title','Titre du document','','required maxlength="140"')}${select('access','Accès après validation',canReview(s)?{team:'Toute l’équipe',experts:'Experts habilités'}:{team:'Toute l’équipe'})}</div>`+termsField()+area('text',s.local?'Texte fictif à importer':'Texte à importer','','maxlength="60000"')+input('file','Ou fichier prioritaire · 2 Mo maximum','','type="file" accept=".txt,.md,.csv,.pdf,.docx,.xlsx"')+'<small>PDF texte de 15 pages maximum, DOCX, XLSX, CSV, Markdown ou TXT. 60 000 caractères maximum.</small>','Déposer pour relecture')}</details>`:'')+
 receipts+
 `<section class="card stack"><h2>Documents visibles</h2>${listTools(s.docs.length,'Filtrer les documents')}${s.docs.map(d=>`<article class="stack item" data-entity="${e(d.id)}"><div class="meta">${tag(d.status)} Version ${e(d.version)} · ${d.access==='team'?'Équipe':'Experts'} · ${day(d.at)}</div>
 <h3>${e(d.title)}</h3><p>${e(d.topics.join(', '))}</p><div class="actions"><a href="/api/document?id=${encodeURIComponent(d.id)}" target="_blank" rel="noopener" class="btn sm">Lire le texte</a>${canEdit(s)?historyButton('doc',d.id):''}${has(s,'review')&&canReview(s)&&d.status!=='obsolete'?button('Repérer les allégations','claim-extract',d.id,'sm'):''}
 ${edit&&canReview(s)?form('document/status',hidden('id',d.id)+hidden('version',d.version)+hidden('status',d.status==='approved'?'obsolete':'approved')+submit(d.status==='approved'?'Marquer obsolète':'Approuver','sm'))+button('Supprimer','remove','doc/'+d.id,'sm danger'):''}</div></article>`).join('')||empty('Aucun document visible pour votre rôle.')}</section>`+claimList();
}
