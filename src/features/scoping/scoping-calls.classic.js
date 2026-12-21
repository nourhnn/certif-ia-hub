/* Certif-ia Hub — Calls de cadrage V1 (ajout local, aucune API réelle).
 * Chargé après hub.js, operations.js, proposition.js et agenda-v2.js.
 * N'altère pas les objets métier existants ; les informations restent en localStorage.
 */
(function () {
'use strict';
const PAGE='scoping-calls';
function scopeIcon(name,size=16){
 const shapes={
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.7L7.1 10a16 16 0 0 0 6.9 6.9l1.6-1.9a2 2 0 0 1 1.7-.6l3 .5a2 2 0 0 1 1.7 1.9z"/>',
 'file-search':'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><circle cx="10.5" cy="14.5" r="2.5"/><path d="m12.4 16.4 2.1 2.1"/>',
 presentation:'<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21h8M12 17v4M7 7h10M7 11h6"/>',
 alert:'<path d="M12 3 2 21h20L12 3z"/><path d="M12 9v4M12 17h.01"/>',
 external:'<path d="M14 4h6v6M20 4l-9 9"/><path d="M20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 message:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 1 1 21 11.5z"/>',
 sparkles:'<path d="m12 3 1.9 5.9L20 11l-6.1 2.1L12 19l-1.9-5.9L4 11l6.1-2.1L12 3z"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 clipboard:'<rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>',
 shield:'<path d="M12 2 4 6v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-4z"/><path d="m9 12 2 2 4-4"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9.5 9a3 3 0 1 1 5.5 2c-.8.9-3 1.6-3 3M12 17h.01"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'
 };
 if(['calendar','profile','mail','check','close','chevron','docs','download'].includes(name))return mobileIcon(name,size);
 return '<svg class="scope-svg-icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[name]||shapes.help)+'</svg>';
}

const LABELS={todo:'À planifier',pending:'À confirmer avec le client',confirmed:'Confirmé',done:'Réalisé',closed:'Terminé',cancelled:'Annulé'};
const PREP=[['audit','Audit client récupéré'],['shared','Audit transmis au formateur'],['objectives','Objectifs pédagogiques identifiés'],['program','Programme accessible'],['contact','Contact client identifié'],['attendees','Participants au call identifiés'],['date','Date du call confirmée'],['meet','Lien de visioconférence prêt'],['questions','Questions préparées']];
const DATE_FORMAT=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric'});
const localDate=()=>typeof parisToday==='function'?parisToday():new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const isoDate=(date)=>date.toISOString().slice(0,10);
const addDays=(day,n)=>{const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);return isoDate(d)};
const durationToMinutes=time=>{const [h,m]=String(time||'00:00').split(':').map(Number);return h*60+m};
const timeFromMinutes=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const escapeText=v=>typeof esc==='function'?esc(v):String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fmt=d=>d?DATE_FORMAT.format(new Date(d+'T12:00:00')):'Non renseigné';
const key=f=>'F'+f.id;
const callStore={
 read:id=>db.scoping?.calls?.[key({id})],
 write(record){
   db.scoping ||= {};
   db.scoping.calls ||= {};
   db.scoping.calls[key({id:record.formationId})]=record;
   save();
 }
};
function sessionsOf(f){return (db.sessions||[]).filter(s=>s.formationId===f.id&&s.status!=='Annulée').sort((a,b)=>a.date.localeCompare(b.date));}
function formTrainer(f){
 const sessions=sessionsOf(f), upcoming=sessions.filter(s=>s.date>=localDate());
 const ordered=upcoming.length?upcoming:sessions.slice().reverse();
 for(const session of ordered){
   const assigned=db.assignments.find(a=>a.sessionId===session.id&&['Confirmée','Réalisée'].includes(a.status));
   if(assigned)return trainerById(assigned.trainerId);
 }
 return null;
}
function eligibleParticipants(f){
 const sessionIds=new Set(sessionsOf(f).map(session=>session.id));
 return [...new Set(db.assignments.filter(assignment=>sessionIds.has(assignment.sessionId)&&['Confirmée','Réalisée'].includes(assignment.status)).map(assignment=>assignment.trainerId))];
}
function callParticipants(f,r){
 return r.participantIds??[r.trainerId??formTrainer(f)?.id].filter(Boolean);
}
function availableForCall(f,r,date,start,end){
 return callParticipants(f,r).every(id=>{
   const trainer=trainerById(id);
   const result=window.agendaV2Check?.({date,start,end},id,{ignoreCall:f.id});
   return !trainerBusy(trainer,date,start,end,f.id)&&result&&['verified','preference'].includes(result.state);
 });
}
function participantControls(f,r){
 const available=eligibleParticipants(f),selected=callParticipants(f,r),frozen=['confirmed','done','cancelled'].includes(r.status);
 return `<fieldset><legend>Formateurs participants</legend>${available.map(id=>`<label class="item-sub"><input type="checkbox" name="scoping-participant" value="${id}" ${selected.includes(id)?'checked':''} ${frozen?'disabled':''}> ${escapeText(trainerById(id)?.name)}</label>`).join('')}
 ${!frozen&&available.length?`<button class="secondary tiny" onclick="scopingSaveParticipants()">Enregistrer les participants</button>`:''}</fieldset>
 ${selected.length?`<label class="scope-field">Responsable du compte rendu <select onchange="scopingSetNoteOwner(Number(this.value))">${selected.map(id=>`<option value="${id}" ${id===(r.noteOwnerId??r.trainerId??selected[0])?'selected':''}>${escapeText(trainerById(id)?.name)}</option>`).join('')}</select></label>`:''}`;
}
window.scopingSaveParticipants=()=>{
 const d=getSelected();if(!d||['confirmed','done','cancelled'].includes(d.r.status))return;
 const eligible=eligibleParticipants(d.f);
 const ids=[...document.querySelectorAll('input[name=scoping-participant]:checked')].map(input=>Number(input.value));
 if(!ids.length||ids.some(id=>!eligible.includes(id)))return notify('Choisissez au moins un formateur affecté.');
 d.r.participantIds=ids;
 if(!ids.includes(d.r.noteOwnerId))d.r.noteOwnerId=ids[0];
 d.r.proposals=[];
 d.r.status='todo';
 persist(d,'Participants actualisés ; créneaux à vérifier.');
};
window.scopingSetNoteOwner=id=>{
 const d=getSelected();if(!d||!callParticipants(d.f,d.r).includes(id)||d.r.noteStatus==='validated')return;
 d.r.noteOwnerId=id;
 persist(d,'Responsable du compte rendu désigné.');
};
function clientRecord(f){return clients.find(c=>c.id===f.clientId)||{name:'Client inconnu'};}
function callFor(f){
 const saved=callStore.read(f.id);
 if(saved)return saved;
 return {id:key(f),formationId:f.id,status:'todo',duration:30,proposals:[],date:'',start:'',end:'',meet:'',notes:'',
   history:[],checklist:{},trainerResponse:'unknown',clientResponse:'unknown'};
}
function callSession(f){const ss=sessionsOf(f);return ss.find(s=>sessionEndDate(s)>=localDate())||ss.at(-1)||null;}
function callSessionDate(f){return callSession(f)?.date||'';}
function daysBefore(date){return date?Math.round((Date.parse(date+'T12:00:00')-Date.parse(localDate()+'T12:00:00'))/86400000):null;}
function statusOf(f,r){const days=daysBefore(callSessionDate(f));return ['todo','pending'].includes(r.status)&&days!==null&&days<=14?'due':r.status;}
function allCalls(){return formations.map(f=>({f,record:callFor(f),client:clientRecord(f),trainer:formTrainer(f),date:callSessionDate(f)}));}
function safeNumber(value){return typeof value==='string'&&/^\+?[0-9][0-9 .()\-]{5,24}$/.test(value.trim())?value.replace(/[^+\d]/g,''):'';}
function telLink(v){const n=safeNumber(v);return n?'tel:'+n:null;}
window.confirmedScopingConflict=(entry,trainerId,ignoreCall)=>
 formations.some(f=>{
   if(f.id===ignoreCall)return false;
   const r=callStore.read(f.id);
   return r?.status==='confirmed'&&callParticipants(f,r).includes(trainerId)&&agendaEntriesOverlap(entry,r);
 });
function trainerBusy(trainer,date,start,end,ignoreCall){
 return !trainer||Boolean(calendarConflict({date,start,end},trainer.id,{allowAvailable:true,ignoreCall}));
}
function calendarMode(trainer){
 if(!trainer)return {kind:'none',label:'Formateur à affecter'};
 const label=window.agendaConnectionLabel?.(trainer.id)||'Agenda non vérifié';
 return {kind:label==='Agenda connecté'?'verified':label==='Agenda simulé'?'simulation':'unknown',label};
}
function slotsFor(f,record,days=14){
 const trainer=trainerById(callParticipants(f,record)[0]);
 if(!trainer)return [];
 const today=localDate(),startDate=state.scopingStartDate&&state.scopingStartDate>today?state.scopingStartDate:today,out=[];
 const duration=Number(record.duration||30),trainerId=trainer.id;
 const nowParis=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 const nowParts=nowParis.match(/\d{1,2}/g)||[];
 const currentMinute=Number(nowParts[0]||0)*60+Number(nowParts[1]||0);
 for(let d=0;d<days;d++){
  const date=addDays(startDate,d),weekday=new Date(date+'T12:00:00').getDay();
  if(weekday===0||weekday===6)continue;
  const candidates=new Set();
  // Explore half-hour slots and the exact start of trainer-declared windows.
  for(let minute=8*60;minute+duration<=19*60;minute+=30)candidates.add(timeFromMinutes(minute));
  const declared=(db.availability||[]).filter(x=>x.trainerId===trainerId&&x.date===date&&x.status==='Disponible');
  for(const item of declared)if(item.start)candidates.add(item.start);
  const profile=db.agendaV2?.[trainerId];
  for(const slot of window.trainerRecurringRanges?.(trainerId,date)||[])candidates.add(slot.start);
  const snapshots=profile?.externalAvailability?.windows||[];
  for(const item of snapshots)if(item.date===date&&item.status==='free'&&item.start)candidates.add(item.start);
  for(const start of [...candidates].sort()){
   if(!/^\d{2}:\d{2}$/.test(start))continue;
   const minute=durationToMinutes(start),end=timeFromMinutes(minute+duration);
   if(minute<8*60||minute+duration>19*60)continue;
   if(date===today&&minute<=currentMinute)continue;
   if(!availableForCall(f,record,date,start,end))continue;
   const check=window.agendaV2Check?.({date,start,end},trainerId,{ignoreCall:f.id});
   // Do not suggest unknown, busy or demo-only availability as free.
   if(!check||!['verified','preference'].includes(check.state))continue;
   out.push({date,start,end,mode:check.state,label:check.label,trainerId});
  }
 }
 // Diversify over days rather than filling the list with slots on a single morning.
 const priority={verified:0,preference:1};
 out.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||(priority[a.mode]??2)-(priority[b.mode]??2));
 const byDay=new Map();
 for(const slot of out){const group=byDay.get(slot.date)||[];group.push(slot);byDay.set(slot.date,group);}
 const spread=[];
 const groups=[...byDay.values()];
 while(groups.some(group=>group.length)&&spread.length<18){
  for(const group of groups){if(group.length&&spread.length<18)spread.push(group.shift());}
 }
 return spread;
}

