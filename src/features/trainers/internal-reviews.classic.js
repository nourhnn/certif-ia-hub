function isActiveCarton(record){return window.HubDomain.isActiveCarton(record)}

function trainerObservationFormations(id){
 const related=new Set(db.assignments.filter(a=>a.trainerId===id).map(a=>sessionById(a.sessionId)?.formationId));
 return formations.filter(formation=>related.has(formation.id));
}

function trainerObservationPanel(id){
 const trainer=trainers.find(t=>t.id===id);
 if(state.role!=='amo'||!trainer)return '';
 const related=trainerObservationFormations(id);
 return `
   <form class="stack trainer-observation" onsubmit="event.preventDefault();submitInternalReview(${id},this)">
     <header class="observation-toolbar">
       <button class="secondary tiny" type="button" onclick="closeModal()">Annuler</button>
       <h2>Nouvelle observation</h2>
       <button class="primary tiny" type="submit">Enregistrer l’observation</button>
     </header>
     <div class="observation-editor">
     <p class="item-sub">Associée à ${esc(trainer.name)}</p>
     <label>Observation<textarea class="field" name="observation" rows="5" required minlength="10" maxlength="2000"></textarea></label>
     ${related.length?`<label>Formation associée<select class="field" name="formation">
       <option value="">Aucune formation</option>${related.map(f=>`<option value="${esc(f.id)}">${esc(clientOf(f).name+' · '+f.title)}</option>`).join('')}
     </select></label>`:''}
     <button class="secondary tiny" type="button" onclick="insertObservationMention(this.form)">Insérer @</button>
     <label>Pièce jointe facultative
       <input class="field" name="attachment" type="file" accept="${depositFileAccept('file')}" aria-describedby="observation-attachment-hint">
       <small id="observation-attachment-hint">PDF, Word, PowerPoint, Excel, PNG ou JPEG · 12 Mo maximum</small>
     </label>
     <fieldset><legend>Suivi interne facultatif</legend>
       <label>Action de suivi<input class="field" name="followUp" maxlength="160"></label>
       <label>Échéance du suivi<input class="field" name="dueDate" type="date" min="${parisToday()}"></label>
     </fieldset>
     <p class="item-sub">Visible uniquement dans l’espace AMO de cette démonstration.</p>
     </div>
   </form>`;
}

function insertObservationMention(form){
 const text=form.elements.namedItem('observation');
 if(!text)return;
 const start=text.selectionStart;
 const end=text.selectionEnd;
 const marker=start>0&&!/\s/.test(text.value[start-1])?' @':'@';
 if(text.value.length-(end-start)+marker.length>text.maxLength)return;
 text.setRangeText(marker,start,end,'end');
 text.focus();
}

