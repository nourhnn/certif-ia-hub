'use strict';
// Transitional classic script; declarations shared until ES module migration.
function criteria(t,s){let exact=t.skills.some(k=>k.toLowerCase()===s.topic.toLowerCase()),related=t.skills.some(k=>k.toLowerCase().includes(s.topic.toLowerCase())||s.topic.toLowerCase().includes(k.toLowerCase()));return [exact?'Expertise exacte':related?'Expertise proche':'Expertise à vérifier',t.city===s.city?'Même ville':'Déplacement à confirmer',t.available==='yes'?'Disponibilité déclarée':t.available==='no'?'Occupé déclaré':'Disponibilité inconnue']}
function staffingPage(){return operationsStaffingPage()}
function createProposal(){if(state.role!=='amo')return;let s=sessionById(state.selectedSession),t=trainerById(state.candidate);const block=staffingBlock(s,t);if(block)return flash(block);let existing=db.proposals.find(p=>p.sessionId===s.id&&p.trainerId===t.id&&!['Refusée','Expirée','Retirée'].includes(p.status));if(existing)return flash('Une proposition active existe déjà pour ce formateur');const amount=$('proposal-amount')?.valueAsNumber;const modes=[...document.querySelectorAll('input[name=proposal-mode]:checked')].map(el=>el.value);if(!Number.isFinite(amount)||amount<=0||!modes.length)return flash('Indiquez un montant et au moins une modalité.');let id='P'+(Math.max(1,...db.proposals.map(p=>Number(p.id.slice(1))))+1);db.proposals.push({id,sessionId:s.id,trainerId:t.id,status:'Brouillon',approved:false,sent:false,amount,modes,conditions:`${amount} € / jour · ${modes.join(' ou ')}`,created:parisToday(),expires:null});log('Proposition préparée',`${id} · session ${s.id}`);state.staffTab='proposals';openModal('whatsapp-draft',id)}
function approveProposal(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Brouillon');
  if(!proposal)return;
  const block=staffingBlock(sessionById(proposal.sessionId),trainerById(proposal.trainerId));
  if(block)return flash(block);
  proposal.approved=true;
  proposal.status='Autorisée à l’envoi';
  log('Autorisation humaine simulée',id);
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
  const deadline=shiftDate(parisToday(),2);
  proposal.expires=session.date>=parisToday()&&session.date<deadline?session.date:deadline;
  proposal.status='Envoyée';
  proposal.sent=true;
  log('Envoi simulé — aucun message réel',id);
  render();
  flash('Envoi simulé enregistré.');
}
function respondProposal(id,status){
  if(state.role!=='formateur'||!['Acceptée','Refusée'].includes(status))return;
  const proposal=db.proposals.find(p=>p.id===id&&p.trainerId===state.trainerId&&p.status==='Envoyée');
  if(!proposal||proposalPastDue(proposal))return flash('Cette proposition ne peut plus recevoir de réponse.');
  if(status==='Acceptée'){
    const block=staffingBlock(sessionById(proposal.sessionId),trainerById(proposal.trainerId));
    if(block)return flash(block);
  }
  proposal.status=status;
  log('Réponse formateur : '+status,id);
  render();
  flash(status==='Acceptée'?'Réponse enregistrée · confirmation AMO attendue.':'Refus enregistré.');
}
function confirmAssignment(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Acceptée');
  if(!proposal)return;
  const session=sessionById(proposal.sessionId);
  const block=staffingBlock(session,trainerById(proposal.trainerId));
  if(block)return flash(block);
  const next='A'+(Math.max(0,...db.assignments.map(a=>Number(a.id.slice(1))).filter(Number.isFinite))+1);
  db.assignments.push({id:next,sessionId:session.id,trainerId:proposal.trainerId,status:'Confirmée',proposalId:id});
  // Close competing proposals when the last position is filled.
  if(!openCount(session)){
    for(const other of db.proposals){
      if(other!==proposal&&other.sessionId===session.id&&pendingProposalStates.includes(other.status)&&!db.assignments.some(a=>a.proposalId===other.id))other.status='Retirée';
    }
  }
  log('Affectation confirmée (démo)',next+' · session '+session.id);
  closeModal();
  flash('Affectation confirmée en démonstration.');
}