function markupPill(status){return window.HubComponents.badge(LABELS[status]||status);}
function progress(record){const checks=PREP.filter(([k])=>record.checklist[k]).length;return {checks,total:PREP.length};}
function input(label,id,value,type='text',placeholder=''){return `<label class="scope-field"><span>${escapeText(label)}</span><input id="${id}" type="${type}" value="${escapeText(value||'')}" placeholder="${escapeText(placeholder)}"></label>`;}
function statsMarkup(rows){const counts={todo:0,pending:0,confirmed:0,done:0,due:0};rows.forEach(({record,f})=>{counts[record.status]??=0;counts[record.status]++;if(statusOf(f,record)==='due')counts.due++});return `<div class="scope-statgrid">${[['À planifier',counts.todo,'calendar-clock'],['Accord client',counts.pending,'send'],['Confirmés',counts.confirmed,'check-circle'],['À traiter · J-14',counts.due,'alert-circle']].map(([label,num,ico])=>`<div class="scope-stat"><span>${escapeText(label)}</span><strong>${num}</strong><small>Calls de cadrage</small></div>`).join('')}</div>`;}
function listMarkup(rows){const search=(state.scopingSearch||'').trim().toLowerCase(),filter=state.scopingFilter||'all';
 const all=rows.filter(({client,f,trainer})=>`${client.name} ${f.title} ${trainer?.name||''}`.toLowerCase().includes(search));
 const filtered=all.filter(({record,f})=>filter==='all'||(filter==='due'?statusOf(f,record)==='due':record.status===filter));
 filtered.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
 return `<section class="scope-list card"><div class="scope-listhead"><h2>Dossiers de cadrage</h2><span>${filtered.length} dossier(s)</span></div><div class="scope-controls"><label class="scope-search"><span class="sr-only">Rechercher</span><input type="search" placeholder="Client, formation ou formateur…" value="${escapeText(state.scopingSearch||'')}" oninput="scopingSearch(this.value)"></label><select aria-label="Filtrer les calls" onchange="scopingFilter(this.value)">${[['all','Tous les statuts'],['todo','À planifier'],['pending','À confirmer avec le client'],['confirmed','Confirmés'],['done','Réalisés'],['due','Urgents · J-14']].map(([v,label])=>`<option value="${v}" ${filter===v?'selected':''}>${label}</option>`).join('')}</select></div><div class="scope-items">${filtered.map(({f,record,client,trainer,date})=>{
 const days=daysBefore(date),isUrgent=statusOf(f,record)==='due';const active=state.scopingSelected===f.id;
 return `<button class="scope-item ${active?'active':''}" onclick="scopingSelect('${escapeText(f.id)}')"><div class="scope-itemtop"><strong>${escapeText(client.name)}</strong>${markupPill(record.status)}</div><div class="scope-itemtitle">${escapeText(f.title)}</div><div class="scope-itemmeta"><span>${scopeIcon("calendar",14)} ${fmt(date)}${days!==null&&days>=0?` · J-${days}`:''}</span><span>${scopeIcon("profile",14)} ${escapeText(trainer?.name||'Formateur à staffer')}</span></div>${isUrgent?`<span class="scope-urgent">${scopeIcon("alert",14)} Cadrage à prioriser</span>`:''}<span class="scope-itemgo">Voir le cadrage ${scopeIcon("chevron",14)}</span></button>`}).join('')||'<p class="scope-empty">Aucun dossier pour ce filtre.</p>'}</div></section>`;
}
function clientContact(f){
 const d=clientDetails?.[f.clientId]||{};
 const clean=v=>String(v||'').trim();
 return {name:/^(contact client non renseigné|non renseigné)$/i.test(clean(d.contact))?'':clean(d.contact),
 role:clean(d.contactRole||d.roleContact),phone:clean(d.contactPhone||d.phone||d.telephone),
 email:clean(d.contactEmail||d.email),url:clean(d.hubspotUrl||d.contactUrl)};
}
function contactMarkup(f){
 const p=clientContact(f),number=telLink(p.phone),email=p.email,emailValid=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
 return `<div class="scope-sectionhead"><h3>Contact client</h3><small>Informations issues de la fiche Client</small></div>
 <div class="scope-contact-card"><div class="scope-contact-person"><span class="scope-contact-avatar">${scopeIcon("phone",19)}</span><div><strong>${escapeText(p.name||'Interlocuteur à renseigner')}</strong><small>${escapeText(p.role||clientRecord(f).name)}</small></div></div>
 <div class="scope-contact-facts"><div><small>Téléphone</small><strong>${escapeText(p.phone||'Non renseigné')}</strong></div><div><small>E-mail</small><strong>${escapeText(p.email||'Non renseigné')}</strong></div></div>
 <div class="scope-actionrow">${number?`<a class="primary scope-main-action" href="${escapeText(number)}">${scopeIcon("phone",15)} Appeler</a>`:`<button class="secondary" disabled>${scopeIcon("phone",15)} Numéro manquant</button>`}
 ${emailValid?`<a class="secondary scope-main-action" href="mailto:${escapeText(email)}">${scopeIcon("mail",15)} E-mail</a>`:'<button class="secondary" disabled>E-mail manquant</button>'}
 <button class="secondary tiny" onclick="openClient('${escapeText(f.clientId)}')">${scopeIcon("external",15)} Fiche client</button></div>
 <p class="scope-help">Les données viennent de la fiche Client du Hub. Aucune modification locale ne crée de contact distinct.</p></div>`;
}

