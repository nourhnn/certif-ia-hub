'use strict';
// Transitional classic script; declarations shared until ES module migration.
function toggleTrainerHomeAgenda(){
  state.trainerHomeAgendaOpen=!state.trainerHomeAgendaOpen;
  render();
  $('trainer-home-agenda-toggle')?.focus({preventScroll:true});
}

function trainerHomeAgenda(){
  return `<section id="trainer-home-agenda" class="trainer-home-agenda" aria-label="Mon agenda" ${state.trainerHomeAgendaOpen?'':'hidden'}>${state.trainerHomeAgendaOpen?calendarUI(true):''}</section>`;
}

function trainerHome(){
  const t=trainerById(state.trainerId);
  const today=parisToday();
  const proposals=window.HubDomain.trainerProposals(db.proposals,t.id).active;
  const missions=trainerMissionsInCalendar(t.id).filter(s=>s.date>=today).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
  const next=missions[0];
  const docs=trainerDocuments().filter(trainerDocPending);
  const finished=completedTrainerMissionCount(t.id);
  return `<section class="amo-hero trainer-hero"><div><div class="eyebrow">${fmtDate(today,{weekday:'long',day:'numeric',month:'long'})}</div><h1 class="headline">Bonjour <em>${esc(t.name.split(' ')[0])}</em></h1><p>${proposals.length} proposition(s) à examiner · ${docs.length} livrable(s) à traiter</p></div>
    <div class="amo-next"><small>PROCHAINE MISSION</small>${next?`<strong>${esc(next.title)}</strong><span>${fmtDate(next.date)} · ${next.start}</span><button class="secondary tiny" onclick="openModal('mission-info',${next.id})">Voir la mission</button>`:'<strong>Aucune mission à venir</strong>'}</div></section>
    <div class="home-shortcuts"><button id="trainer-home-agenda-toggle" class="secondary tiny" aria-expanded="${Boolean(state.trainerHomeAgendaOpen)}" aria-controls="trainer-home-agenda" onclick="toggleTrainerHomeAgenda()">${mobileIcon('calendar',17)} Mon agenda</button><button class="secondary tiny" onclick="go('trainer-docs')">${mobileIcon('docs',17)} Mes livrables</button></div>
    ${trainerHomeAgenda()}
    <div class="overview-metrics">${metric('Propositions',proposals.length,'À examiner','trainer-missions','proposals')}${metric('Livrables',docs.length,'À traiter','trainer-docs','open')}${metric('Missions réalisées',finished,'Terminées','trainer-missions','finished')}${metric('NPS moyen',trainerNps(t.id),'Évaluations disponibles')}</div>
    <div class="overview-grid"><section class="card">${cardTitle('À traiter en priorité')}
      ${proposals.map(p=>`<div class="priority-row"><div><strong>${esc(clientOf(formOf(sessionById(p.sessionId))).name)}</strong><div class="item-sub">Proposition de mission</div></div><button class="primary tiny" onclick="dashboardGo('trainer-missions','proposals')">Répondre</button></div>`).join('')}
      ${docs.slice(0,4).map(d=>`<div class="priority-row"><div><strong>${esc(d.title)}</strong><div class="item-sub">${esc(d.status)} · ${fmtDate(d.dueDate)}</div></div><button class="secondary tiny" onclick="${trainerDocumentAction(d)}">Ouvrir</button></div>`).join('')}
      ${!proposals.length&&!docs.length?'<p class="empty">Aucune action en attente.</p>':''}</section>
    <section class="card">${cardTitle('Prochaines missions')}
      ${missions.map(s=>`<button class="line-item clickable-row" onclick="openModal('mission-info',${s.id})"><span class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></span><span class="grow"><strong>${esc(s.title)}</strong><span class="item-sub">${esc(formOf(s).title)} · ${s.start}–${s.end}</span></span>${badge(s.status)}<span class="row-chevron" aria-hidden="true">›</span></button>`).join('')||'<p class="empty">Aucune mission à venir.</p>'}
    </section></div>`;
}
function trainerMissions(){let tid=state.trainerId,props=window.HubDomain.trainerProposals(db.proposals,tid),aa=db.assignments.filter(a=>a.trainerId===tid&&['Confirmée','Réalisée','À revalider'].includes(a.status)),tab=state.missionTab;return `${intro('Mes <em>missions.</em>','Propositions, missions confirmées et préparation, sans affichage des informations internes.','ESPACE FORMATEUR')}${missionPicker(tab,props.active,aa)}${tab==='proposals'?`<div class="card">${cardTitle('Propositions reçues')}${renderTrainerProposalList(props)}</div>`:`<div class="card">${cardTitle(tab==='upcoming'?'Missions confirmées':tab==='prepare'?'Préparation de mes missions':'Missions terminées')}${aa.filter(a=>missionMatchesTab(a,tab)).map(a=>{let s=sessionById(a.sessionId);return `<div class="line-item pd-mission-row"><div class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></div><div class="grow"><strong>${esc(clientOf(formOf(s)).name)}</strong><div class="item-sub">${esc(formOf(s).title)} · ${esc(s.city)} · ${s.start}–${s.end}</div></div>${badge(a.status)}${missionDocumentSummary(s)}<button class="ghost" onclick="openModal('mission-info',${s.id})">Informations client</button><button class="ghost" onclick="openTrainerFolder(${s.id})">Ouvrir le dossier</button></div>`}).join('')||'<div class="empty">Aucune mission dans cette catégorie.</div>'}</div>`}`}
function renderTrainerProposalList({active,history}){
  const row=p=>{let s=sessionById(p.sessionId);return `<div class="line-item pd-mission-row"><div class="grow"><strong>${esc(clientOf(formOf(s)).name)} — ${esc(formOf(s).title)}</strong><div class="item-sub">${fmtDate(s.date)} · ${s.start}–${s.end} · ${esc(s.city)} · ${esc(p.conditions)}</div></div>${badge(p.status)}${p.status==='Envoyée'&&proposalPastDue(p)?'<span class="item-sub">Délai de réponse dépassé</span>':p.status==='Envoyée'?`<div class="action-wrap"><button class="primary tiny" onclick="respondProposal('${p.id}','Acceptée')">Accepter</button><button class="secondary tiny" onclick="respondProposal('${p.id}','Refusée')">Refuser</button><details><summary>Préciser le motif (facultatif)</summary><label>Motif<select class="field" id="refusal-category-${p.id}"><option value="">Sans motif</option>${['Indisponibilité','Déplacement','Expertise','Conditions','Délai de préparation','Autre'].map(category=>`<option>${category}</option>`).join('')}</select></label><label>Commentaire<textarea class="field" id="refusal-comment-${p.id}" maxlength="1000"></textarea></label></details></div>`:''}${p.status==='Liste de remplacement'&&!p.backupJoinedAt&&!proposalPastDue(p)?`<button class="secondary tiny" onclick="joinStaffBackup('${p.id}')">Rejoindre la liste de remplacement</button>`:''}${p.status==='Acceptée'?`<span class="item-sub">Dans votre agenda · mission en cours de traitement</span>${missionDocumentSummary(s)}<button class="ghost" onclick="openModal('mission-info',${s.id})">Informations client</button><button class="ghost" onclick="openTrainerFolder(${s.id})">Ouvrir le dossier</button>`:''}</div>`};
  return (active.map(row).join('')||'<p class="empty">Aucune proposition active.</p>')+
    (history.length?`<details><summary>Historique (${history.length})</summary>${history.map(row).join('')}</details>`:'');
}
function trainerCalendar(){return window.HubExtensions.trainerCalendar.run(trainerCalendarBase);}
function trainerCalendarBase(){
  const slots=db.availability.filter(a=>a.trainerId===state.trainerId).sort((a,b)=>b.date.localeCompare(a.date)||(a.start||'').localeCompare(b.start||''));
  return `<h1 class="headline">Mon agenda</h1>
    <section class="card calendar-connection" aria-label="Connexion Google Agenda">
      <span class="calendar-connection-icon">${mobileIcon('calendar',22)}</span>
      <div class="grow"><strong>Google Agenda</strong><div class="item-sub">Non connecté</div></div>
      <button class="secondary tiny" onclick="openModal('google-calendar')">Connexion</button>
    </section>${calendarUI(true)}
    <section class="card agenda-slots">${cardTitle('Créneaux déclarés')}
      ${(state.slotsExpanded?slots:slots.slice(0,4)).map(a=>`<button class="line-item clickable-row" onclick="openCalendarEvent('${a.date}','${a.id}',true)"><span class="grow"><strong>${fmtDate(a.date)}</strong><span class="item-sub">${a.start?`${esc(a.start)}–${esc(a.end)}`:'Journée entière'}${a.zone?' · '+esc(a.zone):''}</span></span>${badge(a.status)}<span class="row-chevron" aria-hidden="true">›</span></button>`).join('')||'<p class="empty">Aucun créneau déclaré.</p>'}
      ${slots.length>4?`<button class="secondary tiny" aria-expanded="${state.slotsExpanded}" onclick="changeTab('slotsExpanded',${!state.slotsExpanded})">${state.slotsExpanded?'Voir moins':`Voir plus (${slots.length-4})`}</button>`:''}
    </section>`;
}
/** Commune suggestions from the public French address API (geo.api.gouv.fr); without network the field stays free text. */
let profileCityTimer=0;
function suggestProfileCities(input){
  clearTimeout(profileCityTimer);
  const query=input.value.trim();
  const list=$('profile-city-options');
  if(!list||query.length<2)return;
  profileCityTimer=setTimeout(async()=>{
    try{
      const response=await fetch('https://geo.api.gouv.fr/communes?nom='+encodeURIComponent(query)+'&fields=nom,codeDepartement&boost=population&limit=6',{cache:'force-cache'});
      if(!response.ok)return;
      const towns=await response.json();
      list.innerHTML=towns.map(town=>`<option value="${esc(town.nom)}">${esc(town.nom)} (${esc(town.codeDepartement)})</option>`).join('');
    }catch(error){}
  },180);
}
function trainerProfile(){
  const t=trainerById(state.trainerId);
  const p=db.profiles?.[t.id]||{};
  const real=window.HubRuntime?.mode==='real';
  // Each field matches what it holds: keyboard, autofill, format hint and suggestions.
  const field=(label,name,value,type='text',required=false,extra='',hint='')=>`<label>${label}<input class="field" name="${name}" type="${type}" autocomplete="${({name:'name',city:'address-level2',email:'email',phone:'tel',linkedin:'url'})[name]||'off'}" value="${esc(value)}" ${required?'required':''} ${extra}>${hint?`<small class="field-hint">${hint}</small>`:''}</label>`;
  const area=(label,name,value,placeholder)=>`<label class="profile-wide">${label}<textarea class="field" name="${name}" rows="3" placeholder="${esc(placeholder)}">${esc(Array.isArray(value)?value.join('\n'):value)}</textarea></label>`;
  const mobilityOptions=['Ma ville uniquement','Ma région','Toute la France','France et étranger','À distance uniquement'];
  const mobility=`<div class="profile-select"><label for="profile-mobility">Préférences de déplacement</label><select class="field" id="profile-mobility" name="mobility"><option value="">Non renseigné</option>${[...new Set([...mobilityOptions,...(p.mobility&&!mobilityOptions.includes(p.mobility)?[p.mobility]:[])])].map(option=>`<option ${option===p.mobility?'selected':''}>${esc(option)}</option>`).join('')}</select></div>`;
  const detail=(label,value)=>`<div><dt>${label}</dt><dd>${esc(value??'Non renseigné')}</dd></div>`;
  const editing=state.profileEdit;
  const heading=`<header class="reference-personal-heading"><div><p>Portail formateur</p>
   <h1>${editing?'Modifier mon profil':'Mon <em>profil.</em>'}</h1>
   <span>Les informations utiles au staffing et à votre présentation client. Seuls les champs renseignés sont affichés.</span></div>
   <button class="${editing?'secondary':'primary'}" onclick="changeTab('profileEdit',${!editing})">${editing?'Annuler':'Modifier mon profil'}</button></header>`;
  return `<div class="reference-fiche-personal">${heading}
    ${state.profileEdit?`<form class="profile-grid profile-editor ops-trainer-profile" onsubmit="event.preventDefault();saveTrainerProfile(this)">
      <section class="card">${cardTitle('Identité et coordonnées','Les informations utilisées pour vos missions.')}<div class="form-grid">
      ${field('Nom complet','name',t.name,'text',true,'autocapitalize="words" spellcheck="false"')}
      ${field('Ville','city',t.city,'text',true,'list="profile-city-options" autocapitalize="words" spellcheck="false" oninput="suggestProfileCities(this)"','Commencez à taper : les communes correspondantes s’affichent.')}<datalist id="profile-city-options"></datalist>
      ${field('Adresse e-mail','email',t.email,'email',true,real?'readonly inputmode="email"':'inputmode="email" spellcheck="false"',real?'Adresse de connexion au Hub : demandez à Nour pour la modifier.':'')}
      ${field('Téléphone','phone',p.phone,'tel',false,'inputmode="tel" placeholder="06 12 34 56 78" pattern="[+0-9 .()-]{10,20}"')}</div><div class="profile-picture-editor"><div class="profile-picture-preview" aria-hidden="true">${trainerAvatar(t,54)}</div><div><strong>Photo de profil</strong><p class="item-sub">${real?'Votre photo est fournie par Certif-ia. Écrivez à Nour pour la changer.':'Choisissez une image JPG, PNG ou WebP sur votre appareil.'}</p></div></div>
      ${real?'':`<div class="profile-photo-upload"><label for="profile-photo-file">Importer une photo</label><input id="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp" onchange="selectProfilePhoto(this.files[0])"><small id="profile-photo-status" role="status"></small></div>`}</section>
      <section class="card">${cardTitle('Profil professionnel','Présentez vos compétences et votre expérience.')}<div class="form-grid">
      ${field('Expertises','skills',t.skills.join(', '),'text',false,'placeholder="IA générative, Copilot, RH…"','Séparez chaque expertise par une virgule.')}
      ${field('Profil LinkedIn','linkedin',p.linkedin||trainerProfileField(t.id)?.linkedin,'url',false,'inputmode="url" spellcheck="false" placeholder="https://www.linkedin.com/in/votre-profil" pattern="https://([a-z]+\\.)?linkedin\\.com/.+"')}
      ${mobility}
      ${area('Formations et certifications','education',p.education,'Un diplôme ou une certification par ligne')}
      ${area('Projets et références','projects',p.projects,'Un projet par ligne')}
      <label class="profile-wide">Présentation<textarea class="field" name="bio" rows="4">${esc(p.bio)}</textarea></label></div></section>
      <div class="profile-actions"><button type="button" class="secondary" onclick="changeTab('profileEdit',false)">Annuler</button><button class="primary">Enregistrer</button></div>
    </form>`:`<div class="reference-personal-grid">
      <section class="reference-personal-card">
        <header class="reference-personal-identity">${referenceTrainerAvatar(t)}<div><h2>${esc(t.name)}</h2><p>${esc(t.city)}</p></div></header>
        <div class="reference-personal-content"><h3 class="reference-fiche-label">Coordonnées</h3><dl class="fiche-facts">
          <div><dt>Mobile</dt><dd>${safeContact(p.phone,'phone')}</dd></div>
          <div><dt>E-mail</dt><dd>${safeContact(t.email,'email')}</dd></div>
          ${detail('Ville',t.city)}${detail('Mobilité',p.mobility)}
        </dl>
        <h3 class="reference-fiche-label">Présentation</h3><p>${esc(p.bio||'Présentation à compléter.')}</p>
        <h3 class="reference-fiche-label">Expertises et LLM</h3><div class="tags">${[...new Set([...t.skills,...trainerProfileField(t.id).llm])].map(skill=>`<span class="tag">${esc(skill)}</span>`).join('')}</div>
        <details class="reference-fiche-more"><summary>Expérience et expertises détaillées</summary><div class="profile-columns">${professionalFacts(t,trainerProfileField(t.id)).map(([label,value])=>professionalFactCard(label,value)).join('')}</div></details>
        </div></section>
      <div class="reference-personal-rail"><section class="reference-personal-card"><header><h2>Mes indicateurs</h2></header><dl class="fiche-facts">
        ${detail('NPS',personalNps(t.id))}
        ${detail('Note de formation',window.HubComponents.formatKpi(trainerFormationRating(t.id,true),5))}
        ${detail('Missions réalisées',completedTrainerMissionCount(t.id))}
        ${detail('Ponctualité des livrables',personalPunctuality(t.id))}
      </dl></section>
      <section class="reference-personal-card reference-personal-ratings">${communicableMissionRatings(t.id)}</section>
      </div></div>`}</div>`;

}