async function submitInternalReview(id,form){
 if(state.role!=='amo'||!trainers.some(t=>t.id===id))return flash('Action interne uniquement');
 const observation=Boolean(form);
 if(observation&&(state.modal?.kind!=='trainer-observation'||state.modal.id!==id))return;
 const submit=form?.querySelector('button[type="submit"]');
 if(submit?.disabled)return;
 const values=observation?new FormData(form):null;
 const file=values?.get('attachment');
 if(file?.name&&!validDepositFile(file,'file'))return flash('Choisissez un fichier autorisé de 12 Mo maximum.');
 const kind=observation?'observation':$('review-kind')?.value;
 const level=observation?null:$('review-level')?.value;
 const memo=observation?String(values.get('observation')||'').trim():$('review-reason')?.value.trim();
 const formationId=String(values?.get('formation')||'');
 const followUp=String(values?.get('followUp')||'').trim();
 const dueDate=String(values?.get('dueDate')||'');
 if(formationId&&!trainerObservationFormations(id).some(f=>f.id===formationId))return flash('Choisissez une formation associée à ce formateur.');
 if(Boolean(followUp)!==Boolean(dueDate)||followUp.length>160||(dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||dueDate<parisToday())))return flash('Renseignez l’action de suivi et son échéance.');
 if(observation&&memo.length>2000)return flash('Limitez l’observation à 2 000 caractères.');
 const result=window.HubDomain.prepareInternalReview(db.internalReviews,
   {trainerId:id,kind,level,reason:memo},
   {id:'IR'+crypto.randomUUID(),createdAt:new Date().toISOString()});
 if(result.error)return flash(result.error);
 const {record,previousYellow}=result;
 let attachment;
 if(file?.name){
   const modal=state.modal;
   const reviews=db.internalReviews;
   const key='observation:'+record.id;
   submit.disabled=true;
   try{
     const bytes=await file.arrayBuffer();
     await documentStorage('readwrite',files=>files.add({bytes,type:file.type},key));
   }catch{
     submit.disabled=false;
     if(state.modal===modal)flash('Le navigateur n’a pas pu enregistrer la pièce jointe.');
     return;
   }
   if(state.role!=='amo'||state.modal!==modal||db.internalReviews!==reviews||!form.isConnected){
     await documentStorage('readwrite',files=>files.delete(key)).catch(()=>{});
     return;
   }
   attachment={key,name:file.name};
 }
 if(previousYellow)previousYellow.mergedInto=record.id;
 db.internalReviews.push({...record,
   ...(formationId?{formationId}:{}),
   ...(attachment?{attachment}:{}),
   ...(followUp?{observationFollowUp:{title:followUp,dueDate}}:{})
 });
 if(kind==='carton')state.freshCard=id;
 if(kind==='bonus')state.freshBonus=record.id;
 log(previousYellow?'Deux cartons jaunes convertis en carton rouge':kind==='bonus'?'Bonus enregistré':kind==='carton'?'Carton enregistré':'Observation interne simulée',record.id);
 if(observation){
   state.trainerDetailTab='internal';
   closeModal();
   $('review-reason-'+record.id)?.focus();
 }else render();
 flash(previousYellow?'Deux cartons jaunes ont été convertis en un carton rouge.':kind==='bonus'?'Bonus enregistré dans la fiche interne.':kind==='carton'?'Carton enregistré.':'Observation enregistrée en démo');
}

function withdrawTrainerCarton(form){
 if(state.role!=='amo'||state.page!=='trainer-detail'||state.trainerDetailTab!=='internal')return;
 const record=db.internalReviews.find(r=>r.id===form.dataset.cartonId&&r.trainerId===state.selectedTrainer&&isActiveCarton(r));
 if(!record)return;
 const reason=new FormData(form).get('reason')?.trim();
 if(!reason||reason.length<10){
   form.querySelector('[role="alert"]').textContent='Saisissez un motif de retrait d’au moins 10 caractères.';
   form.elements.namedItem('reason').focus();
   return;
 }
 record.withdrawal={reason,at:new Date().toISOString(),author:'AMO (démonstration)'};
 log('Carton retiré',record.id);
 render();
 $('review-reason-'+record.id)?.focus();
 flash('Carton retiré. Le motif est conservé dans l’historique.');
}
function internalReviewsCard(t){
 const items=db.internalReviews.filter(r=>r.trainerId===t.id).reverse();
 return `<div class="card internal-reviews">
   <h3 class="section-title">Gestion interne · accès AMO uniquement</h3>
   <p class="section-caption">Observations, bonus, cartons motivés et taux de réponse. Aucune de ces notes n'est communiquée au portail Formateur.</p>
   <button type="button" class="secondary" onclick="openModal('trainer-observation',${t.id})">Nouvelle observation</button>
   <div class="info review-response"><small>Taux de réponse (propositions démo)</small><strong>${esc(responseRate(t))}</strong></div>
   <form class="internal-review-form" onsubmit="event.preventDefault();submitInternalReview(${t.id})">
     <div class="form-grid">
       <label>Nature
         <select class="field" id="review-kind" onchange="$('review-level-field').hidden=this.value!=='carton'">
           <option value="bonus">Bonus</option><option value="carton">Carton avec justificatif</option>
         </select>
       </label>
       <label id="review-level-field" hidden>Type de carton
         <select class="field" id="review-level"><option value="jaune">Jaune</option><option value="rouge">Rouge</option></select>
       </label>
     </div>
     <div class="review-reason-field">
       <label class="form-label" for="review-reason">Justificatif / contexte</label>
       <textarea class="field" id="review-reason" rows="4" aria-describedby="review-reason-hint" placeholder="Décrivez les faits et le contexte de la mission."></textarea>
       <small id="review-reason-hint">10 caractères minimum</small>
     </div>
     <div class="review-form-actions"><button class="primary" type="submit">Enregistrer</button></div>
   </form>
   <div class="stack review-history">${items.map(internalReviewEntry).join('')||'<p class="item-sub">Aucune observation enregistrée dans cette démo.</p>'}</div>
   <p class="footnote">La validation métier, les recours et l’accès serveur sécurisé restent à définir. Les faits non vérifiés ne modifient pas la fiabilité.</p>
 </div>`;
}

