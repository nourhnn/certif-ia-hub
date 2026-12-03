function isActiveCarton(record){return window.HubDomain.isActiveCarton(record)}

function submitInternalReview(id){
 if(state.role!=='amo')return flash('Action interne uniquement');
 const kind=$('review-kind')?.value,level=$('review-level')?.value,memo=$('review-reason')?.value.trim();
 const result=window.HubDomain.prepareInternalReview(db.internalReviews,
   {trainerId:id,kind,level,reason:memo},
   {id:'IR'+crypto.randomUUID(),createdAt:new Date().toISOString()});
 if(result.error)return flash(result.error);
 const {record,previousYellow}=result;
 if(previousYellow)previousYellow.mergedInto=record.id;
 db.internalReviews.push(record);
 if(kind==='carton')state.freshCard=id;
 if(kind==='bonus')state.freshBonus=record.id;
 log(previousYellow?'Deux cartons jaunes convertis en carton rouge':kind==='bonus'?'Bonus enregistré':kind==='carton'?'Carton enregistré':'Observation interne simulée',record.id);
 render();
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
   <div class="info review-response"><small>Taux de réponse (propositions démo)</small><strong>${esc(responseRate(t))}</strong></div>
   <form class="internal-review-form" onsubmit="event.preventDefault();submitInternalReview(${t.id})">
     <div class="form-grid">
       <label>Nature
         <select class="field" id="review-kind" onchange="$('review-level-field').hidden=this.value!=='carton'">
           <option value="observation">Observation AMO</option><option value="carton">Carton avec justificatif</option><option value="bonus">Bonus</option>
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

function internalReviewEntry(record){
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
