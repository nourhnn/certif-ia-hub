'use strict';
// Transitional classic script; declarations shared until ES module migration.
function planningPage(){return `${intro('Planning <em>global.</em>','Vue synchronisée de démonstration : superposez plusieurs agendas et modifiez les sessions sous contrôle.') }<div class="card" style="margin-bottom:18px">${cardTitle('Agendas affichés')}<label class="agenda-option contact-option"><input type="checkbox" ${state.contactAgenda?'checked':''} onchange="changeTab('contactAgenda',this.checked)"><span><strong>contact@certif-ia.fr</strong><small>Toutes les formations</small></span></label><div class="agenda-pickers"><button class="secondary tiny" onclick="selectAllAgendas(true)">Tout sélectionner</button><button class="secondary tiny" onclick="selectAllAgendas(false)">Tout masquer</button>${trainers.map(t=>`<label class="agenda-option"><input type="checkbox" ${state.selectedAgendaIds.includes(t.id)?'checked':''} onchange="toggleAgenda(${t.id},this.checked)"><span class="agenda-color" style="background:${t.accent}"></span><span>${trainerName(t)}</span></label>`).join('')}</div><div class="toolbar"><div class="group"><label><input type="checkbox" ${state.agendaShow==='both'||state.agendaShow==='availability'?'checked':''} onchange="state.agendaShow=this.checked?'both':'missions';render()"> Afficher les disponibilités / indisponibilités</label></div><span class="badge purple">Événements privés masqués · disponibilité inconnue ≠ libre</span></div></div>${agendaConflictCell()}${calendarUI(false)}<div class="card" style="margin-top:18px">${cardTitle('Sessions et modifications','Modifier date, horaires, lieu, modalité et formateur ; revalidation des affectations')} ${db.sessions.filter(s=>s.status!=='Réalisée').sort((a,b)=>a.date.localeCompare(b.date)).map(s=>`<div class="line-item"><div class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></div><div class="grow"><strong>${esc(clientOf(formOf(s)).name)}</strong><div class="item-sub">${s.start}–${s.end} · ${esc(s.city)} · ${activeAssignments(s.id).map(a=>trainerName(trainerById(a.trainerId))).join(', ')||'À staffer'}</div></div><button class="secondary tiny" onclick="openModal('edit-session',${s.id})">Modifier</button></div>`).join('')}</div>`}
function selectAllAgendas(yes){state.selectedAgendaIds=yes?trainers.map(t=>t.id):[];render()}
function toggleAgenda(id,checked){state.selectedAgendaIds=checked?[...state.selectedAgendaIds,id]:state.selectedAgendaIds.filter(t=>t!==id);render()}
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
  const events=[...sessions,...meetings.map(e=>({...e,kind:'event'})),...availability.map(a=>({...a,title:person?a.status:trainerById(a.trainerId)?.name+' · '+a.status,kind:'slot'}))];
  const dayEvents=day=>events.filter(e=>e.date===day).sort((a,b)=>(a.start||'').localeCompare(b.start||''));
  const eventMarkup=(e,agenda=false)=>{
    const title=e.kind==='slot'&&!person?trainerName(trainerById(e.trainerId))+' · '+esc(e.status):esc(e.title);
    const action=e.kind==='session'?`openSessionFromCalendar(${e.id},${person})`:e.kind==='event'?`openCalendarEvent('${e.date}','${e.id}')`:person?`openCalendarEvent('${e.date}','${e.id}',true)`:'';
    const cls=e.kind==='slot'?(e.status==='Occupé'?'red':'green'):'purple';
    const details=[e.start&&e.end?e.start+'–'+e.end:'Journée entière',e.kind==='session'?e.status:e.kind==='slot'?e.zone:e.eventType==='formation'?(e.location||'Formation'):''].filter(Boolean).join(' · ');
    return `<${action?'button':'div'} class="agenda-event ${cls} ${agenda?'agenda-event-list':''}" ${action?`onclick="${action}"`:''}><strong>${title}</strong><small>${esc(details)}</small></${action?'button':'div'}>`;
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
    <div class="agenda-mobile-heading"><strong>${fullDay(day)}</strong>${addButton(day,view==='week')}</div>
    <div class="agenda-timeline">${dayEvents(day).map(e=>eventMarkup(e,true)).join('')||'<p class="empty">Aucun événement prévu.</p>'}</div></section>`;
  const weeklyDays=weekDays.filter(day=>day===date||hasEvents(day));
  return `<div class="agenda-shell card">
    <div class="agenda-toolbar"><div class="group agenda-desktop">${pager(-1,'Période précédente')}<strong>${fmtDate(date,{month:'long',year:'numeric'})}</strong>${pager(1,'Période suivante')}</div>
      ${viewPicker('agenda-desktop group')}
      <button class="secondary tiny agenda-desktop" onclick="pickAgendaDay(parisToday())">Aujourd’hui</button><button class="primary tiny agenda-desktop" onclick="openCalendarEvent('${date}')">+ Ajouter</button></div>
    <div class="agenda-desktop agenda-grid agenda-${view}">${view==='month'?'<span class="agenda-pad"></span>'.repeat(monthOffset):''}${days.map(day=>`<div class="agenda-cell ${day===date?'selected':''}">${dayButton(day)}${dayEvents(day).map(e=>eventMarkup(e)).join('')}</div>`).join('')}</div>
    <div class="agenda-mobile">
      ${viewPicker('agenda-mobile-views')}
      <div class="agenda-today-row"><button class="secondary tiny" onclick="pickAgendaDay(parisToday())">Aujourd’hui</button></div>
      <div class="agenda-mobile-nav">${pager(-1,'Période précédente')}<strong>${displayDate}</strong>${pager(1,'Période suivante')}</div>
      ${view==='month'?`<div class="agenda-month-picker">
        ${weekDays.map(day=>`<small>${fmtDate(day,{weekday:'short'})}</small>`).join('')}
        ${'<span aria-hidden="true"></span>'.repeat(monthOffset)}${monthDays.map(day=>mobileDateButton(day)).join('')}
      </div>`:view==='week'?`<div class="agenda-week-strip">${weekDays.map(day=>mobileDateButton(day,true)).join('')}</div>`:''}
      ${view==='week'?weeklyDays.map(mobileDay).join(''):mobileDay(date)}
    </div></div>`;
}
function openSessionFromCalendar(id,person){
  if(person)openModal('mission-info',id);
  else openSession(id);
}

