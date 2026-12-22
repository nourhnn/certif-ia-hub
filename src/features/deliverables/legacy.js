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
  // Photos are not collected by the Hub yet in the real beta (Nour, 22 Dec 2026).
  if(window.HubRuntime?.mode!=='real'&&photoOwner&&(trainerId===null||trainerId===photoOwner)&&!extras.some(d=>docCategory(d)==='PHOTOS')){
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
  // No accompanying note on deposits any more (Nour, 21 Dec 2026): the file speaks for itself.
  const note='';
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
    ${formats.length>1?`<div class="seg-group upload-format-seg" role="group" aria-label="Mode de dépôt">${formats.map(format=>`<button type="button" data-format="${format}" aria-pressed="${format===initialFormat}" onclick="setDepositFormat('${format}')">${({file:'Fichier',link:'Lien',text:'Texte',audio:'Vocal',note:'Note seule'})[format]}</button>`).join('')}</div>`:''}<input type="hidden" id="upload-format" value="${initialFormat}">
    <label class="form-label" id="upload-content-field" ${!['link','text'].includes(initialFormat)?'hidden':''}><span id="upload-content-label">${initialFormat==='link'?'Lien HTTPS':'Texte à déposer'}</span><textarea class="field" id="upload-content" maxlength="12000"></textarea></label>
    <div class="upload-drop" id="upload-drop" ${initialBinary?'':'hidden'} ondragover="event.preventDefault();this.classList.add('drag-active')" ondragleave="this.classList.remove('drag-active')" ondrop="event.preventDefault();this.classList.remove('drag-active');selectUploadFile(event.dataTransfer.files[0])">
      <span class="upload-drop-ico" id="upload-drop-ico" aria-hidden="true">${mobileIcon('docs',24)}</span><strong id="upload-drop-title">Glissez votre fichier ici</strong><span id="upload-file-formats">${initialFormat==='audio'?'Fichier audio':'PDF, Word, PowerPoint, Excel, PNG ou JPEG'}</span>
      <span id="upload-selection" class="upload-file-name" role="status" hidden></span>
      <label for="upload-file" class="secondary tiny" id="upload-browse">Parcourir les fichiers</label><input id="upload-file" class="upload-input" type="file" accept="${depositFileAccept(initialFormat)}" onchange="selectUploadFile(this.files[0])">
    </div>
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
  $('upload-format').value=format;
  document.querySelectorAll('.upload-format-seg [data-format]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.format===format)));
  $('upload-drop').hidden=!binary;
  $('upload-content-field').hidden=!['link','text'].includes(format);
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
  selection.textContent=valid?`${file.name} · ${new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(Math.max(1,file.size/1024))} Ko`:file?'Ce format de fichier n’est pas accepté.':'';
  selection.hidden=!file;
  selection.toggleAttribute('data-error',Boolean(file&&!valid));
  $('upload-drop')?.classList.toggle('has-file',valid);
  const title=$('upload-drop-title'),formatsLine=$('upload-file-formats'),browse=$('upload-browse'),ico=$('upload-drop-ico');
  if(title)title.textContent=valid?'Fichier prêt à déposer':'Glissez votre fichier ici';
  if(formatsLine)formatsLine.hidden=valid;
  if(browse)browse.textContent=valid?'Changer de fichier':'Parcourir les fichiers';
  if(ico)ico.innerHTML=mobileIcon(valid?'check':'docs',24);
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

function trainerDocsOperationalView(scope='all'){
  const view=state.trainerDocsView||'folders',filter=state.trainerDocsFilter,listed=view==='list',today=parisToday();
  const inScope=s=>scope==='upcoming'?s.date>=today:scope==='past'?s.date<today:true;
  const sessions=db.sessions.filter(s=>trainerSessionAccess(s.id)&&s.status!=='Annulée'&&inScope(s))
    .sort((a,b)=>scope==='upcoming'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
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
  return scope==='past'?content:`${views}${filters}${content}`;
}

/** Mission folder (Nour, 21 Dec 2026): same design as « Livrables & bilans », one formation at a time. */
function trainerFolder(){
  const today=parisToday();
  const session=sessionById(state.selectedDocGroup);
  const formation=session?formOf(session):formations.find(f=>f.id===state.selectedDocGroup);
  if(!formation)return '<p class="empty">Aucun dossier accessible pour cette mission.</p>';
  const group=deliveryDossierData(formation,true,today);
  if(!group.sessions.length)return '<p class="empty">Aucun dossier accessible pour cette mission.</p>';
  const seen=new Map();
  for(const item of group.entries){
    const key=docCategory(item.doc)+':'+(item.doc.id||item.doc.type||item.doc.title);
    const known=seen.get(docCategory(item.doc));
    if(!known||(!known.doc.id&&item.doc.id))seen.set(docCategory(item.doc),item);
    void key;
  }
  const entries=[...seen.values()].filter(item=>item.key!=='na');
  const amo=item=>item.doc.owner==='interne'||['AUDIT'].includes(docCategory(item.doc))&&item.doc.owner!=='formateur';
  const consult=entries.filter(amo),mine=entries.filter(item=>!amo(item));
  const deposit=mine.filter(item=>item.key!=='approved'),approvedList=mine.filter(item=>item.key==='approved');
  const {required,approved}=deliveryProgress(group.categories,true);
  const ratio=required.length?approved.length/required.length:0,dash=(138.2*ratio).toFixed(1);
  const pill={late:['bad','En retard'],refused:['warn','À corriger'],todo:['todo','À déposer'],review:['v','En vérification'],approved:['ok','Validé']};
  const dayBox=date=>date?`<span class="ldx-date"><strong>${Number(date.slice(8))}</strong><small>${esc(fmtDate(date,{month:'short'}).replace('.',''))}</small></span>`:'<span class="ldx-date"><strong>—</strong></span>';
  const row=({doc,key},cta)=>`<button class="ldx-row ${['late','refused'].includes(key)?'ldx-row-late':''}" onclick="${deliveryDocAction(doc,true)}">${dayBox(doc.dueDate)}
    <span class="ldx-main"><strong>${esc(doc.title||docCategory(doc))}</strong><small>${esc(doc.filedInDrive?'Déjà dans le Drive Certif-IA':deliveryDescription(doc,key,today)||'')}</small></span>
    ${cta&&['late','refused','todo'].includes(key)?`<span class="ldx-cta">${key==='refused'?'Corriger':'Déposer'}</span>`:`<span class="ldx-pill ldx-k-${(pill[key]||pill.todo)[0]}">${doc.filedInDrive?'Dans le Drive':(pill[key]||pill.todo)[1]}</span>`}</button>`;
  const feedback=group.sessions.flatMap(s=>trainerFeedbackDays(s).map(day=>({session:s,day,date:shiftDate(s.date,day-1),record:feedbackRecord(s.id,day,state.trainerId)})));
  const range=group.sessions[0].date===group.sessions.at(-1).date?fmtDate(group.sessions[0].date,{day:'numeric',month:'long'}):fmtDate(group.sessions[0].date,{day:'numeric'})+' – '+fmtDate(group.sessions.at(-1).date,{day:'numeric',month:'long'});
  const section=(title,items)=>items?`<section class="ldx-section"><div class="ldx-section-h"><h2>${title}</h2></div><div class="ldx-list">${items}</div></section>`:'';
  return `<div class="claude-docs delivery-trainer ldx ldx-folder">
    <button class="ldx-back" onclick="go('trainer-docs')">${mobileIcon('back',15)} Livrables &amp; bilans</button>
    <header class="ldx-folder-h">
      <span class="ldx-ring ldx-ring-lg" role="img" aria-label="${approved.length} sur ${required.length} validés"><svg width="64" height="64" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22"/>${ratio?`<circle class="ldx-ring-v" cx="26" cy="26" r="22" stroke-dasharray="${dash} 138.2" transform="rotate(-90 26 26)"/>`:''}</svg><b>${approved.length}/${required.length}</b></span>
      <div class="ldx-main"><p class="ldx-eyebrow">${esc(range)}</p><h1>${esc(group.name)}</h1><small>${esc(formation.title)}${formation.location?' · '+esc(formation.location):''}</small></div>
    </header>
    <div class="ldx-grid">
      <div class="ldx-col">
        ${section('À déposer',deposit.map(item=>row(item,true)).join(''))||'<div class="ldx-empty"><strong>Tout est déposé</strong><span>Plus rien à fournir pour cette mission.</span></div>'}
        ${section('Retours formateur',feedback.map(({session:s,day,date,record})=>`<button class="ldx-row" onclick="openModal('trainer-feedback','${s.id}:${day}:${state.trainerId}')">${dayBox(date)}<span class="ldx-main"><strong>Retour formateur${trainerFeedbackDays(s).length>1?' J'+day:''}</strong><small>${record?.sentAt?'Transmis':date>today?'À rédiger après la session':record?'Brouillon en cours':'À rédiger'}</small></span><span class="ldx-cta ldx-cta-soft">${record?.sentAt?'Consulter':record?'Reprendre':'Rédiger'}</span></button>`).join(''))}
      </div>
      <div class="ldx-col">
        ${section('À consulter',consult.map(({doc,key})=>`<button class="ldx-row" onclick="${deliveryDocAction(doc,true)}"><span class="ldx-ico" aria-hidden="true">${mobileIcon('eye',16)}</span><span class="ldx-main"><strong>${esc(doc.title||docCategory(doc))}</strong><small>${['approved','review'].includes(key)?'Partagé par votre AMO':'Pas encore partagé'}</small></span>${['approved','review'].includes(key)?'<span class="ldx-cta ldx-cta-soft">Ouvrir</span>':'<span class="ldx-pill ldx-k-na">En attente</span>'}</button>`).join(''))}
        ${section('Validés',approvedList.map(item=>row(item,false)).join(''))}
      </div>
    </div></div>`;
}


function sessionFeedbackDeliverables(session){
 return db.assignments.filter(a=>a.sessionId===session.id&&['Confirmée','Réalisée','À revalider'].includes(a.status)).map(a=>trainerFeedbackDays(session).map(day=>{
 const feedback=feedbackRecord(session.id,day,a.trainerId),sent=!!feedback?.sentAt;
 return `<div class="doc-row pd-feedback-document"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><strong>Retour formateur${trainerFeedbackDays(session).length>1?' J'+day:''}</strong><div class="item-sub">${esc(trainerById(a.trainerId)?.name||'Formateur')} · ${fmtDate(shiftDate(session.date,day-1))}</div></div>${badge(sent?'Reçu':'À fournir')}${sent?`<button class="secondary tiny" onclick="openModal('trainer-feedback','${session.id}:${day}:${a.trainerId}')">Lire</button>`:''}</div>`;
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
  const title='Livrables &amp; <em>bilans.</em>';
  const description=person?'Vos dossiers de mission à venir : documents à consulter, à déposer et retours à rédiger. Les missions passées sont en bas de page.':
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
/**
 * Trainer « Livrables & bilans » (Nour, 21 Dec 2026, direction D): what to do, sorted by due date,
 * then the missions as a timeline (upcoming / past) with one progress ring per formation.
 * A document shared by the days of one formation counts once.
 */
function trainerTodoDocs(today=parisToday()){
  const unique=new Map();
  for(const doc of trainerDocuments()){
    const key=doc.formationId+':'+docCategory(doc);
    const state=deliveryState(doc,today);
    const known=unique.get(key);
    if(!known||(known.key==='approved'&&state!=='approved')||(doc.id&&!known.doc.id))unique.set(key,{doc,key:state});
  }
  return [...unique.values()];
}
function trainerFeedbackTodo(today=parisToday()){
  const limit=shiftDate(today,30);
  return db.sessions.filter(s=>s.status!=='Annulée'&&trainerSessionAccess(s.id)).flatMap(session=>trainerFeedbackDays(session).map(day=>{
    const date=shiftDate(session.date,day-1),record=feedbackRecord(session.id,day,state.trainerId);
    return {session,day,date,record};
  })).filter(item=>!item.record?.sentAt&&item.date<=limit);
}
function trainerDocs(){
  const today=parisToday();
  const docs=trainerTodoDocs(today);
  const open=docs.filter(item=>['late','refused','todo'].includes(item.key));
  // « À faire » keeps what is urgent (Nour, 21 Dec 2026): late, to correct, or due within 7 days.
  const soon=shiftDate(today,7);
  const urgent=open.filter(item=>item.key!=='todo'||(item.doc.dueDate&&item.doc.dueDate<=soon));
  const done=docs.filter(item=>item.key==='approved');
  const feedback=trainerFeedbackTodo(today).filter(item=>item.date<=today);
  const later=open.length-urgent.length;
  const late=open.filter(item=>item.key==='late'||item.key==='refused').length;
  const pill={late:['bad','En retard'],refused:['warn','À corriger'],todo:['todo','À déposer']};
  const dayBox=date=>date?`<span class="ldx-date"><strong>${Number(date.slice(8))}</strong><small>${esc(fmtDate(date,{month:'short'}).replace('.',''))}</small></span>`:'<span class="ldx-date"><strong>—</strong></span>';
  const rows=[
    ...urgent.map(({doc,key})=>({sort:(key==='todo'?'1':'0')+(doc.dueDate||'9999'),html:`<button class="ldx-row ${key!=='todo'?'ldx-row-late':''}" onclick="${deliveryDocAction(doc,true)}">
      ${dayBox(doc.dueDate)}<span class="ldx-main"><strong>${esc(doc.title||docCategory(doc))}</strong><small>${esc(clientOf(formations.find(f=>f.id===doc.formationId)||formOf(sessionById(doc.sessionId))).name)}</small></span>
      <span class="ldx-pill ldx-k-${pill[key][0]}">${pill[key][1]}</span></button>`})),
    ...feedback.map(({session,day,date,record})=>({sort:'1'+date,html:`<button class="ldx-row" onclick="openModal('trainer-feedback','${session.id}:${day}:${state.trainerId}')">
      ${dayBox(date)}<span class="ldx-main"><strong>Retour formateur${trainerFeedbackDays(session).length>1?' J'+day:''}</strong><small>${esc(clientOf(formOf(session)).name)} · ${date>today?'à rédiger après la session':record?'brouillon en cours':'à rédiger'}</small></span>
      <span class="ldx-pill ldx-k-v">${record?'Reprendre':'À rédiger'}</span></button>`})),
  ].sort((x,y)=>x.sort.localeCompare(y.sort));
  const dueSoon=urgent.length-late;
  const summary=[late?`<span class="ldx-late">${late} en retard</span>`:'',dueSoon?`${dueSoon} à déposer cette semaine`:'',feedback.length?`${feedback.length} retour${feedback.length>1?'s':''} à rédiger`:''].filter(Boolean).join(' · ')||'Rien d’urgent';
  const groups=formations.map(formation=>deliveryDossierData(formation,true,today)).filter(group=>group.sessions.length);
  const upcoming=groups.filter(group=>group.sessions.some(s=>s.date>=today)).sort((a,b)=>a.sessions[0].date.localeCompare(b.sessions[0].date));
  const past=groups.filter(group=>!group.sessions.some(s=>s.date>=today)).sort((a,b)=>b.sessions.at(-1).date.localeCompare(a.sessions.at(-1).date));
  const period=state.trainerDocsPeriod==='past'?'past':'upcoming';
  const list=period==='past'?past:upcoming;
  const range=sessions=>{const first=sessions[0].date,last=sessions.at(-1).date;return first===last?fmtDate(first,{day:'numeric',month:'short'}):fmtDate(first,{day:'numeric'})+' – '+fmtDate(last,{day:'numeric',month:'short'});};
  const when=group=>{
    const first=group.sessions[0].date,last=group.sessions.at(-1).date;
    if(last<today)return 'Terminée · '+range(group.sessions);
    if(first<=today)return 'En cours · '+range(group.sessions);
    const days=Math.round((Date.parse(first)-Date.parse(today))/86400000);
    return (days===1?'Demain':'Dans '+days+' jours')+' · '+range(group.sessions);
  };
  const tone={late:'bad',refused:'warn',todo:'todo',review:'v',approved:'ok',na:'na'};
  const card=group=>{
    const {required,approved}=deliveryProgress(group.categories,true);
    const ratio=required.length?approved.length/required.length:0,dash=(138.2*ratio).toFixed(1);
    const location=group.formation.location?' · '+group.formation.location.split(',').at(-1).trim():'';
    return `<li class="ldx-mission ${period==='past'?'ldx-mission-past':''}"><span class="ldx-when">${esc(when(group))}</span>
      <article class="ldx-card"><header class="ldx-card-h">
        <span class="ldx-ring" role="img" aria-label="${approved.length} sur ${required.length} validés"><svg width="48" height="48" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22"/>${ratio?`<circle class="ldx-ring-v" cx="26" cy="26" r="22" stroke-dasharray="${dash} 138.2" transform="rotate(-90 26 26)"/>`:''}</svg><b>${approved.length}/${required.length}</b></span>
        <span class="ldx-main"><strong>${esc(group.name)}</strong><small>${esc(group.formation.title)}${esc(location)}</small></span></header>
        <div class="ldx-chips">${group.categories.map(({doc,key,label})=>`<span class="ldx-chip ldx-k-${tone[key]}">${esc(label)}${key==='approved'?' ✓':key==='na'?'':''}</span>`).join('')}</div>
        <button class="ldx-open" onclick="openTrainerFolder('${esc(group.formation.id)}')">Ouvrir le dossier ${mobileIcon('chevron',14)}</button>
      </article></li>`;
  };
  return `<div class="claude-docs delivery-trainer ldx">
    <header class="ldx-head"><p>Portail formateur</p><h1>Livrables <em>&amp; bilans</em></h1><div class="ldx-summary">${summary}</div></header>
    <div class="ldx-grid">
      <div class="ldx-col">
        <section class="ldx-section"><div class="ldx-section-h"><h2>À faire</h2><span>retards et 7 prochains jours</span></div>
          ${rows.length?`<div class="ldx-list">${rows.map(r=>r.html).join('')}</div>`:'<div class="ldx-empty"><strong>Rien d’urgent</strong><span>Aucun retard ni échéance dans les 7 prochains jours.</span></div>'}
          ${later?`<p class="ldx-later">${later} autre${later>1?'s':''} document${later>1?'s':''} à préparer plus tard, dans chaque dossier.</p>`:''}
        </section>
        ${done.length?`<details class="ldx-done"><summary class="ldx-done-s"><span class="ldx-done-i" aria-hidden="true">${mobileIcon('check',14)}</span><span class="ldx-main">Déjà fait · ${done.length} document${done.length>1?'s':''} validé${done.length>1?'s':''}</span><span class="ldx-link">Voir</span></summary>
          <div class="ldx-list">${done.map(({doc})=>`<button class="ldx-row" onclick="${deliveryDocAction(doc,true)}">${dayBox(doc.dueDate)}<span class="ldx-main"><strong>${esc(doc.title||docCategory(doc))}</strong><small>${esc(clientOf(formations.find(f=>f.id===doc.formationId)||formOf(sessionById(doc.sessionId))).name)}</small></span><span class="ldx-pill ldx-k-ok">${doc.filedInDrive?'Dans le Drive':'Validé'}</span></button>`).join('')}</div></details>`:''}
      </div>
      <section class="ldx-section ldx-col"><div class="ldx-section-h"><h2>Mes missions</h2></div>
        <div class="ldx-seg" role="group" aria-label="Période"><button aria-pressed="${period==='upcoming'}" onclick="changeTab('trainerDocsPeriod','upcoming')">À venir · ${upcoming.length}</button><button aria-pressed="${period==='past'}" onclick="changeTab('trainerDocsPeriod','past')">Passées · ${past.length}</button></div>
        ${list.length?`<ol class="ldx-timeline">${list.map(card).join('')}</ol>`:`<div class="ldx-empty"><span>${period==='past'?'Aucune mission passée.':'Aucune mission à venir.'}</span></div>`}
      </section>
    </div></div>`;
}