function missionAuditDisplay(s){let d=db.deliverables.find(d=>d.sessionId===s.id&&docCategory(d)==='AUDIT'&&(state.role==='amo'||trainerCanReadDocument(d)));let ready=!!d?.versions?.length;return `<div class="info"><small>Audit client</small><strong>${ready?(window.HubRuntime?.mode==='real'?'Reçu':'Reçu — démo'):'En attente'}</strong><p class="item-sub">${ready?(window.HubRuntime?.mode==='real'?'Audit disponible dans le dossier de la mission.':'Audit référencé dans le dossier : accès réel au document après connexion Drive.'):'L’audit n’a pas encore été reçu pour cette mission.'}</p></div>`;}
function missionPublicFeedback(s){let a=db.assignments.find(a=>a.sessionId===s.id&&a.trainerId===state.trainerId),r=a&&missionRatings[a.id];if(!r||!r.public)return '<div class="info"><small>Retour client</small><strong>Pas encore communiqué</strong></div>';return `<div class="info"><small>${window.HubRuntime?.mode==='real'?'Évaluations communicables':'Évaluations communicables — données fictives'}</small><strong>NPS ${esc(r.nps??'—')}/10 · Note Certif ${esc(r.certif??'—')}/10 · Participants ${esc(r.participants??'—')}/10</strong><p class="item-sub">Mission ${esc(r.period)} · Ponctualité documentaire : à mesurer.</p></div>`;}