function activeProposal(sessionId,trainerId){
  return db.proposals.some(p=>p.sessionId===sessionId&&p.trainerId===trainerId&&!['Refusée','Expirée','Retirée'].includes(p.status));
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

function prepareProposal(id){
  const s=sessionById(state.selectedSession);
  if(state.role!=='amo')return;
  const block=staffingBlock(s,trainerById(id));
  if(block)return flash(block);
  if(activeProposal(s.id,id))return flash('Une proposition active existe déjà.');
  state.candidate=id;
  openModal('prepare-proposal');
}

function proposalModal(){
  const s=sessionById(state.selectedSession),t=trainerById(state.candidate);
  if(!s||!t)return '';
  return modalBox('Préparer une proposition',esc(clientOf(formOf(s)).name)+' · '+fmtDate(s.date)+' · '+esc(s.start+'–'+s.end),`
    <div class="info"><small>Formateur disponible</small><strong>${trainerName(t)}</strong></div>
    <div class="proposal-fields"><label for="proposal-amount">Montant journalier (€)<input class="field" type="number" id="proposal-amount" min="0.01" step="0.01" inputmode="decimal" value="${t.rate}"></label>
    <fieldset><legend>Modalités possibles</legend><div class="choice-pills">${['Présentiel','Visio'].map((mode,i)=>`<div class="proposal-choice"><input id="proposal-mode-${i}" type="checkbox" name="proposal-mode" value="${mode}" ${s.modality==='Hybride'||(s.modality==='Distanciel'?'Visio':'Présentiel')===mode?'checked':''}><label for="proposal-mode-${i}">${mode}</label></div>`).join('')}</div></fieldset></div>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="primary" onclick="createProposal()">Créer le brouillon</button></div>`);
}


function openTrainerPlanning(id){
  state.trainerDetailTab='agenda';
  openTrainer(id);
}

function whatsAppPanel(id){
  const p=db.proposals.find(x=>x.id===id);
  const s=sessionById(p?.sessionId);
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

Nous souhaitons te proposer une mission Certif-IA.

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
L’équipe Certif-IA`;
  return modalBox('Brouillon WhatsApp','Brouillon fictif à relire et à copier. Aucun envoi depuis le Hub.',`
    <label for="whatsapp-text" class="form-label">Message à copier</label><textarea class="field whatsapp-text" id="whatsapp-text" rows="9">${esc(text)}</textarea>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button><button class="primary" onclick="copyWhatsApp()">Copier le message</button></div>`);
}

async function copyWhatsApp(){
  const field=$('whatsapp-text');
  try{await navigator.clipboard.writeText(field.value);flash('Message copié.')}
  catch(e){field.focus();field.select();flash('Message sélectionné. Copiez-le avec le raccourci de votre appareil.')}
}


function staffingCandidateCard(t,s,score=compatDetails(t,s),experience=candidateExperience(t,s),nps=trainerNpsValue(t.id)){
 const preferences=window.trainerAvailabilityPreferences?.(t.id);
 const reasons=new Set([...score.reasons,mobilitySummary(t,s)]);
 const capacity=preferences?.monthlyTarget;
 if(preferences?.modality)reasons.add('Préférence : '+preferences.modality);
 if(experience.similar)reasons.add('A déjà réalisé une mission sur ce sujet');
 const scoreLabel=score.total===null?'Non calculée':score.total+' %';
 if(experience.verified)reasons.add('Expertise vérifiée');
 if(experience.sameClient)reasons.add('Est déjà intervenu chez ce client');
 return `<article class="staffing-profile"><header class="staffing-profile-head">${trainerAvatar(t,42)}<div class="grow"><button type="button" class="staffing-profile-name ops-profile-link" onclick="state.trainerDetailTab='overview';openTrainer(${t.id})">${esc(t.name)} ${mobileIcon('chevron',14)}</button><div class="staffing-location">${mobileIcon('pin',13)} ${esc(t.city)}</div></div><div class="staffing-rate"><strong>${Number.isFinite(t.rate)?esc(money(t.rate)):'Non renseigné'}</strong><span>TTC / jour</span></div>${trainerReviewButtons(t)}</header>
 <div class="ops-candidate-facts">${trainerRatingBadge(t.rating)}<span class="ops-candidate-nps"><small>NPS indicatif</small><strong>${Number.isFinite(nps)?trainerNps(t.id,nps):'Non renseigné'}</strong></span></div>
 <div class="ops-candidate-availability"><span class="staffing-availability">${mobileIcon('check',14)} ${esc(score.check?.label||'Disponibilité non vérifiée')}</span><button class="ghost tiny" aria-label="Vérifier le planning de ${esc(t.name)}" onclick="openTrainerPlanning(${t.id})">Vérifier le planning</button></div>
 <div class="staffing-criteria">${[...reasons].map(r=>`<span>${esc(r)}</span>`).join('')}</div>
 <div class="ops-candidate-context">${reliabilityBadge(t)} · ${experience.finished} mission(s) terminée(s) recensée(s) · Objectif mensuel : ${capacity??'non renseigné'}<br>Satisfaction : ${trainerSatisfaction(t.id)}</div><footer class="staffing-profile-footer"><button class="staffing-match" onclick="openModal('matching',${t.id})" aria-label="Détail de compatibilité de ${esc(t.name)} : ${scoreLabel}"><span>Compatibilité indicative</span><strong>${scoreLabel}</strong><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/></svg></button><button class="primary tiny" onclick="prepareProposal(${t.id})">Préparer une proposition ${mobileIcon('chevron',14)}</button></footer></article>`;
}

function matchingDetailsModal(id){
 const t=trainerById(id),s=sessionById(state.selectedSession);
 if(state.role!=='amo'||!t||!s)return modalBox('Profil indisponible','','');
 const c=compatDetails(t,s);
 const descriptions=[
   'Les expertises et compétences IA documentées sont comparées au sujet de la session.',
   c.check?.label || 'Disponibilité non vérifiée.',
   'La grille conserve le critère de ville. La mobilité déclarée aide à interpréter le résultat.',
   'Le barème utilise les missions réalisées recensées dans l’historique local.'
 ];
 return modalBox('Détail de compatibilité',esc(t.name+' · '+clientOf(formOf(s)).name+' · '+fmtDate(s.date)),
 `<div class="match-overview"><div><span>Score global</span><strong>${c.total===null?'Non calculé':c.total+' /100'}</strong></div></div>
 <div class="match-breakdown">${c.parts.map(([name,points,max],i)=>`<section class="match-criterion"><header><h3>${esc(name)}</h3><span>${points===null?'Donnée insuffisante':points+' / '+max+' pts'}</span></header>${points===null?'':progress(Math.round(points/max*100),name)}<p>${esc(descriptions[i])}</p></section>`).join('')}</div>
 <p class="match-method">Le score additionne les quatre critères. Pondération de démonstration : expertise 40 %, disponibilité 30 %, localisation 20 %, expérience 10 %. Il aide à comparer les profils ; la confirmation du formateur reste nécessaire.</p><div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button></div>`);
}

