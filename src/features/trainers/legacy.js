'use strict';
// Transitional classic script; declarations shared until ES module migration.
function trainerRatingBadge(rating){
  const normalized=String(rating||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/-/g,' ').trim();
  const classifications={
    'numero 10':['top','Numéro 10','bonus'],
    'back up':['backup','Back-up','trainers'],
    'etoile montante':['rising','Étoile montante','reporting'],
    'a tester':['trial','À tester','check'],
    'a ne pas staffer':['blocked','À ne pas staffer','close']
  };
  const [style,label,icon]=classifications[normalized]||['neutral',rating||'Classement à préciser','profile'];
  return `<span class="trainer-rating trainer-rating--${style}"><span class="trainer-rating-icon">${mobileIcon(icon,16)}</span><strong>${esc(label)}</strong></span>`;
}
function trainersPage(){
 const query=state.search.trim().toLowerCase();
 const rows=trainers.map(t=>trainerById(t.id)).filter(t=>
   (state.filter==='all'||(state.filter==='unknown'&&t.available==='unknown')||
     (state.filter==='available'&&t.available==='yes')||t.city===state.filter) &&
   [t.name,...t.skills,t.city].join(' ').toLowerCase().includes(query));
 const card=t=>{
   const specialty=trainerProfileField(t.id).domain;
   return `<article class="trainer-card trainer-directory-card amo-trainer-card ${trainerCardClass(t)}">
    <div class="trainer-top">${trainerAvatar(t)}<div><h3 class="trainer-name">${esc(t.name)}</h3>
    <div class="trainer-meta">${mobileIcon('pin',14)} ${esc(t.city)}</div></div>${trainerReviewButtons(t)}</div>
    ${specialty!=='Non renseigné'?`<div class="item-sub">${esc(specialty)}</div>`:''}
    <div class="tags">${t.skills.map(skill=>`<span class="tag">${esc(skill)}</span>`).join('')}</div>
    <div class="group">${availabilityBadge(t)}${trainerRatingBadge(t.rating)}</div>
    <div class="hub-v2-kpis"><span class="hub-v2-kpi"><small>NPS /10</small><strong>${trainerNps(t.id)}</strong></span>
     <span class="hub-v2-kpi"><small>Satisfaction /5</small><strong>${trainerSatisfaction(t.id)}</strong></span></div>
    <div class="trainer-stats"><div><small>Missions réalisées${window.HubRuntime.mode==='real'?'':' (démo)'}</small><strong>${esc(t.missions ?? '—')}</strong></div>
     <div><small>TJM TTC</small><strong>${money(t.rate)}</strong></div></div>
    <div class="split-btns"><button class="secondary tiny" onclick="openTrainer(${t.id})">Voir la fiche</button>
     <button class="primary tiny" onclick="selectTrainerForStaff(${t.id})">Staffer</button></div></article>`;
 };
 const table=`<div class="table-wrap"><table class="tbl"><thead><tr><th>Formateur</th><th>Classement</th>
   <th>Spécialité</th><th>TJM TTC</th><th>NPS /10</th><th>Satisfaction /5</th><th></th></tr></thead>
   <tbody>${rows.map(t=>`<tr><td><div class="trainer-review-cell"><div><strong>${esc(t.name)}</strong>
     <div class="item-sub">${esc(t.city)}</div></div>${trainerReviewButtons(t)}</div></td>
     <td>${trainerRatingBadge(t.rating)}</td><td>${esc(trainerProfileField(t.id).domain)}</td>
     <td>${money(t.rate)}</td><td>${trainerNps(t.id)}</td><td>${trainerSatisfaction(t.id)}</td>
     <td><button class="ghost" onclick="openTrainer(${t.id})">Voir la fiche</button></td></tr>`).join('')}</tbody></table></div>`;
 return `${intro('Les <em>formateurs.</em>','Expertises, disponibilités et évaluations.')}
   ${filtersBar('Nom, compétence, ville…',[['all','Tous les profils'],['available','Disponibles déclarés'],['unknown','Disponibilité inconnue'],['Paris','Paris'],['Lyon','Lyon'],['Bordeaux','Bordeaux'],['Marseille','Marseille']])}
   <div class="toolbar"><div class="group"><button class="${state.trainerView==='cards'?'primary':'secondary'} tiny" onclick="changeTab('trainerView','cards')">${mobileIcon('grid',16)} Cartes</button>
   <button class="${state.trainerView==='table'?'primary':'secondary'} tiny" onclick="changeTab('trainerView','table')">${mobileIcon('list',16)} Tableau</button></div></div>
   ${!rows.length?'<p class="empty">Aucun formateur trouvé.</p>':`<div class="cia-mobile-only">${window.HubComponents.renderDirectoryList(rows.map(t=>({
     name:t.name,detail:[trainerProfileField(t.id).domain,t.city].filter(Boolean).join(' · '),
     action:`openTrainer(${t.id})`,avatarHtml:trainerAvatar(t,42),
   })))}</div><div class="cia-desktop-only">${state.trainerView==='cards'?`<div class="trainer-grid">${rows.map(card).join('')}</div>`:table}</div>`}`;
}

