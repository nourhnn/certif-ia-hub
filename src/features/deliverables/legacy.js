'use strict';
// Transitional classic script; declarations shared until ES module migration.
const documentColumns=[['AUDIT','Audit'],['CADRAGE','Cadrage (Audit)'],['PROGRAMME','Programme PDF'],['SUPPORT','Support'],['BILANS','Bilan']];
function documentDeadline(session,type){return window.HubDomain.documentDeadline(session,type,seedSessions);}
function syncDocumentDeadlines(session,force=false){
  if(!session)return;
  for(const d of db.deliverables.filter(d=>d.sessionId===session.id)){
    const due=documentDeadline(session,docCategory(d));
    if(due&&(force||!d.dueDate)&&!['Validé','Non applicable'].includes(d.status))d.dueDate=due;
  }
}
function documentRequiredSlots(session,trainerId=null){
  if(!session||session.status==='Annulée')return [];
  // Formation-level pieces count for every session of the formation, whatever session they were filed on.
  const formationLevel=d=>d.formationId===session.formationId&&(d.attachment?.kind==='formation'||window.HubDomain.standardDeliverables[docCategory(d)]?.scope==='formation');
  const docs=db.deliverables.filter(d=>(d.sessionId===session.id||formationLevel(d))&&(trainerId===null||d.owner==='interne'||d.trainerId===trainerId));
  const assigned=[...new Set(db.assignments.filter(a=>a.sessionId===session.id&&['Confirmée','Réalisée','À revalider'].includes(a.status)).map(a=>a.trainerId))];
  const formationSessions=db.sessions.filter(s=>s.formationId===session.formationId&&s.status!=='Annulée');
  const first=formationSessions.slice().sort((a,b)=>a.date.localeCompare(b.date))[0]||session;
  const slot=(type,title,owner,tid)=>{
    const policy=window.HubDomain.standardDeliverables[type];
    const anchor=policy?.scope==='formation'?first:session;
    const assignment=type==='SUPPORT'?db.assignments.find(a=>a.sessionId===session.id&&a.trainerId===tid&&['Confirmée','Réalisée','À revalider'].includes(a.status)):null;
    const attachment=policy?.scope==='formation'?{kind:'formation',id:session.formationId}:assignment?{kind:'assignment',id:assignment.id}:{kind:'session',id:session.id};
    return {title:policy?.title??title,type,formationId:session.formationId,sessionId:anchor.id,attachment,owner,trainerId:tid,versions:[],status:'À fournir',dueDate:documentDeadline(anchor,type)};
  };
  const expected=trainerId===null?assigned:[trainerId];
  const standard=documentColumns.flatMap(([type,title])=>{
    const existing=docs.filter(d=>docCategory(d)===type);
    // Validated with Nour (15 Dec 2026): the trainer writes the programme from the AMO template, the AMO validates.
    // A programme already filed (legacy AMO deposit) still counts, so nothing is asked twice.
    if(type==='PROGRAMME'&&existing.length)return existing;
    if(!['SUPPORT','PROGRAMME'].includes(type))return existing.length?existing:[slot(type,type==='CADRAGE'?'Cadrage (Audit)':title,'interne')].map(entry=>type==='CADRAGE'?{...entry,title:'Cadrage (Audit)'}:entry);
    if(!expected.length)return existing.length?existing:[slot(type,title,'formateur')];
    return [...existing,...expected.filter(tid=>!existing.some(d=>d.owner==='formateur'&&d.trainerId===tid)).map(tid=>slot(type,title,'formateur',tid))];
  });
  const extras=docs.filter(d=>!documentColumns.some(([key])=>key===docCategory(d)));
  const photoOwner=assigned[0];
  if(photoOwner&&(trainerId===null||trainerId===photoOwner)&&!extras.some(d=>docCategory(d)==='PHOTOS')){
    extras.push(slot('PHOTOS','Photos de formation','formateur',photoOwner));
  }
  return standard.concat(extras);
}
function formationDocumentSlots(f,person=false){
  const slots=db.sessions.filter(s=>s.formationId===f.id&&s.status!=='Annulée'&&(!person||trainerSessionAccess(s.id))).flatMap(s=>documentRequiredSlots(s,person?state.trainerId:null));
  return [...new Map(slots.map(d=>[d.id||[d.attachment?.id??d.sessionId,d.type,d.trainerId,d.owner].join(':'),d])).values()];
}
function docCategory(d){return window.HubDomain.docCategory(d);}
function docConformity(d){if(d?.status==='Non applicable')return 'na';if(['Refusé','Correction demandée'].includes(d?.status))return 'refused';if(!d||!d.versions?.length||d.status==='À fournir')return 'miss';if(docCategory(d)==='PROGRAMME'&&!window.HubDomain.programmeFormatAccepted(d.versions.at(-1)))return 'part';return 'ok';}
function documentMatrix(f,person=false){
  const ds=formationDocumentSlots(f,person);
  return documentColumns.map(([key,label])=>{
    const matches=ds.filter(d=>docCategory(d)===key);
    const d=['refused','miss','part','ok','na'].map(status=>matches.find(item=>docConformity(item)===status)).find(Boolean);
    return {key,label,d,status:d?docConformity(d):'na'};
  });
}
function docStatsFor(f,person=false){
  const matrix=documentMatrix(f,person), docs=formationDocumentSlots(f,person).filter(d=>docConformity(d)!=='na');
  const conform=docs.filter(d=>docConformity(d)==='ok').length;
  return {matrix,conform,toCheck:docs.filter(d=>docConformity(d)==='ok'&&d.status!=='Validé').length,verified:docs.filter(d=>docConformity(d)==='ok'&&d.status==='Validé').length,missing:docs.filter(d=>['miss','refused','part'].includes(docConformity(d))).length,percentage:docs.length?Math.round(100*conform/docs.length):0};
}
function matrixStatus(x){let icon=x.status==='na'?'—':x.status==='ok'?mobileIcon('check',15):x.status==='part'?'~':mobileIcon('close',15),word=x.status==='na'?'Non applicable':x.status==='refused'?'Refusé':x.status==='ok'?'Présent et conforme':x.status==='part'?'Présent, format non conforme':'Manquant';return `<span class="v19-marker ${x.status}" title="${esc(x.label+': '+word)}" aria-label="${esc(x.label+': '+word)}">${icon}</span>`;}
function deliverableTitle(doc) {
  return doc.id?`<button type="button" class="document-title document-link" onclick="openModal('document-preview','${esc(doc.id)}')">${esc(doc.title)}</button>`:`<strong>${esc(doc.title)}</strong>`;
}
function docGridRow(f,work){let stats=docStatsFor(f);return `<tr><td><strong>${esc(clientOf(f).name)}</strong><div class="item-sub">${esc(f.title)} · ${formationDates(f.id)}</div><button class="ghost tiny" onclick="openFolder('${f.id}')">Dossier ↗</button></td>${stats.matrix.map(x=>`<td style="text-align:center"><button class="v19-marker-button" onclick="openDocumentCell('${f.id}','${x.key}')" aria-label="Voir ${esc(x.label)} pour ${esc(clientOf(f).name)}">${matrixStatus(x)}${x.d?'<small class="v19-view-label">Voir</small>':''}</button></td>`).join('')}<td><strong>${amoDocumentStatus(work)}</strong><div class="item-sub">${work.open.length} obligation(s) ouverte(s)</div></td></tr>`;}
function docMobileCard(f,work){let st=docStatsFor(f),name=clientOf(f).name;return `<div class="card v19-mobile-doc"><div class="card-head"><div><h3 class="section-title">${esc(name)}</h3><p class="section-caption">${esc(f.title)}</p><p class="item-sub">${formationDates(f.id)}</p></div>${badge(amoDocumentStatus(work))}</div><div class="v19-mini-status">${st.matrix.map(x=>`<button class="v19-marker-button" aria-label="Voir ${esc(x.label)}" onclick="openDocumentCell('${f.id}','${x.key}')">${matrixStatus(x)}<small>${esc(x.key==='PROGRAMME'?'Prog.':x.key==='CADRAGE'?'Cadrage':x.label)}</small></button>`).join('')}</div><div class="folder-progress"><strong>${st.percentage}%</strong><span>${work.open.length} obligation(s) ouverte(s)</span></div>${progress(st.percentage,name)}<div class="v19-inline-counts"><span>${st.missing} manquants</span><span>${st.verified} validés</span></div><button class="primary" style="width:100%" onclick="openFolder('${f.id}')">Voir les documents ↗</button></div>`;}
function docDate(f){let dates=db.sessions.filter(s=>s.formationId===f.id).map(s=>s.date).sort();let later=dates.filter(d=>d>=parisToday());return later[0]||dates.at(-1)||'';}
function setDocSort(value){state.docSort=value;render();}

