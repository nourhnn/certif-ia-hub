'use strict';
// Transitional classic script; declarations shared until ES module migration.
function criteria(t,s){let exact=t.skills.some(k=>k.toLowerCase()===s.topic.toLowerCase()),related=t.skills.some(k=>k.toLowerCase().includes(s.topic.toLowerCase())||s.topic.toLowerCase().includes(k.toLowerCase()));return [exact?'Expertise exacte':related?'Expertise proche':'Expertise à vérifier',t.city===s.city?'Même ville':'Déplacement à confirmer',t.available==='yes'?'Disponibilité déclarée':t.available==='no'?'Occupé déclaré':'Disponibilité inconnue']}
function staffingPage(){return operationsStaffingPage()}
function createProposal(){
  if(state.role!=='amo')return;
  const session=sessionById(state.selectedSession);
  const trainerIds=[state.candidate,...[...document.querySelectorAll('input[name=proposal-trainer]:checked')].map(el=>Number(el.value))];
  // By default one trainer covers every open session of the formation; unticked sessions stay open for someone else.
  const picked=[...document.querySelectorAll('input[name=proposal-session]:checked')].map(el=>sessionById(Number(el.value))).filter(Boolean);
  const sessions=picked.length?picked:[session];
  if(document.querySelector('input[name=proposal-session]')&&!picked.length)return flash('Choisissez au moins une session.');
  const amount=$('proposal-amount')?.valueAsNumber;
  const modes=[...document.querySelectorAll('input[name=proposal-mode]:checked')].map(el=>el.value);
  if(!Number.isFinite(amount)||amount<=0||!modes.length)return flash('Indiquez un montant et au moins une modalité.');
  for(const target of sessions)for(const trainerId of trainerIds){
    const block=staffingBlock(target,trainerById(trainerId));
    if(block)return flash(fmtDate(target.date,{day:'numeric',month:'short'})+' · '+block);
    if(activeProposal(target.id,trainerId))return flash('Une proposition active existe déjà pour ce formateur le '+fmtDate(target.date,{day:'numeric',month:'short'})+'.');
  }
  let sequence=Math.max(1,...db.proposals.map(p=>Number(p.id.slice(1))).filter(Number.isFinite));
  const batchId=trainerIds.length*sessions.length>1?'batch-'+(sequence+1):null;
  const backupAllowed=Boolean($('proposal-backup')?.checked);
  for(const target of sessions)for(const trainerId of trainerIds){
    const id='P'+(++sequence);
    db.proposals.push({id,sessionId:target.id,trainerId,status:'Brouillon',approved:false,sent:false,amount,modes,batchId,backupAllowed,conditions:`${amount} € / jour · ${modes.join(' ou ')}`,created:parisToday(),expires:null});
    log('Proposition préparée',id+' · session '+target.id);
  }
  state.staffTab='proposals';
  closeModal();
  flash('Brouillon enregistré. Autorisez puis simulez l’envoi depuis les propositions.');
}
function approveProposal(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Brouillon');
  if(!proposal)return;
  const block=staffingBlock(sessionById(proposal.sessionId),trainerById(proposal.trainerId));
  if(block)return flash(block);
  const group=proposal.batchId?db.proposals.filter(p=>p.batchId===proposal.batchId&&p.status==='Brouillon'):[proposal];
  for(const entry of group){
    const blocked=staffingBlock(sessionById(entry.sessionId),trainerById(entry.trainerId));
    if(blocked)return flash(blocked);
  }
  for(const entry of group){
    entry.approved=true;
    entry.status='Autorisée à l’envoi';
    log('Autorisation humaine simulée',entry.id);
  }
  closeModal();
  flash('Envoi autorisé (simulation)');
}
function sendProposal(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Autorisée à l’envoi');
  if(!proposal||!proposal.approved)return;
  const session=sessionById(proposal.sessionId);
  const block=staffingBlock(session,trainerById(proposal.trainerId));
  if(block)return flash(block);
  const now=Date.now();
  const field=$('proposal-deadline-'+id);
  if(field?.validity.badInput)return flash('Saisissez un délai valide.');
  const deadline=window.HubDomain.proposalDeadline(session,now,field?.value?field.valueAsNumber:undefined);
  if(deadline.error)return flash(deadline.error);
  const group=proposal.batchId?db.proposals.filter(p=>p.batchId===proposal.batchId&&p.status==='Autorisée à l’envoi'):[proposal];
  for(const entry of group){
    const blocked=staffingBlock(session,trainerById(entry.trainerId));
    if(!entry.approved||blocked)return flash(blocked||'Autorisation requise.');
  }
  for(const entry of group){
    entry.sentAt=new Date(now).toISOString();
    entry.expiresAt=deadline.expiresAt;
    entry.expires=parisToday(new Date(deadline.expiresAt));
    entry.status='Envoyée';
    entry.sent=true;
    log('Envoi simulé — aucun message réel',entry.id);
  }
  render();
  flash('Envoi simulé enregistré.');
}
function respondProposal(id,status){
  if(state.role!=='formateur'||!['Acceptée','Refusée'].includes(status))return;
  const proposal=db.proposals.find(p=>p.id===id&&p.trainerId===state.trainerId&&p.status==='Envoyée'&&window.HubDomain.wasProposalSent(p));
  if(!proposal||proposalPastDue(proposal))return flash('Cette proposition ne peut plus recevoir de réponse.');
  const session=sessionById(proposal.sessionId);
  const block=status==='Acceptée'?staffingBlock(session,trainerById(proposal.trainerId)):'';
  if(block)return flash(block);
  const now=new Date().toISOString();
  proposal.status=status;
  proposal.responseAt=now;
  if(status==='Refusée'){
    const category=$('refusal-category-'+id)?.value;
    const comment=$('refusal-comment-'+id)?.value.trim().slice(0,1000);
    if(category||comment)proposal.refusal={category,comment};
    log('Réponse formateur : Refusée',id);
    render();
    return flash('Refus enregistré.');
  }
  const assignment=assignAcceptedProposal(proposal,session,now);
  log('Réponse formateur : Acceptée',id);
  log('Affectation confirmée (démo)',assignment.id+' · session '+session.id);
  state.missionTab='upcoming';
  render();
  flash('Acceptation enregistrée. Votre mission est confirmée.');
}

