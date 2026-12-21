(function agendaAddon(){
  'use strict';
  // Certif-ia Hub — Agenda Formateur V2 (démo uniquement).
  // La synchronisation Google/Outlook réelle nécessite une API et OAuth sécurisés.


  const weekdays=[['1','Lundi'],['2','Mardi'],['3','Mercredi'],['4','Jeudi'],['5','Vendredi'],['6','Samedi'],['0','Dimanche']];
  function agendaProfile(id){
    db.agendaV2 ||= {};
    db.agendaV2[id] ||= {
      weekly:Object.fromEntries(weekdays.map(([d])=>[d,{on:false,start:'09:00',end:'18:00'}])),
      demoCalendar:false
    };
    return db.agendaV2[id];
  }
  // Adaptateur de lecture pour une future synchronisation. Aucun connecteur ne
  // renseigne ce contrat dans la démo. Les fenêtres ne contiennent aucun titre privé.
  function agendaConnection(id) {
    const snapshot=db.agendaV2?.[id]?.externalAvailability;
    if(!snapshot||snapshot.status==='disconnected')return 'unknown';
    return snapshot.status==='connected'&&Date.parse(snapshot.validUntil)>Date.now()?'connected':'unavailable';
  }

  function agendaConnectionLabel(id) {
    const connection=agendaConnection(id);
    return connection==='connected'?'Agenda connecté':connection==='unavailable'?'Synchronisation indisponible':
      db.agendaV2?.[id]?.demoCalendar?'Agenda simulé':'Agenda non connecté';
  }

  function externalAvailability(entry,id) {
    const snapshot=db.agendaV2?.[id]?.externalAvailability;
    const connection=agendaConnection(id);
    if(connection!=='connected')return {connection};
    const windows=(Array.isArray(snapshot.windows)?snapshot.windows:[]).filter(item=>item.date===entry.date);
    if(windows.some(item=>item.status==='busy'&&agendaEntriesOverlap(entry,item)))return {connection:'connected',busy:true};
    const free=windows.some(item=>item.status==='free'&&item.start<=entry.start&&item.end>=entry.end);
    return {connection:'connected',free};
  }

  function agendaV2Check(entry,id,options={}) {
    const external=externalAvailability(entry,id);
    if(calendarConflict(entry,id,{...options,allowAvailable:true}))return {state:'busy',label:'Occupé',connection:external.connection};
    if(external.free)return {state:'verified',label:'Libre vérifié',connection:external.connection};
    // Google answers for a bounded period only: outside it, nothing is known.
    const range=db.agendaV2?.[id]?.externalAvailability||{};
    const googleChecked=external.connection==='connected'&&Boolean(entry.date)&&(!range.rangeStart||entry.date>=range.rangeStart)&&(!range.rangeEnd||entry.date<=range.rangeEnd);
    const profile=db.agendaV2?.[id];
    const datedSlots=db.availability.filter(a=>a.trainerId===id&&a.date===entry.date&&a.status==='Disponible');
    const weekday=entry.date&&weekdayPreference(profile,entry.date);
    const recurring=availabilityRanges(weekday);
    const dated=availabilityCoverage(entry,datedSlots);
    const coverage=availabilityCoverage(entry,[...datedSlots,...recurring]);
    // Connected Google Agenda (Nour, 21 Dec 2026): an empty agenda counts as available. Busy times were
    // handled above. Declared habits still win: a day outside the declared hours stays to be confirmed.
    // Without a connected agenda, an undeclared availability stays unknown, never available.
    const declaresHabits=Object.values(profile?.weekly||{}).some(day=>day?.on)||db.availability.some(a=>a.trainerId===id&&a.status==='Disponible');
    if(googleChecked&&(coverage.full||!declaresHabits))return {state:'verified',label:'Libre · Google Agenda',dated:dated.full,connection:external.connection};
    const connectionLabel=external.connection==='unavailable'?' · synchronisation indisponible':' · agenda non vérifié';
    const partialLabel=coverage.partial?'Disponibilité partielle · à vérifier : '+coverage.gaps.join(', '):'';
    if(coverage.full)return {state:'preference',label:'Préférence déclarée'+connectionLabel,dated:dated.full,connection:external.connection};
    if(profile?.demoCalendar)return {state:'simulation',label:'Libre · simulation',connection:external.connection};
    return {state:external.connection==='unavailable'?'unavailable':'unknown',
      label:partialLabel||(googleChecked?'Libre dans Google · hors des disponibilités déclarées':external.connection==='unavailable'?'Synchronisation indisponible':'Disponibilité non vérifiée'),connection:external.connection};
  }

  function availabilityCoverage(entry,slots){
    if(!entry.start||!entry.end||entry.start>=entry.end)return {full:false,partial:false,gaps:[]};
    const overlaps=slots.filter(slot=>(slot.start||'00:00')<entry.end&&(slot.end||'24:00')>entry.start)
      .sort((a,b)=>(a.start||'00:00').localeCompare(b.start||'00:00'));
    const gaps=[];
    let covered=entry.start;
    for(const slot of overlaps){
      const start=slot.start||'00:00',end=slot.end||'24:00';
      if(start>covered)gaps.push(covered+'–'+start);
      if(end>covered)covered=end;
    }
    if(covered<entry.end)gaps.push(covered+'–'+entry.end);
    return {full:gaps.length===0,partial:overlaps.length>0&&gaps.length>0,gaps};
  }

  window.HubExtensions.calendarConflict.register(function(base,entry,id,options={}){
    const conflict=base(entry,id,options) || (id!=null &&
      (externalAvailability(entry,id).busy || window.confirmedScopingConflict?.(entry,id,options.ignoreCall))
      ? 'Un créneau occupé recouvre cette période.' : '');
    if(conflict&&id!=null&&state.role==='amo'){
      return `Conflit de disponibilité le ${fmtDate(entry.date)} : créneau occupé ou mission déjà affectée.`;
    }
    return conflict;
  });

  window.HubExtensions.staffingAvailable.register(function(base,t,s){
    if(!t||!s||['Réalisée','Annulée'].includes(s.status)||t.rating?.includes('À ne pas staffer'))return false;
    const result=agendaV2Check(s,t.id,{sessionId:s.id});
    return result.state==='verified'||result.state==='simulation'||result.dated===true||
      (result.state!=='busy'&&db.agendaV2?.[t.id]?.demoCalendar===true);
  });

  function trainerAvailabilityPreferences(id) {
    const p=db.agendaV2?.[id]||{};
    return {monthlyTarget:p.monthlyTarget??null, days:p.preferredDays||[], modality:p.modality||'',
      mobility:db.profiles?.[id]?.mobility||'', remarks:p.remarks||''};
  }

  function availabilityPreferenceSummary(id) {
    const p=trainerAvailabilityPreferences(id);
    return [
      ['Interventions souhaitées / mois', p.monthlyTarget ?? 'Non renseigné'],
      ['Jours privilégiés', weekdays.filter(([key])=>p.days.includes(key)).map(([,label])=>label).join(', ') || 'Non renseignés'],
      ['Modalité préférée', p.modality || 'Non renseignée'],
      ['Mobilité géographique', p.mobility || 'Non renseignée'],
      ['Remarques de disponibilité', p.remarks || 'Aucune']
    ].map(([label,value])=>`<div class="info"><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`).join('');
  }

  function editUnavailablePeriod(periodId){
    if(state.role!=='formateur'||state.page!=='trainer-calendar')return;
    const days=db.availability.filter(slot=>slot.trainerId===state.trainerId&&periodId&&slot.periodId===periodId)
      .sort((a,b)=>a.date.localeCompare(b.date));
    const first=days[0],last=days.at(-1),today=parisToday();
    const kind=first?.periodKind||'Congés';
    openAgendaDialog(first?'Modifier la période':'Nouvelle indisponibilité',`
      <label><span>Type</span><select aria-label="Type" class="field" name="kind" onchange="const end=this.form.elements.to;end.required=this.value!=='Jour off';end.closest('label').hidden=!end.required">${['Congés','Jour off','Formation','Autre'].map(value=>`<option ${value===kind?'selected':''}>${value}</option>`).join('')}</select></label>
      <div class="form-grid"><label>Du<input class="field" type="date" name="from" min="${first?.date||today}" value="${first?.date||today}" required></label><label ${kind==='Jour off'?'hidden':''}>Au (inclus)<input class="field" type="date" name="to" min="${first?.date||today}" value="${last?.date||today}" ${kind==='Jour off'?'':'required'}></label></div>
      <label>Précision (facultative)<input class="field" name="note" maxlength="80" value="${esc(first?.periodNote||'')}"></label>
      <p role="alert"></p><button class="primary" type="submit">${first?'Enregistrer':'Ajouter'}</button>
      ${first?'<button class="secondary" type="button" data-remove>Supprimer la période</button>':''}`,
      (data,error,close)=>saveUnavailablePeriod(data,error,close,first),
      ()=>deleteUnavailablePeriod(periodId));
  }

  function saveUnavailablePeriod(data,error,close,previous) {
    if(state.role!=='formateur'||state.page!=='trainer-calendar')return;
    const from=data.get('from'),kind=data.get('kind'),to=kind==='Jour off'?from:data.get('to');
    if(!from||!to||from<(previous?.date||parisToday())||to<from||to>shiftDate(from,365)){
      error.textContent='Sélectionnez une période valide de 366 jours maximum.';return;
    }
    const id=state.trainerId;
    const periodId=previous?.periodId||crypto.randomUUID();
    const slots=db.availability.filter(slot=>slot.trainerId!==id||slot.periodId!==periodId);
    if(slots.some(slot=>slot.trainerId===id&&slot.status==='Occupé'&&!slot.start&&!slot.end&&slot.date>=from&&slot.date<=to)){
      error.textContent='Une indisponibilité est déjà déclarée sur cette période.';return;
    }
    const confirmed=trainerMissionsInCalendar(id).some(mission=>mission.status==='Confirmée'&&mission.date>=from&&mission.date<=to);
    const warning='Une mission est confirmée sur cette période. Prévenez votre AMO. Pour continuer, appuyez de nouveau sur le bouton.';
    const dates=from+'/'+to;
    if(confirmed&&error.dataset.confirmedDates!==dates){
      error.dataset.confirmedDates=dates;error.textContent=warning;return;
    }
    for(let day=from;day<=to;day=shiftDate(day,1)){
      slots.push({id:crypto.randomUUID(),trainerId:id,date:day,start:'',end:'',status:'Occupé',source:'déclaration',
        periodId,periodKind:kind,periodNote:data.get('note').trim()});
    }
    db.availability=slots;
    close();save();render();flash('Période d’indisponibilité enregistrée.');
  }

  function deleteUnavailablePeriod(periodId){
    if(state.role!=='formateur'||state.page!=='trainer-calendar')return;
    db.availability=db.availability.filter(slot=>slot.trainerId!==state.trainerId||slot.periodId!==periodId);
    save();render();flash('Période supprimée.');
  }

  function deleteAvailabilitySlot(id) {
    if(state.role!=='formateur'||state.page!=='trainer-calendar')return;
    const index=db.availability.findIndex(a=>a.id===id&&a.trainerId===state.trainerId);
    if(index<0)return;
    db.availability.splice(index,1);save();render();flash('Créneau supprimé.');
  }
  function v2SetTab(tab){
    if(!['calendar','availability','connections'].includes(tab))return;
    state.agendaV2Tab=tab;
    render();
  }
  function weekdayPreference(profile,date,habitual=false){
    const weekday=new Date(date+'T12:00:00').getDay();
    return (!habitual&&profile?.weeklyOverrides?.[date]) ||
      profile?.weekly?.[weekday] || {on:false,start:'09:00',end:'18:00'};
  }

  function availabilityWeek(){
    return state.availabilityWeek||toISO(weekStart(parisToday()));
  }

  function editsHabitualWeek(profile){
    if(state.availabilityScope)return state.availabilityScope==='habitual';
    const week=availabilityWeek(), end=shiftDate(week,6);
    return !Object.keys(profile.weeklyOverrides||{}).some(date=>date>=week&&date<=end);
  }

  function moveAvailabilityWeek(offset){
    state.availabilityWeek=shiftDate(availabilityWeek(),offset*7);
    state.availabilityScope='week';
    render();
  }

  function setAvailabilityScope(scope){
    state.availabilityScope=scope==='habitual'?'habitual':'week';
    render();
  }

  function availabilityRanges(day){
    return day?.on ? (day.ranges || [{start:day.start,end:day.end}]) : [];
  }

  function canEditDay(date){
    return state.role==='formateur'&&state.page==='trainer-calendar'&&
      /^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=availabilityWeek()&&date<=shiftDate(availabilityWeek(),6);
  }

  function writeDay(date,ranges){
    const profile=agendaProfile(state.trainerId);
    ranges.sort((a,b)=>a.start.localeCompare(b.start));
    const updated={on:ranges.length>0,ranges,...(ranges[0]||{start:'09:00',end:'18:00'})};
    if(editsHabitualWeek(profile))(profile.weekly||={})[new Date(date+'T12:00:00').getDay()]=updated;
    else (profile.weeklyOverrides||={})[date]=updated;
    save();render();
    document.getElementById('av2-week-'+date+'-on')?.focus({preventScroll:true});
  }

  function toggleAvailabilityDay(date,on){
    if(canEditDay(date))writeDay(date,on?[{start:'09:00',end:'18:00'}]:[]);
  }

  function editAvailabilityRange(date,index){
    if(!canEditDay(date))return;
    const profile=agendaProfile(state.trainerId), habitual=editsHabitualWeek(profile);
    const ranges=availabilityRanges(weekdayPreference(profile,date,habitual));
    const slot=ranges[index]||{start:'14:00',end:'18:00'};
    openAgendaDialog(index<0?'Ajouter un créneau':'Modifier le créneau',`
      <p class="av2-muted">${habitual?'Chaque '+fmtDate(date,{weekday:'long'}):fmtDate(date,{weekday:'long',day:'numeric',month:'long'})+' · cette semaine'}</p>
      <div class="av2-tabs av2-presets">${[['Matin','09:00','12:00'],['Après-midi','14:00','18:00'],['Journée','09:00','18:00']].map(([label,start,end])=>`<button type="button" onclick="this.form.elements.start.value='${start}';this.form.elements.end.value='${end}'">${label}</button>`).join('')}</div>
      <div class="form-grid"><label>Début<input class="field" name="start" type="time" value="${esc(slot.start)}" required></label><label>Fin<input class="field" name="end" type="time" value="${esc(slot.end)}" required></label></div>
      <p role="alert"></p><button class="primary" type="submit">Enregistrer</button>
      ${index<0?'':'<button class="secondary" type="button" data-remove>Supprimer ce créneau</button>'}`,
      (data,error,close)=>{
        const start=data.get('start'),end=data.get('end');
        const other=ranges.filter((_,i)=>i!==index);
        if(start>=end){error.textContent='La fin doit être postérieure au début.';return;}
        if(other.some(slot=>start<slot.end&&end>slot.start)){error.textContent='Ce créneau chevauche un créneau déjà déclaré.';return;}
        close();writeDay(date,[...other,{start,end}]);
      },()=>writeDay(date,ranges.filter((_,i)=>i!==index)));
  }

  function openAgendaDialog(title,markup,submit,remove){
    const dialog=document.createElement('dialog');
    dialog.className='av2-dialog';
    dialog.setAttribute('aria-labelledby','av2-dialog-title');
    dialog.innerHTML=`<form class="av2-preferences"><header><h2 id="av2-dialog-title">${title}</h2><button class="secondary tiny" type="button" aria-label="Fermer" data-close>×</button></header>${markup}</form>`;
    const form=dialog.querySelector('form');
    form.onsubmit=event=>{
      event.preventDefault();
      submit(new FormData(form),form.querySelector('[role="alert"]'),()=>dialog.close());
    };
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    const removeButton=dialog.querySelector('[data-remove]');
    if(removeButton)removeButton.onclick=()=>{dialog.close();remove();};
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
  }

  function resetAvailabilityWeek(){
    if(state.role!=='formateur'||state.page!=='trainer-calendar')return;
    const overrides=db.agendaV2?.[state.trainerId]?.weeklyOverrides;
    const week=availabilityWeek();
    if(!overrides)return;
    weekdays.forEach((_,i)=>delete overrides[shiftDate(week,i)]);
    state.availabilityScope='week';
    save();render();
    document.getElementById('av2-week-'+week+'-on')?.focus({preventScroll:true});
    flash('Horaires habituels rétablis pour cette semaine.');
  }

  function v2DemoConnection(){
    if(state.role!=='formateur')return;
    const profile=agendaProfile(state.trainerId);
    profile.demoCalendar=!profile.demoCalendar;
    save();render();
    flash(profile.demoCalendar?'Simulation de calendrier activée (aucune connexion Google réelle).':'Simulation désactivée.');
  }
  function v2AddException(){
    const month=state.availabilityMonth||parisToday().slice(0,7);
    openCalendarEvent(parisToday().startsWith(month)?parisToday():month+'-01',null,true);
  }
  function v2WeekView(){
    const p=agendaProfile(state.trainerId);
    const week=availabilityWeek(), habitual=editsHabitualWeek(p);
    const hasOverrides=weekdays.some((_,i)=>p.weeklyOverrides?.[shiftDate(week,i)]);
    const month=state.availabilityMonth||parisToday().slice(0,7);
    const slots=db.availability.filter(a=>a.trainerId===state.trainerId&&a.date.startsWith(month))
      .sort((a,b)=>a.date.localeCompare(b.date)||(a.start||'').localeCompare(b.start||''));
    const missions=habitual?[]:trainerMissionsInCalendar(state.trainerId);
    const periods=new Map();
    for(const slot of db.availability){
      if(slot.trainerId!==state.trainerId||!slot.periodId)continue;
      if(!periods.has(slot.periodId))periods.set(slot.periodId,[]);
      periods.get(slot.periodId).push(slot);
    }
    return `<section class="av2-availability">
      <div class="av2-tabs av2-scope" role="group" aria-label="Appliquer les modifications">
        <button class="${habitual?'selected':''}" aria-pressed="${habitual}" onclick="setAvailabilityScope('habitual')">Chaque semaine</button>
        <button class="${habitual?'':'selected'}" aria-pressed="${!habitual}" onclick="setAvailabilityScope('week')">Cette semaine</button>
      </div>
      ${habitual?'<h2 class="av2-section-label">Créneaux récurrents · sans date</h2>':`<div class="av2-weeknav" role="group" aria-label="Choisir la semaine">
        <button class="secondary tiny" aria-label="Semaine précédente" onclick="moveAvailabilityWeek(-1)">‹</button>
        <strong aria-live="polite">Du ${fmtDate(week)} au ${fmtDate(shiftDate(week,6))}</strong>
        <button class="secondary tiny" aria-label="Semaine suivante" onclick="moveAvailabilityWeek(1)">›</button>
      </div><div class="av2-week-actions"><button class="secondary tiny" onclick="resetAvailabilityWeek()" ${hasOverrides?'':'disabled'}>Rétablir par défaut</button></div>`}
      <div class="av2-weekdays">${weekdays.map(([,label],i)=>{
        const date=shiftDate(week,i), day=weekdayPreference(p,date,habitual);
        const ranges=availabilityRanges(day);
        const confirmed=missions.some(mission=>mission.date===date&&mission.status==='Confirmée');
        const blocked=!habitual&&db.availability.some(slot=>slot.trainerId===state.trainerId&&slot.date===date&&slot.status==='Occupé'&&!slot.start&&!slot.end);
        const override=!habitual&&p.weeklyOverrides?.[date];
        return `<div class="av2-weekrow">
          <div class="av2-weekday"><strong>${label} ${habitual?'':`<time datetime="${date}">${fmtDate(date,{day:'numeric',month:'long'})}</time>`}</strong>
          ${confirmed?'<small class="av2-muted">Mission confirmée</small>':blocked?'<small class="av2-muted">Période d’indisponibilité</small>':ranges.length?`<div class="av2-ranges">${ranges.map((slot,index)=>`<button class="av2-range" onclick="editAvailabilityRange('${date}',${index})">${esc(slot.start)} – ${esc(slot.end)}</button>`).join('')}<button class="av2-range-add" aria-label="Ajouter un créneau · ${label}" onclick="editAvailabilityRange('${date}',-1)">${mobileIcon('plus',13)} Créneau</button></div>`:'<small class="av2-muted">Indisponible</small>'}
          ${override&&!blocked&&!confirmed?'<small class="av2-muted">Modifié pour cette semaine</small>':''}
          </div>
          ${confirmed?badge('Confirmée'):`<label class="av2-switch"><input id="av2-week-${date}-on" type="checkbox" role="switch" aria-label="${label}" ${day.on&&!blocked?'checked':''} ${blocked?'disabled':''} onchange="toggleAvailabilityDay('${date}',this.checked)"><span></span></label>`}
        </div>`;
      }).join('')}</div>
      <h2 class="av2-section-label">Périodes d’indisponibilité</h2>
      <div class="av2-periods">${[...periods.values()].map(days=>{
        days.sort((a,b)=>a.date.localeCompare(b.date));
        const first=days[0],last=days.at(-1),label=first.periodKind||'Indisponibilité';
        return `<div class="av2-period"><span class="av2-period-icon">${mobileIcon('calendar',15)}</span><button class="av2-period-edit" onclick="editUnavailablePeriod('${esc(first.periodId)}')"><strong>${esc(label)}</strong><small>${first.date===last.date?'Le '+fmtDate(first.date,{weekday:'long',day:'numeric',month:'long'}):'Du '+fmtDate(first.date,{day:'numeric',month:'short'})+' au '+fmtDate(last.date,{day:'numeric',month:'short',year:'numeric'})+' · '+days.length+' jours'}${first.periodNote?' · '+esc(first.periodNote):''}</small></button><button class="av2-period-delete" aria-label="Supprimer la période du ${fmtDate(first.date)}" onclick="deleteUnavailablePeriod('${esc(first.periodId)}')">${mobileIcon('trash',15)}</button></div>`;
      }).join('')||'<p class="av2-muted">Aucune période déclarée.</p>'}</div>
      <button class="av2-outline av2-outline-small" onclick="editUnavailablePeriod()">${mobileIcon('plus',14)} Ajouter une période ou un jour off</button>
    </section>
    <details class="av2-dated"><summary>Créneaux datés</summary>
      <label class="av2-month-field">Mois affiché<input class="field" type="month" value="${esc(month)}" onchange="if(this.value){state.availabilityMonth=this.value;render()}"></label>
      <button class="secondary tiny" onclick="agendaV2AddException()">Ajouter un créneau daté</button>
      <div class="av2-exceptions">${slots.filter(slot=>!slot.periodId).map(slot=>`<div class="line-item"><button class="ghost grow" onclick="openCalendarEvent('${esc(slot.date)}','${esc(slot.id)}',true)"><strong>${fmtDate(slot.date)}</strong> <span class="item-sub">${esc(slot.start||'Journée entière')} ${slot.end?'– '+esc(slot.end):''}</span></button>${badge(slot.status)}<button class="secondary tiny" aria-label="Supprimer le créneau du ${fmtDate(slot.date)}" onclick="deleteAvailabilitySlot('${esc(slot.id)}')">${mobileIcon('close',16)}</button></div>`).join('')||'<p class="item-sub">Aucun créneau déclaré pour ce mois.</p>'}</div></details>`;
  }
  function v2Connections(){
    if(window.HubRuntime?.mode==='real'&&window.hubCalendarLink)return window.hubCalendarLink.connectionCard();
    const profile=agendaProfile(state.trainerId);
    return `<section class="card av2-pane">
      <div class="av2-cardhead"><div><h2>Mes calendriers</h2><p>Un calendrier personnel connecté permettra à terme de vérifier les conflits sans exposer vos rendez-vous privés aux AMO.</p></div></div>
      <div class="av2-connectrow"><div class="av2-provider">${mobileIcon('calendar',22)}<div><strong>Google Agenda</strong><span>Connexion OAuth réelle à développer</span></div></div><span class="badge">Non connecté</span></div>
      <div class="av2-connectrow"><div class="av2-provider">${mobileIcon('mail',22)}<div><strong>Outlook</strong><span>Intégration future</span></div></div><span class="badge">Non connecté</span></div>
      <div class="av2-simulation"><div><strong>Mode démonstration</strong><p>Simuler un calendrier externe libre sauf sur les créneaux occupés dans la démo. Aucun accès à Google n'est effectué.</p></div>
      <button class="${profile.demoCalendar?'secondary':'primary'} tiny" aria-pressed="${profile.demoCalendar}" onclick="agendaV2DemoConnection()">${profile.demoCalendar?'Désactiver':'Activer'} la simulation</button></div>
      <p class="av2-privacy">${mobileIcon('check',16)} Confidentialité : côté AMO, seuls les statuts libre, occupé ou non vérifié peuvent être visibles. La séparation sécurisée des données nécessite un backend.</p>
    </section>`;
  }
  window.HubExtensions.trainerCalendar.register(function(base){
    const tab=state.agendaV2Tab||'calendar';
    return `<div class="av2-root">
      <header class="av2-hero"><div><span class="av2-eyebrow">PORTAIL FORMATEUR · AGENDA</span><h1 class="headline">Mon <em>agenda.</em></h1><p>Vos missions confirmées, vos calls de cadrage et vos disponibilités. ${agendaConnection(state.trainerId)==='connected'?'Votre Google Agenda est connecté : un créneau libre dans votre agenda compte comme disponible.':'Une disponibilité non renseignée n’est jamais considérée comme disponible, sauf si vous connectez votre Google Agenda.'}</p></div>
      <button class="av2-outline" onclick="agendaV2SetTab('${tab==='connections'?'calendar':'connections'}')">${mobileIcon('link',15)} ${agendaConnection(state.trainerId)==='connected'?'Google Agenda connecté':'Connecter Google Agenda'}</button></header>
      <div class="av2-tabs av2-main-tabs" role="tablist" aria-label="Sections de l'agenda">
        ${[['calendar','Calendrier'],['availability','Disponibilités']].map(([key,label])=>`<button type="button" role="tab" aria-selected="${key===tab}" class="${key===tab?'selected':''}" onclick="agendaV2SetTab('${key}')">${label}</button>`).join('')}
      </div>
      ${tab==='calendar'?`<section class="av2-calendar">${calendarUI(true)}</section>`:tab==='availability'?v2WeekView():v2Connections()}
      ${window.HubRuntime?.mode==='real'?'':`<p class="av2-disclaimer">Version de démonstration : données et actions locales. Aucune synchronisation Google/Outlook ni notification externe n'est effectuée.</p>`}
    </div>`;
  });
  window.trainerAvailabilityPreferences=trainerAvailabilityPreferences;
  window.availabilityPreferenceSummary=availabilityPreferenceSummary;
  window.editUnavailablePeriod=editUnavailablePeriod;
  window.deleteUnavailablePeriod=deleteUnavailablePeriod;
  window.editAvailabilityRange=editAvailabilityRange;
  window.toggleAvailabilityDay=toggleAvailabilityDay;
  window.trainerRecurringRanges=(id,date,habitual=false)=>availabilityRanges(weekdayPreference(db.agendaV2?.[id],date,habitual));
  window.deleteAvailabilitySlot=deleteAvailabilitySlot;
  window.agendaConnectionLabel=agendaConnectionLabel;
  window.agendaV2SetTab=v2SetTab;
  window.moveAvailabilityWeek=moveAvailabilityWeek;
  window.setAvailabilityScope=setAvailabilityScope;
  window.resetAvailabilityWeek=resetAvailabilityWeek;
  window.agendaV2DemoConnection=v2DemoConnection;
  window.agendaV2AddException=v2AddException;
  window.agendaV2Check=agendaV2Check;
  // Le premier rendu de hub.js a déjà eu lieu au chargement des scripts différés.
  if(state.role==='formateur'&&state.page==='trainer-calendar')render();
})();