function trainerDocuments(){
  return db.sessions.filter(s=>s.status!=='Annulée'&&trainerSessionAccess(s.id)).flatMap(s=>documentRequiredSlots(s,state.trainerId)).filter(d=>d.owner==='formateur'&&d.trainerId===state.trainerId);
}
function trainerDocumentAction(d){return d.id?`openModal('document-preview','${d.id}')`:`createTrainerDocument(${d.sessionId},'${d.type}')`;}

function openTrainerFolder(id){
  state.selectedDocGroup=id;
  go('trainer-folder');
}


function photoContent(t){
  const profile=db.profiles?.[t.id];
  const photo=profile?.uploadedPhoto||profile?.photo;
  return photo?`<img src="${esc(photo)}" alt="" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${esc(t.initials)}</span>`:esc(t.initials);
}

function saveTrainerProfile(form){
  if(state.role!=='formateur')return;
  if(state.profilePhotoPending)return flash('La photo est en cours de préparation.');
  const data=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
  const previous=db.profiles?.[state.trainerId];
  const uploaded=state.profilePhotoDraft||previous?.uploadedPhoto;
  if(uploaded)data.uploadedPhoto=uploaded;else if(previous?.photo)data.photo=previous.photo;
  if(!data.name||!data.city||!data.email)return flash('Renseignez le nom, la ville et l’adresse e-mail.');
  if(data.linkedin&&!/^https:\/\//i.test(data.linkedin))return flash('Utilisez une adresse HTTPS pour LinkedIn.');
  data.skills=data.skills.split(',').map(skill=>skill.trim()).filter(Boolean);
  db.profiles||={};
  const before=db.profiles[state.trainerId];
  db.profiles[state.trainerId]=data;
  try{window.HubStorage.persistStrict(localStorage,DEMO_KEY,db)}
  catch(e){if(before)db.profiles[state.trainerId]=before;else delete db.profiles[state.trainerId];return flash('Le navigateur ne peut pas enregistrer cette photo.')}
  state.profilePhotoDraft=null;
  state.profileEdit=false;
  render();
  flash('Profil enregistré.');
}

function pickAgendaDay(day){
  state.calendarDate=day;
  render();
}

function trainerMissionsInCalendar(trainerId){
  const result=new Map();
  const add=entry=>{
    const s=sessionById(entry.sessionId);
    if(s&&s.status!=='Annulée')result.set(s.id,{...s,title:clientOf(formOf(s)).name,status:entry.status==='Acceptée'?'Acceptée · à confirmer':entry.status,kind:'session'});
  };
  db.proposals.filter(p=>p.trainerId===trainerId&&p.status==='Acceptée').forEach(add);
  db.assignments.filter(a=>a.trainerId===trainerId&&['Confirmée','Réalisée','À revalider'].includes(a.status)).forEach(add);
  return [...result.values()];
}


function missionPicker(tab,proposals,assignments){
  const confirmed=assignments.filter(a=>missionMatchesTab(a,'upcoming'));
  const prep=assignments.filter(a=>missionMatchesTab(a,'prepare'));
  const views=[
    ['proposals','Propositions','mail',proposals.filter(p=>p.status==='Envoyée').length],
    ['upcoming','À venir','calendar',confirmed.length],
    ['prepare','À préparer','docs',prep.length],
    ['finished','Terminées','check',assignments.filter(a=>missionMatchesTab(a,'finished')).length]
  ];
  return `<div class="mission-picker" role="group" aria-label="Filtrer les missions">${views.map(([key,label,icon,count])=>`<button aria-pressed="${tab===key}" onclick="changeTab('missionTab','${key}')">${mobileIcon(icon,20)}<span>${label}</span><strong>${count}</strong></button>`).join('')}</div>`;
}


async function selectProfilePhoto(file){
  const status=$('profile-photo-status');
  if(!status)return;
  const previousDraft=state.profilePhotoDraft;
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){
    status.textContent='Choisissez une image JPG, PNG ou WebP de 12 Mo maximum.';
    return;
  }
  const token=Symbol();
  state.profilePhotoPending=token;
  status.textContent='Préparation de la photo…';
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    if(state.profilePhotoPending!==token||!status.isConnected)return;
    const side=Math.min(image.naturalWidth,image.naturalHeight);
    const size=Math.min(384,side);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,size,size);
    ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,size,size);
    state.profilePhotoDraft=canvas.toDataURL('image/jpeg',0.86);
    const preview=document.querySelector('.profile-picture-preview .trainer-photo');
    if(preview)preview.innerHTML=`<img src="${state.profilePhotoDraft}" alt="">`;
    status.textContent=file.name+' · aperçu prêt';
  }catch(e){
    if(state.profilePhotoPending===token){state.profilePhotoDraft=previousDraft;status.textContent='Cette image n’a pas pu être ouverte.'}
  }finally{
    URL.revokeObjectURL(url);
    if(state.profilePhotoPending===token)state.profilePhotoPending=false;
  }
}