function assignAcceptedProposal(proposal,session,now){
  const next='A'+(Math.max(0,...db.assignments.map(a=>Number(a.id.slice(1))).filter(Number.isFinite))+1);
  const assignment={id:next,sessionId:session.id,trainerId:proposal.trainerId,status:'Confirmée',proposalId:proposal.id,confirmedAt:now};
  db.assignments.push(assignment);
  if(!openCount(session)){
    for(const other of db.proposals){
      if(other!==proposal&&other.sessionId===session.id&&pendingProposalStates.includes(other.status)&&!db.assignments.some(a=>a.proposalId===other.id))other.status=other.backupAllowed&&other.status==='Envoyée'&&!proposalPastDue(other)?'Liste de remplacement':'Retirée';
    }
  }
  return assignment;
}

// Explicit resolution for acceptances stored before Sprint 3.
function confirmAssignment(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Acceptée');
  if(!proposal||db.assignments.some(a=>a.proposalId===id))return;
  const session=sessionById(proposal.sessionId);
  const block=staffingBlock(session,trainerById(proposal.trainerId));
  if(block)return flash(block);
  const assignment=assignAcceptedProposal(proposal,session,new Date().toISOString());
  log('Affectation confirmée (démo)',assignment.id+' · session '+session.id);
  closeModal();
  flash('Affectation confirmée en démonstration.');
}

function joinStaffBackup(id){
  if(state.role!=='formateur')return;
  const proposal=db.proposals.find(p=>p.id===id&&p.trainerId===state.trainerId&&p.status==='Liste de remplacement');
  if(!proposal||proposal.backupJoinedAt||proposalPastDue(proposal))return flash('Cette candidature n’est plus disponible.');
  proposal.backupJoinedAt=new Date().toISOString();
  log('Candidature au remplacement',id);
  render();
  flash('Candidature enregistrée. Votre agenda reste libre.');
}

function activeProposal(sessionId,trainerId){
  return db.proposals.some(p=>p.sessionId===sessionId&&p.trainerId===trainerId&&!['Refusée','Expirée','Retirée','Liste de remplacement'].includes(p.status));
}

function staffingAvailable(t,s){return window.HubExtensions.staffingAvailable.run(staffingAvailableBase,t,s);}
function staffingAvailableBase(t,s){
  if(!t||!s||['Réalisée','Annulée'].includes(s.status)||t.rating.includes('À ne pas staffer'))return false;
  const slots=db.availability.filter(a=>a.trainerId===t.id&&a.date===s.date&&a.status==='Disponible')
    .sort((a,b)=>(a.start||'00:00').localeCompare(b.start||'00:00'));
  let covered=s.start;
  for(const slot of slots){
    if((slot.start||'00:00')>covered)break;
    if((slot.end||'24:00')>covered)covered=slot.end||'24:00';
  }
  return covered>=s.end&&!calendarConflict(s,t.id,{sessionId:s.id,allowAvailable:true});
}

