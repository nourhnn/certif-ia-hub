'use strict';
// Transitional classic script; declarations shared until ES module migration.
function planningTrainerColor(trainer){
  return /^#[0-9a-f]{6}$/i.test(trainer?.accent??'')?trainer.accent:'';
}

function planningPage(){
  const limit=window.HubCore.MAX_PLANNING_TRAINERS;
  const count=state.selectedAgendaIds.length;
  const selected=state.selectedAgendaIds.map(id=>trainerById(id)).filter(Boolean);
  const google=t=>db.agendaV2?.[t.id]?.externalAvailability?.status==='connected';
  const chip=t=>`<span class="pf-chip" style="--pf-color:${planningTrainerColor(t)||'var(--accent,#7134f5)'}"><span class="pf-dot" aria-hidden="true"></span>${esc(trainerName(t))}${google(t)?'<small class="pf-g" title="Google Agenda connecté">G</small>':''}<button type="button" class="pf-remove" aria-label="Retirer ${esc(trainerName(t))} du planning" onclick="planningToggleTrainer(${t.id})">${mobileIcon('close',13)}</button></span>`;
  const sorted=[...trainers].sort((x,y)=>Number(google(y))-Number(google(x))||trainerName(x).localeCompare(trainerName(y),'fr'));
  const option=t=>{
    const on=state.selectedAgendaIds.includes(t.id), full=!on&&count>=limit;
    return `<li><button type="button" class="pf-option" role="menuitemcheckbox" aria-checked="${on}" ${full?'disabled':''} data-name="${esc(trainerName(t).toLowerCase())}" onclick="planningToggleTrainer(${t.id})"><span class="pf-dot" style="--pf-color:${planningTrainerColor(t)||'var(--accent,#7134f5)'}" aria-hidden="true"></span><span class="pf-option-name">${esc(trainerName(t))}${google(t)?'<small>Google Agenda connecté</small>':''}</span><span class="pf-check" aria-hidden="true">${on?mobileIcon('check',15):''}</span></button></li>`;
  };
  const filters=`<section class="pf-bar" aria-label="Agendas affichés">
    <div class="pf-row">
      <button type="button" class="pf-toggle" aria-pressed="${state.contactAgenda?'true':'false'}" onclick="planningSet('contactAgenda',${!state.contactAgenda})">${mobileIcon('calendar',15)} Toutes les formations</button>
      ${selected.map(chip).join('')}
      <details class="pf-add" ${state.planningPickerOpen?'open':''} ontoggle="state.planningPickerOpen=this.open;if(this.open)setTimeout(()=>this.querySelector('input')?.focus(),30)">
        <summary class="pf-add-button">${mobileIcon('plus',15)} ${selected.length?'Formateur':'Ajouter un formateur'}</summary>
        <div class="pf-pop" role="menu">
          <div class="pf-pop-head"><input class="field pf-search" type="search" placeholder="Rechercher un formateur" aria-label="Rechercher un formateur" oninput="planningFilterTrainers(this)"><span class="pf-count">${count}/${limit}</span></div>
          <ul class="pf-list">${sorted.map(option).join('')}</ul>
          ${count>=limit?`<p class="pf-hint">${limit} agendas maximum : retirez-en un pour en ajouter un autre.</p>`:''}
          ${count?'<button type="button" class="pf-clear ghost tiny" onclick="planningSet(\'selectedAgendaIds\',[])">Tout retirer</button>':''}
        </div>
      </details>
    </div>
    <label class="pf-switch"><input type="checkbox" role="switch" ${state.agendaShow!=='missions'?'checked':''} onchange="planningSet('agendaShow',this.checked?'both':'missions')"><span aria-hidden="true"></span>Disponibilités</label>
  </section>`;
  return `${intro('Planning <em>global.</em>','Sessions, calls de cadrage et disponibilités des formateurs. Seuls les créneaux partagés sont visibles.')}${filters}${calendarUI(false)}${agendaConflictCell()}<div class="card" style="margin-top:18px">${cardTitle('Sessions et modifications','Date, horaires, lieu, modalité et formateur')} ${db.sessions.filter(s=>s.status!=='Réalisée').sort((a,b)=>a.date.localeCompare(b.date)).map(s=>`<div class="line-item"><div class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></div><div class="grow"><strong>${esc(clientOf(formOf(s)).name)}</strong><div class="item-sub">${s.start}–${s.end} · ${esc(s.city)} · ${activeAssignments(s.id).map(a=>trainerName(trainerById(a.trainerId))).join(', ')||'À staffer'}</div></div><button class="secondary tiny" onclick="openModal('edit-session',${s.id})">Modifier</button></div>`).join('')}</div>`}

