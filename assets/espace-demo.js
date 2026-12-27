// Public training scenarios. No API session, no organisation data and no persistence.
import { setupGuide, guideButton, closeGuide } from './produit/guide.js';
import { $, resources, download, e, icon, brand, button, link, ext, tag, statusLine, graph, exploreNode, day, submit } from './espace-ui.js';

let scenarios;
const headings=['Publication repérée','Détection du signal','Impacts potentiels','Carte des relations','Revue scientifique','Décision du relecteur','Révision de la fiche','Formation à actualiser','Contrôle des acquis','Dette scientifique'];
const verbs=['Examiner le signal','Identifier les impacts','Explorer les relations','Relire la publication','Simuler la décision','Réviser la fiche','Simuler la validation','Actualiser la formation','Vérifier ma réponse'];
function tour(step){
 const source=['.citation .external','Ouvrez la source','Le PMID renvoie à la publication. Vérifiez le titre et la date avant de vous appuyer sur le document.'];
 const steps=[
  [source,['#scene .step-actions [type=submit]','Suivez cette étude','Identifiez la raison du signal, puis le support qui pourrait nécessiter une révision.']],
  [['.split-note>div:first-child h3','Repérez le lien','La substance est citée dans le titre. Ce rapprochement doit être examiné par votre équipe.'],['.split-note>div:last-child h3','Conservez la réserve','Précisez la limite à consigner dans la fiche.']],
  [['#scene .list-row h3','Identifiez le produit','Les liens avec le produit, la fiche et le cours sont illustrés avec un dossier fictif.'],['.step-actions [type=submit]','Explorez la carte','Retrouvez les trois supports et le motif de chaque lien.']],
  [['.node[data-value="0"]','Partez de la publication','Le premier point représente la référence publique qui a déclenché la revue.'],['.node[data-value="3"]','Examinez la fiche','Sélectionnez un élément pour lire le motif du rapprochement sous la carte. Cette action ne valide rien.']],
  [source,['[name="decision"]','Choisissez la suite','Demandez une révision ou un deuxième avis. Vous pourrez modifier votre choix.'],['[name="note"]','Expliquez votre choix','Modifiez le motif proposé avec des informations fictives. Votre avis reste dans cet onglet.']],
  [['#scene blockquote','Relisez le motif','Utilisez Précédent si vous souhaitez préciser la demande.'],['.step-actions [type=submit]','Passez à la proposition','Simulez la suite de la revue et la rédaction de la nouvelle version.']],
  [['[name="revision"]','Précisez la formulation','Ajoutez les limites de la source à la proposition. La validation reste simulée.'],['#scene .external','Contrôlez la référence','Vérifiez que la version proposée reste fidèle à la référence.']],
  [['#scene blockquote','Comparez avec la fiche','Cette proposition devient le point de départ de la mise à jour pédagogique.'],['.step-actions [type=submit]','Mettez le quiz à jour','Passez à la question de révision qui illustre ce dossier.']],
  [['.choice','Testez vos connaissances','Sélectionnez une seule réponse. Le corrigé et son explication apparaîtront après vérification.'],['.step-actions [type=submit]','Vérifiez votre choix','Vous pouvez refaire le quiz depuis le bilan.']],
  [['.meter-row','Faites le point','Le compteur porte sur les tâches de cet exercice et ne mesure aucune performance médicale.'],['[data-action="recap"]','Gardez une trace','Téléchargez le bilan fictif pour le relire avec votre équipe.']]
 ];
 return steps[step];
}

