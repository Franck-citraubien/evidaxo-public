import {icon} from '../icons.js';

// A tour points at real controls. It never clicks, submits or writes state.
export const guideButton = '<button type="button" class="btn sm guide-start" data-guide aria-haspopup="dialog">'+icon('circle-alert',16)+' Me guider</button>';
let stop=()=>{};
let auto=new URLSearchParams(location.search).get('visite')==='1';
export function closeGuide(){stop(false)}
export function setupGuide(steps){
 closeGuide();
 const start=document.querySelector('[data-guide]');
 if(!start)return;
 start.onclick=()=>openTour(start,steps);
 if(auto){
  auto=false;
  requestAnimationFrame(()=>{if(start.isConnected)openTour(start,steps)});
 }
}

function openTour(start,steps){
 closeGuide();
 const get=selector=>[...document.querySelectorAll(selector)].find(el=>el.getClientRects().length&&el.getBoundingClientRect().width>0);
 const route=steps.map(([selector,title,text])=>({target:get(selector),title,text})).filter(s=>s.target);
 if(!route.length)return;
 let index=0,active,frame,closed=false;
 const panel=document.createElement('aside');
 panel.className='pe-tip';
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-labelledby','pe-tip-title');
 panel.setAttribute('aria-describedby','pe-tip-text');
 panel.tabIndex=-1;
 panel.innerHTML=`<div class="pe-tip-head"><small></small><button type="button" aria-label="Fermer le guide">${icon('x',18)}</button></div>
  <div aria-live="polite"><strong id="pe-tip-title"></strong><p id="pe-tip-text"></p></div>
  <div class="pe-tip-actions"><button type="button" data-prev>Retour</button><button type="button" data-next>Suivant →</button></div>`;
 document.body.append(panel);
 const next=panel.querySelector('[data-next]'),prev=panel.querySelector('[data-prev]');
 const onEscape=e=>{if(e.key==='Escape'){e.preventDefault();stop(true)}};
 const outside=e=>{if(!panel.contains(e.target)&&!start.contains(e.target))stop(false)};
 const onFocus=e=>{if(!panel.contains(e.target)&&!active?.contains(e.target)&&!start.contains(e.target))stop(false)};
 // Keep both the title and the register link readable while highlighting the PMID.
 const gap=17,edge=12;
 const spaceLeft=rect=>innerWidth>=920&&rect.left>panel.offsetWidth+gap+edge;
 function frameCitation(){
  const cite=active.closest('.citation');
  if(!cite||spaceLeft(active.getBoundingClientRect()))return;
  const rect=cite.getBoundingClientRect();
  const extra=rect.bottom+panel.offsetHeight+36-innerHeight;
  const shift=Math.min(rect.top-edge,Math.max(0,extra));
  if(shift)window.scrollBy({top:shift,behavior:'instant'});
 }
 function place(){
  frame=0;
  if(closed)return;
  if(!active?.isConnected){stop(false);return}
  const box=active.getBoundingClientRect(),width=panel.offsetWidth,height=panel.offsetHeight;
  const x=box.left+box.width/2,y=box.top+box.height/2;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const cite=active.closest('.citation')?.getBoundingClientRect();
  let left=x-width/2,top=box.bottom+gap,side='bottom';
  if(cite&&spaceLeft(box)){left=box.left-gap-width;top=y-height/2;side='left'}
  else if(cite&&cite.bottom+gap+height+edge<=innerHeight){top=cite.bottom+gap}
  else if(innerWidth>=920&&box.right+width+gap+edge<innerWidth){left=box.right+gap;top=y-height/2;side='right'}
  else if(spaceLeft(box)){left=box.left-gap-width;top=y-height/2;side='left'}
  else if(top+height+edge>innerHeight&&box.top>innerHeight-box.bottom){top=box.top-height-gap;side='top'}
  left=clamp(left,edge,innerWidth-width-edge);
  top=clamp(top,edge,innerHeight-height-edge);
  panel.style.left=left+'px';panel.style.top=top+'px';
  panel.dataset.side=side;
  panel.style.setProperty('--pin-x',clamp(x-left,22,width-22)+'px');
  panel.style.setProperty('--pin-y',clamp(y-top,22,height-22)+'px');
 }
 function reposition(){if(!frame)frame=requestAnimationFrame(place)}
 const watch=new ResizeObserver(reposition);
 function go(to){
  if(to>=route.length){stop(true,true);return}
  active?.classList.remove('pe-focus');
  index=to;
  const {target,title,text}=route[index];
  active=target;
  panel.querySelector('small').textContent='Guide · '+(index+1)+' / '+route.length;
  panel.querySelector('strong').textContent=title;
  panel.querySelector('p').textContent=text;
  prev.hidden=index===0;
  next.textContent=index===route.length-1?'À moi de jouer':'Suivant →';
  active.classList.add('pe-focus');
  const box=active.getBoundingClientRect();
  const space=panel.offsetHeight+36;
  const topGap=document.querySelector('.workspace')?74:innerWidth<901?64:12;
  if(box.top<topGap||box.bottom>innerHeight-12||
     (box.top<space+topGap&&innerHeight-box.bottom<space)){
   active.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   const b=active.getBoundingClientRect();
   if(innerWidth<920&&innerHeight-b.bottom<space&&b.top<space+topGap)window.scrollBy(0,b.top-topGap-12);
  }
  frameCitation();
  watch.disconnect();watch.observe(target);watch.observe(panel);
  place();panel.focus({preventScroll:true});
 }
 stop=(restore,tryIt=false)=>{
  if(closed)return;
  closed=true;
  cancelAnimationFrame(frame);watch.disconnect();
  active?.classList.remove('pe-focus');
  panel.remove();
  document.removeEventListener('keydown',onEscape);
  document.removeEventListener('pointerdown',outside,true);
  document.removeEventListener('focusin',onFocus);
  window.removeEventListener('scroll',reposition,true);
  window.removeEventListener('resize',reposition);
  window.removeEventListener('hashchange',closeGuide);
  if(restore){
   const el=tryIt&&active?.matches('button,a,input,select,textarea,summary')?active:start;
   el?.focus({preventScroll:tryIt});
  }
 };
 panel.querySelector('[aria-label]').onclick=()=>stop(true);
 prev.onclick=()=>go(Math.max(0,index-1));
 next.onclick=()=>go(index+1);
 document.addEventListener('keydown',onEscape);
 document.addEventListener('pointerdown',outside,true);
 document.addEventListener('focusin',onFocus);
 window.addEventListener('scroll',reposition,true);
 window.addEventListener('resize',reposition);
 window.addEventListener('hashchange',closeGuide);
 go(0);
}