function renewStaffProposal(id){
  if(state.role!=='amo')return;
  const previous=db.proposals.find(p=>p.id===id&&p.status==='Expirée');
  if(!previous)return;
  state.selectedSession=previous.sessionId;
  prepareProposal(previous.trainerId);
}

function replacementRecommendation(session){
  const backups=new Set(db.proposals.filter(p=>p.sessionId===session.id&&p.status==='Liste de remplacement'&&p.backupJoinedAt).map(p=>p.trainerId));
  const withdrawn=new Set(db.assignments.filter(assignment=>assignment.sessionId===session.id&&assignment.status==='Remplacée').map(assignment=>assignment.trainerId));
  return trainers.filter(trainer=>!withdrawn.has(trainer.id)&&!staffingBlock(session,trainer)&&!activeProposal(session.id,trainer.id))
    .sort((left,right)=>Number(backups.has(right.id))-Number(backups.has(left.id))||(compatDetails(right,session).total??-1)-(compatDetails(left,session).total??-1))[0];
}
function prepareReplacement(trainerId,sessionId){
  if(state.role!=='amo')return;
  state.selectedSession=sessionId;
  prepareProposal(trainerId);
}

function prepareProposal(id){
  const s=sessionById(state.selectedSession);
  if(state.role!=='amo')return;
  const block=staffingBlock(s,trainerById(id));
  if(block)return flash(block);
  if(activeProposal(s.id,id))return flash('Une proposition active existe déjà.');
  state.candidate=id;
  openModal('prepare-proposal');
}

/** Every open session of the formation is ticked by default: one trainer usually runs them all. */
function proposalSessionsField(selected,trainer){
  const siblings=db.sessions.filter(x=>x.formationId===selected.formationId&&!['Réalisée','Annulée'].includes(x.status)&&openCount(x)>0)
    .sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
  if(siblings.length<2)return '';
  return `<fieldset class="proposal-sessions"><legend>Sessions proposées</legend>
    <p class="item-sub">Par défaut, le même formateur assure toutes les sessions de la formation. Décochez une session pour la confier à quelqu’un d’autre.</p>
    ${siblings.map(x=>{const block=staffingBlock(x,trainer)||(activeProposal(x.id,trainer.id)?'Proposition déjà active':'');
      return `<label class="proposal-session ${block?'is-blocked':''}"><input type="checkbox" name="proposal-session" value="${x.id}" ${block?'disabled':'checked'}>
      <span><strong>${esc(fmtDate(x.date,{weekday:'short',day:'numeric',month:'short'}))}</strong> · ${esc(x.start+'–'+x.end)}${x.city?' · '+esc(x.city):''}${block?`<small>${esc(block)}</small>`:''}</span></label>`;}).join('')}
  </fieldset>`;
}
function proposalModal(){
  const s=sessionById(state.selectedSession),t=trainerById(state.candidate);
  if(!s||!t)return '';
  return modalBox('Préparer une proposition',esc(clientOf(formOf(s)).name)+' · '+fmtDate(s.date)+' · '+esc(s.start+'–'+s.end),`
    <div class="info"><small>Formateur disponible</small><strong>${trainerName(t)}</strong></div>
    ${proposalSessionsField(s,t)}
    <div class="proposal-fields"><label for="proposal-amount">Montant journalier (€)<input class="field" type="number" id="proposal-amount" min="0.01" step="0.01" inputmode="decimal" value="${t.rate}"></label>
    <fieldset><legend>Modalités possibles</legend><div class="choice-pills">${['Présentiel','Visio'].map((mode,i)=>`<div class="proposal-choice"><input id="proposal-mode-${i}" type="checkbox" name="proposal-mode" value="${mode}" ${s.modality==='Hybride'||(s.modality==='Distanciel'?'Visio':'Présentiel')===mode?'checked':''}><label for="proposal-mode-${i}">${mode}</label></div>`).join('')}</div></fieldset></div>
    <label class="item-sub"><input type="checkbox" id="proposal-backup"> Activer la liste de remplacement</label>
    <details><summary>Ajouter d’autres formateurs</summary>${trainers.filter(candidate=>candidate.id!==t.id&&!staffingBlock(s,candidate)&&!activeProposal(s.id,candidate.id)).map(candidate=>`<label class="item-sub"><input type="checkbox" name="proposal-trainer" value="${candidate.id}"> ${esc(candidate.name)} </label>`).join('')||'<p class="item-sub">Aucun autre formateur disponible.</p>'}</details>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="primary" onclick="createProposal()">Créer le brouillon</button></div>`);
}