function availabilityMarkup(f,r){
 const trainer=formTrainer(f),mode=calendarMode(trainer),list=slotsFor(f,r,14),from=state.scopingStartDate||localDate();
 const frozen=['confirmed','done','cancelled'].includes(r.status);
 return `<div class="scope-sectionhead"><h3>Disponibilités du formateur</h3><small>Sélectionnez les créneaux à proposer au client</small></div>
 <div class="scope-availabilitytop"><span class="scope-availability ${mode.kind}">${escapeText(mode.label)}</span>
 <label class="scope-inline">À partir du <input class="scope-date-picker" type="date" value="${escapeText(from)}" min="${localDate()}" onchange="scopingSetStartDate(this.value)" ${frozen?'disabled':''}></label>
 <label class="scope-inline">Durée <select id="scope-duration" onchange="scopingDuration(this.value)" ${frozen?'disabled':''}>${[15,30,45,60].map(n=>`<option ${r.duration===n?'selected':''} value="${n}">${n} min</option>`).join('')}</select></label></div>
 ${!trainer?'<p class="scope-warning">Aucun formateur confirmé. Affectez d’abord le formateur depuis Staffing assisté.</p><button class="secondary tiny" onclick="go(\'staffing\')">Ouvrir Staffing</button>':
 `<p class="scope-help">Créneaux issus des disponibilités déclarées ou vérifiées du formateur. Les horaires inconnus ou simulés ne sont pas proposés comme disponibles.</p>
 ${frozen?'<p class="scope-success">Le créneau du call est déjà confirmé. Consultez le suivi.</p>':`<div class="scope-slotlist">${(state.scopingSlotsExpanded?list:list.slice(0,6)).map(slot=>{
 const selected=r.proposals.some(p=>p.date===slot.date&&p.start===slot.start&&p.end===slot.end);
 return `<button class="scope-slot ${selected?'scope-slot-selected':''}" aria-pressed="${selected}" onclick="scopingChooseSlot('${slot.date}','${slot.start}','${slot.end}')"><span class="scope-slotdate"><strong>${fmt(slot.date)}</strong><small>${slot.start} – ${slot.end}</small></span><span class="scope-slotstatus ${slot.mode}">${escapeText(slot.label)}</span><span class="scope-slotarrow">${scopeIcon(selected?'check':'plus',16)}</span></button>`}).join('')||'<p class="scope-empty">Aucune disponibilité déclarée ou vérifiée sur cette période. Demandez au formateur de compléter ses disponibilités dans son agenda.</p>'}</div>
 ${list.length>6?`<button type="button" class="secondary tiny scope-see-more" aria-expanded="${Boolean(state.scopingSlotsExpanded)}" onclick="scopingToggleMoreSlots()">${state.scopingSlotsExpanded?'Voir moins':'Voir plus'} ${scopeIcon('chevron',15)}</button>`:''}`}`}
 ${r.proposals.length?`<div class="scope-proposals"><strong>Créneaux retenus pour l'appel client (${r.proposals.length})</strong>
 ${r.proposals.map((slot,i)=>`<div><span>${fmt(slot.date)} · ${slot.start}–${slot.end}</span>${frozen?'':`<button class="scope-icon-button" onclick="scopingRemoveSlot(${i})" aria-label="Retirer ce créneau">×</button>`}</div>`).join('')}</div>
 ${!frozen?'<button class="primary scope-next-step" onclick="scopingSetTab(\'follow\')">Étape suivante : appeler le client</button>':''}`:''}`;
}

function scopeDocumentUrl(url){
 const value=String(url||'').trim();if(!value)return '';
 try{const u=new URL(value);return u.protocol==='https:'&&(/(^|\.)drive\.google\.com$/.test(u.hostname)||/(^|\.)docs\.google\.com$/.test(u.hostname))?u.href:''}catch(e){return ''}
}
function scopeDocInfo(r,key){
 const docs=r.documents||{};return docs[key]||{};
}
function scopeDocCard(r,key,title,description,icon){
 const data=scopeDocInfo(r,key),url=scopeDocumentUrl(data.url),has=!!url;
 return `<article class="scope-doc-card ${has?'ready':'missing'}"><div class="scope-doc-top"><span class="scope-doc-icon" aria-hidden="true">${icon}</span><div class="scope-doc-name"><strong>${title}</strong><small>${description}</small></div><span class="scope-doc-state ${has?'ready':''}">${has?'Lien ajouté':'À renseigner'}</span></div>
 <label class="scope-field"><span>Lien Google Drive / Docs / Slides</span><input type="url" id="scope-doc-${key}" value="${escapeText(data.url||'')}" placeholder="https://drive.google.com/…" autocomplete="url"></label>
 <div class="scope-doc-actions"><button class="secondary tiny" onclick="scopingSaveDocument('${key}')">Enregistrer le lien</button>${has?`<a class="secondary tiny scope-doc-open" href="${escapeText(url)}" target="_blank" rel="noopener noreferrer">${scopeIcon("external",15)} Voir le document</a>`:`<button class="secondary tiny" disabled title="Ajoutez un lien Drive valide">${scopeIcon("external",15)} Voir le document</button>`}</div></article>`;
}
function docsForFormation(f){
 return ['AUDIT','CADRAGE'].map(category=>{
  const matches=(db.deliverables||[]).filter(d=>d.formationId===f.id&&docCategory(d)===category)
   .sort((a,b)=>(b.versions?.length||0)-(a.versions?.length||0));
  return {category,doc:matches[0],available:!!matches[0]?.versions?.length};
 });
}
function documentsMarkup(f){
 const docs=docsForFormation(f),count=docs.filter(d=>d.available).length;
 return `<div class="scope-sectionhead"><h3>Documents & synthèse du cadrage</h3><small>${count}/2 livrables déposés</small></div>
 <p class="scope-help scope-doc-lead">Les documents proviennent directement des livrables de cette formation. Plus de liens Drive à saisir.</p>
 <div class="scope-doc-grid">${docs.map(({category,doc,available})=>`<article class="scope-doc-card ${available?'ready':'missing'}"><div class="scope-doc-top"><span class="scope-doc-icon">${scopeIcon(category==="AUDIT"?"file-search":"presentation",21)}</span><div class="scope-doc-name"><strong>${category==='AUDIT'?'Audit client':'Support de cadrage'}</strong><small>${escapeText(doc?.title||'Aucun livrable associé')}</small></div><span class="scope-doc-state ${available?'ready':''}">${available?escapeText(doc.status):'Manquant'}</span></div>
 <p class="scope-help">${escapeText(doc?.versions?.at(-1)?.filename||'Aucune version enregistrée')}</p><div class="scope-doc-actions"><button class="secondary tiny" onclick="scopingOpenDeliverable('${escapeText(f.id)}','${category}')">${scopeIcon("external",15)} ${doc?"Voir le livrable":"Ouvrir les livrables"}</button></div></article>`).join('')}</div>
 <div class="scope-ai-panel"><div class="scope-ai-heading"><div><span class="scope-ai-eyebrow">${scopeIcon("sparkles",14)} ANALYSE CROISÉE</span><h4>Synthèse IA du cadrage</h4><p>Contexte, résultats de l'audit, points de vigilance et questions pertinentes.</p></div><span class="scope-ai-chip">API à connecter</span></div>
 <div class="scope-ai-topics">${[['target','Contexte & objectifs'],['clipboard','Résultats d’audit'],['shield','Écarts & vigilance'],['help','Questions pour le call']].map(([ic,label])=>`<span><b>${scopeIcon(ic,18)}</b>${label}</span>`).join('')}</div>
 <p class="scope-ai-empty">${count<2?'La synthèse nécessite les deux livrables déposés dans le Hub.':'Les deux livrables sont identifiés. La génération sera disponible après connexion de l’API.'}</p>
 <button class="primary scope-ai-generate" disabled>${scopeIcon("sparkles",16)} Synthèse indisponible dans la démo</button><p class="scope-ai-disclaimer">Aucune synthèse fictive. Les fichiers sont ceux de la formation concernée.</p></div>`;
}

function historyMarkup(r){return r.history.length?`<details class="scope-history"><summary>Historique des modifications (${r.history.length})</summary>${r.history.slice(-7).reverse().map(e=>`<div>${escapeText(e.at.slice(0,16).replace('T',' '))} · ${escapeText(e.text)}</div>`).join('')}</details>`:'';}
function summaryMarkup(f,r){const trainer=formTrainer(f),client=clientRecord(f),dates=sessionsOf(f),date=callSessionDate(f),timing=window.HubDomain.scopingTiming(dates[0],r,Date.now());
 return `<div class="scope-detailtitle"><div><span class="scope-eyebrow">FICHE DE CADRAGE</span><h2>${escapeText(client.name)}</h2><p>${escapeText(f.title)}</p></div>${markupPill(r.status==='done'&&r.noteStatus==='validated'?'closed':r.status)}</div><div class="scope-facts"><div><span>Formation</span><strong>${fmt(date)}</strong></div><div><span>Formateur</span><strong>${escapeText(trainer?.name||'À staffer')}</strong></div><div><span>Participants</span><strong>${callSession(f)?.people??'—'}</strong></div><div><span>Jalon J-14</span><strong>${fmt(timing.dueOn)} · ${escapeText(timing.timing)}</strong></div></div><div class="scope-actionrow"><button class="secondary tiny" onclick="openFormation('${escapeText(f.id)}')">Voir la formation</button><button class="secondary tiny" onclick="openClient('${escapeText(f.clientId)}')">Voir le client</button>${trainer?`<button class="secondary tiny" onclick="openTrainer(${trainer.id})">Fiche formateur</button>`:''}</div>`;
}
function handoffMarkup(f,r){
 const timing=window.HubDomain.scopingTiming(sessionsOf(f)[0],r,Date.now());
 return `<details class="scope-handoff"><summary>Passation AE → AMO${timing.lateOnboarding?' · Onboarding tardif':''}</summary><p class="item-sub">Passation AE → AMO : ${r.handoffDate?fmt(r.handoffDate):'Non renseignée'} ${timing.lateOnboarding?'· Onboarding tardif':''}</p><label class="scope-field">Date de passation <input class="field" type="date" value="${escapeText(r.handoffDate||'')}" onchange="scopingSetHandoff(this.value)"></label></details>`;
}