function missionMatchesTab(assignment,tab){
  const s=sessionById(assignment.sessionId);
  if(!s||s.status==='Annulée')return false;
  const finished=assignment.status==='Réalisée'||s.status==='Réalisée'||s.date<parisToday();
  if(tab==='finished')return finished;
  if(tab==='prepare')return !finished&&trainerMissionDocuments(s).some(d=>d.owner==='formateur'&&trainerDocPending(d));
  return !finished;
}


function missionInfoDialog(m){
  const session=sessionById(m.id);
  if(!session||(state.role==='formateur'&&!trainerSessionAccess(session.id)))return '';
  const formation=formOf(session),client=clientOf(formation),details=clientDetails[client.id]||{};
  const facts=[['Date',fmtDate(session.date)],['Durée',sessionDayCount(session)+' jour(s)'],
    ['Horaires',session.start+'–'+session.end],['Participants',session.people??'À préciser'],
    ['Lieu',session.address||session.city],['Contact',details.contact],['Consignes',details.notesTrainer]];
  const contactCount=(details.contacts||[]).length;
  // Contact opens the interlocutors: AMO → client fiche tab, trainer → the deal contacts of this client.
  const contactLink=details.contact?`<button type="button" class="fiche-link" onclick="${state.role==='amo'?`closeModal();state.clientFicheId='${esc(client.id)}';state.clientFicheTab='contacts';openClient('${esc(client.id)}')`:`openModal('mission-contacts',${session.id})`}">${esc(details.contact)}${contactCount>1?` <small>+${contactCount-1}</small>`:''} ${mobileIcon('chevron',13)}</button>`:'';
  return modalBox('Informations client pour la mission','',`<article class="reference-fiche reference-mission-client">
    <header class="reference-fiche-hero"><span class="reference-fiche-avatar reference-fiche-company">${esc(referenceInitials(client.name))}</span>
    <div><h3>${esc(client.name)}</h3><div class="reference-fiche-sub">${esc(formation.title)}</div></div></header>
    <div class="reference-fiche-body"><dl class="fiche-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${label==='Contact'&&contactLink?contactLink:esc(value||'Non renseigné')}</dd></div>`).join('')}</dl>
    <div class="v19-mission-extra">${missionAuditDisplay(session)}${missionPublicFeedback(session)}</div>
    <div class="modal-actions"><a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(mapsUrl(session.address,session.city))}">Ouvrir l’itinéraire ↗</a></div>
    </div></article>`);
}

/** Trainer: the client's deal contacts for a mission, with call and mail links. */
function missionContactsDialog(m){
  const session=sessionById(m.id);
  if(!session||(state.role==='formateur'&&!trainerSessionAccess(session.id)))return '';
  const client=clientOf(formOf(session)),contacts=(clientDetails[client.id]?.contacts)||[];
  const rows=contacts.map(person=>{
    const dial=String(person.phone||'').replace(/[^+0-9]/g,'');
    return `<div class="reference-fiche-row reference-contact-row"><span class="reference-fiche-ico">${mobileIcon('profile',16)}</span><div class="grow"><strong>${esc(person.name)}</strong><small>${esc(person.role||'Fonction non renseignée')}</small>
      <div class="reference-contact-links">${person.email?`<a class="text-link" href="mailto:${esc(person.email)}">${esc(person.email)}</a>`:'<span class="item-sub">E-mail non renseigné</span>'}${dial?`<a class="text-link" href="tel:${esc(dial)}">${esc(readablePhone(person.phone))}</a>`:'<span class="item-sub">Téléphone non renseigné</span>'}</div></div></div>`;
  }).join('');
  return modalBox('Interlocuteurs',esc(client.name),`<div class="reference-fiche-group">${rows||'<p class="empty">Aucun interlocuteur communiqué pour ce client.</p>'}</div>
    <div class="modal-actions"><button class="secondary" onclick="openModal('mission-info',${session.id})">Retour à la mission</button></div>`);
}