function updatePlanningFilters(input,key,value){
  const index=[...document.querySelectorAll('.planning-filters input')].indexOf(input);
  state.planningFiltersOpen=true;
  state[key]=value;
  render();
  document.querySelectorAll('.planning-filters input')[index]?.focus();
}
function toggleAgenda(input,id){
  const checked=input.checked;
  const ids=state.selectedAgendaIds;
  if(checked&&(ids.includes(id)||ids.length>=window.HubCore.MAX_PLANNING_TRAINERS))return;
  updatePlanningFilters(input,'selectedAgendaIds',checked?[...ids,id]:ids.filter(value=>value!==id));
}
function planningSet(key,value){
  state[key]=value;
  render();
}
function planningToggleTrainer(id){
  const ids=state.selectedAgendaIds;
  if(ids.includes(id))state.selectedAgendaIds=ids.filter(value=>value!==id);
  else if(ids.length<window.HubCore.MAX_PLANNING_TRAINERS)state.selectedAgendaIds=[...ids,id];
  // One choice, then the list closes and the planning shows the result.
  state.planningPickerOpen=false;
  render();
}
// The list also closes on a click outside it or with Escape.
document.addEventListener('click',event=>{
  const open=document.querySelector('.pf-add[open]');
  if(open&&!open.contains(event.target)){open.open=false;state.planningPickerOpen=false;}
});
document.addEventListener('keydown',event=>{
  const open=document.querySelector('.pf-add[open]');
  if(event.key==='Escape'&&open){open.open=false;state.planningPickerOpen=false;open.querySelector('summary')?.focus();}
});
/** Filters the open list in place, so typing never re-renders the page. */
function planningFilterTrainers(input){
  const query=input.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  input.closest('.pf-pop').querySelectorAll('.pf-option').forEach(button=>{
    const name=button.dataset.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    button.parentElement.hidden=Boolean(query)&&!name.includes(query);
  });
}
/**
 * Trainer agenda, Google Agenda connected: busy windows in red and, in week and day views, the free
 * time in green (Nour, 21 Dec 2026: an empty agenda counts as available). Free time is drawn within
 * the declared hours when the trainer declared some, otherwise from 08:00 to 20:00, and only inside
 * the period Google answered for.
 */
function googleAgendaEvents(trainerId,days,view){
  const snapshot=db.agendaV2?.[trainerId]?.externalAvailability;
  if(!snapshot||snapshot.status!=='connected')return [];
  const windows=(snapshot.windows||[]).filter(w=>w.status==='busy');
  const clock=t=>t==='24:00'?'23:59':t;
  const events=windows.map((w,i)=>({id:'gcal-busy-'+i,date:w.date,start:w.start,end:clock(w.end),title:'Occupé · Google Agenda',status:'Occupé',kind:'external'}));
  if(view==='month')return events;
  const weekly=db.agendaV2?.[trainerId]?.weekly||{};
  const declares=Object.values(weekly).some(day=>day?.on);
  for(const day of days){
    if((snapshot.rangeStart&&day<snapshot.rangeStart)||(snapshot.rangeEnd&&day>snapshot.rangeEnd))continue;
    const ranges=declares?(window.trainerRecurringRanges?.(trainerId,day)||[]):[{start:'08:00',end:'20:00'}];
    const busy=windows.filter(w=>w.date===day).sort((a,b)=>a.start.localeCompare(b.start));
    for(const range of ranges){
      let cursor=range.start;
      for(const w of busy){
        if(w.end<=cursor||w.start>=range.end)continue;
        if(w.start>cursor)events.push({id:`gcal-free-${day}-${cursor}`,date:day,start:cursor,end:w.start,title:'Disponible · Google Agenda',status:'Disponible',kind:'external'});
        if(w.end>cursor)cursor=w.end;
      }
      if(cursor<range.end)events.push({id:`gcal-free-${day}-${cursor}`,date:day,start:cursor,end:range.end,title:'Disponible · Google Agenda',status:'Disponible',kind:'external'});
    }
  }
  return events;
}