function documentStatusBadges(doc){
 const late=doc.dueDate&&doc.dueDate<parisToday()&&!['Validé','Non applicable','Annulé'].includes(doc.status);
 return `<span class="action-wrap">${badge(doc.status)}${late?badge('En retard'):''}</span>`;
}
function docLine(d,person=false){let latest=d.versions.at(-1),canUpload=person&&d.owner==='formateur'&&d.trainerId===state.trainerId&&!['Validé','Annulé'].includes(d.status);return `<div class="doc-row"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><button class="document-title" onclick="openModal('document-preview','${d.id}')">${esc(d.title)}</button><div class="item-sub">${person?(d.owner==='interne'?'AMO':latest?.uploader==='amo'?'Déposé par l’AMO':'Formateur'):esc(d.type)} · ${latest?'Version '+latest.number+' · '+esc(latest.filename):'Aucune version déposée'}</div></div>${documentStatusBadges(d)}${canUpload?`<button class="ghost" onclick="openModal('upload','${d.id}')">${latest?'Nouvelle version':'Déposer'} ↗</button>`:!person&&['Déposé','En vérification','Refusé'].includes(d.status)?`<button class="ghost" onclick="openModal('review','${d.id}')">Vérifier ↗</button>`:''}</div>`}
function documentsOperationalView(){
 const opts=[['open','À traiter'],['pending','En attente'],['completed','Terminées'],['all','Toutes']];
 const filter=opts.some(([key])=>key===state.filter)?state.filter:'open';
 state.filter=filter;
 const work=new Map(formations.map(f=>[f.id,amoDocumentWork(f)]));
 const query=state.search.trim().toLowerCase();
 let list=formations.filter(f=>{
   const status=work.get(f.id).state;
   const matches=filter==='all'||status===filter||(filter==='open'&&status==='pending');
   return matches && (f.title+' '+clientOf(f).name).toLowerCase().includes(query);
 });
 if(state.docSort==='name')list.sort((a,b)=>clientOf(a).name.localeCompare(clientOf(b).name,'fr'));
 else if(state.docSort==='worst')list.sort((a,b)=>work.get(b.id).open.length-work.get(a.id).open.length);
 else list.sort((a,b)=>docDate(a).localeCompare(docDate(b)));
 const full=formations.filter(f=>work.get(f.id).state==='completed').length;
 const buttons=`<div class="toolbar v19-doc-tools"><div class="group"><button class="${state.docSort==='calendar'?'primary':'secondary'} tiny" onclick="setDocSort('calendar')">Calendrier</button><button class="${state.docSort==='worst'?'primary':'secondary'} tiny" onclick="setDocSort('worst')">Les plus incomplets</button><button class="${state.docSort==='name'?'primary':'secondary'} tiny" onclick="setDocSort('name')">A à Z</button></div><button class="secondary tiny" onclick="flash('Google Drive et Agenda non connectés dans la démo')">Revérifier (démo)</button></div>`;
 const totalCards=`<div class="v19-doc-summary"><div class="card"><small>Dossiers terminés</small><strong>${full}/${formations.length}</strong></div>${documentColumns.map(([key,label])=>{let n=formations.filter(f=>docStatsFor(f).matrix.find(x=>x.key===key)?.status==='ok').length;return `<div class="card"><small>${esc(label)}</small><strong>${n}/${formations.length}</strong></div>`}).join('')}</div>`;
 const empty='<div class="empty">Aucun dossier pour ce filtre.</div>';
 return `
 ${filtersBar('Rechercher un client ou une formation…',opts)}${buttons}
 ${list.length?`<div class="v19-doc-desktop"><div class="table-wrap"><table class="tbl v19-matrix"><thead><tr><th>Client</th>${documentColumns.map(x=>`<th>${esc(x[1])}</th>`).join('')}<th>Statut du dossier</th></tr></thead><tbody>${list.map(f=>docGridRow(f,work.get(f.id))).join('')}</tbody></table></div></div>
 <div class="v19-doc-mobile"><div class="v19-mobile-docs">${list.map(f=>docMobileCard(f,work.get(f.id))).join('')}</div></div>`:empty}
 <div class="v19-doc-legend"><span>${matrixStatus({status:'na',label:'Non applicable'})} Non applicable</span><span>${matrixStatus({status:'ok',label:'Conforme'})} Présent conforme</span><span>${matrixStatus({status:'part',label:'Non conforme'})} Format non conforme</span><span>${matrixStatus({status:'miss',label:'Manquant'})} À fournir</span><span>${matrixStatus({status:'refused',label:'Refusé'})} Refusé</span></div>
 <p class="footnote">Une coche atteste la conformité de présence/format dans cette démo, pas la validation métier du contenu. Les fichiers n'ont pas été vérifiés sur Google Drive.</p>
 ${totalCards}
 ${amoTrainerFeedback()}
 <div class="card" style="margin-top:18px">${cardTitle('Suivi des relances','Rappel PWA puis WhatsApp 48 h après : démonstration uniquement')}${db.reminders.map(r=>`<div class="line-item"><div class="grow"><strong>${esc(db.deliverables.find(d=>d.id===r.deliverableId)?.title||'Livrable')}</strong><div class="item-sub">${esc(r.channel)} · ${esc(r.status)}${r.followUp?' · WhatsApp : '+esc(r.followUp):''} · ${esc(r.at)}</div></div></div>`).join('')||'<div class="empty">Aucune relance.</div>'}<button class="secondary tiny" onclick="simulateDueReminders()">Vérifier les rappels</button> <button class="secondary tiny" onclick="testReminderAfter48h()">Tester 48 h (démo)</button></div>`;
}
function openFolder(id){state.selectedDocGroup=id;openModal('folder',id)}
function simulatePwaReminder(id){if(state.role!=='amo')return;let d=db.deliverables.find(x=>x.id===id);if(!d||d.status!=='À fournir'||d.versions?.length>0)return flash('Livrable déjà déposé ou non éligible');if(d.owner!=='formateur')return flash('Relance formateur non applicable');if(db.reminders.some(r=>r.deliverableId===id&&r.channel==='PWA'))return flash('Premier rappel déjà envoyé dans la démo');db.reminders.push({id:'R'+Date.now(),deliverableId:id,channel:'PWA',status:'Simulée — non envoyée',followUp:'En attente',at:new Date().toISOString()});log('Rappel PWA simulé',id);closeModal();flash('Notification PWA simulée · aucun push réel')}
function simulateDueReminders(silent=false){
  const count=recordReminderResolution();
  if(!silent){
    render();
    flash(count?count+' seconde(s) relance(s) WhatsApp simulée(s)':'Aucune seconde relance éligible après 48 h');
  }
  return count;
}
function testReminderAfter48h(){
  if(state.role!=='amo')return;
  const reminder=db.reminders.find(r=>r.channel==='PWA'&&!['Annulée','Terminée'].includes(r.followUp)&&!db.reminders.some(other=>other.deliverableId===r.deliverableId&&other.channel==='WhatsApp'));
  if(!reminder)return flash('Aucune relance en attente du délai de 48 h.');
  reminder.at=new Date(Date.now()-49*3600000).toISOString();
  save();
  simulateDueReminders();
}
function docFolder(id,person=false){
 const f=formations.find(x=>x.id===id);if(!f)return '<div class="empty">Dossier introuvable.</div>';
 const st=docStatsFor(f,person);
 const top=`<div class="folder-header"><strong>${esc(clientOf(f).name)} · ${esc(f.title)}<small class="item-sub"> · ${formationDates(f.id)}</small></strong><span>${st.percentage}% conformes</span></div>${progress(st.percentage,'Dossier '+clientOf(f).name)}<div class="v19-inline-counts"><span>${st.missing} à fournir ou corriger</span><span>${st.toCheck} à vérifier</span><span>${st.verified} validé(s)</span></div>`;
 const sessions=db.sessions.filter(s=>s.formationId===id&&s.status!=='Annulée'&&(!person||trainerSessionAccess(s.id))).sort((a,b)=>a.date.localeCompare(b.date));
 return top+sessions.map(s=>`<section class="mission-documents">${cardTitle('Session du '+fmtDate(s.date))}${documentRequiredSlots(s,person?state.trainerId:null).map(d=>{
   if(person)return trainerSessionDocumentRow(d);
   const item={d,key:docCategory(d),label:d.title,status:docConformity(d)},latest=d.versions.at(-1);
   const create=`prepareMissingDoc('${f.id}','${item.key}',${s.id},${d.trainerId??'null'})`;
   return `<div class="doc-row"><span>${matrixStatus(item)}</span><div class="grow">${deliverableTitle(d)}<div class="item-sub">${esc(d.status)} · ${d.trainerId?esc(trainerById(d.trainerId)?.name)+' · ':''}${d.versions.length} version(s) · Échéance ${fmtDate(d.dueDate)}</div>${latest?`<div class="item-sub">Dernière version : ${esc(latest.filename)}</div>`:''}</div><div class="action-wrap">${d.id?`${!['Validé','Annulé'].includes(d.status)?`<button class="secondary tiny" onclick="openModal('upload-internal','${d.id}')">Déposer</button>`:''}${d.versions.length&&!['Validé','Annulé'].includes(d.status)?`<button class="secondary tiny" onclick="openModal('review','${d.id}')">Vérifier</button>`:''}${d.owner==='formateur'&&d.status==='À fournir'?`<button class="secondary tiny" onclick="simulatePwaReminder('${d.id}')">Rappel PWA</button>`:''}`:`<button class="secondary tiny" onclick="${create}">Créer et déposer</button>`}</div></div>`;
 }).join('')}</section>`).join('')+(person?'':amoTrainerFeedback(id))+'<p class="footnote">Les fichiers déposés sont conservés dans ce navigateur.</p>';
}
function prepareMissingDoc(id,key,sessionId,trainerId=null){
 if(state.role!=='amo')return flash('Accès réservé à l’équipe interne');
 const f=formations.find(x=>x.id===id),s=sessionId?sessionById(sessionId):db.sessions.filter(s=>s.formationId===id&&s.status!=='Annulée').sort((a,b)=>a.date.localeCompare(b.date))[0];
 if(!f||!s||s.formationId!==id||s.status==='Annulée')return flash('Session indisponible');
 const slots=documentRequiredSlots(s).filter(d=>docCategory(d)===key&&(trainerId===null||d.trainerId===trainerId));
 if(slots.length>1&&trainerId===null)return openFolder(id);
 const slot=slots[0];if(!slot)return flash('Type inconnu');
 if(slot.id)return openModal('upload-internal',slot.id);
 const did='D'+(Math.max(0,...db.deliverables.map(d=>Number(String(d.id).slice(1))||0))+1);
 db.deliverables.push({...slot,id:did});
 log('Livrable manquant créé en démo',did+' · '+key);openModal('upload-internal',did);
}