async function downloadObservationAttachment(id){
 if(state.role!=='amo'||state.page!=='trainer-detail')return;
 const trainerId=state.selectedTrainer;
 const record=db.internalReviews.find(item=>item.id===id&&item.kind==='observation'&&item.trainerId===trainerId);
 const attachment=record?.attachment;
 if(!attachment||attachment.key!=='observation:'+record.id)return;
 const canDownload=()=>state.role==='amo'&&state.page==='trainer-detail'&&state.selectedTrainer===trainerId&&db.internalReviews.includes(record);
 try{
   const stored=await documentStorage('readonly',files=>files.get(attachment.key));
   if(!canDownload())return;
   if(!stored?.bytes)return flash('Pièce jointe indisponible dans ce navigateur.');
   downloadBlob(new Blob([stored.bytes],{type:stored.type}),attachment.name);
 }catch{
   if(canDownload())flash('Impossible de lire la pièce jointe.');
 }
}

function completeObservationFollowUp(id){
 if(state.role!=='amo'||state.page!=='trainer-detail')return;
 const record=db.internalReviews.find(item=>item.id===id&&item.kind==='observation'&&item.trainerId===state.selectedTrainer);
 const followUp=record?.observationFollowUp;
 if(!followUp||followUp.completedAt)return;
 followUp.completedAt=new Date().toISOString();
 log('Suivi d’observation terminé',id);
 render();
 $('review-reason-'+id)?.focus();
}

function internalReviewEntry(record){
 const formation=record.kind==='observation'&&formations.find(item=>item.id===record.formationId);
 const followUp=record.kind==='observation'&&record.observationFollowUp;
 const attachment=record.kind==='observation'&&record.attachment;
 const bonus=record.kind==='bonus';
 const carton=record.kind==='carton';
 const level=carton&&['jaune','rouge'].includes(record.level)?record.level:'';
 const active=isActiveCarton(record);
 const style=bonus?'bonus-review':active&&level?'carton-review '+level:'';
 const title=bonus?'Bonus':carton?'Carton '+esc(record.level):'Observation';
 const icon=bonus?mobileIcon('bonus',16):level?`<span class="trainer-warning ${level}" aria-hidden="true"></span>`:'';
 const previous=db.internalReviews.find(r=>r.id===record.escalatedFrom&&r.trainerId===record.trainerId);
 const status=record.withdrawal?'Retiré':record.mergedInto?'Converti en carton rouge':bonus?'Reconnaissance interne':record.verified?'Vérifié':'Non vérifié — aucune pénalité';
 return `<div class="info ${style} ${state.freshBonus===record.id?'bonus-reveal':''}">
   <strong>${icon} ${title} · ${esc(record.createdAt.slice(0,10))}</strong>
   <p class="review-reason" id="review-reason-${esc(record.id)}" tabindex="-1">${esc(record.reason)}</p>
   <small>${esc(record.author)} · ${status}</small>
   ${previous?`<details class="ops-incident"><summary>Conversion de deux cartons jaunes</summary><p>Justificatif du premier carton jaune</p><p class="review-reason">${esc(previous.reason)}</p></details>`:''}
   ${attachment?`<button class="secondary tiny" data-observation-id="${esc(record.id)}" onclick="downloadObservationAttachment(this.dataset.observationId)">Télécharger · ${esc(attachment.name)}</button>`:''}
   ${formation?`<p class="item-sub">Formation · ${esc(formation.title)}</p>`:''}
   ${followUp?`<p class="review-reason">Suivi · ${esc(followUp.title)} · ${fmtDate(followUp.dueDate)}</p>
     ${followUp.completedAt?'<small>Suivi terminé</small>':`<button class="secondary tiny" data-observation-id="${esc(record.id)}" onclick="completeObservationFollowUp(this.dataset.observationId)">Terminer le suivi</button>`}`:''}
   ${incidentFollowUp(record)}
   ${record.withdrawal?`<div class="carton-withdrawal"><strong>Motif du retrait</strong><p class="review-reason">${esc(record.withdrawal.reason)}</p><small>${fmtDate(record.withdrawal.at.slice(0,10))} · ${esc(record.withdrawal.author)}</small></div>`:''}
   ${active?`<details class="ops-incident carton-withdrawal"><summary>Retirer le carton</summary>
     <form onsubmit="event.preventDefault();withdrawTrainerCarton(this)" data-carton-id="${esc(record.id)}">
       <label class="form-label" for="withdraw-${esc(record.id)}">Motif du retrait</label>
       <textarea class="field" id="withdraw-${esc(record.id)}" name="reason" rows="3" required maxlength="1000" placeholder="10 caractères minimum"></textarea>
       <p role="alert"></p>
       <button class="secondary tiny" type="submit">Confirmer le retrait</button>
     </form></details>`:''}
 </div>`;
}

