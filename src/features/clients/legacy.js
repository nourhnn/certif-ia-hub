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
    <div class="toolbar"><div class="group">
      <button class="${state.clientView==='cards'?'primary':'secondary'} tiny" onclick="changeTab('clientView','cards')">${mobileIcon('grid',16)} Cartes</button>
      <button class="${state.clientView==='table'?'primary':'secondary'} tiny" onclick="changeTab('clientView','table')">${mobileIcon('list',16)} Tableau</button>
    </div><span class="badge purple">HubSpot non connecté</span></div>
    ${!rows.length?'<p class="empty">Aucun client trouvé.</p>':`<div class="cia-mobile-only"><div class="trainer-grid">${rows.map(clientDirectoryCard).join('')}</div></div><div class="cia-desktop-only">${state.clientView==='cards'?`<div class="trainer-grid">${rows.map(clientDirectoryCard).join('')}</div>`:`<div class="table-wrap"><table class="tbl"><thead><tr><th>Client</th><th>Secteur</th><th>Ville</th><th>Formations</th><th>Formateurs associés</th><th></th></tr></thead><tbody>${rows.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(clientDetails[c.id].industry)}</td><td>${esc(clientDetails[c.id].city||'—')}</td><td>${formations.filter(f=>f.clientId===c.id).length}</td><td>${assignedTrainersOfClient(c.id).length}</td><td><button class="ghost" onclick="openClient('${c.id}')">Voir ↗</button></td></tr>`).join('')}</tbody></table></div>`}</div>`} `;
}
function clientDetail(){
  const c=clientById(state.selectedClient)||clients[0],d=clientDetails[c.id];
  const fs=formations.filter(f=>f.clientId===c.id);
  const sessions=db.sessions.filter(s=>fs.some(f=>f.id===s.formationId)).sort((a,b)=>a.date.localeCompare(b.date));
  const next=sessions.find(s=>s.date>=parisToday()&&!['Annulée','Réalisée'].includes(s.status));
  const trainers=assignedTrainersOfClient(c.id);
  const links=window.HubComponents.renderProfileLinks([
    {label:'Site web',icon:'display',href:window.HubDomain.safeDepositLink(d.website||'')||''},
    {label:'LinkedIn',icon:'profile',href:window.HubDomain.safeDepositLink(d.linkedin||'')||''},
    {label:'Itinéraire',icon:'pin',href:d.address?mapsUrl(d.address,d.city):''},
  ]);
  const tabs=[['formations','Formations'],['contacts','Interlocuteurs'],['documents','Documents'],['notes','Notes'],['company','Entreprise']];
  const tab=state.clientFicheId===c.id&&tabs.some(([key])=>key===state.clientFicheTab)?state.clientFicheTab:'formations';
  const formationIds=new Set(fs.map(f=>f.id));
  const documents=db.deliverables.filter(doc=>formationIds.has(doc.formationId));
  const observations=db.internalReviews.filter(record=>record.kind==='observation'&&formationIds.has(record.formationId));
  const sections={
    contacts:()=>`${cardTitle('Interlocuteurs')}<p>${esc(d.contact||'Aucun interlocuteur renseigné.')}</p>`,
    documents:()=>`${cardTitle('Documents')}${documents.map(doc=>docLine(doc)).join('')||'<p class="empty">Aucun document.</p>'}`,
    notes:()=>`${cardTitle('Notes internes')}${observations.map(record=>`<article class="line-item"><div class="grow">
      <strong>${esc(trainerById(record.trainerId)?.name||'Formateur')}</strong>
      <p class="review-reason">${esc(record.reason)}</p><small>${fmtDate(record.createdAt.slice(0,10))}</small>
    </div></article>`).join('')||'<p class="empty">Aucune observation associée aux formations de ce client.</p>'}`,
    company:()=>`${cardTitle('Informations sur l’entreprise')}${d.description?`<p lang="en">${esc(d.description)}</p>`:''}${clientCompanyFacts(d)}`,
    formations:()=>`${cardTitle('Formations')}
      ${fs.map(f=>`<button class="line-item clickable-row" onclick="openFormation('${f.id}')"><span class="grow"><strong>${esc(f.title)}</strong><span class="item-sub">${formationDates(f.id)}</span></span>${badge(f.status)}<span class="row-chevron" aria-hidden="true">›</span></button>`).join('')||'<p class="empty">Aucune formation.</p>'}
      <h3 class="section-title client-subheading">Équipe mobilisée</h3>
      ${trainers.map(t=>`<button class="line-item clickable-row" onclick="openTrainer(${t.id})">${trainerAvatar(t,36)}<span class="grow"><strong>${trainerName(t)}</strong><span class="item-sub">${esc(t.city)}</span></span><span class="row-chevron" aria-hidden="true">›</span></button>`).join('')||'<p class="empty">Aucun formateur affecté.</p>'}`,
  };
  return `<button class="ghost" onclick="go('clients')">← Annuaire clients</button>
    <section class="amo-hero client-dashboard-hero"><div class="client-fiche-identity"><span class="client-avatar" aria-hidden="true">${esc(c.name.slice(0,2).toUpperCase())}</span><div><div class="eyebrow">${esc([d.industry,d.city].filter(Boolean).join(' · '))}</div><h1 class="headline">${esc(c.name)}</h1><p>${fs.length} formation(s) · ${sessions.length} session(s) · ${trainers.length} formateur(s) mobilisé(s)</p></div></div>
      <div class="amo-next"><small>PROCHAINE SESSION</small>${next?`<strong>${esc(formOf(next).title)}</strong><span>${fmtDate(next.date)} · ${esc(next.city)}</span><button class="secondary tiny" onclick="openSession(${next.id})">Voir la session</button>`:'<strong>Aucune session programmée</strong>'}</div></section>
    ${links}
    <div class="ops-tabs ops-profile-tabs client-fiche-tabs" role="group" aria-label="Sections de la fiche client">
      ${tabs.map(([key,label])=>`<button type="button" data-client-tab="${key}" aria-pressed="${tab===key}" onclick="selectClientFicheTab(this.dataset.clientTab)">${label}</button>`).join('')}
    </div>
    <div class="client-dashboard"><section class="card" data-client-section="${esc(tab)}">${sections[tab]()}</section></div>`;
}

function selectClientFicheTab(tab){
  state.clientFicheId=state.selectedClient||clients[0].id;
  state.clientFicheTab=tab;
  render();
  document.querySelector('.client-fiche-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
}