function selectTrainerForStaff(id){if(state.role==='amo')openModal('trainer-staffing',id)}
function referenceFicheAction(label,icon,action='',href=''){
  const markup=`<span>${mobileIcon(icon,18)}</span>${label}`;
  if(href)return `<a href="${esc(href)}" ${/^https:/.test(href)?'target="_blank" rel="noopener noreferrer"':''}>${markup}</a>`;
  return `<button type="button" ${action?`onclick="${action}"`:'disabled'}>${markup}</button>`;
}

function referenceFicheCard(kind,avatar,title,subtitle,meta,actions,tabs,active,panel){
  const client=kind==='client';
  return `<article class="reference-fiche reference-fiche-${kind}">
   <header class="reference-fiche-hero">${avatar}<div class="reference-fiche-identity"><h1>${esc(title)}</h1>
   <div class="reference-fiche-sub">${esc(subtitle)}</div><div class="reference-fiche-meta">${meta}</div></div>
   <div class="reference-fiche-quick" role="group" aria-label="Actions ${client?'client':'formateur'}">${actions.join('')}</div></header>
   <div class="reference-fiche-tabs" role="group" aria-label="Sections de la fiche${client?' client':''}">
   ${tabs.map(([key,label])=>`<button type="button" data-fiche-tab="${key}" aria-pressed="${key===active}" aria-controls="reference-fiche-panel"
    onclick="${client?'selectClientFicheTab':'selectTrainerFicheTab'}('${key}')">${esc(label)}</button>`).join('')}</div>
   <div class="reference-fiche-body"><section id="reference-fiche-panel" ${client?`data-client-section="${esc(active)}"`:''}>${panel}</section></div></article>`;
}

function patchFicheTab(root,key,content){
  const panel=root.querySelector('#reference-fiche-panel');
  const bar=root.querySelector('.reference-fiche-tabs');
  const tab=[...bar.querySelectorAll('button')].find(button=>button.dataset.ficheTab===key);
  if(!panel||!tab)return;
  const scrollY=window.scrollY;
  const previousHeight=panel.offsetHeight;
  panel.style.minHeight=scrollY?previousHeight+'px':'';
  panel.innerHTML=content;
  if(panel.hasAttribute('data-client-section'))panel.dataset.clientSection=key;
  if(scrollY)window.scrollTo({top:scrollY,behavior:'instant'});
  bar.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===tab)));
  const bounds=bar.getBoundingClientRect(),target=tab.getBoundingClientRect();
  if(target.left<bounds.left||target.right>bounds.right){
    bar.scrollBy({left:target.left<bounds.left?target.left-bounds.left-16:target.right-bounds.right+16,behavior:'instant'});
  }
  tab.focus({preventScroll:true});
}

function referenceFichePill(label,tone=''){
  return `<span class="reference-fiche-pill ${tone}">${esc(label)}</span>`;
}

function referenceTrainerAvatar(t){
  return `<span class="reference-fiche-avatar">${photoContent(t)}</span>`;
}

function trainerFicheTabs(t){
 const count=db.internalReviews.filter(record=>record.trainerId===t.id&&record.kind==='observation').length;
 return [['overview','Profil'],['missions','Missions'],['performance','Performances'],['agenda','Disponibilités'],
  ['internal','Interne'],['notes',count?`Notes (${count})`:'Notes'],['client-presentation','Présentation client'],['career','Expertises']];
}

