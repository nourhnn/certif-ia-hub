'use strict';
// Transitional classic script; declarations shared until ES module migration.
function hubSearchTrigger(){
  return `<button type="button" class="hub-search-trigger" onclick="openModal('hub-search')" aria-label="Rechercher dans le Hub" aria-haspopup="dialog">${mobileIcon('search',20)}<span>Rechercher dans le Hub</span></button>`;
}

function hubSearchPanel(){
  return modalBox('Rechercher dans le Hub','',`<div class="hub-search-panel">
    <input id="hub-search-query" class="field" type="search" aria-label="Rechercher dans le Hub" placeholder="Un nom, un document, une date…" autocomplete="off" oninput="renderHubSearch(this)" onkeydown="handleHubSearchKey(event)">
    <div id="hub-search-history"></div>
    <div id="hub-search-status" class="item-sub" role="status"></div>
    <ul id="hub-search-results" class="hub-search-results" onkeydown="handleHubSearchResultKey(event)"></ul>
  </div>`);
}

function hubSearchEntries(){
  const amo=state.role==='amo';
  const entries=[];
  const add=(type,id,title,detail,open,keywords=[])=>entries.push({key:type+':'+id,type,title,detail,open,keywords});
  const pages=amo?[
    ['home','Vue d’ensemble','accueil tableau de bord'],
    ['planning','Planning global','agenda calendrier gestion des conflits'],
    ['staffing','Staffing assisté','affectations propositions à staffer'],
    ['scoping-calls','Calls de cadrage','créneaux préparation compte rendu'],
    ['documents','Livrables & bilans','documents dossiers audit cadrage programme support'],
    ['formations','Formations','sessions'],
    ['trainers','Annuaire Formateurs','profils intervenants'],
    ['clients','Annuaire Clients','entreprises sociétés'],
    ['reporting','Monthly AMO','reporting statistiques NPS']
  ]:[
    ['trainer-home','Accueil','mon espace'],
    ['trainer-missions','Mes missions','propositions sessions formations'],
    ['trainer-calendar','Mon agenda','calendrier planning disponibilités'],
    ['trainer-scoping','Call de cadrage','créneaux confirmés compte rendu'],
    ['trainer-docs','Mes livrables','documents dossiers audit cadrage programme support'],
    ['trainer-profile','Mon profil','coordonnées']
  ];
  for(const [page,title,aliases] of pages)add('Page',page,title,'',()=>go(page),[aliases]);
  add('Page','notifications','Notifications','',openOperationsInbox,['alertes rappels']);
  add('Page','settings','Réglages','',()=>openModal('hub-settings'),['paramètres préférences']);

  if(amo){
    for(const client of clients){
      const d=clientDetails[client.id];
      add('Client',client.id,client.name,[d.industry,d.city].filter(Boolean).join(' · '),()=>openClient(client.id),
        [d.domain,d.owner,d.description,d.address,d.contact,d.region,d.postalCode]);
    }
    for(const trainer of trainers){
      const person=trainerById(trainer.id);
      add('Formateur',person.id,person.name,[person.city,...person.skills].join(' · '),()=>openTrainer(person.id),
        [person.email,person.rating,trainerProfileField(person.id).domain]);
    }
    for(const f of formations)add('Formation',f.id,f.title,clientOf(f).name,()=>openFormation(f.id),[f.id,f.status,f.program]);
  }

  for(const session of db.sessions){
    const f=formOf(session);
    if(!f||(!amo&&!trainerSessionAccess(session.id)))continue;
    const date=fmtDate(session.date);
    add(amo?'Session':'Mission',session.id,f.title,[clientOf(f).name,date,session.city].filter(Boolean).join(' · '),
      ()=>openSessionFromCalendar(session.id,!amo),[session.date,session.topic,session.status,session.modality]);
  }
  for(const doc of db.deliverables){
    if(!amo&&!trainerCanReadDocument(doc))continue;
    const f=formations.find(item=>item.id===doc.formationId);
    const file=doc.versions?.at(-1)?.filename;
    add('Livrable',doc.id,doc.title,[f&&clientOf(f).name,file,doc.status].filter(Boolean).join(' · '),
      ()=>openModal('document-preview',doc.id),[doc.type,f?.title,doc.dueDate]);
  }
  for(const entry of db.calendarEvents||[]){
    if(entry.trainerId!==(amo?null:state.trainerId))continue;
    add('Agenda','event:'+entry.id,entry.title,[fmtDate(entry.date),entry.start,entry.location].filter(Boolean).join(' · '),
      ()=>openCalendarEvent(entry.date,entry.id),[entry.date,entry.address]);
  }
  for(const entry of db.availability||[]){
    if(amo||entry.trainerId!==state.trainerId)continue;
    add('Agenda','availability:'+entry.id,entry.status,[fmtDate(entry.date),entry.start,entry.zone].filter(Boolean).join(' · '),
      ()=>openCalendarEvent(entry.date,entry.id,true),[entry.date,'disponibilités']);
  }
  for(const proposal of db.proposals){
    if(!amo&&(proposal.trainerId!==state.trainerId||(!proposal.sent&&!['Envoyée','Acceptée','Refusée','Expirée'].includes(proposal.status))))continue;
    const session=sessionById(proposal.sessionId),f=session&&formOf(session);
    if(!f)continue;
    const trainer=amo?trainerById(proposal.trainerId)?.name:'';
    add('Proposition',proposal.id,f.title,[clientOf(f).name,trainer,proposal.status,fmtDate(session.date)].filter(Boolean).join(' · '),()=>{
      if(amo)return openStaffProposal(proposal.id);
      state.missionTab='proposals';
      go('trainer-missions');
    });
  }
  for(const notice of inboxItems())add('Notification',notice.event,notice.title,notice.detail,()=>{
    openOperationsInbox();
    readOperationsNotice(notice.event,true);
  });
  return entries;
}