const standard=[
 ['#view h1, #content h1','Repérez le périmètre','Vérifiez le module et le dossier affichés avant de continuer.'],
 ['#view h2,#content h2','Ouvrez une rubrique','Utilisez les contrôles de cette rubrique, puis revenez au menu pour changer de module.']
];

const publicTours={
 plateforme:[
  ['.pillar a.pillar-link','Choisissez un module','Ouvrez une démo pour essayer son action principale. Les étiquettes indiquent son stade de développement.'],
  ['.pillar a.more-module','Comprenez le périmètre','La fiche du module présente les étapes, les limites et la source du cas.'],
  ['.topbar-right a[href*="parcours"]','Essayez un cas complet','Suivez une publication jusqu’à la formation sur un dossier fictif du secteur de votre choix.']
 ],
 pharma:[
  ['.med-links a[aria-current]','Choisissez une molécule','Commencez par un dossier déjà chargé. Les compteurs distinguent les résultats de la recherche et la sélection disponible.'],
  ['#med-filters [data-filter="trial"]','Distinguez les essais','Filtrez les enregistrements du registre. Vérifiez le rôle de la molécule avant de conclure.'],
  ['#med-feed [data-mark="kept"]','Retenez une référence','Le bouton Retenir alimente Ma sélection sur cet appareil. Ouvrez le titre pour lire la source.'],
  ['#med-csv','Emportez la bibliographie','Activez le filtre Ma sélection avant l’export pour ne conserver que les références retenues.']
 ],
 veille:[
  ['#feed-a','Choisissez un actif','Filtrez les références du dossier de micronutrition.'],
  ['[data-act="feed-f"]','Affinez la sélection','Comparez les catégories de publications et ouvrez les références utiles.'],
  ['[data-act="csv"]','Exportez la liste','Le fichier reprend les références de la sélection courante.']
 ],
 copilote:[
  ['#q','Formulez une question','Utilisez uniquement des termes publics. Le profil de démonstration et les dossiers sont fictifs.'],
  ['#answer h2, #answer h3, #answer .cardhead','Relisez la réponse','Le résultat reste à vérifier. Cliquez ensuite sur une référence pour comparer la date et le texte d’origine.'],
  ['[data-act="sugg"]','Essayez une question','Choisissez une question préparée pour actualiser la réponse et examiner ses sources.']
 ],
 academie:[
  ['#view h1','Partez de la fiche','Vérifiez le sujet du parcours. Les scores de cet exercice restent pédagogiques.'],
  ['[data-act="quiz-pick"],[data-act="quiz-reset"]','Testez vos acquis','Choisissez une réponse pour lire la correction ou recommencez si le parcours est terminé.'],
  ['[data-act="quiz-next"]','Continuez le quiz','Après la correction, passez à la question suivante.']
 ],
 radar:[
  ['#view h1','Signaux à qualifier','Une mention attire votre attention. Elle ne pose pas un diagnostic ni une décision réglementaire.'],
  ['[data-act="cell"]:not([disabled])','Filtrez la liste','Sélectionnez une case de la carte pour isoler un actif et le type de signal correspondant.'],
  ['[data-act="radar-st"]','Vérifiez le statut','Examinez le motif et la source avant de traiter une alerte dans le dossier fictif.']
 ],
 gouvernance:[
  ['#role','Changez de profil','Les droits sont simulés sur le corpus public. Les autorisations de l’espace labo sont contrôlées séparément.'],
  ['#view h2','Comparez les périmètres','Examinez quels documents et opérations sont proposés pour chaque profil.'],
  ['#view table','Lisez le journal','Le journal de démonstration reste dans ce navigateur. N’y inscrivez aucune information confidentielle.']
 ]
};
export function dashboardGuide(view){
 const route=view.startsWith('pharma')?'pharma':view;
 setupGuide(publicTours[route]||standard);
}