function trainerFicheAvailability(t){
 const weekly=state.trainerFicheAvailabilityScope!=='week';
 const monday=toISO(weekStart(parisToday()));
 const days=Array.from({length:7},(_,i)=>shiftDate(monday,i));
 const dates=db.availability.filter(slot=>slot.trainerId===t.id);
 const notes=dates.filter(slot=>slot.periodId);
 const periods=[...new Map(notes.map(slot=>[slot.periodId,slot])).values()].map(slot=>{
   const range=notes.filter(day=>day.periodId===slot.periodId).map(day=>day.date).sort();
   return `<div class="reference-fiche-row"><span class="reference-fiche-ico">${mobileIcon('calendar',15)}</span><span class="grow">
    <strong>${esc(slot.periodKind||'Indisponibilité')}</strong><small>${fmtDate(range[0])}${range.length>1?' – '+fmtDate(range.at(-1)):''}</small></span></div>`;
 }).join('');
 const rows=days.map(day=>{
   const slots=window.trainerRecurringRanges?.(t.id,day,weekly)||[];
   const overrides=weekly?[]:dates.filter(slot=>slot.date===day);
   const fullDay=overrides.some(slot=>slot.status==='Occupé'&&!slot.start&&!slot.end);
   const declared=overrides.filter(slot=>slot.status==='Disponible');
   const ranges=fullDay?[]:[...new Set([...slots,...declared].map(slot=>slot.start&&slot.end?slot.start+' – '+slot.end:'Journée entière'))];
   const available=ranges.length>0;
   return `<div class="reference-fiche-availability-row"><div class="grow"><strong>${fmtDate(day,weekly?{weekday:'long'}:{weekday:'long',day:'numeric',month:'short'})}</strong>
    <small>${available?esc(ranges.join(', ')):'Indisponible'}</small></div>
    ${referenceFichePill(available?'Disponible':'Indisponible',available?'reference-fiche-ok':'')}</div>`;
 }).join('');
 return `<div class="reference-segment reference-fiche-segment" role="group" aria-label="Période de disponibilité">
   <button type="button" aria-pressed="${weekly}" onclick="setTrainerFicheAvailability('habitual')">Chaque semaine</button>
   <button type="button" aria-pressed="${!weekly}" onclick="setTrainerFicheAvailability('week')">Cette semaine</button></div>
   <h2 class="reference-fiche-label">${weekly?'Créneaux récurrents · sans date':'Semaine du '+fmtDate(monday)+' au '+fmtDate(days.at(-1))}</h2>${rows}
   <h2 class="reference-fiche-label">Périodes d’indisponibilité</h2>${periods?`<div class="reference-fiche-group">${periods}</div>`:'<p class="reference-fiche-sub">Aucune période déclarée.</p>'}
   <details class="reference-fiche-more"><summary>Créneaux, missions et préférences</summary>${trainerOperationalAvailability(t)}</details>`;
}

function setTrainerFicheAvailability(scope){
 if(state.role!=='amo'||state.page!=='trainer-detail'||state.trainerDetailTab!=='agenda')return;
 state.trainerFicheAvailabilityScope=scope;
 selectTrainerFicheTab('agenda');
 document.querySelector('.reference-fiche-segment [aria-pressed="true"]')?.focus({preventScroll:true});
}

