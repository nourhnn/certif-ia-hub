'use strict';
// Transitional classic script; declarations shared until ES module migration.
function openClient(id){state.selectedClient=id;go('client-detail')}
function clientCompanyFacts(d, compact=false){
  const fields=[
    ['Nom de domaine',d.domain?linkSafe(d.website,d.domain):''],
    ['Secteur d’activité',esc(d.industry)],
    ['Propriétaire de l’entreprise',esc(d.owner)],
    ['Type',esc(d.type)],
    ...(!compact?[['Contact',esc(d.contact)],['Adresse',esc(d.address)]]:[]),
    ['Ville',esc(d.city)],['État / Région',esc(d.region)],
    ['Code postal',esc(d.postalCode)],
    ['Nombre d’employés',esc(d.employees)],
    ['Chiffre d’affaires annuel',d.annualRevenue==null?'':esc(money(d.annualRevenue))],
    ['Fuseau horaire',esc(d.timeZone)],
    ['Page LinkedIn',d.linkedin?linkSafe(d.linkedin,'LinkedIn de l’entreprise'):''],
    ...(!compact?[['Référence CRM',esc(d.hubspot)]]:[])
  ];
  const visible=compact?fields.filter(([,value])=>value):fields;
  return `<dl class="client-facts client-company-facts">${visible.map(([label,value])=>
    `<div><dt>${label}</dt><dd>${value||'Non renseigné'}</dd></div>`).join('')}</dl>`;
}
function clientDirectoryCard(c){
  const d=clientDetails[c.id],fs=formations.filter(f=>f.clientId===c.id),ts=assignedTrainersOfClient(c.id);
  return `<article class="trainer-card trainer-directory-card client-directory-card">
    <div class="trainer-top"><span class="client-avatar" aria-hidden="true">${esc(c.name.slice(0,2).toUpperCase())}</span><div>
      <h3 class="trainer-name">${esc(c.name)}</h3><div class="trainer-meta">${esc([d.industry,d.city].filter(Boolean).join(' · '))}</div>
    </div></div>
    ${clientCompanyFacts(d,true)}
    <div class="tags">${ts.map(t=>`<span class="tag">${trainerName(t)}</span>`).join('')||'<span class="tag">Aucun formateur confirmé</span>'}</div>
    <div class="trainer-stats"><div><small>Formations</small><strong>${fs.length}</strong></div><div><small>Formateurs intervenus</small><strong>${ts.length}</strong></div></div>
    <div class="split-btns"><button class="secondary tiny" onclick="openClient('${c.id}')">Voir la fiche client</button></div>
  </article>`;
}
function clientsPage(){
  const rows=clients.filter(c=>{
    const d=clientDetails[c.id];
    const search=[c.name,d.industry,d.domain,d.city,d.owner].filter(Boolean).join(' ').toLowerCase();
    return (state.filter==='all'||d.city===state.filter)&&search.includes(state.search.trim().toLowerCase());
  });
  return `${intro('Annuaire <em>clients.</em>','Retrouvez les entreprises, leurs formations et les formateurs déjà mobilisés.')}
    ${filtersBar('Client, domaine, secteur…',[['all','Toutes les villes'],['Paris','Paris'],['Lyon','Lyon'],['Bordeaux','Bordeaux']])}
    <div class="toolbar"><div class="seg-group" role="group" aria-label="Affichage">
      <button aria-pressed="${state.clientView==='cards'}" onclick="changeTab('clientView','cards')">${mobileIcon('grid',16)} Cartes</button>
      <button aria-pressed="${state.clientView==='table'}" onclick="changeTab('clientView','table')">${mobileIcon('list',16)} Tableau</button>
    </div>${window.HubRuntime.mode==='real'?`<button class="secondary tiny" onclick="go('linking')">Rattacher les sources</button>`:'<span class="badge purple">HubSpot non connecté</span>'}</div>
    ${!rows.length?'<p class="empty">Aucun client trouvé.</p>':`<div class="cia-mobile-only">${window.HubComponents.renderDirectoryList(rows.map(c=>{
    const d=clientDetails[c.id];
    const clientFormations=new Set(formations.filter(f=>f.clientId===c.id).map(f=>f.id));
    const next=db.sessions.filter(session=>clientFormations.has(session.formationId)&&session.date>=parisToday()&&!['Annulée','Réalisée'].includes(session.status)).sort((a,b)=>a.date.localeCompare(b.date))[0];
    return {name:c.name,detail:[next?'Session le '+fmtDate(next.date,{day:'numeric',month:'short'}):'Aucune session à venir',d.city].filter(Boolean).join(' · '),
      action:`openClient('${c.id}')`,avatarHtml:`<span class="client-avatar directory-company-avatar" aria-hidden="true">${esc(c.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase())}</span>`};
  }))}</div><div class="cia-desktop-only">${state.clientView==='cards'?`<div class="trainer-grid">${rows.map(clientDirectoryCard).join('')}</div>`:`<div class="table-wrap"><table class="tbl"><thead><tr><th>Client</th><th>Secteur</th><th>Ville</th><th>Formations</th><th>Formateurs associés</th><th></th></tr></thead><tbody>${rows.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(clientDetails[c.id].industry)}</td><td>${esc(clientDetails[c.id].city||'—')}</td><td>${formations.filter(f=>f.clientId===c.id).length}</td><td>${assignedTrainersOfClient(c.id).length}</td><td><button class="ghost" onclick="openClient('${c.id}')">Voir ↗</button></td></tr>`).join('')}</tbody></table></div>`}</div>`} `;
}
function clientFicheTabs(c){
  const count=(db.clientFicheNotes?.[c.id]||[]).length;
  return [['formations','Formations'],['contacts','Interlocuteurs'],['documents','Documents'],['notes',count?`Notes (${count})`:'Notes'],['company','Entreprise']];
}
/** +33616830706 → +33 6 16 83 07 06; other formats are shown as written. */
function readablePhone(value){const digits=String(value||'').replace(/[^+0-9]/g,'');const french=digits.match(/^(?:\+33|0033|0)([1-9])(\d{2})(\d{2})(\d{2})(\d{2})$/);return french?`+33 ${french.slice(1).join(' ')}`:String(value||'');}
function clientFicheData(c){
  const formationsForClient=formations.filter(formation=>formation.clientId===c.id);
  const ids=new Set(formationsForClient.map(formation=>formation.id));
  const sessions=db.sessions.filter(session=>ids.has(session.formationId)&&session.status!=='Annulée')
    .sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
  return {formations:formationsForClient,ids,sessions};
}
function clientFicheSection(c,tab){
  const details=clientDetails[c.id]||{};
  const {ids,sessions,formations:clientFormations}=clientFicheData(c);
  if(tab==='contacts'&&Array.isArray(details.contacts)){
    // Real interlocutors (AMO): name, role and direct links; missing coordinates stay explicit.
    return `<h2 class="reference-fiche-sr">Interlocuteurs</h2>${details.contacts.length?`<div class="reference-fiche-group">${details.contacts.map(person=>`<div class="reference-fiche-row reference-contact-row"><span class="reference-fiche-ico">${mobileIcon('profile',16)}</span><div class="grow"><strong>${esc(person.name)}</strong><small>${esc([person.role,person.dealContact?'Contact de la transaction':''].filter(Boolean).join(' · ')||'Fonction non renseignée')}</small><div class="reference-contact-links">${safeContact(person.email,'email')}${person.phone?`<a class="text-link" href="tel:${esc(String(person.phone).replace(/[^+0-9]/g,''))}">${esc(readablePhone(person.phone))}</a>`:safeContact('', 'phone')}</div></div></div>`).join('')}</div>`:'<p class="empty">Aucun interlocuteur associé dans HubSpot.</p>'}`;
  }
  if(tab==='contacts'){
    return `<h2 class="reference-fiche-sr">Interlocuteurs</h2><div class="reference-fiche-group"><div class="reference-fiche-row"><span class="reference-fiche-ico">${mobileIcon('profile',16)}</span><div class="grow">${esc(details.contact||'Aucun interlocuteur renseigné.')}</div></div></div>`;
  }
  if(tab==='documents'&&window.HubRuntime.mode==='real'){
    // Real Drive documents: metadata only in the page, file served by an authorized route on demand.
    const kinds={AUDIT:'Audit',CADRAGE:'Cadrage',PROGRAMME:'Programme',SUPPORT:'Support',BILANS:'Bilan',AUTRE:'Document'};
    const docs=(window.HubDemoData.realDocuments||[]).filter(doc=>ids.has(doc.formationId));
    const unlinked=formations.filter(f=>ids.has(f.id)&&!f.driveFolderLinked);
    const notice=unlinked.length?`<p class="client-drive-missing" role="note">${mobileIcon('warning',16)} Aucun dossier Drive rattaché${unlinked.length<ids.size?' pour '+unlinked.map(f=>esc(f.title)).join(', '):''}. <button class="text-link" onclick="go('linking')">Rattacher les sources</button></p>`:'';
    return `<h2 class="reference-fiche-sr">Documents</h2>${notice}${docs.length?`<div class="reference-fiche-group">${docs.map(doc=>`<div class="reference-document-row"><button type="button" class="reference-fiche-row" onclick="hubDownloadDocument('${esc(doc.id)}',this)"><span class="reference-fiche-ico">${mobileIcon('docs',16)}</span><span class="grow"><strong>${esc(doc.title)}</strong><small>${esc([kinds[doc.kind]||'Document',doc.modifiedAt?'Modifié le '+fmtDate(doc.modifiedAt.slice(0,10)):'',doc.trainerVisible?'Partagé avec le formateur':'Réservé AMO'].filter(Boolean).join(' · '))}</small></span><span class="reference-download-label">Télécharger</span></button><button type="button" class="ghost tiny reference-share-toggle" onclick="hubShareDocument('${esc(doc.id)}',${doc.trainerVisible?'false':'true'})">${doc.trainerVisible?'Retirer le partage':'Partager au formateur'}</button></div>`).join('')}</div>`:'<p class="empty">Aucun document importé depuis Drive pour ce client.</p>'}`;
  }
  if(tab==='documents'){
    const docs=db.deliverables.filter(doc=>ids.has(doc.formationId)&&doc.versions?.length);
    return `<h2 class="reference-fiche-sr">Documents</h2>${docs.length?`<div class="reference-fiche-group">${docs.map(doc=>`<button class="reference-fiche-row" onclick="openModal('document-preview','${esc(doc.id)}')"><span class="reference-fiche-ico">${mobileIcon('docs',15)}</span><span class="grow"><strong>${esc(doc.versions.at(-1).filename||doc.title)}</strong><small>${esc(doc.title)}</small></span>${badge(doc.status)}</button>`).join('')}</div>`:'<p class="empty">Aucun document.</p>'}`;
  }
  if(tab==='company'&&window.HubRuntime.mode==='real')return clientRealCompany(details);
  if(tab==='notes'&&window.HubRuntime.mode==='real')return clientRealNotes(c);
  if(tab==='company')return `<h2 class="reference-fiche-label">Informations sur l’entreprise</h2>${clientCompanyFacts(details)}`;
  if(tab==='notes'){
    const notes=db.clientFicheNotes?.[c.id]||[];
    const observations=db.internalReviews.filter(record=>record.kind==='observation'&&ids.has(record.formationId));
    const rows=[
      ...notes.map(note=>({text:note.text,date:note.date,subtitle:'AMO'})),
      ...observations.map(record=>({text:record.reason,date:record.createdAt.slice(0,10),subtitle:trainerById(record.trainerId)?.name||'Formateur'}))
    ].sort((a,b)=>b.date.localeCompare(a.date));
    return `<div class="reference-fiche-note-head"><span>Notes internes : jamais visibles côté formateur.</span><button class="primary tiny" onclick="openClientFicheNote()">Nouvelle note</button></div>
      <form class="reference-fiche-note-form" hidden onsubmit="event.preventDefault();saveClientFicheNote(this)"><label>Note<textarea name="note" class="field" rows="4" maxlength="4000" required></textarea></label><button class="primary tiny" type="submit">Enregistrer</button></form>
      ${rows.length?`<div class="reference-fiche-group">${rows.map(note=>`<article class="reference-fiche-row"><span class="grow"><strong class="reference-note-text">${esc(note.text)}</strong><small>${fmtDate(note.date)} · ${esc(note.subtitle)}</small></span></article>`).join('')}</div>`:'<p class="empty">Aucune note.</p>'}`;
  }
  const today=parisToday();
  const next=sessions.filter(session=>session.date>=today&&session.status!=='Réalisée');
  const past=sessions.filter(session=>!next.includes(session)).reverse();
  // A formation known in the CRM but not yet scheduled stays visible, with its own status.
  const unscheduled=clientFormations.filter(formation=>!(formation.sessionIds||[]).length&&!db.sessions.some(session=>session.formationId===formation.id));
  const pending=unscheduled.length?`<div class="reference-fiche-group" aria-label="Formations sans session">${unscheduled.map(formation=>`<button type="button" class="reference-fiche-row" onclick="openFormation('${esc(formation.id)}')"><span class="grow"><strong>${esc(formation.title)}</strong><small>${esc(formation.status||'Sessions non planifiées')}</small></span>${mobileIcon('chevron',16)}</button>`).join('')}</div>`:'';
  return `<h2 class="reference-fiche-sr">Formations</h2>${clientSessionGroup('À venir',next,'upcoming')}${clientSessionGroup('Passées',past,'past')}${pending}${sessions.length||unscheduled.length?'':'<p class="empty">Ce client n’a pas encore de formation.</p>'}`;
}
/** Real client sheet, AMO only: HubSpot company profile and follow-up; a missing value stays explicit. */
function clientRealCompany(d){
  const row=(label,value)=>`<div><dt>${label}</dt><dd>${value||'<span class="client-fact-missing">Non renseigné</span>'}</dd></div>`;
  const when=value=>value?esc(fmtDate(value.slice(0,10),{day:'numeric',month:'long',year:'numeric'})):'';
  const employees=[Number.isFinite(d.employees)?`${d.employees} <small>fiche entreprise</small>`:'',Number.isFinite(d.employeesDeclared)?`${d.employeesDeclared} <small>déclarés dans la transaction</small>`:''].filter(Boolean).join('<span class="client-fact-sep">·</span>');
  const street=[d.address,[d.postalCode,d.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return `<section class="client-real-section"><h2 class="reference-fiche-label">Entreprise</h2>
    ${d.description?`<details class="client-description"><summary>${esc(d.description.split('\n')[0].slice(0,220))}${d.description.length>220||d.description.includes('\n')?'…':''}</summary><p>${esc(d.description)}</p></details>`:''}
    <dl class="client-facts client-company-facts">${row('Secteur d’activité',esc(d.industry))}${row('Effectif',employees)}${row('Création',d.foundedYear?esc(d.foundedYear):'')}${row('Type',esc(d.type))}${row('Site web',d.website?linkSafe(d.website,d.domain||d.website):'')}${row('LinkedIn',d.linkedin?linkSafe(d.linkedin,'Page de l’entreprise'):'')}</dl></section>
  <section class="client-real-section"><h2 class="reference-fiche-label">Siège</h2>
    <dl class="client-facts client-company-facts">${row('Adresse',esc(street))}${row('Région',esc([d.region,d.country].filter(Boolean).join(', ')))}${row('Lieu de formation',esc(d.trainingAddress))}</dl></section>
  <section class="client-real-section"><h2 class="reference-fiche-label">Suivi HubSpot</h2>
    <dl class="client-facts client-company-facts">${row('Propriétaire',esc(d.owner))}${row('Dernière activité',when(d.lastActivityAt))}${row('Dernier contact',when(d.lastContactedAt))}</dl>
    ${d.hubspotUrl?`<a class="secondary tiny client-hubspot-link" href="${esc(d.hubspotUrl)}" target="_blank" rel="noopener noreferrer">Ouvrir dans HubSpot ↗</a>`:''}</section>`;
}
/** HubSpot notes, read live on demand and kept only in memory for this page. */
function clientRealNotes(c){
  const cache=window.HubClientNotes||(window.HubClientNotes={});
  const entry=cache[c.id];
  if(!entry){cache[c.id]={state:'loading'};loadClientNotes(c.id);}
  const head=`<div class="reference-fiche-note-head"><span>Notes HubSpot de l’entreprise et de ses transactions. Réservées à l’AMO, jamais visibles côté formateur.</span><button class="ghost tiny" onclick="delete window.HubClientNotes['${esc(c.id)}'];render()">Actualiser</button></div>`;
  if(!entry||entry.state==='loading')return head+'<p class="empty" role="status">Chargement des notes HubSpot…</p>';
  if(entry.state==='error')return head+`<p class="empty" role="alert">${esc(entry.error)}</p>`;
  return head+(entry.notes.length?`<div class="reference-fiche-group">${entry.notes.map(note=>`<article class="reference-fiche-row client-hubspot-note"><span class="grow"><span class="client-note-text">${esc(note.text)}</span><small>${note.at?esc(fmtDate(note.at.slice(0,10),{day:'numeric',month:'long',year:'numeric'})):'Date inconnue'} · HubSpot</small></span></article>`).join('')}</div>`:'<p class="empty">Aucune note HubSpot pour ce client.</p>');
}
async function loadClientNotes(clientId){
  const cache=window.HubClientNotes;
  try{
    const token=JSON.parse(localStorage.getItem('certifia-hub-auth')||'null')?.accessToken||'';
    const response=await fetch('/api/beta/client-notes?clientId='+encodeURIComponent(clientId),{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    const body=await response.json().catch(()=>({}));
    cache[clientId]=response.ok?{state:'ok',notes:Array.isArray(body.notes)?body.notes:[]}:{state:'error',error:body.error||'Notes HubSpot indisponibles.'};
  }catch{cache[clientId]={state:'error',error:'Notes HubSpot indisponibles.'};}
  if(state.selectedClient===clientId)render();
}
function clientDetail(){
  if(state.role!=='amo')return '<p class="empty">Accès réservé à l’équipe interne.</p>';
  const c=clientById(state.selectedClient)||clients[0],d=clientDetails[c.id]||{};
  const count=clientFicheData(c).formations.length;
  const tabs=clientFicheTabs(c);
  const tab=state.clientFicheId===c.id&&tabs.some(([key])=>key===state.clientFicheTab)?state.clientFicheTab:'formations';
  const actions=[
    // A tel: or mailto: link does nothing on a computer without a phone or mail app: offer real choices instead.
    referenceFicheAction('Appel','phone',clientReachable(d,'phone')?"openModal('client-fiche-contact','phone')":"selectClientFicheTab('contacts')"),
    referenceFicheAction('E-mail','mail',clientReachable(d,'email')?"openModal('client-fiche-contact','email')":"selectClientFicheTab('contacts')"),
    referenceFicheAction('Note','edit',window.HubRuntime.mode==='real'?"selectClientFicheTab('notes')":'openClientFicheNote()'),
    referenceFicheAction('Plus','ellipsis',"openModal('client-fiche-more')")
  ];
  const avatar=`<span class="reference-fiche-avatar reference-fiche-company">${esc(referenceInitials(c.name))}</span>`;
  const meta=referenceFichePill(count+(count===1?' formation':' formations'))+(Number.isFinite(d.employees)?referenceFichePill(d.employees+' employés'):'');
  return `<button class="reference-fiche-back" onclick="go('clients')">${mobileIcon('back',15)} Retour à l’annuaire clients</button>
    ${referenceFicheCard('client',avatar,c.name,[d.industry,d.city].filter(Boolean).join(' · '),meta,actions,tabs,tab,clientFicheSection(c,tab))}`;
}
function clientReachable(d,field){return Boolean(d[field]||(d.contacts||[]).some(contact=>contact[field]));}
function clientContactsWith(d,field){
  const list=(d.contacts||[]).filter(contact=>contact[field]).map(contact=>({name:contact.name,role:contact.role,value:contact[field]}));
  if(!list.length&&d[field])list.push({name:d.contact||'Contact principal',role:'',value:d[field]});
  return list;
}
async function copyClientContact(value,label){
  try{await navigator.clipboard.writeText(value);flash(label+' copié.');}catch{flash('Copie impossible : sélectionnez le texte à la main.');}
}
function clientFicheContactPanel(kind){
  const c=clientById(state.selectedClient)||clients[0],d=clientDetails[c.id]||{};
  const phone=kind==='phone',list=clientContactsWith(d,phone?'phone':'email');
  const rows=list.flatMap(contact=>{
    const who=contact.name+(contact.role?' · '+contact.role:'');
    if(phone){
      const dial=String(contact.value).replace(/[^+0-9]/g,'');
      return [
        referenceSheetRow({title:readablePhone(contact.value),subtitle:who,icon:'phone',href:'tel:'+dial}),
        referenceSheetRow({title:'Copier le numéro',subtitle:who,icon:'copy',action:`copyClientContact('${esc(dial)}','Numéro')`}),
      ];
    }
    const gmail='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(contact.value);
    return [
      referenceSheetRow({title:'Écrire dans Gmail',subtitle:who+' · '+contact.value,icon:'mail',href:gmail}),
      referenceSheetRow({title:'Ouvrir l’app Mail',subtitle:contact.value,icon:'mail',href:'mailto:'+contact.value}),
      referenceSheetRow({title:'Copier l’adresse',subtitle:contact.value,icon:'copy',action:`copyClientContact('${esc(contact.value)}','Adresse')`}),
    ];
  });
  return `<div class="reference-settings">${referenceSheetGrip('closeModal()')}${referenceSheetHeader(phone?'Appeler':'Écrire',"closeModal()")}
    <div class="reference-sheet-body">${referenceSheetGroup('',rows)}<p class="footnote">Sur ordinateur, l’appel s’ouvre dans l’application de téléphonie configurée (FaceTime, Teams…). Sinon, copiez le numéro.</p></div></div>`;
}
function clientFicheMorePanel(){
  const c=clientById(state.selectedClient)||clients[0],details=clientDetails[c.id]||{};
  const website=window.HubDomain.safeDepositLink(details.website||'');
  return `<div class="reference-settings">${referenceSheetGrip('closeModal()')}${referenceSheetHeader('Plus','closeModal()')}
    <div class="reference-sheet-body">${referenceSheetGroup('',[
      referenceSheetRow({title:'Voir les interlocuteurs',icon:'trainers',action:"closeModal();selectClientFicheTab('contacts')"}),
      referenceSheetRow({title:'Informations sur l’entreprise',icon:'clients',action:"closeModal();selectClientFicheTab('company')"}),
      ...(website?[referenceSheetRow({title:'Site web',icon:'link',href:website})]:[]),
      referenceSheetRow({title:'Ouvrir dans HubSpot',icon:'link',action:"flash('HubSpot n’est pas connecté')"})
    ])}</div></div>`;
}
function clientSessionGroup(label,sessions,period){
  if(!sessions.length)return '';
  return `<section class="reference-fiche-period" data-client-period="${period}"><h3 class="reference-fiche-label">${label} · ${sessions.length}</h3>
    <div class="reference-fiche-group">${sessions.map(session=>{
      const assigned=activeAssignments(session.id).map(a=>trainerById(a.trainerId)?.name).filter(Boolean);
      const status=session.status==='Réalisée'?'Réalisée':assigned.length?'Confirmé':db.proposals.some(p=>p.sessionId===session.id&&p.status==='Envoyée')?'Proposition envoyée':'À staffer';
      return `<button class="reference-fiche-row" onclick="openSession(${session.id})"><span class="reference-fiche-date"><strong>${session.date.slice(8)}</strong><small>${fmtDate(session.date,{month:'short'}).replace('.','')}</small></span>
       <span class="grow"><strong>${esc(formOf(session).title)}</strong><small>${esc([assigned.join(', ')||'Aucun formateur',session.city].filter(Boolean).join(' · '))}</small></span>
       ${referenceFichePill(status,assigned.length?'reference-fiche-ok':'reference-fiche-warn')}</button>`;
    }).join('')}</div></section>`;
}
function selectClientFicheTab(tab){
  if(state.role!=='amo'||state.page!=='client-detail')return;
  const c=clientById(state.selectedClient)||clients[0],root=document.querySelector('.reference-fiche-client');
  if(!root||!clientFicheTabs(c).some(([key])=>key===tab))return;
  state.clientFicheId=c.id;
  state.clientFicheTab=tab;
  patchFicheTab(root,tab,clientFicheSection(c,tab));
}
function openClientFicheNote(){
  selectClientFicheTab('notes');
  const form=document.querySelector('.reference-fiche-note-form');
  if(!form)return;
  form.hidden=false;
  form.elements.note.focus({preventScroll:true});
}
function saveClientFicheNote(form){
  if(state.role!=='amo'||state.page!=='client-detail')return;
  const c=clientById(state.selectedClient),text=form.elements.note.value.trim();
  if(!c||!text||text.length>4000)return;
  const notes=db.clientFicheNotes||={};
  (notes[c.id]||=[]).unshift({text,date:parisToday()});
  save();
  const tab=document.querySelector('[data-fiche-tab="notes"]');
  if(tab)tab.textContent='Notes ('+notes[c.id].length+')';
  selectClientFicheTab('notes');
  flash('Note enregistrée.');
}
