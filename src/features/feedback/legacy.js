'use strict';
// Transitional classic script; declarations shared until ES module migration.
function trainerFeedbackRows(session){
  if(state.role!=='formateur'||!trainerSessionAccess(session.id))return '';
  return trainerFeedbackDays(session).map(day=>{
    const feedback=feedbackRecord(session.id,day,state.trainerId);
    return `<div class="doc-row"><span class="doc-icon">${mobileIcon('docs',16)}</span>
      <div class="grow"><strong>Retour formateur J${day}</strong>
      <div class="item-sub">${fmtDate(shiftDate(session.date,day))} · ${feedback?.sentAt?feedbackReviewLabel(feedback):feedback?'Brouillon':'À compléter'}</div></div>
      <button class="secondary tiny" onclick="openModal('trainer-feedback','${session.id}:${day}:${state.trainerId}')">${feedback?.sentAt?'Consulter':feedback?'Reprendre':'Rédiger'}</button>
    </div>`;
  }).join('');
}

function amoTrainerFeedback(formationId){
  if(state.role!=='amo')return '';
  const entries=(db.trainerFeedback||[]).filter(item=>item.sentAt&&(!formationId||sessionById(item.sessionId)?.formationId===formationId))
    .sort((a,b)=>b.sentAt.localeCompare(a.sentAt));
  const sessions=db.sessions.filter(session=>!formationId||session.formationId===formationId);
  return `<section class="card trainer-feedback-list">${cardTitle('Retours formateurs','Débriefs J1 et J2 transmis par les formateurs')}
    <details><summary>Validation des prochains retours</summary>${sessions.filter(session=>session.status!=='Annulée').map(session=>`<label class="line-item"><input type="checkbox" ${session.feedbackReviewRequired?'checked':''} onchange="configureFeedbackReview(${session.id},this.checked)"> Exiger une validation · ${fmtDate(session.date)} · ${esc(formOf(session)?.title)}</label>`).join('')}</details>
    ${entries.map(item=>{
      const session=sessionById(item.sessionId);
      const formation=session&&formOf(session);
      return `<div class="doc-row"><div class="grow"><strong>Retour formateur J${item.day}</strong>
        <div class="item-sub">${formation?esc(clientOf(formation).name)+' · ':''}${esc(trainerById(item.trainerId)?.name||'Formateur')} · ${session?fmtDate(shiftDate(session.date,item.day-1)):''}</div></div>
        ${badge(feedbackReviewLabel(item))}<button class="secondary tiny" onclick="openModal('trainer-feedback','${item.sessionId}:${item.day}:${item.trainerId}')">Lire</button></div>`;
    }).join('')||'<p class="empty">Aucun retour transmis.</p>'}</section>`;
}

function configureFeedbackReview(sessionId,required){
  const session=sessionById(sessionId);
  if(state.role!=='amo'||!session||session.status==='Annulée')return;
  session.feedbackReviewRequired=Boolean(required);
  log('Validation des prochains retours configurée',String(sessionId));
  render();
}
function feedbackReviewLabel(feedback){
  return ({submitted:'À valider',validated:'Validé',correction:'À corriger'})[feedback.reviewStatus]||'Reçu';
}
function reviewTrainerFeedback(action){
  if(state.role!=='amo'||state.modal?.kind!=='trainer-feedback'||!['validated','correction'].includes(action))return;
  const feedback=trainerFeedbackContext(state.modal.id)?.feedback;
  if(!feedback)return;
  if(action==='correction'&&feedback.reviewStatus==='validated'&&!confirm('Autoriser une nouvelle version de ce retour ?'))return;
  if(action==='validated'&&feedback.reviewStatus!=='submitted')return;
  const comment=$('feedback-review-comment')?.value.trim().slice(0,2000)||'';
  feedback.reviewStatus=action;
  (feedback.reviewHistory??=[]).push({action,comment,actor:'amo',at:new Date().toISOString()});
  log('Décision sur le retour formateur',String(feedback.sessionId));
  render();
}

