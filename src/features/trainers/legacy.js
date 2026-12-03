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
    <div class="trainer-stats"><div><small>Missions réalisées (démo)</small><strong>${esc(t.missions ?? '—')}</strong></div>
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
function trainerDetail(){
 if(state.role==='formateur')return '<div class="empty">Accès réservé à l’équipe interne.</div>';
 const t=trainerById(state.selectedTrainer)||trainers[0],x=trainerProfileField(t.id),aa=db.assignments.filter(a=>a.trainerId===t.id),tab=state.trainerDetailTab||'overview';
 const links=window.HubComponents.renderProfileLinks([
   {label:'E-mail',icon:'mail',href:t.email?'mailto:'+t.email:''},
   {label:'Appeler',icon:'phone',href:'tel:'+String(t.phone||x.phone||'').replace(/[^+0-9]/g,'')},
   {label:'LinkedIn',icon:'profile',href:window.HubDomain.safeDepositLink(t.linkedin||x.linkedin||'')||''},
 ]);
 const observations=db.internalReviews.filter(record=>record.trainerId===t.id&&record.kind==='observation').reverse();
 const tabs=[['overview','Profil'],['missions','Missions'],['performance','Performances'],['agenda','Disponibilités'],['internal','Gestion interne'],['notes',observations.length?`Notes (${observations.length})`:'Notes'],['client-presentation','Présentation client'],['career','Expertises']];
 let content='';
 if(tab==='overview')content=`<div class="cards fiche-metrics">
   ${metric('NPS',trainerNps(t.id),'sur 10')}${metric('Note de formation',trainerSatisfaction(t.id),'sur 5')}${metric('Missions',completedTrainerMissionCount(t.id),'réalisées')}
 </div><div class="fiche-profile-columns">
   <section class="ops-profile-section"><h2>Présentation</h2><p>${esc(db.profiles?.[t.id]?.bio||'Biographie non renseignée.')}</p>
   <h2>Expertises et LLM</h2><div class="tags">${[...new Set([...t.skills,...x.llm])].map(skill=>`<span class="tag">${esc(skill)}</span>`).join('')}</div></section>
   <section class="ops-profile-section"><h2>Coordonnées</h2><dl class="fiche-facts">
   <div><dt>Téléphone</dt><dd>${safeContact(t.phone||x.phone,'phone')}</dd></div>
   <div><dt>E-mail</dt><dd>${safeContact(t.email,'email')}</dd></div>
   <div><dt>Ville</dt><dd>${esc(t.city)}</dd></div>
   <div><dt>Mobilité</dt><dd>${esc(db.profiles?.[t.id]?.mobility||'Non renseignée')}</dd></div>
   <div><dt>TJM TTC</dt><dd>${esc(money(t.rate))}</dd></div>
   </dl></section>
 </div>`;
 else if(tab==='client-presentation')content=clientPresentationPanel(t);
 else if(tab==='career')content=`<div class="profile-columns">${[...professionalFacts(t,x),['Domaine',x.domain],['Forces',x.strengths],['Axes d’amélioration (interne)',x.improvements]].map(([label,value])=>professionalFactCard(label,value)).join('')}</div>`;
 else if(tab==='missions')content=`<h3 class="section-title">Historique des missions</h3>${aa.slice().sort((a,b)=>(sessionById(b.sessionId)?.date||'').localeCompare(sessionById(a.sessionId)?.date||'')).map(a=>{let s=sessionById(a.sessionId),r=missionRatings[a.id];if(!s)return '';return `<div class="line-item"><div class="grow"><strong>${esc(clientOf(formOf(s)).name)} · ${esc(formOf(s).title)}</strong><div class="item-sub">${fmtDate(s.date)} · ${esc(s.city)}</div></div>${badge(a.status)} ${badge(r?.score!=null?r.score+'/10 · démo':'Non évaluée')}<button class="ghost" onclick="openSession(${s.id})">Détail ↗</button></div>`}).join('')||'<div class="empty">Aucune mission.</div>'}`;
 else if(tab==='performance')content=`<div class="cards">${metric('NPS moyen',trainerNps(t.id),'Sur 10')}${metric('Satisfaction',trainerSatisfaction(t.id),'Sur 5')}${metric('Missions réalisées',completedTrainerMissionCount(t.id),'Dans l’historique local')}${metric('TJM TTC',money(t.rate),'Par jour')}</div><p class="item-sub">Réponse aux propositions · ${esc(responseRate(t))}</p>${reliabilityCard(t)}`;
 else if(tab==='internal')content=internalReviewsCard(t);
 else if(tab==='notes')content=`<section class="ops-profile-section"><header class="fiche-notes-header">
   <h2>Notes internes</h2><button class="primary tiny" onclick="openModal('trainer-observation',${t.id})">Nouvelle observation</button></header>
   <div class="stack">${observations.map(internalReviewEntry).join('')||'<p class="empty">Aucune observation enregistrée.</p>'}</div></section>`;
 else content=trainerOperationalAvailability(t);
 return `<button class="ghost fiche-back" onclick="go('${state.trainerFromStaff?'staffing':'trainers'}')">← ${state.trainerFromStaff?'Retour au staffing':'Retour à l’annuaire'}</button>
 <article class="card profile-fiche ops-profile fiche-sheet ${trainerCardClass(t)}">
 <header class="fiche-sheet-header"><div class="fiche-sheet-identity">${trainerAvatar(t,84)}
 <div><h1>${esc(t.name)}</h1><p>${esc([x.domain,t.city].filter(Boolean).join(' · '))}</p>
 <div class="fiche-sheet-meta">${availabilityBadge(t)}${trainerRatingBadge(t.rating)}${trainerReviewButtons(t)}</div></div></div>
 <div class="fiche-sheet-actions">${links}<div class="profile-quick-links" role="group" aria-label="Actions formateur">
 <button type="button" onclick="selectTrainerForStaff(${t.id})"><span>${mobileIcon('missions',18)}</span>Proposer une mission</button>
 <button type="button" onclick="openModal('trainer-observation',${t.id})"><span>${mobileIcon('docs',18)}</span>Note</button>
 </div></div></header>
 <div class="ops-tabs ops-profile-tabs fiche-sheet-tabs" role="group" aria-label="Sections de la fiche">${tabs.map(([key,label])=>`<button aria-pressed="${key===tab}" onclick="changeTab('trainerDetailTab','${key}')">${label}</button>`).join('')}</div>
 <div class="fiche-sheet-body">${content}</div></article>`;

}
function reliabilityCard(t){let score=reliabilityScore(t);return `<div class="card" style="margin-top:16px"><div class="card-head"><div><h3 class="section-title">Fiabilité · grille proposée</h3><p class="section-caption">Satisfaction 40 %, ponctualité 30 %, incidents vérifiés 20 %, retours de missions 10 %</p></div>${badge('À valider métier')}</div>${score.parts.map(([label,value,weight])=>`<div class="line-item"><div class="grow"><strong>${esc(label)}</strong> <small>(${weight} %)</small></div><strong>${value==null?'Données insuffisantes':value+'/100'}</strong></div>`).join('')}<div class="line-item bonus-review"><div class="grow"><strong>${mobileIcon('bonus',16)} Bonus AMO</strong><div class="item-sub">${score.bonuses} bonus · 5 points par bonus, score plafonné à 100</div></div><strong>+${score.bonusPoints}</strong></div><p class="footnote">${score.total===null?'Fiabilité non évaluée.':(score.complete?'Base calculée':'Base illustrative')+' : '+score.base+'/100 · Score avec bonus : '+score.total+'/100.'} Les données manquantes ne sont jamais considérées comme zéro.</p></div>`;}