export async function demo(key){
  try{
    if(!scenarios){
      const response=await fetch('/assets/produit/scenarios.json');
      if(!response.ok)throw new Error();
      scenarios=await response.json();
    }
  }catch{
    $('#app').innerHTML=`<main class="public"><h1>Démo momentanément indisponible</h1>${link('/assets/essai/parcours.html','Retour aux démos')}</main>`;
    return;
  }
  const c=Object.hasOwn(scenarios,key)?scenarios[key]:null;
  const root=$('#app');
  if(!c){root.innerHTML=`<main class="public"><h1>Parcours introuvable</h1>${link('/#secteurs','Voir les secteurs')}</main>`;return;}
  const href='https://pubmed.ncbi.nlm.nih.gov/'+c.pmid+'/';
  const publicSite=!!document.querySelector('meta[name="pe-showcase"]');
  const nextStep=(tone,signup)=>publicSite
    ?link('mailto:contact@evidaxo.com?subject='+encodeURIComponent('Démo Evidaxo · '+c.name),'Demander une démo',tone)
    :link('/espace/?sector='+encodeURIComponent(key)+'#inscription',signup,tone);
  const nodes=[
    {kind:'publication',title:'PMID '+c.pmid,reason:c.citation,url:href,icon:'newspaper'},
    {kind:'Substance',title:c.topic,reason:'La publication cite cette substance. L’expert doit examiner la formulation et le contexte.',icon:'flask-conical'},
    {kind:'product',title:c.product,reason:c.focus,icon:'git-fork'},
    {kind:'document',title:c.doc,reason:'La fiche reprend des éléments du dossier '+c.product+'. Un relecteur doit vérifier son périmètre.',icon:'file-text'},
    {kind:'course',title:c.course,reason:'Le support cite la fiche technique. Une nouvelle version doit entraîner une révision du contenu pédagogique.',icon:'graduation-cap'}
  ];
  const jump=Number(new URLSearchParams(location.search).get('etape'));
  let step=[3,4,5].includes(jump)?jump-1:0;
  let selected=-1,decision='',note=c.edit,version='',approved=false,updated=false;
  const visited=new Set();
  function recap(){
    const report=['Evidaxo · Bilan de démonstration',
      'Exercice fictif sans valeur de validation scientifique ou médicale.',
      '',c.name+' · '+c.topic+' · '+c.product,c.citation,c.journal+' · '+c.date,href,
      ...(c.extra?[c.extraLabel,c.extra]:[]),c.why,'','Décision simulée',decision,note,'',c.doc+' · Proposition v2',version,
      '',c.course,c.question,'Réponse choisie — '+c.answers[selected],
      'Réponse attendue — '+c.answers[c.correct],count()?'Notion à revoir':'Quiz réussi',
      '',c.scope];
    download('Evidaxo-'+key+'-bilan.txt','text/plain;charset=utf-8',report.join('\n'));
  }
  const p=()=>`<article class="citation"><div class="meta">${tag('Source publique','green')} ${day(c.date)} · ${c.journal}</div><h3>${e(c.citation)}</h3><div class="actions">${ext(href,'PMID '+c.pmid)} ${ext(c.extra,c.extraLabel||'')}</div></article>`;
  const count=()=>Number(!approved)+Number(!updated)+Number(selected!==c.correct);
  const scene=()=>{
    switch(step){
      case 0:return `<h2>Une étude à vérifier</h2><p>Ouvrez la source pour vérifier le titre et la date de publication.</p>${p()}${statusLine(c.scope)}`;
      case 1:return `<h2>Pourquoi cette référence ?</h2><p>${e(c.focus)}</p><div class="split-note"><div>${tag('Règle de démonstration')}<h3>Substance présente dans le titre</h3><p>Le terme observé est lié au portefeuille fictif du laboratoire.</p></div><div>${tag('À qualifier','warn')}<h3>Incertitude à conserver</h3><p>${e(c.why)}</p></div></div>`;
      case 2:return `<h2>Quels éléments faut-il revoir ?</h2><p>Trois relations sont proposées à partir du dossier fictif du laboratoire.</p>${nodes.slice(2).map(n=>`<div class="list-row"><span class="icon-tile">${icon(n.icon,19)}</span><div><h3>${e(n.title)}</h3><p>${e(n.reason)}</p></div></div>`).join('')}`;
      case 3:return `<h2>De la publication à la formation</h2><p>Sélectionnez un nœud pour voir la raison du rapprochement.</p>${graph(nodes)}`;
      case 4:return `<h2>Quelle suite donner ?</h2>${p()}<p>${e(c.why)}</p><label class="field"><span>Décision de simulation</span><select name="decision"><option>Demander une révision</option><option ${decision==='Demander une seconde lecture'?'selected':''}>Demander une seconde lecture</option></select></label><label class="field"><span>Motif de la demande</span><textarea rows="3" name="note" required maxlength="600">${e(note)}</textarea></label>`;
      case 5:return `<h2>${e(decision)}</h2>${tag('Décision simulée')}<blockquote>${e(note)}</blockquote><p>La responsabilité de la fiche « ${e(c.doc)} » revient à l’équipe scientifique. La formation associée reste à actualiser.</p>`;
      case 6:return `<h2>${e(c.doc)}</h2>${tag('Version 1 · à revoir','warn')}<p>Le dossier ${e(c.product)} mentionne ${e(c.topic.toLowerCase())} sans préciser les limites de la référence.</p><label class="field"><span>Version 2 · proposition modifiable</span><textarea rows="4" name="revision" required maxlength="800">${e(version||note)}</textarea></label>${ext(href,'Référence liée · PMID '+c.pmid)}`;
      case 7:return `<h2>${e(c.course)}</h2>${tag('Fiche v2 · validation simulée','green')}<blockquote>${e(version)}</blockquote><p>Le support et la question de révision pointeront vers cette nouvelle version.</p><p><strong>Question proposée</strong><br>${e(c.question)}</p>`;
      case 8:return `<h2>${e(c.question)}</h2>${tag('Formation v2')}<fieldset class="choices"><legend>Choisissez une réponse</legend>${c.answers.map((a,i)=>`<label class="choice"><input type="radio" name="choice" value="${i}" required ${selected===i?'checked':''}><span>${e(a)}</span></label>`).join('')}</fieldset>${selected>=0?'<div role="status" data-feedback>'+statusLine((selected===c.correct?'Bonne réponse. ':'À revoir. ')+c.why,selected===c.correct?'':'warning')+ext(href,'Vérifier la source · PMID '+c.pmid)+'</div>':''}`;
      case 9:return `<h2>${count()?'Une notion à consolider':'La boucle de révision est terminée'}</h2><div class="meter-row"><div class="meter-stat"><b>3</b>actions ouvertes au départ</div>${icon('chevron-right',23)}<div class="meter-stat green"><b>${count()}</b>action${count()===1?'':'s'} restante${count()===1?'':'s'}</div></div>
        ${[['Fiche scientifique v2',approved],['Formation actualisée',updated],['Réponse au quiz',selected===c.correct]].map(([name,ok])=>`<div class="row list-row"><strong>${name}</strong>${tag(ok?'Terminé':'À revoir',ok?'green':'warn')}</div>`).join('')}
        <p>Indicateur du cas fictif uniquement. Il compte les tâches ouvertes, sans mesurer la qualité scientifique du dossier.</p><div class="actions">${count()?button('Réessayer le quiz','retry','','primary'):nextStep('primary','Créer mon espace')}${button('Télécharger le bilan','recap','','','download')}${link('/assets/essai/pilote.html','Évaluer un pilote')}${link('/secteurs/','Changer de secteur')}${button('Recommencer','restart')}</div>`;
    }
  };
  function render(focus=false){
    closeGuide();
    visited.add(step);
    document.title=headings[step]+' · '+c.name+' · Evidaxo';
    root.innerHTML=`<header class="public-head">${brand}<div class="actions">${link('/assets/essai/parcours.html','Toutes les démos','ghost sm')}${nextStep('sm primary','Créer un compte')}</div></header>
    <main class="public" id="content" tabindex="-1" data-sector="${key}">
      <div class="case-head">
        <img src="/assets/produit/pictos/${key==='recherche'?'innovation':key}.svg" alt="" width="68" height="68">
        <div><div class="meta">Démo · ${e(c.name)} · ${e(c.topic)}</div>
        <h1>${headings[step]}</h1></div>
        ${link(c.route,'Explorer les données','sm','arrow-up-right')}
      </div>
      <div class="demo-toolbar"><p class="simulation-note">${icon('circle-alert',15)} Dossier et décisions fictifs · aucun enregistrement sur le serveur</p>${guideButton}</div>
      <div class="guide"><aside><div class="guide-status">Étape ${step+1} sur 10</div><progress aria-label="Progression de la démo" max="10" value="${step+1}"></progress><ol>${headings.map((label,i)=>{
        const done=i<step&&visited.has(i),canVisit=i!==step&&i<=4;
        const text=`<span>${done?'✓':i+1}</span>${label}`;
        return `<li class="${done?'done':i===step?'present':''}" ${step===i?'aria-current="step"':''}>${canVisit?`<button type="button" data-jump="${i}">${text}</button>`:text}</li>`;
      }).join('')}</ol></aside>
      <form class="card scene stack" id="scene">${scene()}
      ${step<9?`<div class="step-actions">${step?button('Précédent','previous','','ghost'):link('/assets/essai/parcours.html','Autres démos','ghost')}${step===8&&selected!==-1?submit('Voir le bilan'):submit(verbs[step])}</div>`:''}</form></div>
    </main>${resources}`;
    if(focus){$('#content').focus({preventScroll:true});window.scrollTo(0,0);}
    const form=$('#scene');
    setupGuide(tour(step));
    const text=form.querySelector('textarea');
    if(text)text.oninput=()=>text.setCustomValidity('');
    const remember=()=>{
      if(step===4){decision=form.elements.decision.value;note=text.value.trim()}
      if(step===6)version=text.value.trim();
    };
    root.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>{
      remember();
      step=Number(btn.dataset.jump);
      render(true);
    });
    if(step===8)form.onchange=()=>{
      if(selected<0)return;
      selected=-1;
      form.querySelector('.step-actions [type=submit]').textContent=verbs[8];
      form.querySelector('[data-feedback]')?.remove();
    };
    form.onsubmit=event=>{
      event.preventDefault();
      const f=new FormData(form);
      if(text&&!text.value.trim()){
        text.setCustomValidity('Précisez votre proposition avant de continuer.');
        text.reportValidity();
        return;
      }
      remember();
      if(step===4){version='';approved=false;updated=false;selected=-1;}
      if(step===6){approved=true;updated=false;selected=-1;}
      if(step===7)updated=true;
      if(step===8){const pick=Number(f.get('choice'));if(selected!==pick){selected=pick;render();$('[data-feedback]').scrollIntoView({block:'nearest'});$('#scene [type=submit]').focus({preventScroll:true});return;}}
      if(step<9){step++;render(true);}
    };
    form.onclick=event=>{
      const b=event.target.closest('button[data-action]');if(!b)return;
      if(b.dataset.action==='node'){exploreNode(nodes,b.dataset.value);return;}
      if(b.dataset.action==='recap'){recap();return;}
      if(b.dataset.action==='previous'){remember();step--;}
      if(b.dataset.action==='retry'){step=8;selected=-1;}
      if(b.dataset.action==='restart'){
        history.replaceState(null,'','?demo='+key);
        demo(key);window.scrollTo(0,0);return;
      }
      render(true);
    };
  }
  render();
}