function trainerFeedbackContext(id){
  const [sessionId,day,trainerId]=String(id).split(':').map(Number);
  const session=sessionById(sessionId);
  const feedback=feedbackRecord(sessionId,day,trainerId);
  const trainer=state.role==='formateur'&&trainerId===state.trainerId&&trainerSessionAccess(sessionId);
  if(state.role==='amo'&&feedback?.sentAt)return {sessionId,day,trainerId,feedback};
  if(!trainer||!trainerFeedbackDays(session).includes(day))return null;
  return {sessionId,day,trainerId,feedback};
}

const feedbackMinLength=100;

function feedbackTopics(day){
  return [
    'Déroulé et participation',
    'Ce qui a bien fonctionné',
    'Difficultés et points de vigilance',
    day===1?'Ajustements proposés pour J2':'Points à reprendre dans le bilan de formation'
  ];
}

function feedbackSummaryLines(text){
  return text.split(/\r?\n/).map(line=>{
    const trimmed=line.trim();
    const markdownHeading=/^#{1,6} +/.test(trimmed);
    const clean=trimmed.replace(/^#{1,6} +/,'').replace(/\*\*([^*]+)\*\*/g,'$1').replace(/__([^_]+)__/g,'$1');
    const bullet=/^(?:[-*+•] +|\d+[.)] +)/.test(clean);
    const heading=clean.replace(/^\d+[.)] +/,'').replace(/ *:$/,'');
    if(/^synthèse(?: interne| du retour formateur)?$/i.test(heading)&&markdownHeading)return {text:''};
    if(markdownHeading||[...feedbackTopics(1),...feedbackTopics(2)].some(topic=>topic.toLowerCase()===heading.toLowerCase())){
      return {heading:true,text:heading};
    }
    return {bullet,text:clean.replace(/^(?:[-*+•] +|\d+[.)] +)/,'')};
  });
}