function requiresDepositNote(deliverable){
  return window.HubDomain.depositRequiresNote(docCategory(deliverable),deliverable.noteOptional);
}

function allowedDepositFormats(deliverable){
  const type=docCategory(deliverable);
  return type==='COMPLEMENT'&&deliverable.allowedFormats
    ?deliverable.allowedFormats:window.HubDomain.depositFormats(type);
}

async function simulateUpload(id,internal=false){
  const d=db.deliverables.find(x=>x.id===id);
  if(!d||['Validé','Annulé'].includes(d.status)||(internal?state.role!=='amo':state.role!=='formateur'||d.owner!=='formateur'||d.trainerId!==state.trainerId||!trainerCanReadDocument(d)))return flash('Action non autorisée.');
  const workflow=window.HubDomain;
  if(docCategory(d)==='PROGRAMME'&&state.role==='amo'&&db.scoping?.calls?.['F'+d.formationId]?.noteStatus!=='validated'&&!d.programException){
    const reason=$('program-exception')?.value.trim();
    if(!reason)return flash('Justifiez la dérogation programme avant le dépôt.');
    d.programException={id:crypto.randomUUID(),actor:'amo',at:new Date().toISOString(),reason:reason.slice(0,2000)};
    log('Dérogation programme consignée',id);
  }
  const format=$('upload-format')?.value||'file';
  const formats=allowedDepositFormats(d);
  const note=$('upload-note')?.value.trim()||'';
  if((requiresDepositNote(d)&&!note)||note.length>2000)return flash('Ajoutez une note de dépôt (2 000 caractères maximum).');
  if(!formats.includes(format))return flash('Ce mode de dépôt n’est pas autorisé.');
  const file=state.uploadFile||$('upload-file')?.files?.[0];
  const text=$('upload-content')?.value.trim()||'';
  const link=format==='link'?workflow.safeDepositLink(text):null;
  if(format==='link'&&!link)return flash('Indiquez une URL HTTPS valide.');
  if(format==='text'&&(!text||text.length>12000))return flash('Saisissez un texte de 12 000 caractères maximum.');
  const binary=isBinaryDeposit(format);
  if(binary&&!validDepositFile(file,format))return flash('Choisissez un fichier autorisé de 12 Mo maximum.');
  const button=$('upload-submit');
  if(button?.disabled)return;
  if(button)button.disabled=true;
  const fileKey=binary?crypto.randomUUID():undefined;
  const role=state.role,trainerId=state.trainerId;
  try{
    if(binary){
      const bytes=await file.arrayBuffer();
      await documentStorage('readwrite',files=>files.put({bytes,type:file.type},fileKey));
    }
  }catch{
    if(button)button.disabled=false;
    return flash('Le navigateur n’a pas pu enregistrer le fichier.');
  }
  if(state.role!==role||state.trainerId!==trainerId||d.status==='Validé'||!db.deliverables.includes(d)){
    if(fileKey)await documentStorage('readwrite',files=>files.delete(fileKey)).catch(()=>{});
    return;
  }
  const status=workflow.depositStatus(docCategory(d),d.requiresReview);
  d.versions.push({id:crypto.randomUUID(),number:d.versions.length+1,filename:binary?file.name:format==='link'?'Lien externe':format==='note'?'Note de dépôt':'Dépôt texte',fileKey,format,note,link,text:format==='text'?text:undefined,uploader:internal?'amo':'formateur',author:internal?'amo':trainerId,status,at:new Date().toISOString()});
  d.status=status;
  recordReminderResolution();
  log('Livrable déposé',id);
  state.uploadFile=null;openModal('document-preview',id);
  flash('Nouvelle version enregistrée.');
}
function reviewDoc(id,status){
  const d=db.deliverables.find(x=>x.id===id),version=d?.versions.at(-1);
  if(state.role!=='amo'||!version||['Validé','Annulé'].includes(d.status)||!['Validé','Refusé'].includes(status))return flash('Aucune version à vérifier');
  const comment=$('review-comment')?.value.trim().slice(0,2000)||'';
  d.status=status;
  version.status=status;
  version.comment=comment;
  (version.decisions??=[]).push({status,comment,actor:'amo',at:new Date().toISOString()});
  recordReminderResolution();
  log('Vérification documentaire simulée',`${id} : ${status}`);
  closeModal();
  flash('Décision documentaire enregistrée.');
}

function reopenDeliverable(id){
  const d=db.deliverables.find(x=>x.id===id);
  if(state.role!=='amo'||d?.status!=='Validé'||!confirm('Autoriser une nouvelle version de ce livrable ?'))return;
  d.status='Refusé';
  const version=d.versions.at(-1);
  if(version)(version.decisions??=[]).push({status:'Réouvert',actor:'amo',at:new Date().toISOString()});
  log('Nouvelle modification autorisée',id);
  render();
}

