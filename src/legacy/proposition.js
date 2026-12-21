function contactAgendaSessions(){
  return [
    ...db.sessions.filter(session=>session.status!=='Annulée'),
    ...(db.calendarEvents||[]).filter(event=>event.trainerId===null&&event.eventType==='formation')
  ];
}

function homeStats(items){
  return `<div class="ch-kpis ${items.length===5?'ch-k5':''}">${items.map(([label,value,description,action,chevron=true])=>`<button class="ch-kpi" onclick="${action}"><small>${label} ${chevron?mobileIcon('chevron',12):''}</small><strong>${esc(value)}</strong><span>${description}</span></button>`).join('')}</div>`;
}
function homeButton(label,action,icon='',kind=''){
  const level=kind.includes('ch-pri')?'primary':kind.includes('ch-ghost')?'ghost':'secondary';
  return `<button class="ch-btn ${level}${kind.includes('ch-sm')?' tiny':''}" onclick="${action}">${icon?mobileIcon(icon,15):''}${label}</button>`;
}
function homeHeading(person,name){
  return `<p class="ch-date-line">${fmtDate(parisToday(),{weekday:'long',day:'numeric',month:'long'})}</p>
   <div class="ch-phead"><h1 class="ch-h1">Bonjour${name?` <em>${esc(name)}.</em>`:'.'}</h1>
   ${person?homeButton('Mon agenda',"state.agendaV2Tab='calendar';go('trainer-calendar')",'calendar'):homeButton('Ouvrir le planning',"go('planning')",'calendar')}</div>
   ${person?`<div class="ch-shortcuts">${homeButton('Mes disponibilités',"state.agendaV2Tab='availability';go('trainer-calendar')",'calendar')}${homeButton('Mon profil',"go('trainer-profile')",'profile')}</div>`:''}`;
}
function homeSessionAction(session,person){
  if(session.eventType==='formation')return `openCalendarEvent('${session.date}','${esc(session.id)}')`;
  return person?`openModal('mission-info',${session.id})`:`openSession(${session.id})`;
}
function homePeople(session){
  return activeAssignments(session.id).map(a=>trainerById(a.trainerId)?.name).filter(Boolean).join(', ');
}
function homeSessionStatus(session){
  if(openCount(session)===0)return ['Staffing complet','ch-ok'];
  if(db.proposals.some(p=>p.sessionId===session.id&&p.status==='Envoyée'))return ['Proposition envoyée','ch-warn'];
  return ['À staffer','ch-bad'];
}
function homeSessionRow(session,person){
  const formation=formOf(session);
  const names=person?'':homePeople(session);
  const [label,tone]=person?[session.status==='Confirmée'?'Confirmée':session.status,'ch-ok']:homeSessionStatus(session);
  return `<button class="ch-list-i" onclick="${homeSessionAction(session,person)}">
   <span class="ch-datebox"><b>${session.date.slice(8)}</b><span>${fmtDate(session.date,{month:'short'}).replace('.','')}</span></span>
   <span class="grow"><span class="ch-t">${esc(clientOf(formation).name)}</span><span class="ch-s ch-ell">${esc(formation.title)}${names?' · '+esc(names):''}</span></span>
   <span class="ch-s ch-only-d ch-session-place">${esc(session.city)}<br>${esc(session.start)} – ${esc(session.end)}</span>
   <span class="ch-pill ${tone}">${esc(label)}</span><span class="ch-chev">${mobileIcon('chevron',16)}</span></button>`;
}
function homeWeekItems(person){
  const sessions=person?trainerMissionsInCalendar(state.trainerId):[
    ...db.sessions.filter(session=>session.status!=='Annulée'&&formOf(session)?.status!=='Annulée'),
    ...(db.calendarEvents||[]).filter(event=>event.trainerId===null&&event.eventType==='formation')
  ];
  return sessions.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
}
function homeWeekPanel(person,sessions){
  const today=parisToday();
  const day=state[person?'trainerPreviewDay':'contactPreviewDay']||today;
  const preview=person?'pd-trainer-preview':'pd-contact-preview';
  const days=Array.from({length:7},(_,i)=>shiftDate(toISO(weekStart(today)),i));
  return `<div class="ch-schedule">
   <section class="ch-card"><header class="ch-card-h"><h3>Cette semaine</h3><span class="ch-week-label">${fmtDate(day,{weekday:'long',day:'numeric'})}</span></header>
   <div class="ch-week-body"><div class="ch-week" role="group" aria-label="Jour de la semaine">${days.map(date=>`<button class="${date===today?'ch-today':''} ${date===day?'ch-sel':''}" aria-pressed="${date===day}" aria-controls="${preview}" data-preview-day="${date}" onclick="pickHomeAgendaDay('${date}',${person})">${fmtDate(date,{weekday:'short'}).replace('.','')}<b>${Number(date.slice(8))}</b><i class="${sessions.some(s=>s.date===date)?'':'ch-no'}"></i></button>`).join('')}</div></div>
   <div id="${preview}-items">${homeDayItems(person,sessions,day)}</div></section>
   <div id="${preview}" aria-live="polite">${homeDayCard(person,sessions,day)}</div>
   </div>`;
}
function homeDayItems(person,sessions,day){
  const later=sessions.filter(session=>session.date===day).slice(1);
  const busy=person?db.availability.find(slot=>slot.trainerId===state.trainerId&&slot.date===day&&slot.status==='Occupé'&&!slot.start&&!slot.end):null;
  const available=person&&!busy&&!sessions.some(session=>session.date===day)?window.trainerRecurringRanges?.(state.trainerId,day)||[]:[];
  if(!later.length&&!busy&&!available.length)return '';
  return `<div class="ch-wklist">${later.map(session=>`<button class="ch-list-i" onclick="${homeSessionAction(session,person)}"><span class="ch-dotc"></span><span class="grow"><span class="ch-t">${esc(session.eventType==='formation'?session.title:clientOf(formOf(session)).name)}</span><span class="ch-s">${esc(session.start)}–${esc(session.end)} · ${esc(session.city||session.location||'')}</span></span>${mobileIcon('chevron',15)}</button>`).join('')}
   ${busy?`<div class="ch-list-i ch-s">${esc(busy.periodKind||'Indisponible')}</div>`:''}
   ${available.length?`<div class="ch-list-i ch-s">Disponible ${available.map(slot=>esc(slot.start+'–'+slot.end)).join(', ')}</div>`:''}</div>`;
}
function pickHomeAgendaDay(day,person){
  const id=person?'pd-trainer-preview':'pd-contact-preview';
  const preview=$(id);
  if(!preview)return;
  state[person?'trainerPreviewDay':'contactPreviewDay']=day;
  const sessions=homeWeekItems(person);
  const buttons=document.querySelectorAll(`[aria-controls="${id}"][data-preview-day]`);
  buttons.forEach(button=>{
    const active=button.dataset.previewDay===day;
    button.classList.toggle('ch-sel',active);
    button.setAttribute('aria-pressed',String(active));
  });
  buttons[0].closest('.ch-card').querySelector('.ch-week-label').textContent=fmtDate(day,{weekday:'long',day:'numeric'});
  $(id+'-items').innerHTML=homeDayItems(person,sessions,day);
  preview.innerHTML=homeDayCard(person,sessions,day);
}
function homeDayCard(person,sessions,day){
  const noun=person?'mission':'session';
  const next=sessions.find(session=>session.date>=day);
  if(!next)return `<div class="ch-navy"><small>${mobileIcon('calendar',13)}${person?'Missions':'Sessions'}</small><h3>Rien de prévu</h3><div class="ch-s">Aucune ${noun} à partir du ${fmtDate(day,{day:'numeric',month:'long'})}.</div></div>`;
  const sameDay=next.date===day;
  const today=day===parisToday();
  const label=sameDay?(person?'Mission':'Session')+(today?' du jour':' du '+fmtDate(day,{weekday:'long',day:'numeric'})):
    'Prochaine '+noun+(today?'':' après le '+fmtDate(day,{day:'numeric',month:'short'}));
  const standalone=next.eventType==='formation';
  const title=standalone?next.title:clientOf(formOf(next)).name;
  return `<div class="ch-navy"><small>${mobileIcon('calendar',13)}${label}</small>
   <h3>${fmtDate(next.date,{day:'numeric',month:'long'})}</h3><div class="ch-s">${esc(next.start)} – ${esc(next.end)}</div>
   <div class="ch-t">${esc(title)}</div>${standalone?'':`<div class="ch-s">${esc(formOf(next).title)}</div>`}
   <div class="ch-s ch-navy-fact">${mobileIcon('pin',13)}${esc(next.city||next.location||next.address||'')}${next.people?' · '+esc(next.people)+' participants':''}</div>
   ${!person&&!standalone?`<div class="ch-s ch-navy-fact">${mobileIcon('profile',13)}${esc(homePeople(next)||homeSessionStatus(next)[0])}</div>`:''}
   <button onclick="${homeSessionAction(next,person)}">Voir la ${noun}${mobileIcon('chevron',16)}</button></div>`;
}
/** Shows the first rows and folds the rest behind « Voir plus », so home cards stay short. */
function homeFold(rows,limit,noun){
  if(rows.length<=limit)return rows.join('');
  const rest=rows.slice(limit);
  return rows.slice(0,limit).join('')+`<details class="ch-more-alerts ch-more-rows"><summary class="ch-list-i">${mobileIcon('chevron',15)}<span>Voir ${rest.length} ${noun} de plus</span><span>Réduire</span></summary>${rest.join('')}</details>`;
}
function homeGreetingName(){
  if(window.HubRuntime?.mode!=='real')return 'Nour';
  let email='';try{email=JSON.parse(localStorage.getItem('certifia-hub-auth')||'null')?.email||''}catch(e){}
  const local=email.split('@')[0].split(/[._-]/)[0]||'';
  return local?local.charAt(0).toUpperCase()+local.slice(1):'';
}
function homeList(title,link,rows,empty){
  return `<section class="ch-card"><header class="ch-card-h"><h2>${title}</h2>${link}</header>
   ${rows||`<div class="ch-empty">${empty}</div>`}</section>`;
}
function homePriority(person,alerts){
  const row=alert=>`<div class="ch-list-i">
   ${person?`<span class="ch-dotc ${alert.tone}"></span>`:`<span class="ch-ico-t ${alert.level===0?'ch-bad':alert.level===1?'ch-warn':''}">${mobileIcon(alert.icon==='call'?'phone':alert.icon,17)}</span>`}
   <span class="grow">${!person&&alert.level===0?'<span class="ch-urg">Urgent</span>':''}<span class="ch-t">${esc(alert.title)}</span><span class="ch-s">${esc(alert.detail)}</span></span>
   ${homeButton(esc(alert.button)+(person?mobileIcon('chevron',13):''),alert.action,'',person?'ch-sm':'ch-pri ch-sm')}</div>`;
  const shown=person?alerts:alerts.slice(0,4);
  const rest=person?[]:alerts.slice(4);
  return `<section class="ch-card ${person?'':'amo-alerts'}"><header class="ch-card-h mv3-section-heading"><h2>${person?'À traiter':'À traiter en priorité'}</h2><span class="ch-pill">${alerts.length}</span></header>
   ${shown.map(row).join('')||`<div class="ch-empty"><b>${person?'Tout est à jour':'Rien d’urgent'}</b>${person?'':'Tout est à jour pour aujourd’hui.'}</div>`}
   ${rest.length?`<details class="ch-more-alerts"><summary class="ch-list-i">${mobileIcon('chevron',15)}<span>Voir les ${rest.length} autres alertes</span><span>Réduire</span></summary>${rest.map(row).join('')}</details>`:''}</section>`;
}
function homeScoping(){
  const labels={todo:'À planifier',pending:'À confirmer',confirmed:'Confirmé'};
  const rows=formations.map(formation=>[formation,window.amoScopingStatus?.(formation.id)||'todo'])
    .filter(([formation,status])=>formation.status!=='Annulée'&&labels[status])
    .sort((a,b)=>['todo','pending','confirmed'].indexOf(a[1])-['todo','pending','confirmed'].indexOf(b[1]))
    .map(([formation,status])=>{
      const record=db.scoping?.calls?.['F'+formation.id];
      return `<button class="ch-list-i" onclick="openAmoScoping('${esc(formation.id)}')"><span class="ch-ico-t ${status==='todo'?'ch-bad':''}">${mobileIcon('phone',16)}</span>
       <span class="grow"><span class="ch-t">${esc(clientOf(formation).name)}</span><span class="ch-s">${record?.date?fmtDate(record.date)+(record.start?' · '+esc(record.start):''):'Date à définir'}</span></span>
       <span class="ch-pill ${status==='confirmed'?'ch-ok':'ch-warn'}">${labels[status]}</span></button>`;
    });
  return homeList('Calls de cadrage',homeButton('Tout voir',"go('scoping-calls')",'','ch-ghost ch-sm'),homeFold(rows,4,rows.length-4>1?'calls':'call'),'Aucun call en cours.');
}
function proposalAmoHome(){
  const today=parisToday();
  const sessions=homeWeekItems(false);
  const upcoming=sessions.filter(s=>!s.eventType&&s.date>=today&&s.status!=='Réalisée');
  const staff=upcoming.filter(s=>openCount(s)>0).length;
  return `<div class="claude-home ch-amo">
   ${homeHeading(false,homeGreetingName())}
   ${homeStats([['Formations',new Set(upcoming.map(s=>s.formationId)).size,'dossiers en cours',"go('formations')"],['Staffing',staff,staff===1?'session à compléter':'sessions à compléter',"dashboardGo('staffing','all')"],['Formateurs',trainers.length,'profils référencés',"go('trainers')"]])}
   <div class="ch-home-grid"><aside class="ch-rail">${homeWeekPanel(false,sessions)}<div class="ch-scoping">${homeScoping()}</div></aside>
   <div class="ch-work">${homePriority(false,amoDashboardAlerts(upcoming,today))}
   ${homeList('Les prochaines sessions',homeButton('Toutes les formations '+mobileIcon('chevron',13),"go('formations')",'','ch-ghost ch-sm'),homeFold(upcoming.map(session=>homeSessionRow(session,false)),5,upcoming.length-5>1?'sessions':'session'),'Aucune session à venir.')}</div>
   </div></div>`;
}
function trainerHome(){
  const id=state.trainerId,t=trainerById(id),today=parisToday();
  const proposals=window.HubDomain.trainerProposals(db.proposals,id).active;
  const missions=homeWeekItems(true);
  const upcoming=missions.filter(session=>session.date>=today);
  const upcomingIds=new Set(upcoming.map(session=>session.id));
  // One document per formation, even when it spans several days (same rule as « Livrables & bilans »).
  const docs=trainerTodoDocs(today).filter(item=>['late','refused','todo'].includes(item.key)&&upcomingIds.has(item.doc.sessionId)).map(item=>item.doc);
  const ratings=completedTrainerAssignments(id).filter(a=>Number.isFinite(ratingForAssignment(a,true)?.score)).length;
  const alerts=proposals.flatMap(p=>{
    const session=sessionById(p.sessionId);
    return session?[{title:clientOf(formOf(session)).name,detail:'Nouvelle proposition de mission'+(p.expiresAt?' · réponse avant le '+fmtDate(p.expiresAt.slice(0,10),{day:'numeric',month:'short'}):''),button:'Répondre',action:"dashboardGo('trainer-missions','proposals')",tone:'ch-v'}]:[];
  });
  // One row per client (Nour, 21 Dec 2026): « Client · N livrables à fournir », opening their deliverables.
  const byClient=new Map();
  for(const d of docs){
    const client=clientOf(formOf(sessionById(d.sessionId)));
    if(!client?.id)continue;
    const entry=byClient.get(client.id)||{client,count:0,late:0};
    entry.count+=1;
    if(d.status==='Refusé'||(d.dueDate&&d.dueDate<today))entry.late+=1;
    byClient.set(client.id,entry);
  }
  alerts.push(...[...byClient.values()].map(({client,count,late})=>({title:client.name,
    detail:count+(count>1?' livrables à fournir':' livrable à fournir')+(late?' · '+late+' en retard':''),
    button:'Voir',action:"state.trainerDocsView='client';state.trainerDocsFilter='open';go('trainer-docs')",tone:late?'ch-bad':'ch-warn'})));
  const assignedFormations=new Set(upcoming.map(session=>session.formationId));
  for(const record of Object.values(db.scoping?.calls||{})){
    if(!assignedFormations.has(record.formationId)||!['confirmed','done'].includes(record.status)||
      (record.noteOwnerId??record.trainerId)!==id||['submitted','validated'].includes(record.noteStatus))continue;
    const formation=formations.find(item=>item.id===record.formationId);
    if(!formation)continue;
    alerts.push({title:'Note de cadrage finale',detail:'À rédiger après le call · '+clientOf(formation).name,
      button:'Rédiger',action:`go('trainer-scoping');scopingTrainerSelect('${esc(formation.id)}')`,tone:'ch-warn'});
  }
  return `<div class="claude-home ch-trainer">
   ${homeHeading(true,t.name.split(' ')[0])}
   ${homeStats([['Propositions',proposals.length,'à examiner',"dashboardGo('trainer-missions','proposals')"],['Livrables',docs.length,'documents à suivre',"dashboardGo('trainer-docs','open')"],['Missions réalisées',completedTrainerMissionCount(id),'missions terminées',"dashboardGo('trainer-missions','finished')",false],['NPS /10',personalNps(id).replace('/10',''),'évaluations des missions',"go('trainer-profile')",false],['Note de formation /5',trainerSatisfaction(id).replace('/5',''),ratings+(ratings===1?' évaluation communicable':' évaluations communicables'),"go('trainer-profile')",false]])}
   <div class="ch-home-grid"><aside class="ch-rail">${homeWeekPanel(true,missions)}</aside>
   <div class="ch-work">${homePriority(true,alerts)}
   ${homeList('Les prochaines missions',homeButton('Toutes mes missions '+mobileIcon('chevron',13),"go('trainer-missions')",'','ch-ghost ch-sm'),upcoming.map(session=>homeSessionRow(session,true)).join(''),'Aucune mission à venir.')}</div></div></div>`;
}