function normalizeHubSearch(value){
  return String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
}

function hubSearchHistoryKey(){
  return DEMO_KEY+'-search-opened-'+(state.role==='amo'?'amo':'trainer-'+state.trainerId);
}

function readHubSearchHistory(){
  try{
    const history=JSON.parse(localStorage.getItem(hubSearchHistoryKey())||'[]');
    return Array.isArray(history)?history.filter(value=>typeof value==='string').slice(0,3):[];
  }catch{return []}
}

function openHubSearchEntry(entry){
  const previous=readHubSearchHistory().filter(key=>key!==entry.key);
  try{localStorage.setItem(hubSearchHistoryKey(),JSON.stringify([entry.key,...previous].slice(0,3)))}catch{}
  entry.open();
}

function renderHubSearchHistory(input,entries){
  const container=$('hub-search-history');
  const history=input.value.trim()?[]:readHubSearchHistory().map(key=>entries.find(entry=>entry.key===key)).filter(Boolean);
  container.innerHTML=history.length?`<div class="hub-search-history-heading"><strong>Derniers résultats ouverts</strong>
    <button type="button" class="ops-icon-button ops-notice-delete" aria-label="Effacer l’historique de recherche" title="Effacer l’historique">${inboxIcon('trash')}</button>
  </div><ul class="hub-search-history-list">${history.map(item=>`<li><button class="secondary tiny" type="button">${esc(item.title)} <small>${esc([item.type,item.detail].filter(Boolean).join(' · '))}</small></button></li>`).join('')}</ul>`:'';
  if(!history.length)return;
  container.querySelector('.ops-icon-button').addEventListener('click',()=>{
    try{localStorage.removeItem(hubSearchHistoryKey())}catch{}
    renderHubSearchHistory(input,entries);
    input.focus();
  });
  container.querySelectorAll('li button').forEach((button,i)=>button.addEventListener('click',()=>{
    openHubSearchEntry(history[i]);
  }));
}

function renderHubSearch(input){
  const query=normalizeHubSearch(input.value);
  const terms=query?query.split(/\s+/):[];
  const entries=hubSearchEntries();
  renderHubSearchHistory(input,entries);
  const matches=(terms.length?entries.map(entry=>{
    const title=normalizeHubSearch(entry.title);
    const text=normalizeHubSearch([entry.type,entry.title,entry.detail,...entry.keywords].join(' '));
    return {entry,score:terms.every(term=>text.includes(term))?(title===query?3:title.startsWith(query)?2:title.includes(query)?1:0):-1};
  }).filter(match=>match.score>=0).sort((a,b)=>b.score-a.score).map(match=>match.entry)
    :entries.filter(entry=>entry.type==='Page'));
  const results=$('hub-search-results');
  const shown=matches.slice(0,20);
  const groups=new Map();
  for(const entry of shown){
    if(!groups.has(entry.type))groups.set(entry.type,[]);
    groups.get(entry.type).push(entry);
  }
  results.innerHTML=[...groups].map(([type,entries])=>`<li class="hub-search-group">
    <h3>${esc(type)}</h3><ul>${entries.map(entry=>`<li><button class="hub-search-result" type="button" data-result="${shown.indexOf(entry)}">
      <span><strong>${esc(entry.title)}</strong>${entry.detail?`<small>${esc(entry.detail)}</small>`:''}</span>
    </button></li>`).join('')}</ul></li>`).join('');
  results.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>openHubSearchEntry(shown[Number(button.dataset.result)])));
  $('hub-search-status').textContent=!terms.length?'Accès rapides':!matches.length?'Aucun résultat.':matches.length>shown.length?`${shown.length} résultats affichés sur ${matches.length}. Affine ta recherche.`:`${matches.length} résultat${matches.length===1?'':'s'}`;
}

function handleHubSearchKey(event){
  if(!['Enter','ArrowDown'].includes(event.key))return;
  const first=$('hub-search-results').querySelector('button');
  if(!first)return;
  event.preventDefault();
  if(event.key==='Enter')first.click();
  else first.focus();
}

function handleHubSearchResultKey(event){
  const buttons=[...$('hub-search-results').querySelectorAll('button')];
  const index=buttons.indexOf(event.target);
  if(index<0)return;
  const target=event.key==='ArrowDown'?buttons[index+1]:
    event.key==='ArrowUp'?(buttons[index-1]??$('hub-search-query')):null;
  if(!target)return;
  event.preventDefault();
  target.focus();
}