function calendarUI(person){
  const view=state[person?'trainerCalendarView':'calendarView'];
  const date=state.calendarDate;
  const month=new Date(date+'T12:00:00');
  const week=weekStart(date);
  const first=new Date(month.getFullYear(),month.getMonth(),1,12);
  const monthOffset=(first.getDay()+6)%7;
  const monthLength=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const weekDays=Array.from({length:7},(_,i)=>shiftDate(toISO(week),i));
  const monthDays=Array.from({length:monthLength},(_,i)=>shiftDate(toISO(first),i));
  const days=view==='day'?[date]:view==='week'?weekDays:monthDays;
  const personal=person?trainerMissionsInCalendar(state.trainerId):[];
  const meetings=(person||state.contactAgenda?db.calendarEvents||[]:[]).filter(e=>e.trainerId===(person?state.trainerId:null));
  const availability=db.availability.filter(a=>person?a.trainerId===state.trainerId:state.agendaShow!=='missions'&&state.selectedAgendaIds.includes(a.trainerId));
  const sessions=person?personal:db.sessions.filter(s=>state.contactAgenda||activeAssignments(s.id).some(a=>state.selectedAgendaIds.includes(a.trainerId))).map(s=>({...s,title:clientOf(formOf(s)).name,status:staffingLabel(s),kind:'session'}));
  // AMO: the selected trainers' Google Agenda, as free/busy only (no event content ever reaches the Hub).
  const external=person?googleAgendaEvents(state.trainerId,days,view)
    :state.agendaShow==='missions'?[]:(state.selectedAgendaIds||[]).flatMap(id=>googleAgendaEvents(id,days,view).map(e=>({...e,id:e.id+'-'+id,trainerId:id,title:(trainerById(id)?.name||'Formateur')+' · '+(e.status==='Occupé'?'Occupé':'Disponible')+' (Google)'})));
  const events=[...sessions,...meetings.map(e=>({...e,kind:'event'})),...availability.map(a=>({...a,title:person?a.status:trainerById(a.trainerId)?.name+' · '+a.status,kind:'slot'})),...external];
  const dayEvents=day=>events.filter(e=>e.date===day).sort((a,b)=>(a.start||'').localeCompare(b.start||''));
  const eventMarkup=(e,agenda=false)=>{
    const title=e.kind==='slot'&&!person?trainerName(trainerById(e.trainerId))+' · '+esc(e.status):esc(e.title);
    const action=e.kind==='external'?'':e.kind==='session'?`openSessionFromCalendar(${e.id},${person})`:e.kind==='event'?`openCalendarEvent('${e.date}','${e.id}')`:person?`openCalendarEvent('${e.date}','${e.id}',true)`:'';
    const cls=e.kind==='external'?(e.status==='Disponible'?'green':'red'):e.kind==='slot'?(e.status==='Occupé'?'red':'green'):'purple';
    const assigned=e.kind==='session'&&!person?activeAssignments(e.id).map(a=>trainerById(a.trainerId)).filter(Boolean):[];
    const owner=(e.kind==='slot'||e.kind==='external')&&!person?trainerById(e.trainerId):assigned[0];
    const color=planningTrainerColor(owner);
    const people=assigned.map(t=>t.name).join(', ');
    const details=[e.start&&e.end?e.start+'–'+e.end:'Journée entière',e.kind==='session'?[e.status,people].filter(Boolean).join(' · '):e.kind==='slot'?e.zone:e.eventType==='formation'?(e.location||'Formation'):''].filter(Boolean).join(' · ');
    return `<${action?'button':'div'} class="agenda-event ${cls} ${agenda?'agenda-event-list':''} ${e.kind==='slot'?'agenda-availability':''}" ${color?`style="--agenda-trainer-color:${color}"`:''} ${action?`onclick="${action}"`:''}><strong>${title}</strong><small>${esc(details)}</small></${action?'button':'div'}>`;
  };
  const dayButton=(day,cls='',label='')=>`<button class="agenda-day-button ${cls}" aria-label="Ajouter un événement le ${fmtDate(day,{weekday:'long',day:'numeric',month:'long'})}" onclick="openCalendarEvent('${day}')">${label||fmtDate(day,{weekday:'short',day:'numeric'})}<span aria-hidden="true">＋</span></button>`;
  const pager=(inc,label,cls='')=>`<button class="secondary tiny ${cls}" aria-label="${label}" onclick="changeCalendar(${inc},${person})">${inc<0?'‹':'›'}</button>`;
  const views=[['month','Mois'],['week','Semaine'],['day','Jour']];
  const viewPicker=className=>`<div class="${className}" role="group" aria-label="Vue de l’agenda">${views.map(([key,label])=>`<button class="${view===key?'primary':'secondary'} tiny" aria-pressed="${view===key}" onclick="setCalendar('${key}',${person})">${label}</button>`).join('')}</div>`;
  const fullDay=day=>fmtDate(day,{weekday:'long',day:'numeric',month:'long'});
  const shortDay=day=>fmtDate(day,{day:'numeric',month:'short'});
  const hasEvents=day=>dayEvents(day).length>0;
  const displayDate=view==='week'?`${shortDay(weekDays[0])} – ${shortDay(weekDays[6])}`:view==='day'?fullDay(date):fmtDate(date,{month:'long',year:'numeric'});
  const mobileDateButton=(day,showWeekday=false)=>{
    const count=dayEvents(day).length;
    const label=fullDay(day)+(count?`, ${count} événement${count>1?'s':''}`:'');
    return `<button class="${day===date?'selected':''}" aria-pressed="${day===date}" aria-label="${label}" onclick="pickAgendaDay('${day}')">
      ${showWeekday?`<small>${fmtDate(day,{weekday:'short'})}</small>`:''}
      <strong>${Number(day.slice(8))}</strong><span class="agenda-date-dot ${count?'has-events':''}" aria-hidden="true"></span></button>`;
  };
  const addButton=(day,compact=false)=>`<button class="${compact?'secondary':'primary'} tiny" aria-label="Ajouter un événement le ${fullDay(day)}" onclick="openCalendarEvent('${day}')">${compact?'+':'+ Ajouter'}</button>`;
  const mobileDay=day=>`<section class="agenda-day-summary ${day===date?'selected':''}">
    <div class="agenda-mobile-heading">${person?`<strong>${fullDay(day)}</strong>`:`<span>${fmtDate(day,{weekday:'long'})}</span><button class="planning-date-link" type="button" onclick="pickAgendaDay('${day}');setCalendar('day',false)">${shortDay(day)}</button>`}
      ${person||view!=='week'?addButton(day,view==='week'):''}</div>
    <div class="agenda-timeline">${dayEvents(day).map(e=>eventMarkup(e,true)).join('')||(person?'<p class="empty">Aucun événement prévu.</p>':'<p class="planning-day-empty" aria-label="Aucun événement">—</p>')}</div></section>`;
  const timedGrid=()=>{
    const {columns,firstHour,hourCount}=window.HubCore.buildPlanningTimeline(days.map(dayEvents));
    const minWidth=60+columns.reduce((width,column)=>width+column.laneCount*96,0);
    const hours=Array.from({length:hourCount},(_,index)=>String(firstHour+index).padStart(2,'0')+':00');
    return `<div class="agenda-desktop planning-scroll" role="region" aria-label="Planning horaire" tabindex="0">
      <table class="planning-hours" aria-label="Planning horaire" style="min-width:${minWidth}px;--planning-hour-count:${hourCount}">
      <colgroup><col style="width:60px">${columns.map(({laneCount})=>`<col style="width:${laneCount*96}px">`).join('')}</colgroup>
      <thead><tr><th scope="col">Heure</th>${days.map(day=>`<th scope="col">${dayButton(day)}</th>`).join('')}</tr></thead>
      <tbody>${columns.some(column=>column.untimed.length)?`<tr><th scope="row">Journée</th>${columns.map(({untimed})=>`<td>${untimed.map(e=>eventMarkup(e)).join('')}</td>`).join('')}</tr>`:''}
      <tr><th scope="row"><ol class="planning-hour-labels">${hours.map(hour=>`<li>${hour}</li>`).join('')}</ol></th>
      ${columns.map(({laneCount,placements})=>`<td><div class="planning-day" style="--planning-lanes:${laneCount}">
        ${placements.map(({event,start,displayEnd,lane})=>`<div class="planning-block" style="--planning-offset:${start-firstHour*60};--planning-duration:${displayEnd-start};--planning-lane:${lane}">${eventMarkup(event)}</div>`).join('')}
      </div></td>`).join('')}</tr></tbody></table></div>`;
  };
  const weeklyDays=weekDays.filter(day=>day===date||hasEvents(day));
  return `<div class="agenda-shell card ${person?'':'planning-calendar'}">
    <div class="agenda-toolbar"><div class="group agenda-desktop">${pager(-1,'Période précédente')}<strong>${displayDate}</strong>${pager(1,'Période suivante')}</div>
      ${viewPicker('agenda-desktop group')}
      <button class="secondary tiny agenda-desktop" onclick="pickAgendaDay(parisToday())">Aujourd’hui</button><button class="primary tiny agenda-desktop" onclick="openCalendarEvent('${date}')">+ Ajouter</button></div>
    ${!person&&view!=='month'?timedGrid():`<div class="agenda-desktop agenda-grid agenda-${view}">${view==='month'?'<span class="agenda-pad"></span>'.repeat(monthOffset):''}${days.map(day=>`<div class="agenda-cell ${day===date?'selected':''}">${dayButton(day)}${dayEvents(day).map(e=>eventMarkup(e)).join('')}</div>`).join('')}</div>`}
    <div class="agenda-mobile">
      ${person?`        ${viewPicker('agenda-mobile-views')}
        <div class="agenda-today-row"><button class="secondary tiny" onclick="pickAgendaDay(parisToday())">Aujourd’hui</button></div>
        <div class="agenda-mobile-nav">${pager(-1,'Période précédente')}<strong>${displayDate}</strong>${pager(1,'Période suivante')}</div>`:`
        <div class="planning-pager">${pager(-1,'Période précédente')}<button class="secondary tiny" onclick="pickAgendaDay(parisToday())">Aujourd’hui</button>${pager(1,'Période suivante')}</div>
        <h2 class="planning-period">${view==='week'?'Semaine du ':''}${displayDate}</h2>
        ${viewPicker('agenda-mobile-views')}`}
      ${view==='month'?`<div class="agenda-month-picker">
        ${weekDays.map(day=>`<small>${fmtDate(day,{weekday:'short'})}</small>`).join('')}
        ${'<span aria-hidden="true"></span>'.repeat(monthOffset)}${monthDays.map(day=>mobileDateButton(day)).join('')}
      </div>`:view==='week'&&person?`<div class="agenda-week-strip">${weekDays.map(day=>mobileDateButton(day,true)).join('')}</div>`:''}
      ${view==='week'?(person?weeklyDays:weekDays).map(mobileDay).join(''):mobileDay(date)}
    </div></div>`;
}
function openSessionFromCalendar(id,person){
  if(person)openModal('mission-info',id);
  else openSession(id);
}