function trainerFicheContent(t,tab){
 const x=trainerProfileField(t.id),aa=db.assignments.filter(a=>a.trainerId===t.id);
 const observations=db.internalReviews.filter(record=>record.trainerId===t.id&&record.kind==='observation').reverse();
 let content='';
 if(tab==='overview')content=`<div class="cards fiche-metrics">
   ${metric('NPS',trainerNps(t.id),'sur 10')}${metric('Note de formation',trainerSatisfaction(t.id),'sur 5')}${metric('Missions',completedTrainerMissionCount(t.id),'réalisées')}
 </div><div class="fiche-profile-columns">
   <section class="ops-profile-section"><h2>Présentation client</h2><p>${esc(db.profiles?.[t.id]?.bio||'Biographie non renseignée.')}</p>
   <h2>Expertises et LLM</h2><div class="tags">${[...new Set([...t.skills,...x.llm])].map(skill=>`<span class="tag">${esc(skill)}</span>`).join('')}</div></section>
   <section class="ops-profile-section"><h2>Coordonnées</h2><dl class="fiche-facts">
   <div><dt>Mobile</dt><dd>${safeContact(t.phone||x.phone,'phone')}</dd></div>
   <div><dt>E-mail</dt><dd>${safeContact(t.email,'email')}</dd></div>
   <div><dt>Ville</dt><dd>${esc(t.city)}</dd></div>
   <div><dt>Mobilité</dt><dd>${esc(db.profiles?.[t.id]?.mobility||'Non renseignée')}</dd></div>
   </dl></section>
 </div>`;
 else if(tab==='client-presentation')content=clientPresentationPanel(t);
 else if(tab==='career')content=`<div class="profile-columns">${[...professionalFacts(t,x),['Domaine',x.domain],['Forces',x.strengths],['Axes d’amélioration (interne)',x.improvements]].map(([label,value])=>professionalFactCard(label,value)).join('')}</div>`;
 else if(tab==='missions')content=`<h3 class="section-title">Historique des missions</h3>${aa.slice().sort((a,b)=>(sessionById(b.sessionId)?.date||'').localeCompare(sessionById(a.sessionId)?.date||'')).map(a=>{let s=sessionById(a.sessionId),r=missionRatings[a.id];if(!s)return '';return `<div class="line-item"><div class="grow"><strong>${esc(clientOf(formOf(s)).name)} · ${esc(formOf(s).title)}</strong><div class="item-sub">${fmtDate(s.date)} · ${esc(s.city)}</div></div>${badge(a.status)} ${badge(r?.score!=null?r.score+'/10 · démo':'Non évaluée')}<button class="ghost" onclick="openSession(${s.id})">Détail ↗</button></div>`}).join('')||'<div class="empty">Aucune mission.</div>'}`;
 else if(tab==='performance')content=`<div class="cards">${metric('NPS moyen',trainerNps(t.id),'Sur 10')}${metric('Satisfaction',trainerSatisfaction(t.id),'Sur 5')}${metric('Missions réalisées',completedTrainerMissionCount(t.id),'Dans l’historique local')}${metric('TJM TTC',money(t.rate),'Par jour')}</div><p class="item-sub">Réponse aux propositions · ${esc(responseRate(t))}</p>${reliabilityCard(t)}`;
 else if(tab==='internal')content=trainerReferentialCard(x)+internalReviewsCard(t);
 else if(tab==='notes')content=`<section class="ops-profile-section"><header class="fiche-notes-header">
   <h2>Notes internes</h2><button class="primary tiny" onclick="openModal('trainer-observation',${t.id})">Nouvelle observation</button></header>
   <div class="stack">${observations.map(internalReviewEntry).join('')||'<p class="empty">Aucune observation enregistrée.</p>'}</div></section>`;
 else content=trainerFicheAvailability(t);
 if(tab==='performance'&&x.staffing)content+=trainerHistoricLine(x.staffing);
 return content;
}