function renderFeedbackSummary(text){
  const lines=feedbackSummaryLines(text);
  const html=[];
  let list=[];
  const flush=()=>{
    if(list.length)html.push('<ul>'+list.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul>');
    list=[];
  };
  for(const line of lines){
    if(line.bullet&&line.text){list.push(line.text);continue;}
    flush();
    if(line.text)html.push(line.heading?'<h3>'+esc(line.text)+'</h3>':'<p>'+esc(line.text)+'</p>');
  }
  flush();
  return html.join('');
}

function updateFeedbackCount(form){
  const source=form.elements.source.value.trim();
  if(form.dataset.summarySource&&form.dataset.summarySource!==source){
    form.elements.summary.value='';
    form.querySelector('[data-feedback-result]').hidden=true;
    form.dataset.summarySource='';
    form.querySelector('[data-feedback-status]').textContent='Le retour a changé. Générez une nouvelle synthèse.';
  }
  const length=source.length;
  const enough=length>=feedbackMinLength;
  form.querySelector('[data-feedback-count]').textContent=
    enough?`${length} caractères`:`${length} / ${feedbackMinLength} caractères minimum`;
  const generate=form.querySelector('[data-feedback-generate]');
  if(generate)generate.disabled=!enough||form.dataset.generating==='true'||form.dataset.editing==='true';
  const edit=form.querySelector('[data-feedback-edit]');
  if(edit)edit.disabled=form.dataset.generating==='true';
  form.querySelector('[value="send"]').disabled=form.dataset.saving==='true'||!(enough||form.elements.attachment?.files?.length);
}

function updateFeedbackPreview(field){
  field.form.querySelector('[data-feedback-preview]').innerHTML=renderFeedbackSummary(field.value);
  field.form.querySelector('[data-feedback-result]').hidden=!field.value.trim();
}

function syncFeedbackSummary(preview){
  preview.closest('form').elements.summary.value=Array.from(preview.querySelectorAll('h3, p, li'),block=>{
    const text=block.innerText.trim();
    if(!text)return '';
    if(block.tagName==='H3')return '### '+text.replace(/\s+/g,' ');
    return block.tagName==='LI'?text.split(/\n+/).filter(Boolean).map(line=>'• '+line).join('\n'):text;
  }).filter(Boolean).join('\n');
}

function toggleFeedbackEditing(button){
  const form=button.form;
  const preview=form.querySelector('[data-feedback-preview]');
  const editing=button.getAttribute('aria-pressed')!=='true';
  button.setAttribute('aria-pressed',String(editing));
  button.setAttribute('aria-label',editing?'Terminer la modification':'Modifier la synthèse');
  button.title=editing?'Terminer la modification':'Modifier la synthèse';
  button.querySelector('[data-edit-pencil]').hidden=editing;
  button.querySelector('[data-edit-done]').hidden=!editing;
  preview.classList.toggle('is-editing',editing);
  form.dataset.editing=String(editing);
  if(form.elements.source)updateFeedbackCount(form);
  if(!editing){
    syncFeedbackSummary(preview);
    updateFeedbackPreview(form.elements.summary);
    if(!form.elements.summary.value.trim())form.querySelector('[data-feedback-generate]')?.focus();
    return;
  }
  preview.querySelectorAll('p, li').forEach(block=>block.setAttribute('contenteditable','plaintext-only'));
  preview.querySelector('li, p')?.focus();
}

function insertFeedbackBullet(event){
  const enter=event.type==='keydown'?event.key==='Enter'&&!event.shiftKey:event.inputType==='insertParagraph';
  if(!enter||event.isComposing)return;
  const bullet=event.target.closest('li[contenteditable="plaintext-only"]');
  if(!bullet)return;
  event.preventDefault();
  const next=document.createElement('li');
  next.setAttribute('contenteditable','plaintext-only');
  const selection=window.getSelection();
  if(selection?.rangeCount){
    const range=selection.getRangeAt(0);
    if(bullet.contains(range.startContainer)&&bullet.contains(range.endContainer)){
      range.deleteContents();
      const tail=range.cloneRange();
      tail.setEnd(bullet,bullet.childNodes.length);
      next.textContent=tail.toString();
      tail.deleteContents();
    }
  }
  bullet.after(next);
  next.focus();
  selection?.collapse(next,0);
  syncFeedbackSummary(event.currentTarget);
}

function feedbackEditor(summary){
  return `<section class="trainer-feedback-result" data-feedback-result ${summary?'':'hidden'}>
    <div class="trainer-feedback-result-header">
      <h2>Synthèse</h2>
      <button type="button" class="ghost tiny trainer-feedback-edit" aria-label="Modifier la synthèse"
        data-feedback-edit aria-pressed="false" title="Modifier la synthèse" onclick="toggleFeedbackEditing(this)">
        <span data-edit-pencil aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20H4v-4L16 4l4 4-8 8-4 4M14 6l4 4"/></svg></span>
        <span data-edit-done hidden>Terminer</span>
      </button>
    </div>
    <div class="trainer-feedback-text" data-feedback-preview oninput="syncFeedbackSummary(this)"
      onkeydown="insertFeedbackBullet(event)" onbeforeinput="insertFeedbackBullet(event)">${renderFeedbackSummary(summary)}</div>
    <input type="hidden" name="summary" value="${esc(summary)}">
  </section>`;
}

async function copyTrainerFeedback(){
  const context=trainerFeedbackContext(state.modal?.id);
  if(!context?.feedback?.sentAt)return;
  const source=context.feedback.source;
  const summary=$('[data-feedback-preview]')?.closest('form')?.elements.summary.value??context.feedback.summary;
  const text=summary?feedbackSummaryLines(summary).map(line=>line.bullet&&line.text?'• '+line.text:line.text).join('\n').trim():source;
  try{
    await navigator.clipboard.writeText(text);
    flash('Retour copié.');
  }catch{
    flash('Copie indisponible dans ce navigateur.');
  }
}

function trainerFeedbackModal(id){
  const context=trainerFeedbackContext(id);
  if(!context)return modalBox('Retour formateur','Retour inaccessible.', '');
  const {day,feedback}=context;
  const title='Retour formateur J'+day;
  if(feedback?.sentAt&&(feedback.reviewStatus!=='correction'||state.role==='amo')){
    const canEdit=state.role==='formateur'&&!feedback.reviewStatus&&!!feedback.summary;
    const copy=`<button type="button" class="ghost tiny trainer-feedback-edit" aria-label="Copier le texte" title="Copier le texte" onclick="copyTrainerFeedback()">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
      </svg></button>`;
    const actions=`<div class="modal-actions">${copy}${state.role==='amo'?'<button class="secondary" onclick="openFolder(\''+(sessionById(context.sessionId)?.formationId||'')+'\')">Ouvrir le dossier</button>':''}</div>`;
    const content=canEdit?`<form class="trainer-feedback-form" onsubmit="submitTrainerFeedback(event)">
      ${feedbackEditor(feedback.summary)}
      <div class="modal-actions">${copy}<button type="submit" class="primary" name="action" value="update">Enregistrer les modifications</button></div>
    </form>`:`<div class="trainer-feedback-text">${feedback.summary?renderFeedbackSummary(feedback.summary):esc(feedback.source)}</div>${actions}`;
    const review=state.role==='amo'&&['submitted','validated'].includes(feedback.reviewStatus)?`<label class="form-label">Commentaire AMO<textarea class="field" id="feedback-review-comment" maxlength="2000"></textarea></label><div class="modal-actions">${feedback.reviewStatus==='submitted'?`<button class="primary" onclick="reviewTrainerFeedback('validated')">Valider le retour</button>`:''}<button class="secondary" onclick="reviewTrainerFeedback('correction')">${feedback.reviewStatus==='validated'?'Autoriser une nouvelle version':'Demander une correction'}</button></div>`:'';
    const versions=feedback.versions?.length?`<details><summary>Versions du retour (${feedback.versions.length})</summary>${feedback.versions.slice().reverse().map(v=>`<p>${esc(v.note)}</p><p>${esc(v.summary||v.source)}</p>${v.link?`<a class="text-link" href="${esc(window.HubDomain.safeDepositLink(v.link)||'#')}" target="_blank" rel="noopener noreferrer">Ouvrir le lien · droits à vérifier</a>`:''}${v.fileKey?`<button class="secondary tiny" onclick="openFeedbackAttachment('${esc(v.id)}')">Ouvrir ${esc(v.filename)}</button>`:''}`).join('')}</details>`:'';
    return modalBox(title,feedbackReviewLabel(feedback),content+review+versions);
  }
  const summary=feedback?.summary||'';
  const length=feedback?.source?.trim().length||0;
  const enough=length>=feedbackMinLength;
  return modalBox(title,'Partagez votre retour sur la journée.',`
    <div class="trainer-feedback-guide">
      <p>Dans votre retour, pensez à aborder les points suivants.</p>
      <ul>${feedbackTopics(day).map(topic=>`<li>${esc(topic)}</li>`).join('')}</ul>
    </div>
    <form class="trainer-feedback-form" data-summary-source="${esc(summary?feedback?.source||'':'')}" onsubmit="submitTrainerFeedback(event)">
      <label class="form-label" for="feedback-source">Votre retour</label>
      <textarea class="field" id="feedback-source" name="source" rows="6" maxlength="12000"
        aria-describedby="feedback-help feedback-count" oninput="updateFeedbackCount(this.form)">${esc(feedback?.source||'')}</textarea>
      <p class="item-sub" id="feedback-help">Écrivez, collez ou dictez votre retour avec le micro du clavier.</p>
      <p class="item-sub" id="feedback-count" data-feedback-count>${length}${enough?' caractères':` / ${feedbackMinLength} caractères minimum`}</p>
      <div class="fb-gen">
        <button type="button" class="fb-gen-btn" data-feedback-generate ${enough?'':'disabled'} onclick="generateTrainerFeedback(this)">
          <svg class="fb-gen-ico" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>
          <span class="fb-gen-label">Générer la synthèse</span>
        </button>
        <div class="fb-progress" data-feedback-progress role="progressbar" aria-label="Avancement estimé de la synthèse" aria-valuemin="0" aria-valuemax="100" hidden>
          <div class="fb-progress-top"><span class="fb-progress-step">Lecture de votre retour…</span><span class="fb-progress-val" data-feedback-progress-val>0 %</span></div>
          <div class="fb-progress-track"><span class="fb-progress-fill" data-feedback-progress-fill></span></div>
        </div>
      </div>
      <p class="item-sub" data-feedback-status role="status"></p>
      ${feedbackEditor(summary)}
      <label class="fb-file">
        <input name="attachment" type="file" accept=".pdf,.docx" onchange="updateFeedbackCount(this.form);this.closest('.fb-file').querySelector('[data-file-name]').textContent=this.files[0]?.name||'PDF ou Word, 12 Mo max'">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/></svg>
        <span><span class="fb-file-t"><b>Annexe</b><em>facultatif</em></span><small data-file-name>PDF ou Word, 12 Mo max</small></span>
      </label>
      ${feedback?.reviewStatus==='correction'&&feedback.reviewHistory?.at(-1)?.comment?`<p class="item-sub">${esc(feedback.reviewHistory.at(-1).comment)}</p>`:''}
      <p class="item-sub">Relisez la synthèse avant l’envoi. Si elle est vide, le texte saisi sera transmis.</p>
      <div class="modal-actions"><button type="submit" name="action" value="draft" class="secondary">Enregistrer le brouillon</button>
        <button type="submit" name="action" value="send" class="primary" ${enough?'':'disabled'}>Envoyer à l’AMO</button></div>
    </form>`);
}

async function submitTrainerFeedback(event){
  event.preventDefault();
  if(state.role!=='formateur'||state.modal?.kind!=='trainer-feedback')return;
  const context=trainerFeedbackContext(state.modal.id);
  if(!context)return;
  const form=event.currentTarget;
  if(form.dataset.editing==='true')syncFeedbackSummary(form.querySelector('[data-feedback-preview]'));
  const summary=form.elements.summary.value.trim();
  if(context.feedback?.sentAt&&context.feedback.reviewStatus!=='correction'){
    if(context.feedback.reviewStatus||event.submitter?.value!=='update'||!context.feedback.summary)return;
    if(!summary||!feedbackSummaryLines(summary).some(line=>line.text&&!line.heading))return flash('Saisissez le contenu de la synthèse.');
    context.feedback.summary=summary;
    save();
    render();
    return flash('Synthèse mise à jour pour l’AMO.');
  }
  const source=form.elements.source.value.trim();
  const sending=event.submitter?.value==='send';
  const file=form.elements.attachment?.files?.[0];
  const link=null;
  if(!source&&(!sending||!file))return flash('Saisissez votre retour ou ajoutez une annexe.');
  if(sending&&!file&&!link&&source.length<feedbackMinLength)return flash('Le retour doit contenir au moins '+feedbackMinLength+' caractères.');
  if(file&&!validDepositFile(file,'file'))return flash('Choisissez un PDF ou un Word de 12 Mo maximum.');
  const depositNote='';
  if(form.dataset.saving==='true')return;
  const modal=state.modal;
  const fileKey=sending&&file?crypto.randomUUID():null;
  if(fileKey){
    form.dataset.saving='true';
    updateFeedbackCount(form);
    try{
      const bytes=await file.arrayBuffer();
      await documentStorage('readwrite',files=>files.put({bytes,type:file.type},fileKey));
    }catch{
      form.dataset.saving='false';
      updateFeedbackCount(form);
      return flash('Le navigateur n’a pas pu enregistrer le fichier.');
    }
    if(!form.isConnected||state.modal!==modal||state.role!=='formateur'||state.trainerId!==context.trainerId){
      await documentStorage('readwrite',files=>files.delete(fileKey)).catch(()=>{});
      return;
    }
  }
  const {sessionId,day,trainerId,feedback}=context;
  const entries=db.trainerFeedback??=[];
  const sentAt=sending?new Date().toISOString():null;
  const record={sessionId,day,trainerId,source,summary,depositNote,sentAt};
  if(sending){
    record.reviewStatus=sessionById(sessionId)?.feedbackReviewRequired?'submitted':'validated';
    record.versions=[...(feedback?.versions||[]),{id:crypto.randomUUID(),source,summary,note:depositNote,link,fileKey,filename:file?.name,at:sentAt,author:trainerId}];
  }
  if(feedback)Object.assign(feedback,record);
  else entries.push(record);
  save();
  closeModal();
  flash(sending?'Retour envoyé à l’AMO dans cette démo.':'Brouillon enregistré.');
}

async function openFeedbackAttachment(versionId){
  const modal=state.modal;
  if(modal?.kind!=='trainer-feedback')return;
  const version=trainerFeedbackContext(modal.id)?.feedback?.versions?.find(item=>item.id===versionId);
  if(!version?.fileKey)return;
  try{
    const file=await documentStorage('readonly',files=>files.get(version.fileKey));
    if(!file||state.modal!==modal||!trainerFeedbackContext(modal.id))return;
    const blob=new Blob([file.bytes],{type:file.type});
    const container=document.querySelector('.modal');
    if(container&&/^audio\//.test(file.type))mountAudioPreview(blob,container);
    else downloadBlob(blob,version.filename);
  }catch{flash('Impossible de relire ce fichier.');}
}
async function generateTrainerFeedback(button){
  const form=button.form;
  const context=state.role==='formateur'&&trainerFeedbackContext(state.modal?.id);
  if(!context||context.feedback?.sentAt)return;
  const source=form.elements.source.value.trim();
  const summary=form.elements.summary;
  const status=form.querySelector('[data-feedback-status]');
  if(source.length<feedbackMinLength||form.dataset.editing==='true')return;
  const previous=summary.value;
  const progress=form.querySelector('[data-feedback-progress]');
  const started=Date.now();
  const steps=['Lecture de votre retour…','Repérage des points clés…','Structuration de la synthèse…','Dernières vérifications…'];
  const displayProgress=value=>{
    progress.querySelector('[data-feedback-progress-val]').textContent=value+' %';
    progress.querySelector('[data-feedback-progress-fill]').style.width=value+'%';
    progress.querySelector('.fb-progress-step').textContent=value>=100?'Synthèse prête':steps[Math.min(3,Math.floor(value/25))];
    progress.setAttribute('aria-valuenow',value);
  };
  form.dataset.generating='true';
  button.classList.add('is-loading');
  button.querySelector('.fb-gen-label').textContent='Synthèse en cours…';
  updateFeedbackCount(form);
  status.textContent='';
  progress.hidden=false;
  displayProgress(0);
  const timer=setInterval(()=>{
    displayProgress(Math.min(95,Math.floor(100*(1-Math.exp(-(Date.now()-started)/5000)))));
  },150);
  try{
    const response=await fetch('/api/retours-formateur/synthese',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(JSON.parse(localStorage.getItem('certifia-hub-auth')||'null')?.accessToken||'')},
      body:JSON.stringify({day:context.day,text:source}),signal:AbortSignal.timeout(120000)
    });
    const data=await response.json();
    if([400,422,429,503].includes(response.status)&&typeof data.error==='string'){
      status.textContent=data.error;
      return;
    }
    if(!response.ok)throw new Error('Synthèse indisponible');
    if(typeof data.summary!=='string'||!data.summary.trim())throw new Error('Synthèse vide');
    if(form.elements.source.value.trim()!==source||summary.value!==previous){
      status.textContent='Le retour a changé pendant la génération. Relancez la synthèse si nécessaire.';
      return;
    }
    summary.value=feedbackSummaryLines(data.summary).map(line=>line.heading?'### '+line.text:line.bullet&&line.text?'• '+line.text:line.text).join('\n').trim();
    form.dataset.summarySource=source;
    updateFeedbackPreview(summary);
    displayProgress(100);
    status.textContent='Synthèse prête à relire.';
  }catch{
    status.textContent='Synthèse indisponible. Vous pouvez conserver un brouillon ou envoyer votre texte.';
  }finally{
    clearInterval(timer);
    form.dataset.generating='false';
    button.classList.remove('is-loading');
    button.querySelector('.fb-gen-label').textContent=form.elements.summary.value.trim()?'Régénérer la synthèse':'Générer la synthèse';
    updateFeedbackCount(form);
    if(progress.getAttribute('aria-valuenow')==='100'){
      setTimeout(()=>{if(form.dataset.generating!=='true')progress.hidden=true;},450);
    }else progress.hidden=true;
  }
}

