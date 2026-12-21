'use strict';
// Transitional classic script; declarations shared until ES module migration.
function planningTrainerColor(trainer){
  return /^#[0-9a-f]{6}$/i.test(trainer?.accent??'')?trainer.accent:'';
}

function planningPage(){
  const limit=window.HubCore.MAX_PLANNING_TRAINERS;
  const count=state.selectedAgendaIds.length;
  const filters=`<details class="card planning-filters" ${state.planningFiltersOpen?'open':''} ontoggle="state.planningFiltersOpen=this.open">
    <summary aria-label="Agendas affichés"><span class="planning-filter-icon">${mobileIcon('trainers',18)}</span><span class="planning-filter-label"><strong>${count===0?'Vue d’équipe':count+' formateur'+(count===1?'':'s')}</strong><small>Agendas affichés · ${limit} maximum</small></span>${mobileIcon('chevron',16)}</summary>
    <label class="agenda-option contact-option"><input type="checkbox" ${state.contactAgenda?'checked':''} onchange="updatePlanningFilters(this,'contactAgenda',this.checked)"><span><strong>contact@certif-ia.fr</strong><small>Toutes les formations</small></span></label>
    <div class="agenda-pickers">${trainers.map(t=>{
      const selected=state.selectedAgendaIds.includes(t.id);
      return `<label class="agenda-option"><input type="checkbox" ${selected?'checked':''} ${!selected&&count>=limit?'disabled':''} onchange="toggleAgenda(this,${t.id})"><span class="agenda-color" style="background:${planningTrainerColor(t)||'currentColor'}"></span><span>${trainerName(t)}</span></label>`;
    }).join('')}</div>
    <div class="toolbar"><label><input type="checkbox" ${state.agendaShow!=='missions'?'checked':''} onchange="updatePlanningFilters(this,'agendaShow',this.checked?'both':'missions')"> Afficher les disponibilités et indisponibilités</label></div>
    <p class="item-sub">Seuls les créneaux partagés sont visibles. Un créneau sans information reste à vérifier.</p>
  </details>`;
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
  const external=person&&db.agendaV2?.[state.trainerId]?.externalAvailability?.status==='connected'?(db.agendaV2[state.trainerId].externalAvailability.windows||[]).filter(w=>w.status==='busy').map((w,i)=>({id:'gcal-'+i,date:w.date,start:w.start,end:w.end==='24:00'?'23:59':w.end,title:'Occupé · Google Agenda',status:'Occupé',kind:'external'})):[];
  const events=[...sessions,...meetings.map(e=>({...e,kind:'event'})),...availability.map(a=>({...a,title:person?a.status:trainerById(a.trainerId)?.name+' · '+a.status,kind:'slot'})),...external];
  const dayEvents=day=>events.filter(e=>e.date===day).sort((a,b)=>(a.start||'').localeCompare(b.start||''));
  const eventMarkup=(e,agenda=false)=>{
    const title=e.kind==='slot'&&!person?trainerName(trainerById(e.trainerId))+' · '+esc(e.status):esc(e.title);
    const action=e.kind==='external'?'':e.kind==='session'?`openSessionFromCalendar(${e.id},${person})`:e.kind==='event'?`openCalendarEvent('${e.date}','${e.id}')`:person?`openCalendarEvent('${e.date}','${e.id}',true)`:'';
    const cls=e.kind==='external'?'red':e.kind==='slot'?(e.status==='Occupé'?'red':'green'):'purple';
    const assigned=e.kind==='session'&&!person?activeAssignments(e.id).map(a=>trainerById(a.trainerId)).filter(Boolean):[];
    const owner=e.kind==='slot'&&!person?trainerById(e.trainerId):assigned[0];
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