const labTours={
 medicaments:[
  ['#med-term','Recherchez une molécule','Utilisez un nom générique public en anglais. La recherche le transmet aux services mentionnés.'],
  ['.med-links a','Retrouvez les dossiers','Les trois dossiers publics et les suivis propres au laboratoire apparaissent ici.'],
  ['#med-csv','Emportez les références','Le CSV contient les résultats du filtre actif.']
 ],
 accueil:[
  ['.banner .primary','Accédez à votre activité','Ce raccourci dépend de votre rôle et de la configuration du portefeuille.'],
  ['#worklist .queue-entry summary','Lire une référence','Ouvrez une ligne pour voir le titre et sa source. Marquer lu laisse la décision en attente.'],
  ['.kpi','Explorez les références','Les chiffres décrivent le périmètre affiché. Avant configuration, ils donnent un aperçu du corpus.'],
  ['.step, .banner .light','Poursuivez votre parcours','Les premières étapes se mettent à jour à mesure que le laboratoire complète son dossier.']
 ],
 portefeuille:[
  ['.add-topic>summary','Ajoutez un suivi','Indiquez un thème du catalogue et ses synonymes.'],
  ['[data-action="lookup"]','Lisez les références','Ce bouton ouvre la sélection liée à votre suivi.'],
  ['[data-form="topic"] input[name="name"]','Choisissez une substance','Saisissez un terme public et ses variantes. Utilisez des exemples fictifs pour les produits.'],
  ['[data-form="topic"] select','Réglez la fréquence','Le suivi du corpus et la collecte externe sont distincts. Vérifiez la cadence choisie.'],
  ['.heading a[href="#veille/collectes"]','Interrogez une source','Ce lien ouvre la recherche externe et le choix des sources. Rien n’est envoyé par cette visite.']
 ],
 veille:[
  ['[data-form="search"] input[name="q"]','Recherchez dans le corpus','Essayez une molécule ou un identifiant public, puis affinez par type et par date.'],
  ['.record input[name="compare"]','Comparez deux références','Cochez deux notices pour rapprocher leurs métadonnées.'],
  ['.heading a[href="#veille/collectes"]','Interrogez les services publics','Pour une recherche externe, ouvrez la page de collecte. Elle précise ce qui sera envoyé.']
 ],
 collectes:[
  ['.collection-setup:not([open])>summary','Nouvelle collecte','Ouvrez le formulaire pour choisir un terme public, les sources et la fréquence.'],
  ['[data-action="collect-results"]','Retrouvez une collecte','Les références conservées sont consultables sans nouvel appel externe.'],
  ['[data-form="collect"] input[type="text"], [data-form="collect"] input[name="term"]','Indiquez le sujet','Utilisez un terme public. Ne saisissez ni projet interne ni donnée de patient.'],
  ['[data-form="collect"] input[type="checkbox"]','Vérifiez les sources','Sélectionnez les sources pertinentes et contrôlez la transmission du terme.'],
  ['[data-form="collect"] button[type="submit"]','Lancez uniquement après vérification','Le guide n’envoie rien. Une recherche lancée par vos soins interroge les sources choisies.']
 ],
 fiche:[
  ['#content h1','Contrôlez la référence','Vérifiez identifiant, date et provenance.'],
  ['[data-form="review"] textarea','Motivez votre avis','Distinguez les limites de l’étude de la décision sur le support.']
 ],
 copilote:[
  ['[data-form="ask"] textarea','Posez une question','Indiquez le thème public à examiner. La recherche dépend de votre rôle.'],
  ['[data-form="ask"] button[type="submit"]','Demandez les références','Ouvrez les sources proposées. Si le corpus est insuffisant, précisez votre question.']
 ],
 radar:[['[data-form="radar"] input[name="term"]','Filtrez les signaux','Entrez une substance. Les filtres permettent de préciser le canal ou l’état de revue.'],['#content a[href^="#impacts/"], #content a[href^="#fiche/"]','Repérez les conséquences','Ouvrez la carte pour vérifier les liens proposés.']],
 impacts:[['.node','Examinez les relations','Cliquez sur un nœud pour voir la raison du rapprochement.'],['.node-detail','Lisez le motif','Confirmez ou écartez le lien après relecture de la source.']],
 securite:[['#content h1','Sécurité du compte','Vérifiez le compte actif avant toute modification.'],['#content h2','Contrôlez vos accès','La double authentification complète le mot de passe. Ne communiquez jamais de code temporaire.']],
 sources:[['#content h1','Distinguez les statuts','Une source accessible ne garantit pas une nouvelle collecte.'],['#content h2','Vérifiez la fraîcheur','Consultez la date de collecte et les éventuelles limites de la source.']]
};
export function labGuide(id){
 const guide=labTours[id]||[];
 setupGuide(guide.some(([selector])=>document.querySelector(selector))?guide:standard);
}