function scheduleMarkup(r){
 if(['confirmed','done'].includes(r.status)){
  return `<div class="scope-sectionhead"><h3>Créneau confirmé</h3><small>Choix du client</small></div>
   <p class="scope-success">${fmt(r.date)} · ${r.start}–${r.end}</p>
   <p class="scope-help">La confirmation a été enregistrée dans le Hub et une notification interne destinée au formateur a été créée dans cette démonstration locale. Aucun push distant n'est envoyé.</p>`;
 }
 return `<div class="scope-sectionhead"><h3>Valider avec le client</h3><small>Après l'appel téléphonique</small></div>
 ${r.proposals.length?`<div class="scope-confirm-options">${r.proposals.map((slot,i)=>`<label class="scope-confirm-option">
 <input type="radio" name="scope-confirm-choice" value="${i}" ${r.confirmedProposalIndex===i||r.confirmedProposalIndex==null&&i===0?'checked':''}>
 <span><strong>${fmt(slot.date)}</strong><small>${slot.start} – ${slot.end} · ${escapeText(slot.label||'Disponible selon le formateur')}</small></span></label>`).join('')}</div>
 <div class="scope-actionrow"><button class="primary" onclick="scopingConfirm()">Valider le créneau confirmé avec le client</button></div>
 <p class="scope-help">Cette validation conservera un seul créneau et créera une notification dans l'espace Formateur du Hub (démonstration locale, sans push externe).</p>`:
 '<p class="scope-empty">Sélectionnez d’abord des disponibilités du formateur dans l’onglet Planifier.</p>'}`;
}

function notesMarkup(f,r){
 return `<div class="scope-sectionhead"><h3>Compte rendu du cadrage</h3><small>À transmettre dans HubSpot</small></div>
 <label class="scope-field"><span>Synthèse de l'AMO</span><textarea id="scope-notes" rows="8" placeholder="Attentes client, besoins IA, décisions, adaptations pédagogiques…">${escapeText(r.notes)}</textarea></label>
 <div class="scope-actionrow">
 <button class="primary" onclick="scopingSaveNotes()">Enregistrer le brouillon</button>
 <button class="secondary" onclick="scopingCopyHubspotNote()">${scopeIcon('copy',15)} Copier le compte rendu pour HubSpot</button>
 <button class="secondary" disabled title="Connecteur HubSpot non intégré au Hub">${scopeIcon('external',15)} Synchroniser via HubSpot · à connecter</button>
 </div>
 <p class="scope-help">Le texte copié peut être collé dans une note HubSpot. Si le formateur a déposé un PDF ou un Word, téléchargez ce fichier dans la section ci-dessous puis joignez-le séparément dans HubSpot. Le copier-coller n’ajoute pas automatiquement la pièce jointe. La synchronisation directe nécessite le connecteur HubSpot du Hub.</p>`;
}

const scopingNoteKey=(formationId,trainerId)=>'scoping-note:'+formationId+':'+trainerId;
const scopingNoteLimit=10*1024*1024;
const scopingNoteMin=100;
const scopingNoteValid=(text,hasFile,hasLink)=>text.length===0?hasFile||hasLink:text.length>=scopingNoteMin&&text.length<=12000;
const scopingNoteFields=form=>({link:String(form.querySelector('input[name="noteLink"]')?.value||'').trim(),depositNote:String(form.querySelector('textarea[name="depositNote"]')?.value||'').trim(),text:String(form.querySelector('textarea[name="noteText"]')?.value||'').trim(),file:form.querySelector('input[type="file"][name="note"]')?.files?.[0]});

function scopingNotePanel(formationId,trainer=false){
 const f=formations.find(x=>x.id===formationId),record=f&&callFor(f);
 const trainerId=record?.noteOwnerId??record?.trainerId??formTrainer(f)?.id;
 const trainerText=record?.trainerNoteText?.[trainerId]||'';
 const noteStatus=({submitted:'À valider',correction:'Correction demandée',validated:'Validé'})[record?.noteStatus]||'À déposer';
 return `<section class="scope-note"><div class="scope-sectionhead"><h3>Note de cadrage du formateur</h3><small>${trainer?'Compte rendu à déposer':'Compte rendu à transmettre dans HubSpot'}</small></div>
 ${!trainer&&trainerText?`<div class="scope-note-text-display"><div class="scope-note-text-title">${scopeIcon('docs',16)} Note rédigée par ${escapeText(trainerById(trainerId)?.name||'le formateur')}</div>
 <div class="scope-note-text-body">${escapeText(trainerText)}</div><button type="button" class="secondary tiny" onclick="scopingCopyTrainerText()">${scopeIcon('copy',15)} Copier la note du formateur</button></div>`:''}
 ${!trainer&&record?.status==='confirmed'?`<button class="secondary tiny" onclick="scopingMarkDone()">Marquer le call réalisé</button>`:''}
 <p class="item-sub">${noteStatus}${record?.date?' · attendu le '+fmt(record.date)+' (fin de journée, heure de Paris)':''}</p>
 ${!trainer&&record?.noteStatus==='submitted'?`<label class="scope-field">Commentaire AMO<textarea class="field" id="scope-review-comment"></textarea></label><div class="scope-actionrow"><button class="primary tiny" onclick="scopingReviewNote('validated')">Valider le compte rendu</button><button class="secondary tiny" onclick="scopingReviewNote('correction')">Demander une correction</button></div>`:''}
 ${record?.noteVersions?.length?`<details><summary>Versions du compte rendu (${record.noteVersions.length})</summary>${record.noteVersions.slice().reverse().map(v=>`<p class="item-sub">${fmt(v.at.slice(0,10))} · ${v.late?'En retard':'Déposé'} ${escapeText(v.filename||'')} ${v.link?`<a class="text-link" href="${escapeText(window.HubDomain.safeDepositLink(v.link)||'#')}" target="_blank" rel="noopener noreferrer">Ouvrir le lien · droits à vérifier</a>`: ''} ${v.fileKey&&canReadScopingNote(formationId,v.author)?`<button class="secondary tiny" onclick="downloadScopingVersion('${escapeText(formationId)}','${escapeText(v.id)}')">Télécharger cette version</button>`:''}</p>`).join('')}</details>`:''}
 <div id="scope-note-files" data-formation="${escapeText(formationId)}" aria-live="polite">Chargement du dépôt…</div>
 ${trainer&&trainerId===state.trainerId&&record?.noteStatus!=='validated'?`<form class="scope-note-form" onsubmit="event.preventDefault();submitScopingNote(this)">
   <label class="scope-field scope-trainer-text-field"><span>Rédiger ma note de cadrage (facultatif)</span><textarea name="noteText" rows="7" maxlength="12000" aria-describedby="scope-note-count" oninput="scopingUpdateNoteValidation(this.form)" placeholder="Objectifs de la formation, attentes du client, points abordés, décisions, prochaines étapes…">${escapeText(trainerText)}</textarea><small id="scope-note-count" aria-live="polite" style="color:${trainerText.trim().length>=scopingNoteMin?'#9671DE':'inherit'}">${trainerText.trim().length} / ${scopingNoteMin} caractères minimum si renseignée</small></label>
   <label class="scope-field">Note accompagnant le dépôt<textarea name="depositNote" maxlength="2000" required oninput="scopingUpdateNoteValidation(this.form)"></textarea></label>
   <label class="scope-field">Lien HTTPS facultatif <input type="url" name="noteLink" maxlength="2000" oninput="scopingUpdateNoteValidation(this.form)"></label>
   <div class="scope-note-upload-label">Ajouter un document <span>PDF, Word (.docx) ou note vocale, 10 Mo maximum</span></div>
   <label class="scope-note-upload-drop" for="scope-note-upload-input">
     <span class="scope-note-upload-icon">${scopeIcon('docs',22)}</span>
     <strong>Choisir un fichier</strong>
     <small id="scope-note-upload-name">PDF, Word ou audio · aucun fichier sélectionné</small>
   </label>
   <input id="scope-note-upload-input" class="scope-note-upload-input" name="note" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,audio/*" oninput="scopingShowFileName(this)" onchange="scopingShowFileName(this)">
   <button class="primary scope-note-save" type="submit" disabled>${scopeIcon('check',17)} Enregistrer mon compte rendu</button>
 </form><p class="scope-help">Renseignez une note écrite (100 caractères minimum si renseignée), ajoutez un fichier, ou les deux. Un nouvel enregistrement conserve le fichier précédent si vous n’en choisissez pas un autre. Les données restent dans ce navigateur de démonstration.</p>`:''}
 </section>`;
}

function canReadScopingNote(formationId,trainerId){
 return state.role==='amo' ? state.page===PAGE&&state.scopingSelected===formationId :
   state.role==='formateur'&&state.page==='trainer-scoping'&&getTrainerCall()?.f.id===formationId&&(getTrainerCall().record.noteOwnerId??getTrainerCall().record.trainerId??getTrainerCall().trainer?.id)===trainerId;
}

async function loadScopingNotes(){
 const panel=document.getElementById('scope-note-files');
 if(!panel)return;
 const formationId=panel.dataset.formation;
 const trainerIds=state.role==='amo'?trainers.map(t=>t.id):[getTrainerCall()?.record.noteOwnerId??getTrainerCall()?.record.trainerId??state.trainerId];
 try{
   const notes=await Promise.all(trainerIds.map(async id=>({id,record:await documentStorage('readonly',
     files=>files.get(scopingNoteKey(formationId,id)))})));
   if(!panel.isConnected)return;
   panel.innerHTML=notes.filter(({id,record})=>record&&canReadScopingNote(formationId,id)).map(({id,record})=>
     `<div class="scope-note-file"><div><strong>${escapeText(record.name)}</strong><small>${state.role==='amo'?escapeText(trainerById(id)?.name)+' · ':''}Déposée le ${DATE_FORMAT.format(new Date(record.at))}</small></div>
     <button class="secondary tiny" onclick="downloadScopingNote('${escapeText(formationId)}',${id})">${mobileIcon('download',16)} Télécharger la note</button>${/^audio\//.test(record.type)?`<button class="secondary tiny" onclick="playScopingNote('${escapeText(formationId)}',${id})">Écouter la note vocale</button>`: ''}</div>`
   ).join('')||'<p class="scope-empty">Aucun fichier joint pour le moment.</p>';
 }catch{
   if(panel.isConnected)panel.textContent='Impossible de consulter les dépôts dans ce navigateur.';
 }
}