function openDocumentCell(formationId,category){
 if(state.role!=='amo')return;
 const f=formations.find(f=>f.id===formationId);if(!f)return;
 const docs=formationDocumentSlots(f).filter(d=>docCategory(d)===category);
 if(docs.length!==1||docs[0].trainerId)return openFolder(formationId);
 const d=docs[0];openModal('document-preview',d.id||formationId+':'+category+':'+d.sessionId);
}
function shareFormationSupport(id){
  const doc=db.deliverables.find(item=>item.id===id);
  if(state.role!=='amo'||!doc||docCategory(doc)!=='SUPPORT'||!doc.trainerId||doc.status==='Annulé')return;
  const sessions=new Set(db.sessions.filter(session=>session.formationId===doc.formationId&&session.status!=='Annulée').map(session=>session.id));
  const assignments=db.assignments.filter(assignment=>sessions.has(assignment.sessionId)&&assignment.trainerId===doc.trainerId&&['Confirmée','Réalisée','À revalider'].includes(assignment.status));
  if(new Set(assignments.map(assignment=>assignment.sessionId)).size<2)return flash('Le partage requiert plusieurs sessions pour le même formateur.');
  const current=db.deliverables.find(item=>item.id!==id&&docCategory(item)==='SUPPORT'&&item.trainerId===doc.trainerId&&item.formationId===doc.formationId&&item.attachment?.kind==='formation');
  if(current)return flash('Un support commun existe déjà pour ce formateur.');
  if(!confirm('Utiliser cette pièce comme support commun aux sessions de ce formateur ?'))return;
  doc.attachment={kind:'formation',id:doc.formationId};
  log('Support partagé sur la formation',doc.id);
  render();
}

function deliveryPreviewDetails(doc){
  const formation=formations.find(item=>item.id===doc.formationId);
  const latest=doc.versions.at(-1);
  const key=deliveryState(doc,parisToday());
  const [tone,status]=deliveryStates[key];
  const category=docCategory(doc);
  const person=state.role==='formateur';
  const responsible=category==='AUDIT'?'Client':doc.owner==='interne'?'AMO':
    (doc.trainerId===state.trainerId&&person?'Vous':trainerById(doc.trainerId)?.name||'Formateur');
  const facts=[
    ['Échéance',doc.dueDate?fmtDate(doc.dueDate,{day:'numeric',month:'long'})+(key==='late'?' · '+deliveryDescription(doc,key,parisToday()):''):'—'],
    ['Responsable',responsible],['Fichier',latest?.filename||'Aucun dépôt']
  ];
  if(key==='refused'&&latest?.comment)facts.push(['Motif du refus',latest.comment]);
  const reminder=!person&&db.reminders.find(r=>r.deliverableId===doc.id);
  if(reminder)facts.push(['Relance',reminder.status]);
  return `<div class="delivery-sheet"><div class="delivery-sheet-context"><span class="delivery-eye delivery-k-${tone}">${mobileIcon('docs',17)}</span>
    <div class="grow"><strong>${esc(formation?clientOf(formation).name:'')}</strong><small>${esc(formation?.title||'')}</small></div>
    <span class="delivery-pill delivery-k-${tone}">${status}</span></div>
    <dl class="delivery-sheet-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></div>`;
}

function documentPreview(id){
  const d=db.deliverables.find(x=>x.id===id);
  if(!d){
    if(state.role!=='amo')return '';
    const [formationId,category,sessionId]=String(id).split(':');
    const label=documentColumns.find(([key])=>key===category)?.[1];
    return modalBox(esc(label||'Document'),'À fournir',label?`<button class="primary tiny" onclick="prepareMissingDoc('${formationId}','${category}'${sessionId?','+Number(sessionId):''})">Créer et déposer</button>`:'');
  }
  const owner=state.role==='formateur'&&d.trainerId===state.trainerId&&d.owner==='formateur';
  if(state.role!=='amo'&&!trainerCanReadDocument(d))return '';
  const formateur=state.role==='formateur';
  const versions=[...d.versions].reverse();
  const latest=versions[0];
  const deliveryPage=['documents','trainer-docs'].includes(state.page);
  const inlineReview=deliveryPage&&!formateur&&latest&&['Déposé','En vérification'].includes(d.status);
  const reviewControls=inlineReview?`<label class="delivery-review-label" for="review-comment">${window.HubRuntime.mode==='real'?'Motif du refus (obligatoire pour refuser)':'Motif en cas de refus (facultatif)'}</label>
    <textarea id="review-comment" class="field delivery-review-comment" placeholder="Précisez ce qui doit être corrigé…"></textarea>
    <div class="delivery-review-actions"><button class="secondary" onclick="reviewDoc('${esc(d.id)}','Refusé')">Refuser</button>
    <button class="primary" onclick="reviewDoc('${esc(d.id)}','Validé')">Valider</button></div>`:'';

  return modalBox(esc(d.title),deliveryPage?'':formateur?fmtDate(sessionById(d.sessionId)?.date):formationDates(d.formationId),`
    ${deliveryPage?deliveryPreviewDetails(d):`<div>${documentStatusBadges(d)}</div>`}
    ${!formateur&&docCategory(d)==='SUPPORT'&&d.trainerId&&!['Annulé'].includes(d.status)?d.attachment?.kind==='formation'?'<p class="item-sub">Support commun à la formation</p>':`<button class="secondary tiny" onclick="shareFormationSupport('${d.id}')">Utiliser comme support commun</button>`:''}
    ${d.description?`<p>${esc(d.description)}</p>`:''}
    ${!deliveryPage&&d.status==='Refusé'&&latest?.comment?`<div class="info"><small>Motif du refus</small><strong>${esc(latest.comment)}</strong></div>`:''}
    ${versions.map(v=>`<div class="line-item"><div class="grow"><strong>${esc(v.filename)}</strong><div class="item-sub">Version ${v.number} · ${esc(v.status)}</div>${v.note?`<p>${esc(v.note)}</p>`: ''}${v.text?`<p>${esc(v.text)}</p>`: ''}</div>${v.fileKey?`<div class="action-wrap">
      <button class="ghost tiny" onclick="downloadDocumentVersion('${d.id}',${v.number},true)">Ouvrir le fichier</button>
      <button class="secondary tiny" onclick="downloadDocumentVersion('${d.id}',${v.number})">${mobileIcon('download',16)} Télécharger</button>
    </div>`:v.link?`<a class="text-link" href="${esc(window.HubDomain.safeDepositLink(v.link)||'#')}" target="_blank" rel="noopener noreferrer">Ouvrir le lien · droits à vérifier</a>`:v.text||v.format==='note'?'':'<span class="item-sub">Fichier de démonstration · téléchargement indisponible</span>'}</div>`).join('')||'<p class="empty">Aucune version déposée.</p>'}
    ${reviewControls}
    <div class="modal-actions">${deliveryPage&&!formateur&&d.owner==='formateur'&&d.status==='À fournir'&&!latest?
      `<button class="secondary" onclick="simulatePwaReminder('${esc(d.id)}')">Rappel PWA</button>`:''}${!inlineReview&&!formateur&&latest&&!['Validé','Annulé'].includes(d.status)?`<button class="secondary" onclick="openModal('review','${d.id}')">Vérifier</button>`:''}
    ${!formateur&&d.status==='Validé'?`<button class="secondary" onclick="reopenDeliverable('${d.id}')">Autoriser une nouvelle version</button>`:''}
    ${!['Validé','Annulé'].includes(d.status)&&(!formateur||owner)?`<button class="primary" onclick="openModal('${formateur?'upload':'upload-internal'}','${d.id}')">${d.status==='Refusé'?'Déposer une nouvelle version':'Déposer un fichier'}</button>`:''}</div>`);
}

function documentStorage(mode,action){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('certifia-hub-documents',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const connection=request.result;
      const tx=connection.transaction('files',mode);
      let operation;
      try{operation=action(tx.objectStore('files'))}
      catch(error){connection.close();reject(error);return}
      tx.oncomplete=()=>{connection.close();resolve(operation.result)};
      tx.onabort=()=>{connection.close();reject(tx.error)};
    };
  });
}

function mountAudioPreview(file,parent){
  const previous=$('document-file-frame');
  if(previous){URL.revokeObjectURL(previous.src);previous.remove();}
  const audio=document.createElement('audio');
  audio.id='document-file-frame';
  audio.setAttribute('aria-label','Relecture de la note vocale');
  audio.controls=true;
  audio.src=URL.createObjectURL(file);
  parent.append(audio);
}