/** Referential data (Notion « Formateurs du Hub »), AMO only. A blank stays « Non documenté ». */
function trainerReferentialCard(x){
 const r=x.staffing;if(!r)return '';
 const row=(label,value)=>`<div><dt>${label}</dt><dd>${value?esc(value):'<span class="client-fact-missing">Non documenté</span>'}</dd></div>`;
 return `<section class="ops-profile-section trainer-referential"><h2>Référentiel Q1 2027</h2><dl class="fiche-facts">
  ${row('Statut Q1',r.statusQ1)}${row('TJM TTC',Number.isFinite(r.dailyRateTtc)?money(r.dailyRateTtc):'')}${row('Provenance',r.provenance)}${row('Verticales',x.domain)}
  ${row('Repères staffing',r.notes)}${row('Décision Q1',r.decision)}${row('À confirmer',r.toConfirm)}</dl>
  <p class="item-sub">Source : référentiel Notion, réservé à l’équipe interne. Jamais visible par le formateur.</p></section>`;
}
function trainerHistoricLine(r){
 const parts=[r.historicRank&&'classement '+r.historicRank,Number.isFinite(r.historicMissions)&&r.historicMissions+' mission(s)',Number.isFinite(r.historicNote)&&'note '+String(r.historicNote).replace('.',',')+' (champ « NPS moyen » du registre)'].filter(Boolean);
 return parts.length?`<p class="item-sub trainer-historic">Historique Q4, tel qu’écrit dans le registre et non recalculé : ${esc(parts.join(' · '))}.</p>`:'';
}
function selectTrainerFicheTab(tab){
 if(state.role!=='amo'||state.page!=='trainer-detail')return;
 const t=trainerById(state.selectedTrainer),root=document.querySelector('.reference-fiche-trainer');
 if(!t||!root||!trainerFicheTabs(t).some(([key])=>key===tab))return;
 state.trainerDetailTab=tab;
 patchFicheTab(root,tab,trainerFicheContent(t,tab));
}

function trainerDetail(){
 if(state.role!=='amo')return '<div class="empty">Accès réservé à l’équipe interne.</div>';
 const t=trainerById(state.selectedTrainer)||trainers[0],x=trainerProfileField(t.id);
 const tabs=trainerFicheTabs(t);
 const tab=tabs.some(([key])=>key===state.trainerDetailTab)?state.trainerDetailTab:'overview';
 const telephone=String(t.phone||db.profiles?.[t.id]?.phone||x.phone||'').replace(/[^+0-9]/g,'');
 const actions=[
   referenceFicheAction('Appel','phone','',telephone?'tel:'+telephone:''),
   referenceFicheAction('E-mail','mail','',t.email?'mailto:'+t.email:''),
   referenceFicheAction('Note','edit',`openModal('trainer-observation',${t.id})`),
   referenceFicheAction('Staffing','staff',`selectTrainerForStaff(${t.id})`),
   referenceFicheAction('LinkedIn','linkedin','',/^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(x.linkedin||t.linkedin||'')?(x.linkedin||t.linkedin):'')
 ];
 const availability=t.available==='yes'?referenceFichePill('Disponible déclaré','reference-fiche-ok'):
   t.available==='no'?referenceFichePill('Occupé déclaré','reference-fiche-warn'):referenceFichePill('Disponibilité inconnue');
 const meta=availability+(t.rating?referenceFichePill(t.rating,'reference-fiche-violet'):'')+trainerReviewButtons(t);
 const back=state.trainerFromStaff?'staffing':'trainers';
 return `<button class="reference-fiche-back" onclick="go('${back}')">${mobileIcon('back',15)} Retour à ${back==='staffing'?'l’assistance staffing':'l’annuaire'}</button>
 ${referenceFicheCard('trainer',referenceTrainerAvatar(t),t.name,[x.domain,t.city].filter(Boolean).join(' · '),meta,actions,tabs,tab,trainerFicheContent(t,tab))}`;
}
function reliabilityCard(t){let score=reliabilityScore(t);return `<div class="card" style="margin-top:16px"><div class="card-head"><div><h3 class="section-title">Fiabilité · grille proposée</h3><p class="section-caption">Satisfaction 40 %, ponctualité 30 %, incidents vérifiés 20 %, retours de missions 10 %</p></div>${badge('À valider métier')}</div>${score.parts.map(([label,value,weight])=>`<div class="line-item"><div class="grow"><strong>${esc(label)}</strong> <small>(${weight} %)</small></div><strong>${value==null?'Données insuffisantes':value+'/100'}</strong></div>`).join('')}<div class="line-item bonus-review"><div class="grow"><strong>${mobileIcon('bonus',16)} Bonus AMO</strong><div class="item-sub">${score.bonuses} bonus · 5 points par bonus, score plafonné à 100</div></div><strong>+${score.bonusPoints}</strong></div><p class="footnote">${score.total===null?'Fiabilité non évaluée.':(score.complete?'Base calculée':'Base illustrative')+' : '+score.base+'/100 · Score avec bonus : '+score.total+'/100.'} Les données manquantes ne sont jamais considérées comme zéro.</p></div>`;}