const overlaySelector='#app > .modal-back, #app > .mobile-sheet-overlay';
const overlayPanelSelector='.modal, .mobile-more-sheet';
const reducedHubMotion=matchMedia('(prefers-reduced-motion: reduce)');
let previousHubRoute;
let previousOverlayKey;
let leavingOverlay;

function hubMotionRoute(){
  return [state.role,state.role==='formateur'?state.trainerId:'',state.page,location.hash].join(':');
}

function animateOverlayExit(overlay){
  if(!overlay?.animate)return;
  overlay.inert=true;
  overlay.setAttribute('aria-hidden','true');
  overlay.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
  overlay.classList.add('pd-overlay-leaving');
  document.body.append(overlay);
  leavingOverlay=overlay;
  const panel=overlay.querySelector(overlayPanelSelector);
  if(panel?.animate){
    const transform=matchMedia('(max-width:640px)').matches?'translateY(16px)':'translateY(5px) scale(.985)';
    panel.animate([{transform:'none'},{transform}],{duration:195,easing:'ease-in',fill:'forwards'});
  }
  const exit=overlay.animate([{opacity:1},{opacity:0}],{duration:195,easing:'ease-out',fill:'forwards'});
  exit.finished.catch(()=>{}).then(()=>{
    overlay.remove();
    if(leavingOverlay===overlay)leavingOverlay=null;
  });
}