function openTrainerPlanning(id){
  state.trainerDetailTab='agenda';
  openTrainer(id);
}

function whatsAppPanel(id){
  const p=db.proposals.find(x=>x.id===id);
  if(state.role!=='amo'||!p||!window.HubDomain.wasProposalSent(p))return '';
  const s=sessionById(p.sessionId);
  const t=trainerById(p?.trainerId);
  if(!s||!t)return '';
  const f=formOf(s);
  const modes=p.modes||[s.modality==='Distanciel'?'Visio':s.modality];
  const location=modes.includes('Présentiel')?s.city||'À confirmer':'Visio';
  const hours=time=>Number(time.slice(0,2))+Number(time.slice(3))/60;
  const duration=hours(s.end)-hours(s.start);
  const format=(sessionDayCount(s)>1?sessionDayCount(s)+' journées de formation':duration>=6?'1 journée entière de formation':`Formation de ${s.start} à ${s.end}`)+(modes.length>1?' · Présentiel ou visio':'');
  const specialization=clientDetails[f.clientId]?.industry||s.topic||f.title;
  const text=`Bonjour ${t.name.split(' ')[0]},

Nous souhaitons te proposer une mission Certif-ia.

Client : ${clientOf(f).name}
Formation : ${f.title}
Date : ${fmtDate(s.date,{day:'numeric',month:'long',year:'numeric'})}
Horaires : ${s.start}–${s.end}
Lieu : ${location}
Format : ${format}
Sujet : ${s.topic||specialization}
${p.conditions?'Conditions : '+p.conditions+'\n':''}
Peux-tu nous confirmer ta disponibilité pour ce créneau ?

Merci,
L’équipe Certif-ia`;
  return modalBox('Suggestion WhatsApp','Message proposé après l’envoi simulé. Le Hub ne transmet aucun message.',`
    <label for="whatsapp-text" class="form-label">Message à copier</label><textarea class="field whatsapp-text" id="whatsapp-text" rows="9">${esc(text)}</textarea>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button><button class="primary" onclick="copyWhatsApp()">Copier le message</button><button class="secondary" onclick="declareWhatsAppSent()">Déclarer un envoi manuel</button></div>`);
}

async function copyWhatsApp(){
  const field=$('whatsapp-text'),proposal=currentWhatsAppProposal();
  if(!proposal||!field)return;
  try{await navigator.clipboard.writeText(field.value);recordWhatsApp(proposal,'copied');flash('Message copié.')}
  catch(e){field.focus();field.select();flash('Message sélectionné. Copiez-le avec le raccourci de votre appareil.')}
}


function currentWhatsAppProposal(){
  if(state.role!=='amo'||state.modal?.kind!=='whatsapp-draft')return;
  return db.proposals.find(p=>p.id===state.modal.id&&window.HubDomain.wasProposalSent(p));
}

function recordWhatsApp(proposal,action){
  (proposal.whatsAppHistory??=[]).push({action,at:new Date().toISOString(),actor:'amo'});
  log(action==='copied'?'Suggestion WhatsApp copiée':'Envoi WhatsApp déclaré manuellement',proposal.id);
}

function declareWhatsAppSent(){
  const proposal=currentWhatsAppProposal();
  if(!proposal||!confirm('Confirmer que vous avez envoyé le message manuellement dans WhatsApp ?'))return;
  recordWhatsApp(proposal,'declared');
  flash('Déclaration enregistrée.');
}