async function downloadDocumentVersion(id,number,preview=false){
  const d=db.deliverables.find(x=>x.id===id);
  const v=d?.versions.find(x=>x.number===number);
  const canRead=()=>state.role==='amo'||trainerCanReadDocument(d);
  if(!v?.fileKey||!canRead())return;
  const currentModal=state.modal;
  try{
    const stored=await documentStorage('readonly',files=>files.get(v.fileKey));
    const file=stored instanceof Blob?stored:stored?.bytes?new Blob([stored.bytes],{type:stored.type}):null;
    if(!canRead()||state.modal!==currentModal)return;
    if(!file)return flash('Fichier indisponible dans ce navigateur.');
    const container=document.querySelector('.modal');
    if(preview&&container&&/^audio\//.test(file.type))return mountAudioPreview(file,container);
    const display=preview&&/^(application\/pdf|image\/(png|jpeg))$/.test(file.type);
    if(display){
      const url=URL.createObjectURL(file);
      const modal=$('document-file-frame');
      if(modal){URL.revokeObjectURL(modal.src);modal.remove();}
      const frame=document.createElement('iframe');
      frame.id='document-file-frame';
      frame.title='Aperçu du document';
      frame.sandbox='';
      frame.src=url;
      document.querySelector('.modal .modal-actions')?.before(frame);
    }else downloadBlob(file,v.filename);
  }catch(e){flash('Impossible de lire le fichier.')}
}

function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}


function uploadPanel(id,internal){
  const d=db.deliverables.find(x=>x.id===id);
  if(!d||['Validé','Annulé'].includes(d.status)||(!internal&&(state.role!=='formateur'||d.trainerId!==state.trainerId||d.owner!=='formateur'||!trainerCanReadDocument(d)))||(internal&&state.role!=='amo'))return '';
  const formats=allowedDepositFormats(d);
  const initialFormat=formats[0];
  const initialBinary=isBinaryDeposit(initialFormat);
  return modalBox(d.status==='Refusé'?'Déposer une nouvelle version':'Déposer un livrable',esc(d.title),`
    ${internal&&docCategory(d)==='PROGRAMME'&&db.scoping?.calls?.['F'+d.formationId]?.noteStatus!=='validated'?`<p class="notice">Le compte rendu du cadrage reste à valider.</p>${d.programException?`<p>Dérogation : ${esc(d.programException.reason)}</p>`:`<label class="form-label">Justification de la dérogation<textarea class="field" id="program-exception" maxlength="2000"></textarea></label>`}`:''}
    <label class="form-label">Mode de dépôt <select class="field" id="upload-format" onchange="setDepositFormat(this.value)">${formats.map(format=>`<option value="${format}">${({file:'Fichier',link:'Lien externe',text:'Texte',audio:'Note vocale',note:'Note seule'})[format]}</option>`).join('')}</select></label>
    <label class="form-label" id="upload-content-field" ${!['link','text'].includes(initialFormat)?'hidden':''}><span id="upload-content-label">${initialFormat==='link'?'Lien HTTPS':'Texte à déposer'}</span><textarea class="field" id="upload-content" maxlength="12000"></textarea></label>
    <label class="form-label">Note accompagnant le dépôt${requiresDepositNote(d)?'':' (facultative)'}<textarea class="field" id="upload-note" maxlength="2000" ${requiresDepositNote(d)?'required':''}></textarea></label>
    <div class="upload-drop" id="upload-drop" ${initialBinary?'':'hidden'} ondragover="event.preventDefault();this.classList.add('drag-active')" ondragleave="this.classList.remove('drag-active')" ondrop="event.preventDefault();this.classList.remove('drag-active');selectUploadFile(event.dataTransfer.files[0])">
      ${mobileIcon('docs',30)}<strong>Glissez votre fichier ici</strong><span id="upload-file-formats">${initialFormat==='audio'?'Fichier audio':'PDF, Word, PowerPoint, Excel, PNG ou JPEG'}</span>
      <label for="upload-file" class="secondary tiny">Parcourir les fichiers</label><input id="upload-file" class="upload-input" type="file" accept="${depositFileAccept(initialFormat)}" onchange="selectUploadFile(this.files[0])">
    </div><div id="upload-selection" ${initialBinary?'':'hidden'} class="upload-selection" role="status">Aucun fichier sélectionné</div>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button id="upload-submit" class="primary" ${initialBinary?'disabled':''} onclick="simulateUpload('${d.id}',${internal})">${initialFormat==='file'?'Déposer le fichier':'Déposer'}</button></div>`);
}

function validDepositFile(file,format){
  return Boolean(file&&file.size>0&&file.size<=window.HubDomain.depositLimit&&(format==='audio'
    ? /^audio\//.test(file.type)
    : /\.(pdf|docx?|pptx?|xlsx|png|jpe?g)$/i.test(file.name)));
}

function isBinaryDeposit(format){
  return format==='file'||format==='audio';
}

function depositFileAccept(format){
  return format==='audio'?'audio/*':'.pdf,.doc,.docx,.ppt,.pptx,.xlsx,.png,.jpg,.jpeg';
}

function setDepositFormat(format){
  const binary=isBinaryDeposit(format);
  $('upload-drop').hidden=!binary;
  $('upload-content-field').hidden=!['link','text'].includes(format);
  $('upload-selection').hidden=!binary;
  $('upload-content-label').textContent=format==='link'?'Lien HTTPS':'Texte à déposer';
  $('upload-file-formats').textContent=format==='audio'?'Fichier audio':'PDF, Word, PowerPoint, Excel, PNG ou JPEG';
  $('upload-file').value='';
  $('upload-file').accept=depositFileAccept(format);
  selectUploadFile(null);
  $('upload-submit').disabled=binary;
  $('upload-submit').textContent=format==='file'?'Déposer le fichier':'Déposer';
}

function selectUploadFile(file){
  const selection=$('upload-selection');
  const valid=validDepositFile(file,$('upload-format')?.value||'file');
  state.uploadFile=valid?file:null;
  $('upload-submit').disabled=!valid;
  selection.textContent=valid?`${file.name} · ${new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(Math.max(1,file.size/1024))} Ko`:file?'Ce format de fichier est indisponible.':'Aucun fichier sélectionné';
}

function sessionDocuments(session,docs){
 return documentRequiredSlots(session).map(d=>d.id?docLine(d):`<div class="doc-row"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><button class="document-title" onclick="prepareMissingDoc('${session.formationId}','${docCategory(d)}',${session.id},${d.trainerId??'null'})">${esc(d.title)}</button><div class="item-sub">${d.trainerId?esc(trainerById(d.trainerId)?.name)+' · ':''}Échéance ${fmtDate(d.dueDate)}</div></div>${badge('À fournir')}</div>`).join('');
}


function trainerSessionAccess(sessionId){
  sessionId=Number(sessionId);
  return db.assignments.some(a=>a.sessionId===sessionId&&a.trainerId===state.trainerId&&['Confirmée','Réalisée','À revalider'].includes(a.status))
    ||db.proposals.some(p=>p.sessionId===sessionId&&p.trainerId===state.trainerId&&p.status==='Acceptée'&&window.HubDomain.wasProposalSent(p));
}

function trainerCanReadDocument(doc){
  return !!doc&&(doc.attachment?.kind==='formation'
    ?db.sessions.some(session=>session.formationId===doc.formationId&&trainerSessionAccess(session.id))
    :trainerSessionAccess(doc.sessionId))&&(doc.owner==='interne'||doc.trainerId===state.trainerId);
}

function trainerMissionDocuments(session){
  return session&&trainerSessionAccess(session.id)?documentRequiredSlots(session,state.trainerId):[];
}

function trainerDocPending(doc){
  return ['miss','refused','part'].includes(docConformity(doc));
}


function missionDocumentSummary(session){
  const docs=trainerMissionDocuments(session).filter(d=>docConformity(d)!=='na');
  const amo=docs.filter(d=>d.owner==='interne'||d.versions.at(-1)?.uploader==='amo');
  const missing=docs.filter(trainerDocPending);
  const depositedAmo=amo.filter(d=>docConformity(d)==='ok').length;
  return `<span class="item-sub mission-doc-count">${docs.length-missing.length}/${docs.length} pièces disponibles · ${missing.length} à déposer ou à reprendre · AMO : ${depositedAmo}/${amo.length} déposée(s)</span>`;
}

