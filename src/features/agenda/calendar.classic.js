function changeCalendar(direction,person=false){
  const mode=state[person?'trainerCalendarView':'calendarView'];
  state.calendarDate=window.HubCore.moveCalendarDate(state.calendarDate,mode,direction);
  render();
}
function setCalendar(mode,person=false){state[person?'trainerCalendarView':'calendarView']=mode;render()}
function agendaEntriesOverlap(a,b){
  return a.date===b.date&&(a.start||'00:00')<(b.end||'24:00')&&(b.start||'00:00')<(a.end||'24:00');
}

function calendarConflict(entry,trainerId,options={}){return window.HubExtensions.calendarConflict.run(calendarConflictBase,entry,trainerId,options);}
function calendarConflictBase(entry,trainerId,options={}){
  const entries=(db.calendarEvents||[]).filter(e=>e.trainerId===trainerId&&e.id!==entry.id)
    .map(e=>options.maskPrivate&&trainerId!==null?{...e,title:'Créneau indisponible'}:e);
  const excluded=id=>id===options.sessionId||options.excludedSessionIds?.has(id);
  if(trainerId===null)entries.push(...db.sessions.filter(s=>s.status!=='Annulée'&&!excluded(s.id)).map(s=>({...s,title:clientOf(formOf(s)).name})));
  if(trainerId!==null){
    entries.push(...trainerMissionsInCalendar(trainerId).filter(e=>!excluded(e.id)));
    entries.push(...db.availability.filter(a=>a.trainerId===trainerId&&a.id!==entry.id&&(!options.allowAvailable||a.status!=='Disponible')));
  }
  const conflict=entries.find(e=>agendaEntriesOverlap(entry,e));
  if(!conflict)return '';
  const time=conflict.start&&conflict.end?`${conflict.start}–${conflict.end}`:'journée entière';
  return `Conflit le ${fmtDate(entry.date)} avec « ${conflict.title||conflict.status} » (${time}). Choisissez un autre créneau.`;
}

function openCalendarEvent(date,id,slot=false,edit=false){
  if(slot&&state.role!=='formateur')return;
  const period=slot&&id&&db.availability.find(entry=>entry.id===id&&entry.trainerId===state.trainerId)?.periodId;
  if(period&&window.editUnavailablePeriod)return window.editUnavailablePeriod(period);
  const formation=!slot&&!edit&&state.role==='amo'&&
    (db.calendarEvents||[]).some(e=>e.trainerId===null&&e.id===id&&e.eventType==='formation');
  state.modal={kind:slot?'availability':formation?'agenda-formation':'calendar-event',id,date};
  render();
  $('agenda-event-form')?.querySelector('select,input')?.focus();
}

function calendarEventModal(modal){
  const trainer=state.role==='formateur';
  const owner=trainer?state.trainerId:null;
  const slot=modal.kind==='availability';
  const current=modal.id?(slot?db.availability:db.calendarEvents||[]).find(e=>e.id===modal.id&&e.trainerId===owner):null;
  if(modal.id&&!current)return modalBox('Événement introuvable','','');
  const status=current?.status||'Disponible';
  const type=slot||(!current&&trainer)?status:trainer?'event':current?.eventType||(current?'event':'formation');
  const event=['event','formation'].includes(type);
  return modalBox(current?'Modifier '+(slot?'le créneau':type==='formation'?'la formation':'le rendez-vous'):'Ajouter un événement','',`<form id="agenda-event-form" onsubmit="event.preventDefault();saveCalendarEvent(this)">
    <div class="form-grid">
      ${trainer?`<label>Type<select name="kind" class="field" onchange="calendarEventType(this.form)">${[['Disponible','Disponibilité'],['Occupé','Indisponibilité'],['event','Événement personnel']].filter(([key])=>!current||slot===(key!=='event')).map(([key,label])=>`<option value="${key}" ${type===key?'selected':''}>${label}</option>`).join('')}</select></label>`:`<label>Type<select name="kind" class="field" onchange="calendarEventType(this.form)">
        <option value="formation" ${type==='formation'?'selected':''}>Formation</option>
        <option value="event" ${type==='event'?'selected':''}>Autre événement</option>
      </select></label>`}
      <label>Date<input name="date" class="field" type="date" value="${esc(current?.date||modal.date||state.calendarDate)}" required></label>
      <label>Début<input name="start" class="field" type="time" value="${esc(current?.start||'09:00')}" required></label>
      <label>Fin<input name="end" class="field" type="time" value="${esc(current?.end||'17:00')}" required></label>
      <label class="profile-wide" id="event-title-label" ${event?'':'hidden'}>Titre<input name="title" class="field" value="${esc(current?.title)}" ${event?'required':''}></label>
      ${trainer?`<label class="profile-wide" id="event-zone-label" ${event?'hidden':''}>Zone (facultatif)<input name="zone" class="field" value="${esc(current?.zone)}"></label>`:''}
      ${slot&&current&&!current.start?'<label><input name="allDay" type="checkbox" checked> Journée entière</label>':''}
    </div>${trainer?'':agendaFormationFields(current,type==='formation')}<p id="agenda-error" class="agenda-error" role="alert"></p>
    <div class="modal-actions"><button type="button" class="secondary" onclick="closeModal()">Annuler</button><button class="primary">Enregistrer</button></div>
  </form>`);
}

function calendarEventType(form){
  const kind=form.elements.kind.value;
  const event=['event','formation'].includes(kind);
  $('event-title-label').hidden=!event;
  const zone=$('event-zone-label');
  if(zone)zone.hidden=event;
  form.elements.title.required=event;
  const formation=$('agenda-formation-fields');
  if(formation){
    formation.hidden=kind!=='formation';
    formation.disabled=kind!=='formation';
  }
}

function saveCalendarEvent(form){
  const data=new FormData(form);
  const owner=state.role==='formateur'?state.trainerId:null;
  const kind=data.get('kind');
  const slot=owner!==null&&['Disponible','Occupé'].includes(kind);
  const allDay=slot&&data.has('allDay');
  const entry={id:state.modal.id||crypto.randomUUID(),trainerId:owner,date:data.get('date'),start:allDay?'':data.get('start'),end:allDay?'':data.get('end')};
  const error=message=>{$('agenda-error').textContent=message};
  if(!entry.date||(!allDay&&(!entry.start||!entry.end||entry.start>=entry.end)))return error('Choisissez une heure de fin après le début.');
  if(slot)Object.assign(entry,{status:kind,zone:data.get('zone').trim(),source:'déclaration'});
  else {
    entry.title=data.get('title').trim();
    if(!entry.title)return error('Renseignez un titre.');
    if(owner===null&&kind==='formation'){
      const fields=readAgendaFormation(data);
      if(fields.error)return error(fields.error);
      Object.assign(entry,fields);
    }
  }
  const conflict=calendarConflict(entry,owner,{allowAvailable:slot&&kind==='Occupé'});
  if(conflict)return error(conflict);
  const list=slot?db.availability:(db.calendarEvents||=[]);
  const index=list.findIndex(e=>e.id===entry.id&&e.trainerId===owner);
  if(index>=0)list[index]=entry;
  else list.push(entry);
  state.calendarDate=entry.date;
  if(slot)state.availabilityMonth=entry.date.slice(0,7);
  if(entry.eventType==='formation')state.contactAgenda=true;
  save();
  closeModal();
  flash(slot?'Créneau enregistré.':entry.eventType==='formation'?'Formation enregistrée dans l’agenda AMO.':'Événement enregistré.');
}