window.scopingUpdateNoteValidation=form=>{
 const {text,file,depositNote,link}=scopingNoteFields(form);
 const count=form.querySelector('#scope-note-count');
 if(count){count.textContent=text.length+' / '+scopingNoteMin+' caractères minimum si renseignée';count.style.color=text.length>=scopingNoteMin?'#9671DE':'inherit';}
 form.querySelector('button[type="submit"]').disabled=!depositNote||!scopingNoteValid(text,Boolean(file),Boolean(link));
};
window.scopingShowFileName=input=>{
 const label=document.getElementById('scope-note-upload-name');
 if(label)label.textContent=input.files?.[0]?.name||'PDF, Word ou audio · aucun fichier sélectionné';
 if(input.form)scopingUpdateNoteValidation(input.form);
};
window.submitScopingNote=async form=>{
 const call=getTrainerCall(),id=state.trainerId;
 if(!call||!canReadScopingNote(call.f.id,id)||call.record.noteStatus==='validated')return;
 const {text,file,depositNote,link}=scopingNoteFields(form);
 if(!depositNote||depositNote.length>2000)return notify('Ajoutez une note accompagnant le dépôt.');
 const safeLink=link?window.HubDomain.safeDepositLink(link):null;
 if(link&&(!safeLink||link.length>2000))return notify('Saisissez un lien HTTPS valide.');
 if(!text&&!file&&!safeLink)return notify('Rédigez une note ou ajoutez un document ou un lien.');
 if(text&&text.length<scopingNoteMin)return notify('La note doit contenir au moins 100 caractères si elle est renseignée.');
 if(text.length>12000)return notify('La note doit contenir 12 000 caractères maximum.');
 if(file&&(!(/\.(pdf|docx)$/i.test(file.name)||/^audio\//.test(file.type))||file.size===0||file.size>scopingNoteLimit))
   return notify('Choisissez un PDF, un Word (.docx) ou un fichier audio de 10 Mo maximum.');
 const button=form.querySelector('button[type="submit"]');
 if(button.disabled)return;button.disabled=true;
 try{
   let bytes=null;
   if(file)bytes=await file.arrayBuffer();
   if(!form.isConnected||!canReadScopingNote(call.f.id,id)||(callFor(call.f).noteOwnerId??callFor(call.f).trainerId)!==id)return;
   const versionId=crypto.randomUUID();
   const fileVersionKey=file?scopingNoteKey(call.f.id,id)+':'+versionId:null;
   if(file){
     const attachment={name:file.name,type:file.type,bytes,at:new Date().toISOString()};
     await documentStorage('readwrite',files=>{
       const request=files.put(attachment,fileVersionKey);
       files.put(attachment,scopingNoteKey(call.f.id,id));
       return request;
     });
   }
   const record=callFor(call.f);
   const at=new Date().toISOString();
   record.noteStatus='submitted';
   (record.noteVersions??=[]).push({id:versionId,author:id,at,text,depositNote,link:safeLink,fileKey:fileVersionKey,filename:file?.name??null,late:Boolean(record.date&&localDate()>record.date)});
   record.trainerNoteText ||= {};
   record.trainerNoteText[id]=text;
   record.trainerNoteUpdatedAt ||= {};
   record.trainerNoteUpdatedAt[id]=new Date().toISOString();
   record.history ||= [];
   record.history.push({at:new Date().toISOString(),text:'Note de cadrage du formateur '+(file?'et pièce jointe déposées':'enregistrée')});
   callStore.write(record);
   if(form.isConnected){render();notify('Compte rendu enregistré dans ce navigateur.');}
 }catch{
   if(form.isConnected)notify('Impossible d’enregistrer la note ou le fichier dans ce navigateur.');
 }finally{if(button.isConnected)scopingUpdateNoteValidation(form);}
};
window.scopingCopyTrainerText=async ()=>{
 const d=getSelected();if(!d||state.role!=='amo')return;
 const id=d.r.noteOwnerId??d.r.trainerId??formTrainer(d.f)?.id;
 const note=d.r.trainerNoteText?.[id]?.trim();
 if(!note)return notify('Aucune note écrite du formateur à copier.');
 try{
   if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(note);
   else{
     const area=document.createElement('textarea');area.value=note;document.body.append(area);area.select();
     const ok=document.execCommand('copy');area.remove();if(!ok)throw Error('copy failed');
   }
   notify('Note écrite du formateur copiée · à coller dans HubSpot.');
 }catch{notify('Impossible de copier la note dans ce navigateur.');}
};

window.playScopingNote=async (formationId,trainerId)=>{
 if(!canReadScopingNote(formationId,trainerId))return;
 const panel=document.getElementById('scope-note-files');
 try{
   const file=await documentStorage('readonly',files=>files.get(scopingNoteKey(formationId,trainerId)));
   if(panel?.isConnected&&file&&/^audio\//.test(file.type)&&canReadScopingNote(formationId,trainerId)){
     mountAudioPreview(new Blob([file.bytes],{type:file.type}),panel);
   }
 }catch{notify('Impossible de relire la note vocale.');}
};
window.downloadScopingVersion=async (formationId,versionId)=>{
 const version=callStore.read(formationId)?.noteVersions?.find(item=>item.id===versionId);
 if(!version?.fileKey||!canReadScopingNote(formationId,version.author))return;
 try{
   const file=await documentStorage('readonly',files=>files.get(version.fileKey));
   if(file&&canReadScopingNote(formationId,version.author))downloadBlob(new Blob([file.bytes],{type:file.type}),file.name);
 }catch{notify('Impossible de lire cette version.');}
};
window.downloadScopingNote=async (formationId,trainerId)=>{
 if(!canReadScopingNote(formationId,trainerId))return;
 try{
   const record=await documentStorage('readonly',files=>files.get(scopingNoteKey(formationId,trainerId)));
   if(!canReadScopingNote(formationId,trainerId))return;
   if(record)downloadBlob(new Blob([record.bytes],{type:record.type}),record.name);
   else notify('Fichier indisponible dans ce navigateur.');
 }catch{notify('Impossible de lire le fichier.');}
};

/** A call held by phone or from HubSpot, without the Hub: the AMO records it with its real date. */
function outsideHubMarkup(f,r){
 if(state.role!=='amo'||r.status==='cancelled')return '';
 if(r.status==='done')return r.outsideHub?`<button type="button" class="ghost tiny scope-outside-toggle" onclick="scopingReopenOutside()">Annuler « réalisé »</button>`:'';
 if(state.scopingOutsideOpen!==f.id)return `<button type="button" class="secondary tiny scope-outside-toggle" onclick="state.scopingOutsideOpen='${escapeText(f.id)}';render()">Call déjà réalisé hors Hub</button>`;
 const today=localDate();
 return `<form class="scope-outside-form" onsubmit="event.preventDefault();scopingOutsideDone(this)"><label class="scope-field">Date du call<input class="field" type="date" name="doneOn" value="${today}" max="${today}" min="2024-01-01" required></label>
  <div class="scope-actionrow"><button class="primary tiny" type="submit">Marquer réalisé</button><button class="ghost tiny" type="button" onclick="state.scopingOutsideOpen=null;render()">Annuler</button></div></form>`;
}
async function scopingRealCommand(body){
 const token=JSON.parse(localStorage.getItem('certifia-hub-auth')||'null')?.accessToken||'';
 const response=await fetch('/api/beta/scoping',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw new Error(data?.error||'Action impossible.');
 return data;
}
function scopingReloadWith(message){try{sessionStorage.setItem('hub-flash',message);}catch{}location.reload();}
window.scopingOutsideDone=async form=>{
 const d=getSelected();if(!d)return;
 const doneOn=String(new FormData(form).get('doneOn')||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(doneOn)||doneOn>localDate())return notify('Choisissez la date réelle du call, aujourd’hui au plus tard.');
 if(window.HubRuntime.mode==='real'){
  try{await scopingRealCommand({action:'mark-done',formationId:d.f.id,doneOn});scopingReloadWith('Call marqué réalisé hors Hub.');}catch(error){notify(error.message);}
  return;
 }
 state.scopingOutsideOpen=null;d.r.status='done';d.r.completedOn=doneOn;d.r.outsideHub=true;d.r.date||=doneOn;state.scopingDetailTab='notes';
 persist(d,'Call réalisé hors Hub le '+fmt(doneOn));
};
window.scopingReopenOutside=async()=>{
 const d=getSelected();if(!d||!d.r.outsideHub)return;
 if(window.HubRuntime.mode==='real'){
  try{await scopingRealCommand({action:'reopen',formationId:d.f.id});scopingReloadWith('Le call est de nouveau à traiter.');}catch(error){notify(error.message);}
  return;
 }
 d.r.status=d.r.proposals?.length?'pending':'todo';delete d.r.completedOn;delete d.r.outsideHub;
 persist(d,'Statut « réalisé » annulé');
};
function detailMarkup(f,r){
 const tabs=[['plan','Planifier'],['follow','Confirmer'],['prep','Préparer'],['notes','Compte rendu']];
 const active=state.scopingDetailTab||(r.status==='done'?'notes':r.status==='confirmed'?'prep':r.status==='pending'?'follow':'plan');
 const next=r.status==='todo'?'Choisir des disponibilités du formateur':r.status==='pending'?'Appeler le client et confirmer son choix':r.status==='confirmed'?'Préparer le call':r.status==='done'?'Consulter le compte rendu':'Consulter le dossier';
 return `<section class="scope-detail card">
 ${summaryMarkup(f,r)}
 <div class="scope-next-action"><span>PROCHAINE ACTION</span><strong>${escapeText(next)}</strong><small>${r.status==='done'?(r.outsideHub?'Réalisé hors Hub le '+fmt(r.completedOn):'Réalisé le '+fmt(r.completedOn)):r.status==='confirmed'?'Un seul créneau validé':r.proposals.length+' disponibilité(s) sélectionnée(s) · client à contacter'}</small>${outsideHubMarkup(f,r)}</div>
 <div class="scope-v3-tabs" role="tablist" aria-label="Étapes du cadrage">${tabs.map(([key,label])=>`<button type="button" role="tab" aria-selected="${active===key}" class="${active===key?'active':''}" onclick="scopingSetTab('${key}')">${label}</button>`).join('')}</div>
 <div class="scope-content scope-v3-content">
 ${active==='plan'?`<section>${availabilityMarkup(f,r)}<details class="scope-handoff" ${state.scopingParticipantsOpen?'open':''} ontoggle="state.scopingParticipantsOpen=this.open" ${eligibleParticipants(f).length?'':'hidden'}><summary>Participants et compte rendu</summary><div class="scope-participants">${participantControls(f,r)}</div></details>${handoffMarkup(f,r)}</section>`:''}
 ${active==='follow'?`<section><div class="scope-sectionhead"><h3>Contacter le client</h3><small>Étape téléphonique</small></div>
 <p class="scope-help">Appelez le client avec les créneaux sélectionnés, puis confirmez ci-dessous le seul créneau retenu.</p>
 ${contactMarkup(f)}
 ${scheduleMarkup(r)}
 </section>${historyMarkup(r)}`:''}
 ${active==='prep'?`<section>${documentsMarkup(f)}</section>`:''}
 ${active==='notes'?`<section>${notesMarkup(f,r)}</section>${scopingNotePanel(f.id)}${historyMarkup(r)}`:''}
 </div></section>`;
}

function scopeFocusDetailOnMobile(){
 if(typeof window==='undefined'||!window.matchMedia?.('(max-width:740px)').matches)return;
 window.scrollTo({top:0,behavior:'auto'});
}
function scopingPage(){const rows=allCalls();if(!state.scopingSelected||!formations.some(f=>f.id===state.scopingSelected))state.scopingSelected=rows[0]?.f.id;const f=formations.find(x=>x.id===state.scopingSelected);const r=f&&callFor(f);
 return `<div class="scope-root ${state.scopingMobileDetail?'scope-v3-detail-open':''}"><header class="scope-hero"><div><span class="scope-eyebrow">PILOTAGE AMO · J-14</span><h1>Calls de cadrage<span>.</span></h1><p>Planifiez, contactez, préparez et suivez vos échanges clients avant les formations.</p></div><span class="scope-demo-chip">Démonstration locale</span></header>${statsMarkup(rows)}<div class="scope-layout">${listMarkup(rows)}${f?detailMarkup(f,r):'<p class="scope-empty">Aucune formation disponible.</p>'}</div><p class="scope-footnote">Toutes les modifications et propositions sont enregistrées uniquement dans cette démo. Google Agenda, HubSpot, Google Meet et les envois de messages ne sont pas connectés.</p></div>`;
}
function getSelected(){if(state.role!=='amo')return null;const f=formations.find(x=>x.id===state.scopingSelected);return f?{f,r:callFor(f)}:null;}
function persist(d,text){d.r.history.push({at:new Date().toISOString(),text});callStore.write(d.r);render();}
function notify(text){if(typeof flash==='function')flash(text);}
window.scopingBackToList=()=>{state.scopingMobileDetail=false;render();scopeFocusDetailOnMobile()};
window.scopingSetTab=tab=>{if(!['plan','follow','prep','notes'].includes(tab))return;state.scopingDetailTab=tab;render();scopeFocusDetailOnMobile()};
window.amoScopingStatus=id=>callStore.read(id)?.status||'todo';
window.openAmoScoping=id=>{
 if(state.role!=='amo'||!formations.some(f=>f.id===id))return;
 state.scopingSearch='';state.scopingFilter='all';state.scopingSelected=id;state.scopingSlotsExpanded=false;state.scopingMobileDetail=true;const record=callFor(formations.find(f=>f.id===id));state.scopingDetailTab=record.status==='done'?'notes':record.status==='confirmed'?'prep':record.status==='pending'?'follow':'plan';
 go(PAGE);scopeFocusDetailOnMobile();
};
window.scopingSelect=id=>{if(!formations.some(f=>f.id===id))return;state.scopingSelected=id;state.scopingSlotsExpanded=false;state.scopingMobileDetail=true;const r=callFor(formations.find(f=>f.id===id));state.scopingDetailTab=r.status==='done'?'notes':r.status==='confirmed'?'prep':r.status==='pending'?'follow':'plan';render();scopeFocusDetailOnMobile();};
window.scopingSearch=v=>{state.scopingSearch=v;const el=document.activeElement;const pos=el?.selectionStart;render();const input=document.querySelector('.scope-search input');if(input){input.focus();try{input.setSelectionRange(pos,pos)}catch(e){}}};
window.scopingFilter=v=>{state.scopingFilter=v;render()};
window.scopingToggleMoreSlots=()=>{state.scopingSlotsExpanded=!state.scopingSlotsExpanded;render()};
window.scopingDuration=n=>{const d=getSelected();if(!d||![15,30,45,60].includes(Number(n)))return;d.r.duration=Number(n);state.scopingSlotsExpanded=false;callStore.write(d.r);render()};
window.scopingSaveContact=()=>notify('Modifiez les coordonnées depuis la fiche Client : elles apparaîtront ici automatiquement.');

window.scopingChooseSlot=(date,start,end)=>{
 const d=getSelected();if(!d||['confirmed','done','cancelled'].includes(d.r.status))return;
 const index=d.r.proposals.findIndex(p=>p.date===date&&p.start===start&&p.end===end);
 if(index>=0){d.r.proposals.splice(index,1);if(!d.r.proposals.length)d.r.status='todo';return persist(d,'Disponibilité retirée de la sélection');}
 const slot=slotsFor(d.f,d.r,14).find(x=>x.date===date&&x.start===start&&x.end===end);
 if(!slot)return notify('Ce créneau n’est plus disponible selon l’agenda du formateur.');
 if(d.r.proposals.length>=6)return notify('Sélectionnez au maximum six créneaux.');
 d.r.proposals.push(slot);d.r.status='pending';d.r.clientResponse='unknown';
 persist(d,'Disponibilité sélectionnée pour appeler le client : '+fmt(date)+' '+start+'–'+end);
};
window.scopingRemoveSlot=i=>{
 const d=getSelected();if(!d||!d.r.proposals[i]||['confirmed','done','cancelled'].includes(d.r.status))return;
 d.r.proposals.splice(i,1);if(!d.r.proposals.length)d.r.status='todo';
 persist(d,'Disponibilité retirée de la sélection');
};
window.scopingConfirm=()=>{
 const d=getSelected();if(!d||d.r.status!=='pending')return;
 const selected=document.querySelector('input[name="scope-confirm-choice"]:checked');
 const index=Number(selected?.value),slot=selected&&d.r.proposals[index];
 if(!slot)return notify('Sélectionnez le créneau accepté par le client.');
 if(slot.date<localDate())return notify('Le créneau choisi est passé.');
 const trainer=trainerById(callParticipants(d.f,d.r)[0]);
 if(!trainer||trainer.id!==slot.trainerId)return notify('Le formateur affecté a changé : sélectionnez de nouvelles disponibilités.');
 if(!availableForCall(d.f,d.r,slot.date,slot.start,slot.end))return notify('Ce créneau vient d’être occupé. Choisissez-en un autre.');
 const check=window.agendaV2Check?.({date:slot.date,start:slot.start,end:slot.end},trainer.id,{ignoreCall:d.f.id});
 if(!check||!['verified','preference'].includes(check.state))return notify('La disponibilité du formateur n’est plus déclarée ou vérifiée.');
 if(!window.confirm('Valider définitivement ce créneau avec le client ? Le formateur recevra une notification interne dans cette démonstration locale.'))return;
 d.r.date=slot.date;d.r.start=slot.start;d.r.end=slot.end;d.r.confirmedProposalIndex=0;
 d.r.proposals=[{...slot,trainerAccepted:true,respondedBy:trainer.id}];
 d.r.status='confirmed';d.r.trainerId=trainer.id;d.r.clientResponse='accepted';
 d.r.noteOwnerId??=callParticipants(d.f,d.r)[0];
 d.r.clientConfirmedAt=new Date().toISOString();
 const event=['scoping-confirmed',d.f.id,slot.date,slot.start].join(':');
 db.operationalNotices ||= {};
 for(const participant of callParticipants(d.f,d.r)){
 const recipient='trainer-'+participant;
 const inbox=db.operationalNotices[recipient] ||= {};
 if(!inbox[event])inbox[event]={
   event,type:'action',title:'Call de cadrage confirmé',
   detail:clientRecord(d.f).name+' · '+fmt(slot.date)+' · '+slot.start+'–'+slot.end,
   target:['scoping',d.f.id],at:d.r.clientConfirmedAt,read:false
 };
 }
 state.scopingDetailTab='prep';
 persist(d,'Accord du client confirmé : '+fmt(slot.date)+' · '+slot.start+'–'+slot.end+
   ' · notification interne créée pour le formateur (données locales, aucun push externe)');
 notify('Créneau confirmé · étape Préparer ouverte automatiquement');
};

window.scopingSetHandoff=date=>{
 const d=getSelected();if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>localDate())return notify('Indiquez une date de passation connue.');
 d.r.handoffDate=date;
 persist(d,'Date de passation AE → AMO renseignée');
};
window.scopingReviewNote=(status)=>{
 const d=getSelected();if(!d||!['validated','correction'].includes(status)||d.r.noteStatus!=='submitted')return;
 if(status==='validated'&&d.r.status!=='done')return notify('Marquez le call réalisé avant de valider le compte rendu.');
 const comment=document.getElementById('scope-review-comment')?.value.trim().slice(0,2000)||'';
 d.r.noteStatus=status;
 const version=d.r.noteVersions?.at(-1);
 if(version)(version.decisions??=[]).push({status,at:new Date().toISOString(),actor:'amo',comment});
 persist(d,status==='validated'?'Compte rendu validé par l’AMO':'Correction demandée : '+(comment||'sans commentaire'));
};
window.scopingMarkDone=()=>{const d=getSelected();if(!d)return;if(d.r.status!=='confirmed')return notify('Confirmez d’abord la date du call.');if((window.HubDomain.parisInstant(d.r.date,d.r.end)??Infinity)>Date.now())return notify('Marquez le call réalisé après son horaire de fin.');d.r.status='done';d.r.completedOn=localDate();persist(d,'Call marqué comme réalisé')};
window.scopingCancel=()=>{const d=getSelected();if(!d)return;if(!window.confirm('Annuler ce call dans la démo ?'))return;d.r.status='cancelled';persist(d,'Call annulé')};
window.scopingSaveDocument=key=>{
 if(!['audit','cadrage'].includes(key))return;
 const d=getSelected();if(!d)return;
 const value=document.getElementById('scope-doc-'+key)?.value.trim()||'';
 if(value&&!scopeDocumentUrl(value))return notify('Lien invalide : utilisez une URL HTTPS Google Drive, Docs ou Slides.');
 d.r.documents ||= {};
 d.r.documents[key]={url:value};
 persist(d,(key==='audit'?'Audit':'Support de cadrage')+(value?' : lien enregistré':' : lien retiré'));
};
window.scopingCheck=(id,checked)=>{const d=getSelected();if(!d||!PREP.some(([k])=>k===id))return;d.r.checklist[id]=checked;callStore.write(d.r);render()};
window.scopingSaveNotes=()=>{const d=getSelected();if(!d)return;
 d.r.notes=document.getElementById('scope-notes')?.value||'';
 d.r.hubspotSync='not-configured';persist(d,'Brouillon du compte rendu enregistré · synchronisation HubSpot non configurée');
};
window.scopingCopyHubspotNote=async ()=>{
 const d=getSelected();if(!d)return;
 const value=document.getElementById('scope-notes')?.value||'';
 const trainer=formTrainer(d.f);
 let attachment='';
 if(trainer){
  try{
   const record=await documentStorage('readonly',files=>files.get(scopingNoteKey(d.f.id,trainer.id)));
   if(record)attachment='Note du formateur à joindre dans HubSpot : '+record.name+
     ' (déposée le '+DATE_FORMAT.format(new Date(record.at))+')';
  }catch{
   attachment='Note du formateur : vérifier le fichier déposé dans la rubrique Compte rendu.';
  }
 }
 const trainerText=trainer?(d.r.trainerNoteText?.[trainer.id]||'').trim():'';
 if(!value.trim()&&!trainerText&&!attachment)return notify('Ajoutez une synthèse ou attendez la note du formateur.');
 const note=['Compte rendu de cadrage · '+clientRecord(d.f).name+' · '+d.f.title,
  'Date du call : '+fmt(d.r.date)+(d.r.start?' · '+d.r.start:''),
  trainer?'Formateur : '+trainer.name:'',
  value.trim()?'Synthèse AMO :\n'+value.trim():'',
  trainerText?'Note rédigée par le formateur :\n'+trainerText:'',
  attachment,
  attachment?'Le fichier doit être téléchargé et ajouté manuellement comme pièce jointe dans HubSpot.':''
 ].filter(Boolean).join('\n\n');
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(note);
  else{
   const box=document.createElement('textarea');box.value=note;document.body.append(box);box.select();
   const success=document.execCommand('copy');box.remove();if(!success)throw Error('copy refused');
  }
  notify(attachment?'Texte et référence du fichier copiés · pièce jointe à ajouter dans HubSpot':'Compte rendu copié pour HubSpot · aucune synchronisation automatique');
 }catch{notify('Copie impossible dans ce navigateur.');}
};
window.scopingSetStartDate=value=>{if(!/^\d{4}-\d\d-\d\d$/.test(value)||value<localDate())return notify('Choisissez une date valide à partir d’aujourd’hui.');state.scopingStartDate=value;state.scopingSlotsExpanded=false;render()};
window.scopingOpenDeliverable=(id,category)=>{if(state.role!=='amo'||!['AUDIT','CADRAGE'].includes(category))return;
 const f=formations.find(x=>x.id===id);if(!f)return;
 const match=docsForFormation(f).find(x=>x.category===category);
 if(match?.doc)openModal('document-preview',match.doc.id);else openFormation(f.id);
};
window.scopingAddTrainerSuggestion=i=>{const d=getSelected();if(!d||!['todo','pending'].includes(d.r.status))return;const slot=d.r.trainerSuggested?.[i];if(!slot)return;
  const trainer=formTrainer(d.f);
 if(slot.date<localDate()||!trainer||(slot.trainerId!=null&&slot.trainerId!==trainer.id)||trainerBusy(trainer,slot.date,slot.start,slot.end,d.f.id))return notify('Ce créneau alternatif n’est plus disponible.');
 if(d.r.proposals.some(s=>s.date===slot.date&&s.start===slot.start))return notify('Créneau déjà proposé.');
 d.r.proposals.push({...slot,trainerAccepted:true,respondedBy:trainer.id,mode:'unknown',label:'Proposé par le formateur'});
 d.r.trainerSuggested.splice(i,1);d.r.status='pending';persist(d,'Créneau alternatif du formateur ajouté');
};

function trainerCalls(id){
 return allCalls().filter(x=>(callParticipants(x.f,x.record).includes(id)||(x.record.noteStatus==='validated'&&eligibleParticipants(x.f).includes(id)))&&['confirmed','done'].includes(x.record.status));
}
function getTrainerCall(){
 if(state.role!=='formateur')return null;
 const all=trainerCalls(state.trainerId);
 return all.find(x=>x.f.id===state.scopingTrainerSelected)||all[0]||null;
}
function trainerCallPage(){
 const assigned=trainerCalls(state.trainerId);
 const selected=getTrainerCall();
 const confirmed=assigned.filter(x=>x.record.status==='confirmed').length;
 return `<div class="scope-root scope-trainer-root ${state.scopingTrainerMobileDetail?'scope-v3-detail-open':''}">
 <header class="scope-hero"><div><span class="scope-eyebrow">ESPACE FORMATEUR</span><h1>Call de cadrage<span>.</span></h1>
 <p>Consultez vos créneaux confirmés et déposez vos comptes rendus.</p></div></header>
 <div class="scope-statgrid"><div class="scope-stat"><span>Confirmés</span><strong>${confirmed}</strong><small>Calls à venir</small></div>
 <div class="scope-stat"><span>Réalisés</span><strong>${assigned.filter(x=>x.record.status==='done').length}</strong><small>Calls passés</small></div></div>
 <div class="scope-layout"><section class="scope-list card"><div class="scope-listhead"><h2>Mes calls confirmés</h2><span>${assigned.length} dossier(s)</span></div>
 <div class="scope-items">${assigned.map(({f,record,client,date})=>`<button class="scope-item ${f.id===selected?.f.id?'active':''}" onclick="scopingTrainerSelect('${escapeText(f.id)}')">
 <div class="scope-itemtop"><strong>${escapeText(client.name)}</strong>${markupPill(record.status)}</div>
 <div class="scope-itemtitle">${escapeText(f.title)}</div><div class="scope-itemmeta">${scopeIcon('calendar',15)} ${fmt(record.date)} · ${record.start}–${record.end}</div>
 <span class="scope-itemgo">Consulter le call ${scopeIcon('chevron',14)}</span></button>`).join('')||'<p class="scope-empty">Aucun call confirmé pour le moment. Complétez vos disponibilités dans votre agenda pour permettre à l’AMO de vous proposer un call.</p>'}</div></section>
 ${selected?`<section class="scope-detail card">
 <button type="button" class="scope-back-mobile" onclick="scopingTrainerBackToList()">${scopeIcon('chevron',16)} Mes calls</button>
 <div class="scope-detailtitle"><div><span class="scope-eyebrow">CRÉNEAU CONFIRMÉ PAR LE CLIENT</span><h2>${escapeText(selected.client.name)}</h2><p>${escapeText(selected.f.title)}</p></div>${markupPill(selected.record.status)}</div>
 <div class="scope-content"><section><p class="scope-success">Call confirmé le ${fmt(selected.record.date)} de ${selected.record.start} à ${selected.record.end}</p>
 </section>
 <section><div class="scope-sectionhead"><h3>Compte rendu</h3><small>Déposer votre note pour l’AMO</small></div>
 <p class="scope-help">Déposez votre note en PDF ou Word pour la transmettre à l’AMO.</p>
 ${scopingNotePanel(selected.f.id,true)}</section></div></section>`:'<section class="scope-detail card"><p class="scope-empty">Vos prochains calls confirmés apparaîtront ici.</p></section>'}</div>
 <p class="scope-footnote">Données de démonstration locales : une synchronisation serveur sera nécessaire pour partager les confirmations entre appareils et envoyer de vraies notifications.</p></div>`;
}
window.scopingTrainerSelect=id=>{if(state.role!=='formateur'||!trainerCalls(state.trainerId).some(x=>x.f.id===id))return;state.scopingTrainerSelected=id;state.scopingTrainerMobileDetail=true;render();scopeFocusDetailOnMobile()};
window.scopingTrainerBackToList=()=>{state.scopingTrainerMobileDetail=false;render();scopeFocusDetailOnMobile()};
window.scopingTrainerRespond=(index,yes)=>{const current=getTrainerCall();if(!current)return;const r=current.record,slot=r.proposals[index];if(!slot||r.status!=='pending'||slot.date<localDate()||typeof yes!=='boolean')return;
 if(yes&&trainerBusy(current.trainer,slot.date,slot.start,slot.end,current.f.id))return notify('Créneau désormais occupé.');
 slot.trainerAccepted=yes;slot.trainerDeclined=!yes;slot.respondedBy=state.trainerId;
 r.trainerResponse=r.proposals.some(item=>item.trainerAccepted)?'accepted':r.proposals.every(item=>item.trainerDeclined)?'declined':'unknown';
 r.history.push({at:new Date().toISOString(),text:yes?'Formateur a accepté '+fmt(slot.date)+' '+slot.start:'Formateur a refusé '+fmt(slot.date)+' '+slot.start});callStore.write(r);render();notify(yes?'Disponibilité acceptée · en attente de validation AMO':'Créneau refusé');
};
window.scopingTrainerSuggest=()=>{const current=getTrainerCall();if(!current||!['todo','pending'].includes(current.record.status))return;
 const date=document.getElementById('scope-alt-date')?.value,start=document.getElementById('scope-alt-start')?.value,end=document.getElementById('scope-alt-end')?.value;
 if(!date||date<localDate()||!start||!end||start>=end)return notify('Choisissez un jour et des horaires valides.');
 if(trainerBusy(current.trainer,date,start,end,current.f.id))return notify('Conflit avec un événement connu.');
 current.record.trainerSuggested||=[];
 if(current.record.trainerSuggested.some(s=>s.date===date&&s.start===start))return notify('Déjà proposé.');
 current.record.trainerSuggested.push({date,start,end,trainerId:state.trainerId});current.record.history.push({at:new Date().toISOString(),text:'Autre créneau suggéré par le formateur'});
 callStore.write(current.record);render();notify('Créneau alternatif proposé à l’AMO dans la démonstration');
};

function trainerScopingSoon(){
 return `<section class="soon" aria-labelledby="soon-title">
  <div class="soon-art" aria-hidden="true">
   <svg viewBox="0 0 240 180" fill="none">
    <path class="soon-ground" d="M28 156h184"/>
    <g class="soon-crane">
     <path d="M62 156V40h8v116"/><path d="M58 40h120"/><path d="M66 40l18-16 14 16"/>
     <g class="soon-arm"><path class="soon-cable" d="M150 40v34"/><rect class="soon-block" x="138" y="74" width="24" height="16" rx="4"/></g>
    </g>
    <rect class="soon-frame" x="96" y="96" width="92" height="60" rx="14"/>
    <path class="soon-phone" d="M131 114c3 9 9 15 18 18l5-5c1-1 2-1 3 0l6 3c1 1 1 2 1 3v6c0 2-1 3-3 3-21-1-38-18-39-39 0-2 1-3 3-3h6c1 0 2 0 3 1l3 6c1 1 1 2 0 3z"/>
    <circle class="soon-spark s1" cx="196" cy="88" r="3"/><circle class="soon-spark s2" cx="90" cy="86" r="2.5"/><circle class="soon-spark s3" cx="206" cy="128" r="2"/>
   </svg>
  </div>
  <p class="soon-eyebrow">Call de cadrage · en chantier</p>
  <h1 id="soon-title">Bientôt <span>disponible</span></h1>
  <p class="soon-text">On construit l’espace où vous retrouverez vos calls de cadrage confirmés, l’interlocuteur client et votre note. En attendant, l’équipe Certif-IA vous transmet les créneaux directement.</p>
  <div class="soon-track" role="progressbar" aria-label="Avancement des travaux" aria-valuetext="En cours"><span></span></div>
  <button class="soon-back" type="button" onclick="go('trainer-home')">Retour à mon espace</button>
 </section>`;
}

window.HubRender.pagePipeline.register('scoping',function(next){
 if(state.role==='amo'&&state.page===PAGE)return scopingPage();
 if(state.role==='formateur'&&state.page==='trainer-scoping'&&window.HubRuntime.mode==='real')return trainerScopingSoon();
 if(state.role==='formateur'&&state.page==='trainer-scoping')return trainerCallPage();
 return next();
});
window.HubRender.renderPipeline.register('scoping',function(next){
 const result=next();
 if(state.page===PAGE||(state.page==='trainer-scoping'&&window.HubRuntime.mode!=='real'))loadScopingNotes();
 return result;
});

render();
})();