function trainerSessionDocumentRow(doc){
  const version=doc.versions.at(-1);
  const side=doc.owner==='interne'||version?.uploader==='amo'?'AMO':'Formateur';
  const stateLabel=doc.status==='Refusé'?'Refusé · nouvelle version attendue':version?doc.status:doc.status==='Non applicable'?doc.status:'Non déposé';
  const title=deliverableTitle(doc);
  const upload=doc.owner==='formateur'&&trainerDocPending(doc)
    ?`<button class="secondary tiny" onclick="${doc.id?`openModal('upload','${doc.id}')`:`createTrainerDocument(${doc.sessionId},'${doc.type}')`}">${version?'Redéposer':'Déposer'}</button>`:'';
  return `<div class="doc-row mission-document-row"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow">${title}<div class="item-sub">${side} · ${version?esc(version.filename):'Aucun fichier déposé'}</div></div>${doc.id?documentStatusBadges(doc):badge(stateLabel)}${upload}</div>`;
}

function createTrainerDocument(sessionId,type){
  if(state.role!=='formateur'||!trainerSessionAccess(sessionId))return;
  const session=sessionById(sessionId);
  const slot=trainerMissionDocuments(session).find(d=>d.type===type&&d.owner==='formateur'&&!d.id);
  if(!slot)return;
  const id='D'+(Math.max(0,...db.deliverables.map(d=>Number(String(d.id).slice(1))||0))+1);
  db.deliverables.push({...slot,id,formationId:session.formationId,trainerId:state.trainerId});
  save();
  openModal('upload',id);
}

function trainerDocsOperationalView(){
  const view=state.trainerDocsView||'folders',filter=state.trainerDocsFilter,listed=view==='list';
  const sessions=db.sessions.filter(s=>trainerSessionAccess(s.id)&&s.status!=='Annulée').sort((a,b)=>b.date.localeCompare(a.date));
  const select=doc=>filter==='open'?trainerDocPending(doc):filter==='review'?['Déposé','En vérification'].includes(doc.status):
    filter==='approved'?doc.status==='Validé':true;
  const tabs=(items,key,active,label)=>`<div class="tabs" role="group" aria-label="${label}">${items.map(([value,label])=>`<button aria-pressed="${active===value}" class="${active===value?'selected':''}" onclick="changeTab('${key}','${value}')">${label}</button>`).join('')}</div>`;
  const filters=tabs([['all','Tous les dossiers'],['open','À traiter'],['review','À valider'],['approved','Validés']],'trainerDocsFilter',filter,'Filtrer les livrables');
  const views=tabs([['folders','Par mission'],['client','Par client'],['list','Liste globale']],'trainerDocsView',view,'Présentation des livrables');
  const unique=[...new Map(sessions.flatMap(trainerMissionDocuments).map(doc=>[doc.id||[doc.attachment?.id??doc.sessionId,doc.type,doc.trainerId].join(':'),doc])).values()];
  const clientGroups=new Map();
  if(view==='client')for(const doc of unique.filter(select)){
    const formation=formations.find(item=>item.id===doc.formationId);
    if(!formation)continue;
    const client=clientOf(formation);
    if(!clientGroups.has(client.id))clientGroups.set(client.id,{client,documents:[]});
    clientGroups.get(client.id).documents.push({doc,formation});
  }
  const byClient=[...clientGroups.values()].sort((a,b)=>a.client.name.localeCompare(b.client.name,'fr'));
  const content=view==='client'?`<div class="folder-grid">${byClient.map(({client,documents})=>`
    <section class="card folder-card">${cardTitle(esc(client.name))}
      ${documents.map(({doc,formation})=>`<section class="mission-documents"><p class="item-sub">${esc(formation.title)} · échéance ${fmtDate(doc.dueDate)}</p>${trainerSessionDocumentRow(doc)}</section>`).join('')}
    </section>`).join('')||'<p class="empty">Aucun livrable dans cette vue.</p>'}</div>`:listed?`<section class="card" aria-label="Liste globale des livrables">${unique.filter(select).map(doc=>{
    const formation=formations.find(item=>item.id===doc.formationId);
    return `<section class="mission-documents"><p class="item-sub">${esc(formation?.title)} · échéance ${fmtDate(doc.dueDate)}</p>${trainerSessionDocumentRow(doc)}</section>`;
  }).join('')||'<p class="empty">Aucun livrable dans cette vue.</p>'}</section>`:
    `<div class="folder-grid">${sessions.map(s=>{
      const f=formOf(s),items=trainerMissionDocuments(s).filter(select);
      const feedbackVisible=filter==='all'||(filter==='open'&&trainerFeedbackDays(s).some(day=>!feedbackRecord(s.id,day,state.trainerId)?.sentAt));
      if(!items.length&&!feedbackVisible)return '';
      return `<section class="card folder-card">${cardTitle(esc(clientOf(f).name),esc(f.title))}<p class="item-sub">${fmtDate(s.date)}</p>
      ${missionDocumentSummary(s)}
      <ul class="doc-preview">${items.map(d=>`<li><span>${deliverableTitle(d)} <small class="item-sub">· ${d.owner==='interne'||d.versions.at(-1)?.uploader==='amo'?'AMO':'Formateur'}</small></span><span class="action-wrap">${badge(!d.versions.length&&d.status!=='Non applicable'?'Non déposé':d.status)}</span></li>`).join('')}</ul>
      ${feedbackVisible?trainerFeedbackRows(s):''}
      <button class="primary tiny" onclick="openTrainerFolder(${s.id})">Ouvrir le dossier</button>
    </section>`;
    }).join('')||'<p class="empty">Aucun dossier dans cette vue.</p>'}</div>`;
  return `${views}${filters}${content}`;
}

function trainerFolder(){
  const session=sessionById(state.selectedDocGroup);
  const formation=session?formOf(session):formations.find(f=>f.id===state.selectedDocGroup);
  const sessions=(session?[session]:db.sessions.filter(s=>s.formationId===formation?.id)).filter(s=>trainerSessionAccess(s.id));
  if(!formation||!sessions.length)return '<p class="empty">Aucun dossier accessible pour cette mission.</p>';
  return `<h1 class="headline">${esc(clientOf(formation).name)}</h1><p class="subtitle">${esc(formation.title)}</p>
    ${sessions.map(s=>`<section class="card mission-documents">${cardTitle('Session du '+fmtDate(s.date))}${missionDocumentSummary(s)}
    ${trainerMissionDocuments(s).map(trainerSessionDocumentRow).join('')}${trainerFeedbackRows(s)}</section>`).join('')}`;
}


function sessionFeedbackDeliverables(session){
 return db.assignments.filter(a=>a.sessionId===session.id&&['Confirmée','Réalisée','À revalider'].includes(a.status)).map(a=>trainerFeedbackDays(session).map(day=>{
 const feedback=feedbackRecord(session.id,day,a.trainerId),sent=!!feedback?.sentAt;
 return `<div class="doc-row pd-feedback-document"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><strong>Retour formateur J${day}</strong><div class="item-sub">${esc(trainerById(a.trainerId)?.name||'Formateur')} · ${fmtDate(shiftDate(session.date,day-1))}</div></div>${badge(sent?'Reçu':'À fournir')}${sent?`<button class="secondary tiny" onclick="openModal('trainer-feedback','${session.id}:${day}:${a.trainerId}')">Lire</button>`:''}</div>`;
 }).join('')).join('');
}