function staffingCandidateCard(t,s,score=compatDetails(t,s),experience=candidateExperience(t,s),nps=trainerNpsValue(t.id),assessment=staffingCandidateAssessment(s,t)){
 const gaps=window.HubDomain.candidateDataGaps({skills:[...(t.skills||[]),...(t.verified||[])],city:t.city,rate:t.rate});
 const preferences=window.trainerAvailabilityPreferences?.(t.id);
 const reasons=new Set([...score.reasons,mobilitySummary(t,s)]);
 const capacity=preferences?.monthlyTarget;
 if(preferences?.modality)reasons.add('Préférence : '+preferences.modality);
 if(experience.similar)reasons.add('A déjà réalisé une mission sur ce sujet');
 const scoreLabel=score.total===null?'Non calculée':score.total+' %';
 if(experience.verified)reasons.add('Expertise vérifiée');
 if(experience.sameClient)reasons.add('Est déjà intervenu chez ce client');
 const standing=`<div class="ops-candidate-standing" data-standing="${esc(assessment.standing)}"><strong>${esc(assessment.label)}</strong><span>${esc(assessment.detail)}</span>${gaps.length?`<span class="ops-candidate-gaps">Données à compléter dans le référentiel : ${esc(gaps.join(', '))}</span>`:''}</div>`;
 const action=assessment.canPrepare?`<button class="primary tiny" onclick="prepareProposal(${t.id})">Préparer une proposition ${mobileIcon('chevron',14)}</button>`:`<button class="secondary tiny" disabled aria-disabled="true" title="${esc(assessment.detail)}">${esc(assessment.standing==='to-verify'?'Confirmer la disponibilité':assessment.label)}</button>`;
 return `<article class="staffing-profile" data-standing="${esc(assessment.standing)}"><header class="staffing-profile-head">${trainerAvatar(t,42)}<div class="grow"><button type="button" class="staffing-profile-name ops-profile-link" onclick="state.trainerDetailTab='overview';openTrainer(${t.id})">${esc(t.name)} ${mobileIcon('chevron',14)}</button><div class="staffing-location">${mobileIcon('pin',13)} ${esc(t.city||'Ville non renseignée')}</div></div><div class="staffing-rate"><strong>${Number.isFinite(t.rate)?esc(money(t.rate)):'Non renseigné'}</strong><span>TTC / jour</span></div>${trainerReviewButtons(t)}</header>${standing}
 <div class="ops-candidate-facts">${trainerRatingBadge(t.rating)}<span class="ops-candidate-nps"><small>NPS indicatif</small><strong>${Number.isFinite(nps)?trainerNps(t.id,nps):'Non renseigné'}</strong></span></div>
 <div class="ops-candidate-availability"><span class="staffing-availability">${mobileIcon('check',14)} ${esc(score.check?.label||'Disponibilité non vérifiée')}</span><button class="ghost tiny" aria-label="Vérifier le planning de ${esc(t.name)}" onclick="openTrainerPlanning(${t.id})">Vérifier le planning</button></div>
 <div class="staffing-criteria">${[...reasons].map(r=>`<span>${esc(r)}</span>`).join('')}</div>
 <div class="ops-candidate-context">${reliabilityBadge(t)} · ${experience.finished} mission(s) terminée(s) recensée(s) · Objectif mensuel : ${capacity??'non renseigné'}<br>Satisfaction : ${trainerSatisfaction(t.id)}</div><footer class="staffing-profile-footer"><button class="staffing-match" onclick="openModal('matching',${t.id})" aria-label="Détail de compatibilité de ${esc(t.name)} : ${scoreLabel}"><span>Compatibilité indicative</span><strong>${scoreLabel}</strong><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/></svg></button>${action}</footer></article>`;
}

function matchingDetailsModal(id){
 const t=trainerById(id),s=sessionById(state.selectedSession);
 if(state.role!=='amo'||!t||!s)return modalBox('Profil indisponible','','');
 const c=compatDetails(t,s);
 const descriptions=[
   'Les expertises et compétences IA documentées sont comparées au sujet de la session.',
   c.check?.label || 'Disponibilité non vérifiée.',
   'La grille conserve le critère de ville. La mobilité déclarée aide à interpréter le résultat.',
   'La note de formation moyenne des missions terminées est ramenée sur 15 points.'
 ];
 return modalBox('Détail de compatibilité',esc(t.name+' · '+clientOf(formOf(s)).name+' · '+fmtDate(s.date)),
 `<div class="match-overview"><div><span>Score global</span><strong>${c.total===null?'Non calculé':c.total+' /100'}</strong></div></div>
 <div class="match-breakdown">${c.parts.map(([name,points,max],i)=>`<section class="match-criterion"><header><h3>${esc(name)}</h3><span>${points===null?'Donnée insuffisante':points+' / '+max+' pts'}</span></header>${points===null?'':progress(Math.round(points/max*100),name)}<p>${esc(descriptions[i])}</p></section>`).join('')}</div>
 <p class="match-method">Le score additionne les quatre critères. Pondération de démonstration : expertise 40 %, disponibilité 30 %, localisation 15 %, satisfaction 15 %. Le total est calculé quand les quatre critères sont renseignés. L’envoi reste soumis à validation AMO.</p><div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button></div>`);
}