function latestTrainerReview(trainerId,kind){
  const matches=review=>review.trainerId===trainerId&&review.kind===kind;
 if(kind!=='carton')return db.internalReviews.findLast(matches);
 const active=review=>matches(review)&&isActiveCarton(review);
 return db.internalReviews.findLast(review=>active(review)&&review.level==='rouge')||db.internalReviews.findLast(active);
}

function trainerCardLevel(t){
  return latestTrainerReview(t?.id,'carton')?.level;
}

function trainerReviewButtons(t){
  if(state.role!=='amo')return '';
  const carton=trainerCardLevel(t);
  const bonusCount=db.internalReviews.filter(review=>review.trainerId===t.id&&review.kind==='bonus').length;
  if(!carton&&!bonusCount)return '';
  const button=(kind,label,icon)=>`<button type="button" class="secondary tiny trainer-review-button ${kind}" aria-label="${label} : voir le justificatif" title="${label} : voir le justificatif" onclick="openTrainerReview(${t.id},'${kind}')">${icon}</button>`;
  return `<span class="trainer-review-buttons">${['jaune','rouge'].includes(carton)?button('carton','Carton '+carton,`<span class="trainer-warning ${carton}" aria-hidden="true"></span>`):''}${bonusCount?button('bonus','Bonus',mobileIcon('bonus',16)+`<span aria-hidden="true">${bonusCount}</span>`):''}</span>`;
}

function openTrainerReview(trainerId,kind){
  if(state.role!=='amo')return;
  const record=latestTrainerReview(trainerId,kind);
  if(!record)return;
  state.trainerDetailTab='internal';
  if(state.page==='trainer-detail'&&state.selectedTrainer===trainerId)render();
  else openTrainer(trainerId);
  const reason=$('review-reason-'+record.id);
  reason?.focus({preventScroll:true});
  reason?.scrollIntoView({block:'center'});
}

function trainerOptionLabel(t){const level=state.role==='amo'?trainerCardLevel(t):null;return t.name+(level?' · Carton '+level:'')}

function trainerCardClass(t){
  if(state.role!=='amo')return '';
  const level=trainerCardLevel(t);
  return ['jaune','rouge'].includes(level)?`warning-${level}${state.freshCard===t.id?' warning-new':''}`:'';
}

function trainerName(t){
  const level=state.role==='amo'?trainerCardLevel(t):null;
  return esc(t?.name||'')+(['jaune','rouge'].includes(level)?` <span class="trainer-warning ${level}" role="img" aria-label="Carton ${level}" title="Carton ${level}"></span>`:'');
}