function extraDeliverablePanel(sessionId){
  const session=sessionById(sessionId);
  if(state.role!=='amo'||!session||session.status==='Annulée')return '';
  const assignments=db.assignments.filter(a=>a.sessionId===session.id&&['Confirmée','Réalisée','À revalider'].includes(a.status));
  return modalBox('Ajouter un livrable complémentaire',esc(formOf(session).title),`
  <form class="stack" onsubmit="event.preventDefault();saveExtraDeliverable(${session.id},this)">
    <label>Nom <input class="field" name="title" maxlength="120" required></label>
    <label>Description <textarea class="field" name="description" maxlength="2000"></textarea></label>
    <label>Échéance <input class="field" name="dueDate" type="date" required></label>
    <label>Rattachement <select class="field" name="attachment"><option value="formation">Formation</option><option value="session">Session</option><option value="assignment">Affectation</option></select></label>
    <label>Responsable <select class="field" name="responsible"><option value="amo">AMO</option>${assignments.map(a=>`<option value="${esc(a.id)}">${esc(trainerById(a.trainerId)?.name)}</option>`).join('')}</select></label>
    <fieldset><legend>Formats acceptés</legend>${[['file','Fichier'],['link','Lien'],['text','Texte'],['audio','Note vocale']].map(([value,label])=>`<label class="item-sub"><input type="checkbox" name="format" value="${value}" ${value==='file'?'checked':''}> ${label}</label>`).join('')}</fieldset>
    <label><input type="checkbox" name="requiresNote" checked> Note de dépôt obligatoire</label>
    <label><input type="checkbox" name="requiresReview" checked> Validation AMO obligatoire</label>
    <div class="modal-actions"><button type="button" class="secondary" onclick="closeModal()">Annuler</button><button class="primary">Créer le livrable</button></div>
  </form>`);
}
function saveExtraDeliverable(sessionId,form){
  const session=sessionById(sessionId);
  if(state.role!=='amo'||!session||session.status==='Annulée')return;
  const values=new FormData(form);
  const title=String(values.get('title')||'').trim().slice(0,120),dueDate=String(values.get('dueDate')||'');
  const attachment=String(values.get('attachment')||''),responsible=String(values.get('responsible')||'');
  const allowedFormats=[...new Set(values.getAll('format').filter(value=>['file','link','text','audio'].includes(String(value))))];
  const assignment=db.assignments.find(a=>a.id===responsible&&a.sessionId===sessionId&&['Confirmée','Réalisée','À revalider'].includes(a.status));
  if(!title||!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!allowedFormats.length||!['formation','session','assignment'].includes(attachment))return flash('Renseignez le nom, l’échéance et les formats.');
  if((responsible!=='amo'||attachment==='assignment')&&!assignment)return flash('Choisissez le formateur affecté.');
  const attachmentId=attachment==='formation'?session.formationId:attachment==='session'?sessionId:assignment.id;
  const duplicate=db.deliverables.some(d=>d.title.toLowerCase()===title.toLowerCase()&&d.attachment?.kind===attachment&&d.attachment.id===attachmentId);
  if(duplicate)return flash('Ce livrable existe déjà sur ce rattachement.');
  const id='D'+crypto.randomUUID();
  db.deliverables.push({id,title,description:String(values.get('description')||'').trim().slice(0,2000),type:'COMPLEMENT',formationId:session.formationId,sessionId,dueDate,owner:assignment?'formateur':'interne',trainerId:assignment?.trainerId,attachment:{kind:attachment,id:attachmentId},allowedFormats,noteOptional:!values.has('requiresNote'),requiresReview:values.has('requiresReview'),status:'À fournir',versions:[]});
  log('Livrable complémentaire créé',id);
  openModal('document-preview',id);
}

function reviewDocumentDialog(m){let d=db.deliverables.find(x=>x.id===m.id);return modalBox('Vérifier un livrable','Choisissez une décision pour la version déposée.',`<div class="info"><small>Livrable</small><strong>${esc(d.title)}</strong></div><label class="form-label" for="review-comment">Motif du refus (facultatif)</label><textarea class="field" id="review-comment" placeholder="Ajouter un motif…"></textarea><div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="secondary" onclick="reviewDoc('${d.id}','Refusé')">Refuser</button><button class="primary" onclick="reviewDoc('${d.id}','Validé')">Valider (démo)</button></div>`)}

