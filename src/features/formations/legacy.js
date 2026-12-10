'use strict';
// Transitional classic script; declarations shared until ES module migration.
function formationsPage(){let rows=formations.filter(f=>{let client=clientOf(f).name,st=db.sessions.filter(s=>s.formationId===f.id);return(client+' '+f.title).toLowerCase().includes(state.search.toLowerCase())&&(state.filter==='all'||(state.filter==='open'&&st.some(s=>openCount(s)>0))||f.status===state.filter)});return `${intro('Les <em>formations.</em>','Une formation regroupe une ou plusieurs sessions, des documents et ses jalons.')}${filtersBar('Client ou formation…',[['all','Tous les dossiers'],['open','Staffing incomplet'],['En préparation','En préparation'],['Planifiée','Planifiée'],['À qualifier','À qualifier']])}<div class="cia-mobile-records" aria-label="Formations">${rows.map(f=>{const ss=db.sessions.filter(s=>s.formationId===f.id);const staffed=ss.filter(s=>openCount(s)===0).length;return `<button type="button" class="cia-mobile-record" onclick="openFormation('${f.id}')"><span class="cia-record-head"><strong>${esc(clientOf(f).name)}</strong>${badge(f.status)}</span><span class="cia-record-title">${esc(f.title)}</span><span class="cia-record-info">${mobileIcon('calendar',15)} ${ss.map(s=>fmtDate(s.date,{day:'numeric',month:'short'})).join(' · ')||'Dates à préciser'}</span><span class="cia-record-foot"><span>${staffed}/${ss.length} sessions staffées</span><span class="cia-record-link">Voir le dossier ${mobileIcon('chevron',16)}</span></span></button>`}).join('')||'<div class="empty">Aucune formation trouvée.</div>'}</div><div class="table-wrap"><table class="tbl"><thead><tr><th>Client / Formation</th><th>Sessions</th><th>Dates</th><th>Staffing</th><th>Statut</th><th></th></tr></thead><tbody>${rows.map(f=>{let ss=db.sessions.filter(s=>s.formationId===f.id);return `<tr class="linked-table-row" onclick="openFormation('${f.id}')"><td><strong class="formation-client">${esc(clientOf(f).name)}</strong><div class="item-sub">${esc(f.title)}</div></td><td>${ss.length} session(s)</td><td>${ss.map(s=>fmtDate(s.date,{day:'numeric',month:'short'})).join(' · ')}</td><td>${ss.filter(s=>openCount(s)===0).length}/${ss.length} session(s) staffées</td><td>${badge(f.status)}</td><td><button class="ghost" aria-label="Ouvrir la formation ${esc(clientOf(f).name)}" onclick="event.stopPropagation();openFormation('${f.id}')"><span aria-hidden="true">›</span></button></td></tr>`}).join('')}</tbody></table>${rows.length?'':'<div class="empty">Aucune formation trouvée.</div>'}</div><p class="footnote">Une formation n’est pas dupliquée par ses sessions. Les statuts de staffing sont calculés à partir des affectations confirmées.</p>`}
const milestones=[
  ['audit','J-28','Audit','first',0],['scoping','J-14','Cadrage','first',1],
  ['program','J-7','Programme PDF','first',2],['support','J-3','Support pédagogique','session'],
  ['goAhead','J-3','Feu vert','first',3],['finalChecks','J-1','Vérifications','session',4],
  ['questionnaire','Jour J','Questionnaire','session',5],['photos','Jour J','Photos','session'],
  ['debrief','J+1','Débrief','last',6],['report','J+7','Bilan / passation','last',7],
];
/** A template or working file sent by the AMO is a resource, never a deliverable. */
function isFormationResource(d){return d.owner==='interne'&&String(d.type).toUpperCase()==='AUTRE';}
function formationSessionFacts(s){
  const hours=s.start&&s.end?`${s.start}–${s.end}`:'Horaires non renseignés';
  const people=Number.isFinite(s.people)?`${s.people} participant${s.people>1?'s':''}`:'Participants non renseignés';
  return [hours,sessionPlace(s),people,`${s.required} formateur(s) requis`].join(' · ');
}
function sessionPlace(s){
  const address=s.address||'';
  return address?(s.city&&!address.toLowerCase().includes(s.city.toLowerCase())?address+', '+s.city:address):(s.city||'Non renseigné');
}
function formationDetail(){let f=formations.find(x=>x.id===state.selectedFormation)||formations[0],ss=db.sessions.filter(s=>s.formationId===f.id),docs=db.deliverables.filter(d=>d.formationId===f.id),resourceDocs=docs.filter(isFormationResource),deliverableDocs=docs.filter(d=>!isFormationResource(d));return `<button class="ghost" onclick="go('formations')">← Retour aux formations</button>${intro(esc(clientOf(f).name),esc(f.title),'FICHE FORMATION · DONNÉES FICTIVES')}${db.formationClosures?.[f.id]?formationCancellationChecklist(f):ss.some(session=>!['Réalisée','Annulée'].includes(session.status))?`<button class="secondary" onclick="cancelOperationalFormation('${f.id}')">Annuler les sessions restantes</button> <button class="secondary" onclick="openModal('reschedule-formation','${f.id}')">Reporter la formation</button>`:''}<div class="toolbar">${badge(f.status)}<div class="group">${badge(ss.length+' session(s)')}<span class="badge blue">Données HubSpot simulées</span></div></div><div class="detail-grid"><div><div class="card">${cardTitle('Sessions de formation','Chaque session conserve son propre staffing et ses horaires')}${ss.map(s=>`<div class="line-item session-tile"><div class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></div><div class="grow"><div class="item-title">${esc([s.topic||f.title,s.city].filter(Boolean).join(' · '))}</div><div class="item-sub">${esc(formationSessionFacts(s))}</div></div>${badge(staffingLabel(s))}<button class="ghost" onclick="openSession(${s.id})">Détail ↗</button></div>`).join('')}</div><div class="card" style="margin-top:18px">${cardTitle('Cycle de préparation')}${preparationCycle(ss)}</div></div><div><div class="card">${cardTitle('Livrables associés')}${deliverableDocs.length?deliverableDocs.map(d=>docLine(d)).join(''):'<div class="empty">Aucun document recensé.</div>'}${resourceDocs.length?`<h4 class="formation-resources-title">Ressources transmises au formateur</h4><p class="item-sub">Modèles et documents de travail : ils ne comptent pas comme livrables.</p>${resourceDocs.map(d=>docLine(d)).join('')}`:''}<button class="secondary" style="margin-top:14px" onclick="openFolder('${f.id}')">Tous les livrables ↗</button></div>${window.HubRuntime.mode==='real'?'':`<div class="card" style="margin-top:18px">${cardTitle('Sources prévues')}${db.sync.map(c=>`<div class="line-item"><div class="grow"><strong>${esc(c.name)}</strong><div class="item-sub">Intégration à venir</div></div>${badge(c.status)}</div>`).join('')}</div>`}</div></div>`}
function sessionDetail(){let s=sessionById(state.selectedSession)||db.sessions[0],f=formOf(s),aa=activeAssignments(s.id),p=db.proposals.filter(p=>p.sessionId===s.id),docs=db.deliverables.filter(d=>d.sessionId===s.id);return `<button class="ghost" onclick="openFormation('${f.id}')">← Retour à la formation</button>${intro(esc(clientOf(f).name),esc(f.title),'FICHE SESSION · EXEMPLE FICTIF')}<div class="toolbar"><div class="group">${badge(s.status)}${badge(staffingLabel(s))}</div><div class="group"><button class="secondary" onclick="openModal('reschedule',${s.id})">${mobileIcon('calendar',16)} Reporter la session</button><button class="primary" onclick="staffFor(${s.id})">Gérer le staffing →</button><button class="secondary" onclick="openModal('create-extra-deliverable',${s.id})">Ajouter un livrable</button>${!['Réalisée','Annulée'].includes(s.status)?`<button class="secondary" onclick="cancelOperationalSession(${s.id})">Annuler la session</button>`:''}</div></div>${cancellationChecklist(s)}<div class="detail-grid"><div><div class="card session-summary">${cardTitle('Informations de la session')}<div class="info-grid">${[['Date',fmtDate(s.date)],['Durée',sessionDayCount(s)+' jour(s)'],['Horaires',s.start+'–'+s.end],['Lieu',sessionPlace(s)],['Participants',Number.isFinite(s.people)?s.people+' personnes':'Non renseigné'],['Modalité',s.modality||'Non renseigné'],['Formateurs nécessaires',s.required],['Statut session',s.status],['Affectations confirmées',aa.length]].map(([k,v])=>`<div class="info"><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div></div><div class="card" style="margin-top:18px">${cardTitle('Affectations et propositions')}${aa.map(a=>`<div class="line-item"><div class="grow"><strong>${trainerName(trainerById(a.trainerId))}</strong><div class="item-sub">Affectation</div></div>${badge(a.status)}</div>`).join('')}${p.map(x=>`<div class="line-item"><div class="grow"><strong>${trainerName(trainerById(x.trainerId))}</strong><div class="item-sub">Proposition</div></div>${badge(x.status)}</div>`).join('')}${!aa.length&&!p.length?'<div class="empty">Aucune affectation ni proposition.</div>':''}</div><div class="card" style="margin-top:18px">${cardTitle('Documents et livrables')}${sessionDocuments(s,docs)}${sessionFeedbackDeliverables(s)}</div></div><div><div class="card">${cardTitle('Traçabilité','État de démo')}${db.activity.filter(a=>a.detail.includes(String(s.id))).slice(0,5).map(a=>`<div class="line-item"><div class="grow"><strong>${esc(a.action)}</strong><div class="item-sub">${esc(a.detail)}</div></div></div>`).join('')||'<div class="empty">Aucune action enregistrée.</div>'}</div></div></div>`}

function saveSessionEdit(id){if(state.role!=='amo')return;let s=sessionById(id),date=$('new-date')?.value,start=$('new-start')?.value,end=$('new-end')?.value,city=$('new-city')?.value.trim(),address=$('new-address')?.value.trim(),modality=$('new-modality')?.value,tid=Number($('new-trainer')?.value||0);if(!date||!start||!end||!city||end<=start)return flash('Date, horaires et lieu valides requis');let prev=JSON.stringify([s.date,s.start,s.end,s.city,s.address||'',s.modality]);let next=JSON.stringify([date,start,end,city,address,modality]);let changed=prev!==next;let current=activeAssignments(id);if(!changed&&(!tid||current.some(a=>a.trainerId===tid)))return flash('Aucune modification');const entry={date,start,end};const trainersToCheck=new Set([...current.map(a=>a.trainerId),...db.proposals.filter(p=>p.sessionId===s.id&&p.status==='Acceptée').map(p=>p.trainerId),...(tid?[tid]:[])]);if(date!==s.date||start!==s.start||end!==s.end){const conflict=calendarConflict(entry,null,{sessionId:s.id});if(conflict)return flash(conflict)}for(const trainerId of trainersToCheck){const conflict=calendarConflict(entry,trainerId,{sessionId:s.id,allowAvailable:true});if(conflict)return flash(conflict)}if(changed){(s.scheduleHistory??=[]).push({at:new Date().toISOString(),date:s.date,start:s.start,end:s.end,deadlines:db.deliverables.filter(d=>d.sessionId===id).map(d=>({id:d.id,dueDate:d.dueDate}))});}
Object.assign(s,{date,start,end,city,address,modality});if(changed)syncDocumentDeadlines(s,true);if(changed)s.staffingRevision=(s.staffingRevision||0)+1;if(changed||tid){current.forEach(a=>a.status='À revalider');if(tid&&!db.assignments.some(a=>a.sessionId===id&&a.trainerId===tid&&a.status==='À revalider'))db.assignments.push({id:'A'+Date.now(),sessionId:id,trainerId:tid,status:'À revalider'});}log('Modification de session démo',id+' · contrôle de revalidation requis');closeModal();flash('Modification simulée ; affectations à revalider')}

function rescheduleSession(id){if(state.role!=='amo')return;let el=$('new-date'),date=el?.value,s=sessionById(id);if(!date||!s)return flash('Date requise');if(s.date===date)return flash('La date est inchangée');let previous=s.date;s.date=date;syncDocumentDeadlines(s,true);db.assignments.filter(a=>a.sessionId===s.id&&a.status==='Confirmée').forEach(a=>a.status='À revalider');log('Report de session (démo)',`session ${id} : ${previous} → ${date}`);closeModal();flash('Session reportée ; affectations à revalider')}

function formationDates(id){
  const dates=[...new Set(db.sessions.filter(s=>s.formationId===id).map(s=>s.date))].sort();
  return dates.length?dates.map(date=>fmtDate(date)).join(' · '):'Date à préciser';
}

function sessionMilestones(s){
  const matching=db.sessions.filter(session=>session.formationId===s.formationId&&session.status!=='Annulée');
  const first=matching.slice().sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0]||s;
  const last=matching.slice().sort((a,b)=>sessionEndDate(b).localeCompare(sessionEndDate(a)))[0]||s;
  return milestones.filter(([, , , scope])=>scope==='session'||s.id===(scope==='first'?first.id:last.id))
    .map(([phase,label,name,scope,legacyIndex])=>{
      const key=(scope==='session'?'session:'+s.id:'formation:'+s.formationId)+':'+phase;
      const anchor=scope==='session'?s.date:first.date;
      return {key,phase,label,name,date:window.HubDomain.milestoneDate(phase,anchor,sessionEndDate(last)),session:s,
        manualKey:key+':'+s.date+':'+(s.staffingRevision||0),legacyKey:s.id+'-'+s.date+'-'+legacyIndex};
    });
}

function preparationCycle(sessions){
  const today=parisToday();
  const allSteps=amoMilestones();
  return sessions.map(s=>{
    const steps=allSteps.filter(step=>step.session.id===s.id);
    return `<details class="preparation-cycle" ${s===sessions.find(item=>item.date>=today)||sessions.length===1?'open':''}>
      <summary>Session du ${fmtDate(s.date)}</summary><div class="milestone-grid">
      ${steps.map(step=>`<div class="milestone ${step.status==='Validé'?'is-past':step.status==='À traiter'?'is-current':''}"><span class="milestone-date">${step.label} · ${fmtDate(step.date,{day:'numeric',month:'short'})}</span><strong>${step.name}</strong><small>${step.status} · ${esc(step.criterion)}</small></div>`).join('')}</div></details>`;
  }).join('');
}

function amoMilestones(){
  const today=parisToday();
  return db.sessions.filter(s=>s.status!=='Annulée').flatMap(s=>{
    const documents=documentRequiredSlots(s);
    const validated=key=>{const list=documents.filter(d=>docCategory(d)===key&&d.status!=='Non applicable');return list.length>0&&list.every(d=>d.status==='Validé'&&docConformity(d)==='ok');};
    const staffingComplete=openCount(s)===0;
    const scoping=db.scoping?.calls?.['F'+s.formationId];
    const checks={
      audit:[validated('AUDIT'),'Audit validé'],
      scoping:[scoping?.status==='done'&&scoping.noteStatus==='validated','Call réalisé et compte rendu validé'],
      program:[validated('PROGRAMME'),'Programme validé'],
      support:[validated('SUPPORT'),'Support validé'],
      goAhead:[staffingComplete&&validated('PROGRAMME'),'Staffing complet et programme validé'],
      finalChecks:[false,'Confirmer les vérifications de la session'],
      questionnaire:[false,'Confirmer l’envoi du questionnaire'],
      photos:[validated('PHOTOS'),'Photos déposées'],
      debrief:[false,'Confirmer le débrief'],
      report:[validated('BILANS'),'Bilan validé'],
    };
    return sessionMilestones(s).map(step=>{
      const [automatic,criterion]=checks[step.phase];
      const manual=['finalChecks','questionnaire','debrief'].includes(step.phase);
      const accepted=db.manualMilestones?.[step.manualKey]??db.manualMilestones?.[step.legacyKey];
      const status=(automatic||(manual&&accepted))?'Validé':step.date<=today?'À traiter':'À venir';
      return {...step,status,criterion,manual};
    });
  }).sort((a,b)=>a.date.localeCompare(b.date));
}

function amoMilestonesPanel(){
  const steps=amoMilestones();
  return modalBox('Jalons AMO','Suivi par session et par critère de validation.', ['À traiter','À venir','Validé'].map(status=>{
    const rows=steps.filter(s=>s.status===status);
    return `<details class="milestone-panel-group" ${status==='À traiter'?'open':''}><summary>${status} · ${rows.length}</summary>
      ${rows.map(step=>`<div class="line-item"><div class="grow"><strong>${esc(step.name)} · ${esc(clientOf(formOf(step.session)).name)}</strong><div class="item-sub">${step.label} · ${fmtDate(step.date)} · ${esc(step.criterion)}</div></div><div class="action-wrap">
      ${step.manual&&step.status!=='À venir'?`<button class="secondary tiny" onclick="toggleManualMilestone('${step.key}')">${step.status==='Validé'?'Annuler la validation':'Valider'}</button>`:''}
      <button class="ghost tiny" onclick="openFormation('${step.session.formationId}')">Voir la formation</button></div></div>`).join('')||'<p class="empty">Aucun jalon dans cette catégorie.</p>'}</details>`;
  }).join(''));
}

function toggleManualMilestone(key){
  const step=amoMilestones().find(x=>x.key===key);
  if(state.role!=='amo'||!step?.manual||step.status==='À venir')return;
  db.manualMilestones||={};
  db.manualMilestones[step.manualKey]=!(db.manualMilestones[step.manualKey]??db.manualMilestones[step.legacyKey]);
  save();
  render();
}



function sessionEditDialog(m){let s=sessionById(m.id),assigned=activeAssignments(s.id);return modalBox('Modifier une session','Date, heures, lieu, modalité et affectations : toute modification substantielle exige une revalidation.',`<div class="form-grid"><label>Date<input class="field" id="new-date" type="date" value="${s.date}"></label><label>Début<input class="field" id="new-start" type="time" value="${s.start}"></label><label>Fin<input class="field" id="new-end" type="time" value="${s.end}"></label><label>Ville / lieu<input class="field" id="new-city" value="${esc(s.city)}"></label><label>Adresse (facultatif)<input class="field" id="new-address" value="${esc(s.address||'')}"></label><label>Modalité<select class="field" id="new-modality">${['Présentiel','Distanciel','Hybride'].map(v=>`<option ${s.modality===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Formateur principal<select class="field" id="new-trainer"><option value="">Ne pas modifier</option>${trainers.map(t=>`<option value="${t.id}" ${assigned.length&&assigned[0].trainerId===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label></div><div class="notif">${assigned.length} affectation(s) existante(s). Après modification, leurs statuts seront « À revalider » si nécessaire. L'AMO doit contrôler la capacité et les conflits.</div><div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="primary" onclick="saveSessionEdit(${s.id})">Enregistrer les modifications (démo)</button></div>`)}

const closureActions=[
  'Informer les formateurs',
  'Informer le client si nécessaire',
  'Vérifier les frais éventuels',
  'Vérifier les invitations Agenda',
  'Confirmer la clôture administrative',
];

function cancelOperationalSession(id){
  const session=sessionById(id);
  if(state.role!=='amo'||!session||['Réalisée','Annulée'].includes(session.status)||!confirm('Annuler cette session dans la démonstration ?'))return;
  applySessionCancellation(session);
  log('Session annulée en démonstration',String(id));
  render();
}

function applySessionCancellation(session){
  const id=session.id;
  session.status='Annulée';
  session.closure={at:new Date().toISOString(),items:closureActions.map(label=>({label,done:false}))};
  for(const proposal of db.proposals){
    if(proposal.sessionId===id&&[...pendingProposalStates,'Liste de remplacement'].includes(proposal.status))proposal.status='Retirée';
  }
  for(const assignment of db.assignments){
    if(assignment.sessionId===id&&['Confirmée','À revalider'].includes(assignment.status))assignment.status='Annulée';
  }
  for(const reminder of db.reminders){
    if(reminder.followUp!=='Annulée'&&db.deliverables.some(doc=>doc.sessionId===id&&doc.id===reminder.deliverableId))reminder.followUp='Annulée';
  }
  for(const doc of db.deliverables){
    if(doc.sessionId!==id||['Validé','Non applicable'].includes(doc.status))continue;
    if(doc.attachment?.kind==='formation'&&db.sessions.some(other=>other.id!==id&&other.formationId===session.formationId&&other.status!=='Annulée'))continue;
    if(doc.status!=='Annulé'){
      doc.previousStatus=doc.status;
      doc.status='Annulé';
    }
  }
}

function cancelOperationalFormation(id){
  if(state.role!=='amo')return;
  const sessions=db.sessions.filter(session=>session.formationId===id&&!['Réalisée','Annulée'].includes(session.status));
  if(!sessions.length||!confirm('Annuler les sessions restantes et ouvrir la checklist de clôture ?'))return;
  for(const session of sessions)applySessionCancellation(session);
  const completed=db.sessions.some(session=>session.formationId===id&&session.status==='Réalisée');
  const scoping=db.scoping?.calls?.['F'+id];
  if(!completed&&scoping&&scoping.status!=='done'){
    scoping.status='cancelled';
    scoping.history.push({at:new Date().toISOString(),text:'Cadrage annulé avec la formation'});
  }
  (db.formationClosures??={})[id]={at:new Date().toISOString(),partial:completed,items:closureActions.map(label=>({label,done:false}))};
  log('Sessions restantes annulées en démonstration',id);
  render();
}

function pendingFormationSessions(id){
  return db.sessions.filter(session=>session.formationId===id&&!['Réalisée','Annulée'].includes(session.status))
    .sort((left,right)=>(left.date+left.start).localeCompare(right.date+right.start));
}

function formationRescheduleDialog(id){
  const first=pendingFormationSessions(id)[0];
  if(state.role!=='amo'||!first)return '';
  return modalBox('Reporter la formation','Les intervalles entre les sessions restantes sont conservés.',`
    <label class="form-label">Nouvelle date de la première session <input class="field" id="formation-new-date" type="date" value="${esc(first.date)}"></label>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="primary" onclick="applyFormationReschedule('${id}')">Enregistrer le report</button></div>`);
}

function applyFormationReschedule(id){
  if(state.role!=='amo')return;
  const sessions=pendingFormationSessions(id),date=$('formation-new-date')?.value;
  if(!sessions.length||!date||date<parisToday())return flash('Renseignez une nouvelle date à venir.');
  const days=window.HubDomain.calendarDaysBetween(sessions[0].date,date);
  if(!Number.isInteger(days)||!days)return flash('Choisissez une date différente.');
  const excludedSessionIds=new Set(sessions.map(session=>session.id));
  const schedule=sessions.map(session=>({session,nextDate:shiftDate(session.date,days)}));
  for(const {session,nextDate} of schedule){
    const conflict=calendarConflict({...session,date:nextDate},null,{excludedSessionIds});
    if(conflict)return flash(conflict);
  }
  const at=new Date().toISOString();
  for(const {session,nextDate} of schedule){
    (session.scheduleHistory??=[]).push({at,date:session.date,start:session.start,end:session.end,deadlines:db.deliverables.filter(doc=>doc.sessionId===session.id).map(doc=>({id:doc.id,dueDate:doc.dueDate,status:doc.status}))});
    session.date=nextDate;
    session.staffingRevision=(session.staffingRevision||0)+1;
    db.assignments.filter(assignment=>assignment.sessionId===session.id&&assignment.status==='Confirmée').forEach(assignment=>assignment.status='À revalider');
    db.proposals.filter(proposal=>proposal.sessionId===session.id&&['Envoyée','Liste de remplacement'].includes(proposal.status)).forEach(proposal=>proposal.status='Retirée');
  }
  for(const {session} of schedule)syncDocumentDeadlines(session,true);
  log('Formation reportée · staffing, feu vert et vérifications à reprendre',id);
  closeModal();
  flash('Formation reportée. Les sessions réalisées et documents validés sont conservés.');
}

function formationCancellationChecklist(formation){
  const closure=db.formationClosures?.[formation.id];
  if(!closure)return '';
  const label=closure.items.every(item=>item.done)?'Clôturée':'Clôture en cours';
  return `<section class="card"><h2 class="section-title">${closure.partial?'Annulation partielle':'Formation annulée'} · ${label}</h2><fieldset><legend>Actions de clôture de la formation</legend>${closure.items.map((item,index)=>`<label class="line-item"><input type="checkbox" ${item.done?'checked':''} onchange="updateFormationClosure('${formation.id}',${index},this.checked)">${esc(item.label)}</label>`).join('')}</fieldset></section>`;
}
function updateFormationClosure(id,index,done){
  const item=db.formationClosures?.[id]?.items[index];
  if(state.role!=='amo'||!item)return;
  item.done=Boolean(done);
  log('Checklist de formation actualisée',id);
  render();
}

function cancellationChecklist(session){
  if(!session.closure)return '';
  const closed=session.closure.items.every(item=>item.done);
  return `<section class="card"><h2 class="section-title">${closed?'Annulée — clôturée':'Annulée — clôture en cours'}</h2><fieldset><legend>Actions de clôture</legend>${session.closure.items.map((item,index)=>`<label class="line-item"><input type="checkbox" ${item.done?'checked':''} onchange="updateSessionClosure(${session.id},${index},this.checked)">${esc(item.label)}</label>`).join('')}</fieldset></section>`;
}
function updateSessionClosure(id,index,done){
  const item=sessionById(id)?.closure?.items[index];
  if(state.role!=='amo'||!item)return;
  item.done=Boolean(done);
  log('Checklist de clôture actualisée',String(id));
  render();
}