window.HubRender.renderPipeline.register('presentation',function(next){
  const motion=!reducedHubMotion.matches;
  const oldOverlay=document.querySelector(overlaySelector);
  const oldOverlayVisible=Boolean(oldOverlay?.getClientRects().length);
  leavingOverlay?.remove();
  leavingOverlay=null;
  next();
  document.documentElement.dataset.proposal='atelier';
  document.querySelector('.logo-sub').textContent='Hub · Espace de travail';
  const label=document.querySelector('.sidebar>.nav-label');
  if(label)label.textContent=state.role==='formateur'?'MON ESPACE':'PILOTAGE';
  const pill=document.querySelector('.pill');
  if(pill)pill.textContent='Espace de démonstration';
  document.querySelectorAll('.nav button').forEach(button=>{
    const target=button.getAttribute('onclick')?.match(/go\('([^']+)'\)/)?.[1];
    if(['formations','clients','trainers'].includes(target)&&state.page.startsWith(target.replace(/s$/,'')))button.classList.add('active');
  });
  const route=hubMotionRoute();
  const overlay=document.querySelector(overlaySelector);
  const overlayKey=state.modal?state.modal.kind+':'+(state.modal.id??''):state.mobileMore?'more':null;
  if(motion){
    if(previousHubRoute&&route!==previousHubRoute)$('main-content')?.classList.add('pd-page-enter');
    if(overlay&&overlayKey!==previousOverlayKey){
      if(!previousOverlayKey)overlay.classList.add('pd-overlay-enter');
      overlay.querySelector(overlayPanelSelector)?.classList.add(previousOverlayKey?'pd-overlay-update':'pd-overlay-panel-enter');
    }else if(!overlay&&previousOverlayKey&&oldOverlayVisible)animateOverlayExit(oldOverlay);
  }
  previousHubRoute=route;
  previousOverlayKey=overlayKey;
});
render();