function deliveryHeading(person){
  const title=person?'Mes <em>livrables.</em>':'Livrables &amp; <em>bilans.</em>';
  const description=person?'Documents attendus pour vos missions, regroupés par client, avec leur état de dépôt et de validation.':
    'Tableau de conformité par formation : audit, cadrage, programme, support et bilan. Ouvrez une case pour valider, refuser ou relancer.';
  return `<header class="delivery-heading"><p>${person?'Portail formateur':'Certif-ia / Espace interne'}</p><h1>${title}</h1><div>${description}</div></header>`;
}
const deliveryStates={
  late:['bad','En retard'],review:['v','À valider'],refused:['warn','Refusé'],
  todo:['todo','À fournir'],approved:['ok','Validé'],na:['na','Non requis']
};
const deliveryOrder=['late','review','refused','todo','approved','na'];
const deliveryColumns=[['AUDIT','Audit'],['CADRAGE','Note de cadrage'],['PROGRAMME','Programme'],['SUPPORT','Support pédagogique'],['BILANS','Bilan']];
function deliveryState(doc,today){
  if(!doc||['Non applicable','Annulé'].includes(doc.status))return 'na';
  if(doc.status==='Validé'&&docConformity(doc)==='ok')return 'approved';
  if(['Refusé','Correction demandée','À corriger'].includes(doc.status)||docConformity(doc)==='part')return 'refused';
  if(['Déposé','En vérification'].includes(doc.status))return 'review';
  return doc.dueDate&&doc.dueDate<today?'late':'todo';
}
function deliveryDescription(doc,key,today){
  const latest=doc.versions.at(-1);
  if(key==='late')return Math.round((Date.parse(today)-Date.parse(doc.dueDate))/86400000)+' j de retard';
  if(key==='review')return latest?.filename?'Déposé · '+latest.filename:'Déposé';
  if(key==='refused')return 'Nouvelle version attendue';
  if(key==='todo')return doc.dueDate?'Avant le '+fmtDate(doc.dueDate,{day:'numeric',month:'short'}):'';
  return key==='approved'&&doc.dueDate?fmtDate(doc.dueDate,{day:'numeric',month:'short'}):'';
}
function deliveryDocAction(doc,person){
  if(person&&!doc.id)return doc.owner==='formateur'&&doc.status!=='Non applicable'?
    `createTrainerDocument(${Number(doc.sessionId)},'${esc(doc.type)}')`:'';
  const id=doc.id||[doc.formationId,docCategory(doc),doc.sessionId].join(':');
  return `openModal('document-preview','${esc(id)}')`;
}
function deliveryProgress(entries, person=false){
  const required=entries.filter(item=>item.key!=='na');
  const approved=required.filter(item=>item.key==='approved');
  return {required,approved,count:approved.length+'/'+required.length,markup:person
    ?`<div class="delivery-progress" role="progressbar" aria-label="Livrables validés" aria-valuenow="${approved.length}" aria-valuemax="${required.length||1}"><i style="width:${required.length?100*approved.length/required.length:0}%"></i></div>`
    :`<div class="delivery-dbar" aria-hidden="true">${required.map(({key})=>`<i class="delivery-k-${deliveryStates[key][0]}"></i>`).join('')}</div>`};
}
function deliveryDossierData(formation,person,today){
  const sessions=db.sessions.filter(session=>session.formationId===formation.id&&session.status!=='Annulée'&&(!person||trainerSessionAccess(session.id)));
  sessions.sort((a,b)=>a.date.localeCompare(b.date));
  const docs=formationDocumentSlots(formation,person).filter(doc=>!person||!doc.id||trainerCanReadDocument(doc));
  const entries=docs.map(doc=>({doc,key:deliveryState(doc,today)}))
    .sort((a,b)=>deliveryOrder.indexOf(a.key)-deliveryOrder.indexOf(b.key));
  const categories=deliveryColumns.flatMap(([category,label])=>{
    const candidates=entries.filter(item=>docCategory(item.doc)===category);
    if(!candidates.length)return [];
    const consult=person&&['AUDIT','CADRAGE'].includes(category);
    const first=consult?candidates.find(item=>['approved','review'].includes(item.key))||candidates[0]:candidates[0];
    return [{...first,label,total:candidates.length}];
  });
  return {formation,sessions,entries,categories,name:clientOf(formation).name,subtitle:formation.title+' · '+sessions.map(session=>fmtDate(session.date,{day:'numeric',month:'short'})).join(', ')};
}
function deliveryCell(entries,label,today){
  if(!entries.length)return '<span class="delivery-dst delivery-k-na"><i></i><b>—</b></span>';
  const {doc,key}=entries[0];
  const [tone,status]=deliveryStates[key];
  const action=entries.length>1?`openDocumentCell('${esc(doc.formationId)}','${esc(docCategory(doc))}')`:deliveryDocAction(doc,false);
  const caption=entries.length>1?entries.length+' pièces':key==='review'?'Déposé':deliveryDescription(doc,key,today);
  return `<button class="delivery-dst delivery-k-${tone}" onclick="${action}" aria-label="${esc(label+': '+status)}"><i></i><b>${status}</b>${caption?`<small>${esc(caption)}</small>`:''}</button>`;
}
function deliveryMobileDossier(group,today){
  const {formation,categories,name,subtitle}=group;
  const {required,approved,markup}=deliveryProgress(categories);
  const remaining=required.filter(({key})=>key!=='approved').sort((a,b)=>deliveryOrder.indexOf(a.key)-deliveryOrder.indexOf(b.key));
  const row=({doc,key,label:title,total},sub=false)=>{
    const [tone,label]=deliveryStates[key];
    const action=total>1?`openDocumentCell('${esc(formation.id)}','${esc(docCategory(doc))}')`:deliveryDocAction(doc,false);
    return `<button class="delivery-drow delivery-k-${tone} ${sub?'delivery-sub':''}" onclick="${action}">
     <i></i><span class="grow"><span class="delivery-title">${esc(title)}</span><span class="delivery-copy">${esc(sub?doc.versions.at(-1)?.filename||'':deliveryDescription(doc,key,today))}</span></span>${sub?'':`<b>${label}</b>`}${mobileIcon('chevron',15)}</button>`;
  };
  return `<article class="delivery-dossier">
   <button class="delivery-dos-h" onclick="openFormation('${esc(formation.id)}')"><span class="grow"><strong>${esc(name)}</strong><small>${esc(subtitle)}</small></span><span class="delivery-dos-n ${required.length&&approved.length===required.length?'delivery-done':''}">${approved.length}<small>/${required.length}</small></span></button>
   ${markup}${remaining.map(item=>row(item)).join('')}
   ${approved.length?`<details class="delivery-validated"><summary class="delivery-drow delivery-k-ok"><i></i><span class="grow delivery-copy">${remaining.length?'':'Dossier complet · '}${esc(approved.map(item=>item.label).join(', '))} ${approved.length>1?'validés':'validé'}</span>${mobileIcon('chevron',15)}</summary>${approved.map(item=>row(item,true)).join('')}</details>`:''}</article>`;
}
function setDeliveryFilter(filter){
  if(!['all','review','late','refused'].includes(filter))return;
  state.deliveryFilter=filter;
  render();
  document.querySelector(`.delivery-chips button[data-filter="${filter}"]`)?.focus({preventScroll:true});
}
function documentsPage(){
  const today=parisToday();
  const groups=formations.filter(formation=>formation.status!=='Annulée').map(formation=>deliveryDossierData(formation,false,today));
  const entries=groups.flatMap(group=>group.categories);
  const filter=state.deliveryFilter||'all';
  const visible=groups.filter(group=>filter==='all'||group.categories.some(entry=>entry.key===filter));
  const filters=[['all','Tous les dossiers'],['review','À valider'],['late','En retard'],['refused','Refusés']];
  const count=key=>entries.filter(entry=>entry.key===key).length;
  return `<div class="claude-docs delivery-amo">${deliveryHeading(false)}
   <div class="delivery-kpis">${[['review','À valider',count('review'),'dépôts en attente'],['late','En retard',count('late'),'échéance dépassée'],['refused','Refusés',count('refused'),'à corriger'],['all','Validés',count('approved'),'sur '+(entries.length-count('na'))+' attendus']].map(([key,title,value,caption])=>`<button class="delivery-kpi" onclick="setDeliveryFilter('${key}')"><small>${title}</small><strong class="${key==='late'?'delivery-red':''}">${value}</strong><span>${caption}</span></button>`).join('')}</div>
   <div class="delivery-chips" role="group" aria-label="Filtrer les dossiers">${filters.map(([key,label])=>`<button data-filter="${key}" aria-pressed="${filter===key}" onclick="setDeliveryFilter('${key}')">${label}</button>`).join('')}</div>
   ${visible.length?`<div class="delivery-card delivery-desktop"><table class="delivery-table"><thead><tr><th>Formation</th>${deliveryColumns.map(([,label])=>`<th>${label}</th>`).join('')}<th>Progression</th></tr></thead><tbody>${visible.map(group=>{
      const {required,approved,markup}=deliveryProgress(group.categories);
      return `<tr><td><button class="delivery-formation" onclick="openFormation('${esc(group.formation.id)}')">${esc(group.name)}</button><div class="delivery-copy">${esc(group.subtitle)}</div></td>${deliveryColumns.map(([category,label])=>`<td>${deliveryCell(group.entries.filter(item=>docCategory(item.doc)===category),label,today)}</td>`).join('')}<td class="delivery-progress-cell">${markup}<div class="delivery-copy">${approved.length}/${required.length} validés</div></td></tr>`;
    }).join('')}</tbody></table></div><div class="delivery-mobile">${visible.map(group=>deliveryMobileDossier(group,today)).join('')}</div>`:'<div class="delivery-card delivery-empty">Aucun dossier pour ce filtre.</div>'}
   <details class="delivery-tools" ${state.deliveryAmoTools?'open':''} ontoggle="state.deliveryAmoTools=this.open"><summary>Autres vues et suivi des relances</summary>${documentsOperationalView()}</details></div>`;
}
function trainerDeliveryRow({doc,key,label,total},consult=false){
  const [tone,status]=deliveryStates[key];
  const version=doc.versions.at(-1);
  const action=!consult&&total>1?`openTrainerFolder('${esc(doc.formationId)}')`:deliveryDocAction(doc,true);
  const category=docCategory(doc);
  const title=consult?(category==='AUDIT'?'Audit client':'Note de cadrage'):label;
  const readable=consult&&version&&['approved','review'].includes(key);
  const caption=consult
    ?readable?version.filename:category==='AUDIT'?'Partagé par votre AMO avant le call':'Générée à partir de l’audit'
    :doc.status==='Refusé'&&version?.comment?'Motif : '+version.comment:version?.filename||(doc.dueDate?'Échéance '+fmtDate(doc.dueDate,{day:'numeric',month:'short'}):'');
  const tag=action?'button':'div';
  return `<${tag} class="delivery-list-i" ${action?`onclick="${action}"`:''}>
   ${consult?`<span class="delivery-eye ${readable?'delivery-k-ok':''}">${mobileIcon('eye',15)}</span>`:''}
   <span class="grow"><strong>${esc(title)}</strong><small>${esc(caption)}</small></span>
   <span class="delivery-pill delivery-k-${consult?(readable?'ok':'na'):tone}">${consult?(readable?'À consulter':'En attente'):status}</span></${tag}>`;
}
function trainerDocs(){
  const today=parisToday();
  const groups=formations.map(formation=>deliveryDossierData(formation,true,today)).filter(group=>group.sessions.length)
    .sort((a,b)=>String(b.sessions[0].date).localeCompare(a.sessions[0].date));
  return `<div class="claude-docs delivery-trainer">${deliveryHeading(true)}
    <div class="delivery-training-grid">${groups.map(group=>{
      const consult=group.categories.filter(({doc})=>['AUDIT','CADRAGE'].includes(docCategory(doc)));
      const deposit=group.categories.filter(({doc})=>!['AUDIT','CADRAGE'].includes(docCategory(doc)));
      const {markup,count}=deliveryProgress(deposit,true);
      return `<section class="delivery-card"><header class="delivery-card-h"><div><h2>${esc(group.name)}</h2><p>${esc(group.subtitle)}</p></div><span>${count}</span></header>
       <div class="delivery-training-progress">${markup}</div>
       ${consult.length?`<h3 class="delivery-section-label">À consulter</h3>${consult.map(item=>trainerDeliveryRow(item,true)).join('')}`:''}
       <h3 class="delivery-section-label">À déposer</h3>${deposit.map(item=>trainerDeliveryRow(item)).join('')}</section>`;
    }).join('')||'<div class="delivery-card delivery-empty">Aucun dossier accessible pour vos missions.</div>'}</div>
    <details class="delivery-tools" ${state.deliveryTrainerTools||state.trainerDocsFilter==='open'?'open':''} ontoggle="state.deliveryTrainerTools=this.open"><summary>Autres vues et bilans</summary>${trainerDocsOperationalView()}</details></div>`;
}
