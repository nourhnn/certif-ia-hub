'use strict';
// Certif-IA Hub — maquette interactive HTML, reprise fidèle du prototype fourni.
// Les données et toutes les actions restent fictives : aucune API, aucun envoi réel.
const {DEMO_KEY,trainers,clients,formations,seedSessions,initialData,trainerDetails,clientDetails,missionRatings,proposedMatchingWeights,proposedReliabilityWeights,historyScenarios}=window.HubDemoData;
function initV17(){window.HubMigrations.initializeDemo({db,historyScenarios,seedSessions,initialData,feedbackDemoSources,parisToday,shiftDate,clone,save,sessionById,docCategory,documentDeadline,feedbackRecord,syncDocumentDeadlines});}
function clientById(id){return window.HubQueries.byId(clients,id)}
function assignedTrainersOfClient(id){return window.HubQueries.trainerIdsForClient(db.sessions,formations,db.assignments,id).map(trainerById).filter(Boolean)}
function trainerProfileField(id){return trainerDetails[id]||{domain:'Non renseigné',experience:[],knowledge:[],strengths:[],improvements:[],llm:[],activity:'Inconnu',nps:null}}
function pctFor(list,mode='submitted'){return list.length?Math.round(100*list.filter(d=>mode==='validated'?d.status==='Validé':d.versions?.length>0&&d.status!=='Refusé').length/list.length):0}
function progress(value,label='Progression'){return `<div class="progress-track" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><div style="width:${value}%"></div></div>`}
function mapsUrl(address,city){return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent([address,city].filter(Boolean).join(', '))}
function linkSafe(url,label){return url&&/^https:\/\//i.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="text-link">${esc(label)} ↗</a>`:`<span class="item-sub">${esc(label)} : non renseigné</span>`}
function compatDetails(t,s){
 const skills=[...(t.skills||[]),...(t.verified||[]),...trainerProfileField(t.id).llm].filter(Boolean);
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const topic=normalize(s.topic), expertise=skills.map(normalize).filter(Boolean);
 const matches=!topic||!expertise.length?null:expertise.includes(topic)?40:
   expertise.some(skill=>skill.includes(topic)||topic.includes(skill))?30:10;
 const check=window.agendaV2Check?.(s,t.id,{sessionId:s.id});
 const eligible=staffingAvailable(t,s);
 const availability=check?.state==='busy'?0:check?.state==='verified'||check?.dated?30:null;
 const location=t.city&&s.city?(t.city===s.city?20:8):null;
 const missionCount=completedTrainerMissionCount(t.id);
 const experience=missionCount>=10?10:missionCount>=5?7:4;
 const parts=[['Expertise et formation',matches,40],['Disponibilité connue',availability,30],['Zone géographique',location,20],['Expérience',experience,10]];
 const total=parts.every(([,value])=>value!==null)?parts.reduce((sum,[,value])=>sum+value,0):null;
 return {total,eligible,parts,check,reasons:[matches===40?'Compétence adaptée au sujet':matches===30?'Compétence apparentée':'Expertise à vérifier']};
}
const trainerBonusValue=5;
function reliabilityScore(t){
 const delivered=db.deliverables.filter(d=>d.trainerId===t.id);
 const punctuality=delivered.length?Math.round(100*delivered.filter(d=>d.versions?.length&&d.versions.some(v=>v.at&&d.dueDate&&v.at.slice(0,10)<=d.dueDate)).length/delivered.length):null;
 const nps=trainerNpsValue(t.id);
 const satisfaction=nps==null?null:Math.min(100,Math.round(nps*10));
 const returns=db.feedback.filter(f=>f.trainerId===t.id && f.public === true && Number.isFinite(f.score));
 const feedback=returns.length?Math.round(returns.reduce((n,f)=>n+f.score,0)/returns.length*10):null;
 const incidents=db.internalReviews.filter(r=>r.trainerId===t.id&&isActiveCarton(r)&&r.verified===true);
 const incidentQuality=incidents.length?Math.max(0,100-incidents.reduce((v,r)=>v+(r.level==='rouge'?45:15),0)):null;
 const parts=[['Ponctualité documentaire',punctuality,30],['Satisfaction contextualisée',satisfaction,40],['Retours des missions',feedback,10],['Incidents vérifiés',incidentQuality,20]];
 const complete=parts.every(x=>x[1]!==null);
 const base=complete?Math.round(parts.reduce((n,x)=>n+x[1]*x[2],0)/100):null;
 const bonuses=db.internalReviews.filter(r=>r.trainerId===t.id&&r.kind==='bonus').length;
 const total=base===null?null:Math.min(100,base+bonuses*trainerBonusValue);
 return {total,parts,complete,base,bonuses,bonusPoints:total===null?0:total-base};
}

function reliabilityBadge(t){const {total:score}=reliabilityScore(t);if(score===null)return '<span class="badge">Fiabilité · non évaluée</span>';let color=score>=85?'green':score>=60?'amber':'red';return `<span class="badge ${color}" title="Score fictif illustratif — calcul métier non validé">Fiabilité ${score}% · démo</span>`;}
function isCompletedAssignment(a){return window.HubDomain.isCompletedAssignment(a,a?sessionById(a.sessionId):null);}
function completedTrainerAssignments(id){return window.HubQueries.completedAssignments(db.assignments,db.sessions,id);}
function sessionDayCount(s){return window.HubDomain.sessionDayCount(s,seedSessions);}
function sessionEndDate(s){return window.HubDomain.sessionEndDate(s,seedSessions);}
function ratingForAssignment(a,publicOnly=false){const r=isCompletedAssignment(a)?missionRatings[a.id]:null;return r&&(!publicOnly||r.public===true)?r:null;}
function validRating(v,max){return window.HubDomain.validRating(v,max);}
function ratingAverage(values){return window.HubDomain.ratingAverage(values);}
function trainerFormationRating(id,publicOnly=false){return ratingAverage(completedTrainerAssignments(id).map(a=>{const r=ratingForAssignment(a,publicOnly);return validRating(r?.formation5??r?.formationNote5,5)}));}
function trainerSatisfaction(id){const v=trainerFormationRating(id,state.role==='formateur');return v===null?'—':reportNumber(v)+' / 5';}
function completedTrainerMissionCount(id){return completedTrainerAssignments(id).length;}
function gainsEstimate(t){const list=completedTrainerAssignments(t.id);let total=0;for(const a of list){const s=sessionById(a.sessionId),rate=a.dailyRate??t.rate,days=sessionDayCount(s);if(!Number.isFinite(rate)||rate<0||!Number.isFinite(days)||days<=0)return null;total+=rate*days;}return total;}
function money(n){return Number(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0});}
function safeContact(value,type){if(!value)return '<span class="item-sub">Non renseigné</span>';let href=type==='phone'?'tel:'+String(value).replace(/[^+0-9]/g,''):'mailto:'+value;return `<a class="text-link" href="${esc(href)}">${esc(value)}</a>`;}
function responseRate(t){let p=db.proposals.filter(x=>x.trainerId===t.id&&(x.sent||['Envoyée','Acceptée','Refusée','Expirée'].includes(x.status)));let a=p.filter(x=>['Acceptée','Refusée'].includes(x.status));return p.length?`${Math.round(100*a.length/p.length)} % (${a.length}/${p.length} propositions démo)`:'Aucune sollicitation mesurable';}
function isActiveCarton(record){
 return record.kind==='carton'&&!record.withdrawal&&!record.mergedInto;
}

function submitInternalReview(id){
 if(state.role!=='amo')return flash('Action interne uniquement');
 const kind=$('review-kind')?.value,level=$('review-level')?.value,memo=$('review-reason')?.value.trim();
 if(!['observation','carton','bonus'].includes(kind))return flash('Choisissez une nature.');
 if(kind==='carton'&&!['jaune','rouge'].includes(level))return flash('Sélectionnez un type de carton.');
 if(!memo||memo.length<10)return flash('Un justificatif de 10 caractères minimum est obligatoire');
 const record={id:'IR'+crypto.randomUUID(),trainerId:id,kind,level:kind==='carton'?level:null,reason:memo,
   verified:false,public:false,createdAt:new Date().toISOString(),author:'AMO (démonstration)'};
 const previousYellow=level==='jaune'&&kind==='carton'&&db.internalReviews.findLast(r=>
   r.trainerId===id&&isActiveCarton(r)&&r.level==='jaune');
 if(previousYellow){
   previousYellow.mergedInto=record.id;
   record.level='rouge';
   record.escalatedFrom=previousYellow.id;
 }
 db.internalReviews.push(record);
 if(kind==='carton')state.freshCard=id;
 if(kind==='bonus')state.freshBonus=record.id;
 log(previousYellow?'Deux cartons jaunes convertis en carton rouge':kind==='bonus'?'Bonus enregistré':kind==='carton'?'Carton enregistré':'Observation interne simulée',record.id);
 render();
 flash(previousYellow?'Deux cartons jaunes ont été convertis en un carton rouge.':kind==='bonus'?'Bonus enregistré dans la fiche interne.':kind==='carton'?'Carton enregistré.':'Observation enregistrée en démo');
}

function withdrawTrainerCarton(form){
 if(state.role!=='amo'||state.page!=='trainer-detail'||state.trainerDetailTab!=='internal')return;
 const record=db.internalReviews.find(r=>r.id===form.dataset.cartonId&&r.trainerId===state.selectedTrainer&&isActiveCarton(r));
 if(!record)return;
 const reason=new FormData(form).get('reason')?.trim();
 if(!reason||reason.length<10){
   form.querySelector('[role="alert"]').textContent='Saisissez un motif de retrait d’au moins 10 caractères.';
   form.elements.namedItem('reason').focus();
   return;
 }
 record.withdrawal={reason,at:new Date().toISOString(),author:'AMO (démonstration)'};
 log('Carton retiré',record.id);
 render();
 $('review-reason-'+record.id)?.focus();
 flash('Carton retiré. Le motif est conservé dans l’historique.');
}
function internalReviewsCard(t){
 const items=db.internalReviews.filter(r=>r.trainerId===t.id).reverse();
 return `<div class="card internal-reviews">
   <h3 class="section-title">Gestion interne · accès AMO uniquement</h3>
   <p class="section-caption">Observations, bonus, cartons motivés et taux de réponse. Aucune de ces notes n'est communiquée au portail Formateur.</p>
   <div class="info review-response"><small>Taux de réponse (propositions démo)</small><strong>${esc(responseRate(t))}</strong></div>
   <form class="internal-review-form" onsubmit="event.preventDefault();submitInternalReview(${t.id})">
     <div class="form-grid">
       <label>Nature
         <select class="field" id="review-kind" onchange="$('review-level-field').hidden=this.value!=='carton'">
           <option value="observation">Observation AMO</option><option value="carton">Carton avec justificatif</option><option value="bonus">Bonus</option>
         </select>
       </label>
       <label id="review-level-field" hidden>Type de carton
         <select class="field" id="review-level"><option value="jaune">Jaune</option><option value="rouge">Rouge</option></select>
       </label>
     </div>
     <div class="review-reason-field">
       <label class="form-label" for="review-reason">Justificatif / contexte</label>
       <textarea class="field" id="review-reason" rows="4" aria-describedby="review-reason-hint" placeholder="Décrivez les faits et le contexte de la mission."></textarea>
       <small id="review-reason-hint">10 caractères minimum</small>
     </div>
     <div class="review-form-actions"><button class="primary" type="submit">Enregistrer</button></div>
   </form>
   <div class="stack review-history">${items.map(internalReviewEntry).join('')||'<p class="item-sub">Aucune observation enregistrée dans cette démo.</p>'}</div>
   <p class="footnote">La validation métier, les recours et l’accès serveur sécurisé restent à définir. Les faits non vérifiés ne modifient pas la fiabilité.</p>
 </div>`;
}

function internalReviewEntry(record){
 const bonus=record.kind==='bonus';
 const carton=record.kind==='carton';
 const level=carton&&['jaune','rouge'].includes(record.level)?record.level:'';
 const active=isActiveCarton(record);
 const style=bonus?'bonus-review':active&&level?'carton-review '+level:'';
 const title=bonus?'Bonus':carton?'Carton '+esc(record.level):'Observation';
 const icon=bonus?mobileIcon('bonus',16):level?`<span class="trainer-warning ${level}" aria-hidden="true"></span>`:'';
 const previous=db.internalReviews.find(r=>r.id===record.escalatedFrom&&r.trainerId===record.trainerId);
 const status=record.withdrawal?'Retiré':record.mergedInto?'Converti en carton rouge':bonus?'Reconnaissance interne':record.verified?'Vérifié':'Non vérifié — aucune pénalité';
 return `<div class="info ${style} ${state.freshBonus===record.id?'bonus-reveal':''}">
   <strong>${icon} ${title} · ${esc(record.createdAt.slice(0,10))}</strong>
   <p class="review-reason" id="review-reason-${esc(record.id)}" tabindex="-1">${esc(record.reason)}</p>
   <small>${esc(record.author)} · ${status}</small>
   ${previous?`<details class="ops-incident"><summary>Conversion de deux cartons jaunes</summary><p>Justificatif du premier carton jaune</p><p class="review-reason">${esc(previous.reason)}</p></details>`:''}
   ${incidentFollowUp(record)}
   ${record.withdrawal?`<div class="carton-withdrawal"><strong>Motif du retrait</strong><p class="review-reason">${esc(record.withdrawal.reason)}</p><small>${fmtDate(record.withdrawal.at.slice(0,10))} · ${esc(record.withdrawal.author)}</small></div>`:''}
   ${active?`<details class="ops-incident carton-withdrawal"><summary>Retirer le carton</summary>
     <form onsubmit="event.preventDefault();withdrawTrainerCarton(this)" data-carton-id="${esc(record.id)}">
       <label class="form-label" for="withdraw-${esc(record.id)}">Motif du retrait</label>
       <textarea class="field" id="withdraw-${esc(record.id)}" name="reason" rows="3" required maxlength="1000" placeholder="10 caractères minimum"></textarea>
       <p role="alert"></p>
       <button class="secondary tiny" type="submit">Confirmer le retrait</button>
     </form></details>`:''}
 </div>`;
}

function repairDemoEncoding(value){return window.HubStorage.repairDemoEncoding(value);}

const feedbackDemoSources=window.HubDemoData.feedbackDemoSources;

function fillFeedbackDemo(){
  const context=trainerFeedbackContext(state.modal?.id);
  const form=$('feedback-source')?.form;
  if(!context||!form)return;
  if(form.elements.source.value.trim()&&!confirm('Remplacer le texte saisi par un exemple fictif ?'))return;
  form.elements.source.value=feedbackDemoSources[context.day];
  form.elements.summary.value='';
  form.querySelector('[data-feedback-result]').hidden=true;
  form.dataset.summarySource='';
  updateFeedbackCount(form);
}

function clone(x){return window.HubStorage.clone(x)}
function loadData(){try{return window.HubStorage.loadData(localStorage,DEMO_KEY,initialData)}catch(e){return clone(initialData)}}
let db=loadData();
// Les schémas des versions locales antérieures restent acceptés par la démo.

const state=window.HubCore.createUiState(trainers.map(t=>t.id));
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function save(){try{window.HubStorage.saveData(localStorage,DEMO_KEY,db)}catch(e){}}
function log(action,detail){db.activity.unshift({at:new Date().toISOString(),action,detail});db.activity=db.activity.slice(0,40);save()}
function fmtDate(d,opts={day:'numeric',month:'short',year:'numeric'}){if(!d)return 'Date inconnue';return new Date(d+'T12:00:00').toLocaleDateString('fr-FR',opts)}
function weekStart(date){let d=new Date(date+'T12:00:00'),day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d}
function toISO(date){return window.HubDomain.toISO(date);}
function shiftDate(date,days){return window.HubDomain.shiftDate(date,days);}
function clientOf(f){return clientById(f.clientId)||{name:'Client inconnu'}}
function formOf(s){return window.HubQueries.byId(formations,s.formationId)}
function sessionById(id){return window.HubQueries.sessionById(db.sessions,id)}
function trainerById(id){
  const trainer=window.HubQueries.byId(trainers,Number(id));
  const profile=db.profiles?.[id];
  if(!trainer)return trainer;
  const merged=profile?{...trainer,...profile,initials:(profile.name||trainer.name).split(/\s+/).slice(0,2).map(part=>part[0].toUpperCase()).join('')}:trainer;
  return {...merged,missions:completedTrainerMissionCount(trainer.id)};
}
function activeAssignments(id){return window.HubQueries.activeAssignments(db.assignments,id)}
function openCount(s){return Math.max(0,s.required-activeAssignments(s.id).length)}
function staffingLabel(s){let done=activeAssignments(s.id).length;if(s.status==='Réalisée')return 'Réalisée';if(done>=s.required)return 'Staffing complet';if(done>0)return 'Staffing partiel';if(db.proposals.some(p=>p.sessionId===s.id&&['Prête','Autorisée à l’envoi','Envoyée','Acceptée'].includes(p.status)))return 'Propositions en cours';return 'À staffer'}
function filtersBar(placeholder,options,fn='onSearch'){return `<div class="toolbar"><div class="filters"><input class="field search" aria-label="Rechercher" placeholder="${esc(placeholder)}" value="${esc(state.search)}" oninput="${fn}(this.value)"><select class="field" aria-label="Filtrer" onchange="onFilter(this.value)">${options.map(([k,v])=>`<option value="${esc(k)}" ${state.filter===k?'selected':''}>${esc(v)}</option>`).join('')}</select></div><span class="badge purple">Données fictives</span></div>`}
function onSearch(v){state.search=v;let input=document.activeElement;let pos=input?.selectionStart;render();let out=document.querySelector('.field.search');if(out){out.focus();try{out.setSelectionRange(pos,pos)}catch(e){}}}
function onFilter(v){state.filter=v;render()}
function setRole(value){state.mobileMore=false;state.slotsExpanded=false;state.trainerHomeAgendaOpen=false;state.trainerPreviewDay=null;state.profileEdit=false;state.modal=null;if(value.startsWith('trainer-')){state.role='formateur';state.trainerId=Number(value.split('-')[1]);try{localStorage.setItem(DEMO_KEY+'-active-trainer',state.trainerId)}catch(e){}state.page='trainer-home'}else{state.role='amo';state.page='home'}state.menuOpen=false;state.search='';state.filter='all';navigateHash();render()}
function go(page){state.profileEdit=false;state.clientPresentationEditing=false;state.profilePhotoDraft=null;state.profilePhotoPending=false;state.page=page;state.mobileMore=false;state.menuOpen=false;state.modal=null;state.search='';state.filter=page==='documents'?'open':'all';navigateHash();render();window.scrollTo(0,0)}
function navigateHash(){
  const detail={'session-detail':state.selectedSession,'formation-detail':state.selectedFormation,'trainer-folder':state.selectedDocGroup,'trainer-detail':state.selectedTrainer}[state.page];
  const path=(state.role==='formateur'?'formateur':'interne')+'/'+state.page+(detail?'/'+encodeURIComponent(detail):'');
  if(location.hash!=='#/'+path)history.pushState(null,'','#/'+path);
}
function openFormation(id){state.selectedFormation=id;go('formation-detail')}
function openSession(id){state.selectedSession=Number(id);go('session-detail')}
function openTrainer(id){state.clientPresentationEditing=false;state.trainerFromStaff=state.page==='staffing';state.selectedTrainer=Number(id);go('trainer-detail')}
function staffFor(id){state.selectedSession=Number(id);state.staffTab='todo';go('staffing')}
function openModal(kind,id){state.uploadFile=null;state.modal={kind,id};render()}
function closeModal(){state.uploadFile=null;state.modal=null;render()}
function flash(text){const r=$('toast-root');if(!r)return;r.innerHTML=`<div class="toast" role="status">${esc(text)}</div>`;setTimeout(()=>{if(r)r.innerHTML=''},3500)}
function changeTab(name,value){if(name==='profileEdit'){state.profilePhotoDraft=null;state.profilePhotoPending=false}state[name]=value;render()}
function changeCalendar(direction,person=false){
  const mode=state[person?'trainerCalendarView':'calendarView'];
  const date=new Date(state.calendarDate+'T12:00:00');
  state.calendarDate=mode==='month'
    ?toISO(new Date(date.getFullYear(),date.getMonth()+direction,1,12))
    :shiftDate(state.calendarDate,direction*(mode==='day'?1:7));
  render();
}
function setCalendar(mode,person=false){state[person?'trainerCalendarView':'calendarView']=mode;render()}
function restoreHash(){
  const route=location.hash.match(/^#\/(interne|formateur)\/([a-z-]+)(?:\/([A-Za-z0-9-]+))?$/);
  if(!route){state.role='amo';state.page='home';return}
  state.role=route[1]==='formateur'?'formateur':'amo';
  if(!validPages(state.role).includes(route[2]))return;
  if(state.page!==route[2]){state.clientPresentationEditing=false;state.search='';state.filter=route[2]==='documents'?'open':'all';}
  state.page=route[2];
  state.modal=null;
  state.profileEdit=false;
  if(route[2]==='session-detail'&&sessionById(route[3]))state.selectedSession=Number(route[3]);
  if(route[2]==='formation-detail'&&route[3])state.selectedFormation=route[3];
  if(route[2]==='trainer-folder'&&route[3])state.selectedDocGroup=route[3];
  if(route[2]==='trainer-detail'&&trainerById(route[3]))state.selectedTrainer=Number(route[3]);
}
function validPages(role){return role==='formateur'?['trainer-home','trainer-missions','trainer-calendar','trainer-docs','trainer-profile','trainer-folder']:['home','planning','formations','formation-detail','session-detail','trainers','trainer-detail','clients','client-detail','staffing','documents','reporting']}
const mobileSymbols={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',moon:'<path d="M20.9 14.3A9 9 0 0 1 9.7 3.1 9 9 0 1 0 20.9 14.3Z"/>',display:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',settings:'<path d="M10 2h4l.6 2.5 1.6.9 2.5-.7 2 3.5-1.8 1.8v2l1.8 1.8-2 3.5-2.5-.7-1.6.9L14 20h-4l-.6-2.5-1.6-.9-2.5.7-2-3.5L5.1 12v-2L3.3 8.2l2-3.5 2.5.7 1.6-.9z" transform="translate(0 1)"/><circle cx="12" cy="12" r="3"/>',bonus:'<path d="M12 2l2.6 5.4 6 .8-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.4 8.2l6-.8z"/>',check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',trainers:'<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M17 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',clients:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h2m4 0h2M8 11h2m4 0h2M8 15h2m4 0h2m-6 6v-3h4v3"/>',reporting:'<path d="M3 3v18h18M8 16v-5m5 5V7m5 9v-8"/>',pin:'<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',staff:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 8h5M19.5 5.5v5"/>',docs:'<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M7 13h10M7 17h7"/>',call:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M9 15l2 2 4-4"/>',more:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',missions:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',back:'<path d="m14 6-6 6 6 6"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',chevron:'<path d="m9 18 6-6-6-6"/>',close:'<path d="M18 6 6 18M6 6l12 12"/>'};
function mobileIcon(name,size=21){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${mobileSymbols[name]||mobileSymbols.more}</svg>`}
function mobileIsDetail(page){return ['formation-detail','session-detail','trainer-detail','client-detail','trainer-folder','trainer-profile'].includes(page)}
function mobileBackTarget(page){return ({'formation-detail':'formations','session-detail':'formations','trainer-detail':state.trainerFromStaff?'staffing':'trainers','client-detail':'clients','trainer-folder':'trainer-docs','trainer-profile':'trainer-home'})[page]||'home'}
function mobileTabItems(trainer){
 return trainer
  ?[['trainer-home','home','Accueil'],['trainer-missions','missions','Missions'],['trainer-calendar','calendar','Agenda'],['trainer-scoping','call','Cadrage'],['more','more','Plus']]
  :[['home','home','Accueil'],['planning','calendar','Agenda'],['staffing','staff','Staffing'],['scoping-calls','call','Cadrage'],['more','more','Plus']];
}
function mobileIsActive(key,trainer){
 if(key==='more'){
  const extraPages=trainer
   ?['trainer-docs','trainer-folder','trainer-profile']
   :['documents','formations','formation-detail','session-detail','trainers','trainer-detail','clients','client-detail','reporting'];
  return state.mobileMore||extraPages.includes(state.page);
 }
 return state.page===key;
}
function mobileDock(trainer){return `<nav class="mobile-dock" aria-label="Navigation principale sur téléphone">${mobileTabItems(trainer).map(([key,icon,label])=>`<button type="button" class="mobile-dock-item ${mobileIsActive(key,trainer)?'is-active':''}" ${mobileIsActive(key,trainer)?'aria-current="page"':''} aria-label="${label}" onclick="${key==='more'?'openMobileMore()':`go('${key}')`}"><span class="mobile-dock-icon">${mobileIcon(icon,22)}</span><span class="mobile-dock-label">${label}</span></button>`).join('')}</nav>`}

function mobileHead(trainer,title){const back=mobileIsDetail(state.page);return `<div class="mobile-app-head"><button class="mobile-brand-button" aria-label="${back?'Retour à la liste':'Aller à l’accueil'}" onclick="go('${back?mobileBackTarget(state.page):trainer?'trainer-home':'home'}')">${back?mobileIcon('back',22):`<img src="${hubAppearance[currentHubAppearance()].folder}favicon-48.png" width="33" height="33" alt=""/>`}</button><div class="mobile-head-center"><span class="mobile-head-eyebrow">${trainer?'PORTAIL FORMATEUR':'CERTIF-IA HUB · AMO'}</span><strong>${esc(title)}</strong></div><div class="mobile-header-actions">${trainer?`${hubSearchTrigger()}${notificationBell()}${settingsButton()}<button class="avatar profile-trigger" aria-label="Mon profil" onclick="go('trainer-profile')">${photoContent(trainerById(state.trainerId))}</button>`:`${hubSearchTrigger()}${notificationBell()}${settingsButton()}`}</div></div>`}
function openMobileMore(){state.mobileMore=true;render()}
function closeMobileMore(){state.mobileMore=false;render()}
function mobileMoreSheet(){
 if(!state.mobileMore)return '';
 const trainer=state.role==='formateur';
 const choices=trainer
  ?[['trainer-docs','docs','Livrables','Mes documents et dépôts'],['trainer-profile','profile','Profil','Mon profil formateur']]
  :[['documents','docs','Livrables','Documents et bilans'],['formations','missions','Formations','Dossiers et sessions'],['trainers','trainers','Formateurs','Annuaire & profils'],['clients','clients','Clients','Annuaire & historique'],['reporting','reporting','Monthly AMO','Rapport mensuel']];
 return `<div class="mobile-sheet-overlay" role="presentation" onclick="if(event.target===this)closeMobileMore()"><section class="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Tous les modules"><div class="mobile-sheet-grip" aria-hidden="true"></div><div class="mobile-sheet-heading"><h2>Explorer le Hub</h2><button type="button" aria-label="Fermer" class="mobile-sheet-close" onclick="closeMobileMore()">${mobileIcon('close',20)}</button></div><div class="mobile-more-list">${choices.map(([page,icon,title,desc])=>`<button type="button" onclick="go('${page}')"><span class="more-section-icon">${mobileIcon(icon,20)}</span><span class="grow"><strong>${title}</strong><small>${desc}</small></span>${mobileIcon('chevron',19)}</button>`).join('')}</div><div class="mobile-more-settings"><label for="mobile-role-switch">Changer de profil démo</label><select class="field" id="mobile-role-switch" onchange="setRole(this.value)"><option value="amo" ${!trainer?'selected':''}>AMO / Interne</option>${trainers.map(t=>`<option value="trainer-${t.id}" ${trainer&&t.id===state.trainerId?'selected':''}>${esc(trainerOptionLabel(t))} · Formateur</option>`).join('')}</select><button type="button" onclick="resetDemo()">Réinitialiser les données fictives</button></div></section></div>`;
}
function decorateMobileTables(){document.querySelectorAll('.tbl').forEach(table=>{const th=[...table.querySelectorAll('thead th')].map(x=>x.textContent.trim());table.querySelectorAll('tbody tr').forEach(row=>{[...row.children].forEach((td,i)=>{if(td.tagName==='TD')td.setAttribute('data-mobile-label',th[i]||'Détail')})})})}

function render(){syncOperationalNotices();const frame=$('document-file-frame');if(frame)URL.revokeObjectURL(frame.src);let trainer=state.role==='formateur';if(!validPages(state.role).includes(state.page))state.page=trainer?'trainer-home':'home';let nav=trainer?[
['trainer-home','home','Mon espace'],['trainer-missions','missions','Mes missions'],['trainer-calendar','calendar','Mon agenda'],['trainer-docs','docs','Mes livrables']]:[
['home','home','Vue d’ensemble'],['planning','calendar','Planning global'],['staffing','staff','Staffing assisté'],['documents','docs','Livrables & bilans'],['formations','missions','Formations'],['trainers','trainers','Formateurs'],['clients','clients','Clients'],['reporting','reporting','Monthly AMO']];
let pageTitle=nav.find(n=>n[0]===state.page)?.[2]||({'trainer-profile':'Mon profil','trainer-folder':'Dossier de livrables','session-detail':'Session','formation-detail':'Formation','mobile-tasks':'À faire','trainer-tasks':'À faire'}[state.page]||'Détails');let people=trainerById(state.trainerId);document.title='Certif-IA Hub — '+pageTitle;
$('app').innerHTML=`<div class="app"><aside class="sidebar ${state.menuOpen?'open':''}" id="sidebar"><div><img src="assets/certifia-logo.png" class="brand-logo" alt="Certif-IA"><div class="logo-sub">Hub · Espace de démonstration</div></div><div class="nav-label">${trainer?'ESPACE FORMATEUR':'EXPANSION CLIENT'}</div><nav class="nav" aria-label="Navigation principale">${nav.map(([p,ic,label])=>`<button class="${state.page===p?'active':''}" ${state.page===p?'aria-current="page"':''} onclick="go('${p}')"><span class="ic" aria-hidden="true">${mobileIcon(ic,18)}</span>${label}</button>`).join('')}</nav><div class="side-bottom"><div class="nav-label">SIMULER UN PROFIL</div><select class="role-select" aria-label="Profil de démonstration" onchange="setRole(this.value)"><option value="amo" ${!trainer?'selected':''}>AMO / Espace interne</option>${trainers.map(t=>`<option value="trainer-${t.id}" ${trainer&&t.id===state.trainerId?'selected':''}>Formateur · ${esc(t.name)}</option>`).join('')}</select><p class="side-note">Démo locale · données et actions fictives<br>Aucune connexion aux outils réels</p><button class="reset-demo" onclick="resetDemo()">↺ Réinitialiser la démo</button></div></aside>${state.menuOpen?'<button class="sidebar-scrim" aria-label="Fermer le menu" onclick="toggleMenu()"></button>':''}<div class="shell"><header class="topbar">${mobileHead(trainer,pageTitle)}<div class="top-start"><button class="mobile-menu" aria-label="Ouvrir le menu" onclick="toggleMenu()">${mobileIcon('menu',16)}</button>${breadcrumbs(pageTitle)}</div><div class="top-right"><span class="pill">✦ Démonstration</span>${trainer?`${hubSearchTrigger()}${notificationBell()}${settingsButton()}<button class="avatar profile-trigger" aria-label="Mon profil" title="Mon profil" onclick="go('trainer-profile')">${photoContent(people)}</button>`:`${hubSearchTrigger()}${notificationBell()}${settingsButton()}<div class="avatar">AM</div>`}</div></header><main class="main" id="main-content">${pageContent()}</main></div></div>${mobileDock(trainer)}${mobileMoreSheet()}${state.modal?modalView():''}<div id="toast-root" aria-live="polite"></div>`;
 decorateMobileTables();
 syncOperationalFocus();
 if(state.modal?.kind==='hub-search'){
   const field=$('hub-search-query');
   renderHubSearch(field);
   field.focus({preventScroll:true});
   field.setSelectionRange(field.value.length,field.value.length);
 }
}
function hubSearchTrigger(){
  return `<button type="button" class="hub-search-trigger" onclick="openModal('hub-search')" aria-label="Rechercher dans le Hub" aria-haspopup="dialog">${mobileIcon('search',20)}<span>Rechercher dans le Hub</span></button>`;
}

function hubSearchPanel(){
  return modalBox('Rechercher dans le Hub','',`<div class="hub-search-panel">
    <input id="hub-search-query" class="field" type="search" aria-label="Rechercher dans le Hub" placeholder="Un nom, un document, une date…" autocomplete="off" oninput="renderHubSearch(this)" onkeydown="handleHubSearchKey(event)">
    <div id="hub-search-history"></div>
    <div id="hub-search-status" class="item-sub" role="status"></div>
    <ul id="hub-search-results" class="hub-search-results"></ul>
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
    ['documents','Livrables & bilans','documents dossiers audit cadrage programme support'],
    ['formations','Formations','sessions'],
    ['trainers','Annuaire Formateurs','profils intervenants'],
    ['clients','Annuaire Clients','entreprises sociétés'],
    ['reporting','Monthly AMO','reporting statistiques NPS']
  ]:[
    ['trainer-home','Accueil','mon espace'],
    ['trainer-missions','Mes missions','propositions sessions formations'],
    ['trainer-calendar','Mon agenda','calendrier planning disponibilités'],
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
  results.innerHTML=shown.map(entry=>`<li><button class="hub-search-result" type="button">
    <span><strong>${esc(entry.title)}</strong>${entry.detail?`<small>${esc(entry.detail)}</small>`:''}</span>
    <span class="badge purple">${esc(entry.type)}</span>
  </button></li>`).join('');
  results.querySelectorAll('button').forEach((button,i)=>button.addEventListener('click',()=>openHubSearchEntry(shown[i])));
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

function toggleMenu(){state.menuOpen=!state.menuOpen;render()}
function resetDemo(){if(!confirm('Réinitialiser toutes les interactions de démonstration ?'))return;db=clone(initialData);initV17();save();state.modal=null;state.candidate=null;render();flash('Données de démonstration réinitialisées')}
function pageContent(){return ({home:homePage,planning:planningPage,formations:formationsPage,'formation-detail':formationDetail,'session-detail':sessionDetail,trainers:trainersPage,'trainer-detail':trainerDetail,clients:clientsPage,'client-detail':clientDetail,staffing:staffingPage,documents:documentsPage,reporting:reportingPage,'trainer-home':trainerHome,'trainer-missions':trainerMissions,'trainer-calendar':trainerCalendar,'trainer-docs':trainerDocs,'trainer-folder':trainerFolder,'trainer-profile':trainerProfile})[state.page]?.()||homePage()}
// Le module de présentation fournit l’accueil après l’initialisation du Hub.
function homePage(){return typeof proposalAmoHome==='function'?proposalAmoHome():''}
function formationsPage(){let rows=formations.filter(f=>{let client=clientOf(f).name,st=db.sessions.filter(s=>s.formationId===f.id);return(client+' '+f.title).toLowerCase().includes(state.search.toLowerCase())&&(state.filter==='all'||(state.filter==='open'&&st.some(s=>openCount(s)>0))||f.status===state.filter)});return `${intro('Les <em>formations.</em>','Une formation regroupe une ou plusieurs sessions, des documents et ses jalons.')}${filtersBar('Client ou formation…',[['all','Tous les dossiers'],['open','Staffing incomplet'],['En préparation','En préparation'],['Planifiée','Planifiée'],['À qualifier','À qualifier']])}<div class="cia-mobile-records" aria-label="Formations">${rows.map(f=>{const ss=db.sessions.filter(s=>s.formationId===f.id);const staffed=ss.filter(s=>openCount(s)===0).length;return `<button type="button" class="cia-mobile-record" onclick="openFormation('${f.id}')"><span class="cia-record-head"><strong>${esc(clientOf(f).name)}</strong>${badge(f.status)}</span><span class="cia-record-title">${esc(f.title)}</span><span class="cia-record-info">${mobileIcon('calendar',15)} ${ss.map(s=>fmtDate(s.date,{day:'numeric',month:'short'})).join(' · ')||'Dates à préciser'}</span><span class="cia-record-foot"><span>${staffed}/${ss.length} sessions staffées</span><span class="cia-record-link">Voir le dossier ${mobileIcon('chevron',16)}</span></span></button>`}).join('')||'<div class="empty">Aucune formation trouvée.</div>'}</div><div class="table-wrap"><table class="tbl"><thead><tr><th>Client / Formation</th><th>Sessions</th><th>Dates</th><th>Staffing</th><th>Statut</th><th></th></tr></thead><tbody>${rows.map(f=>{let ss=db.sessions.filter(s=>s.formationId===f.id);return `<tr class="linked-table-row" onclick="openFormation('${f.id}')"><td><strong class="formation-client">${esc(clientOf(f).name)}</strong><div class="item-sub">${esc(f.title)}</div></td><td>${ss.length} session(s)</td><td>${ss.map(s=>fmtDate(s.date,{day:'numeric',month:'short'})).join(' · ')}</td><td>${ss.filter(s=>openCount(s)===0).length}/${ss.length} session(s) staffées</td><td>${badge(f.status)}</td><td><button class="ghost" aria-label="Ouvrir la formation ${esc(clientOf(f).name)}" onclick="event.stopPropagation();openFormation('${f.id}')"><span aria-hidden="true">›</span></button></td></tr>`}).join('')}</tbody></table>${rows.length?'':'<div class="empty">Aucune formation trouvée.</div>'}</div><p class="footnote">Une formation n’est pas dupliquée par ses sessions. Les statuts de staffing sont calculés à partir des affectations confirmées.</p>`}
const milestones=[['J-28','Audit'],['J-14','Cadrage'],['J-7','Programme PDF'],['J-3','Feu vert'],['J-1','Vérifications'],['Jour J','Questionnaire'],['J+1','Débrief'],['J+7','Bilan / passation']];
function formationDetail(){let f=formations.find(x=>x.id===state.selectedFormation)||formations[0],ss=db.sessions.filter(s=>s.formationId===f.id),docs=db.deliverables.filter(d=>d.formationId===f.id);return `<button class="ghost" onclick="go('formations')">← Retour aux formations</button>${intro(esc(clientOf(f).name),esc(f.title),'FICHE FORMATION · DONNÉES FICTIVES')}<div class="toolbar">${badge(f.status)}<div class="group">${badge(ss.length+' session(s)')}<span class="badge blue">Données HubSpot simulées</span></div></div><div class="detail-grid"><div><div class="card">${cardTitle('Sessions de formation','Chaque session conserve son propre staffing et ses horaires')}${ss.map(s=>`<div class="line-item session-tile"><div class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></div><div class="grow"><div class="item-title">${esc(s.topic)} · ${esc(s.city)}</div><div class="item-sub">${s.start}–${s.end} · ${s.required} formateur(s) requis</div></div>${badge(staffingLabel(s))}<button class="ghost" onclick="openSession(${s.id})">Détail ↗</button></div>`).join('')}</div><div class="card" style="margin-top:18px">${cardTitle('Cycle de préparation')}${preparationCycle(ss)}</div></div><div><div class="card">${cardTitle('Livrables associés')}${docs.length?docs.map(d=>docLine(d)).join(''):'<div class="empty">Aucun document recensé.</div>'}<button class="secondary" style="margin-top:14px" onclick="openFolder('${f.id}')">Tous les livrables ↗</button></div><div class="card" style="margin-top:18px">${cardTitle('Sources prévues')}${db.sync.map(c=>`<div class="line-item"><div class="grow"><strong>${esc(c.name)}</strong><div class="item-sub">Intégration à venir</div></div>${badge(c.status)}</div>`).join('')}</div></div></div>`}
function sessionDetail(){let s=sessionById(state.selectedSession)||db.sessions[0],f=formOf(s),aa=activeAssignments(s.id),p=db.proposals.filter(p=>p.sessionId===s.id),docs=db.deliverables.filter(d=>d.sessionId===s.id);return `<button class="ghost" onclick="openFormation('${f.id}')">← Retour à la formation</button>${intro(esc(clientOf(f).name),esc(f.title),'FICHE SESSION · EXEMPLE FICTIF')}<div class="toolbar"><div class="group">${badge(s.status)}${badge(staffingLabel(s))}</div><div class="group"><button class="secondary" onclick="openModal('reschedule',${s.id})">${mobileIcon('calendar',16)} Reporter la session</button><button class="primary" onclick="staffFor(${s.id})">Gérer le staffing →</button></div></div><div class="detail-grid"><div><div class="card session-summary">${cardTitle('Informations de la session')}<div class="info-grid">${[['Date',fmtDate(s.date)],['Durée',sessionDayCount(s)+' jour(s)'],['Horaires',s.start+'–'+s.end],['Lieu',s.city],['Participants',s.people+' personnes'],['Modalité',s.modality],['Formateurs nécessaires',s.required],['Statut session',s.status],['Affectations confirmées',aa.length]].map(([k,v])=>`<div class="info"><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div></div><div class="card" style="margin-top:18px">${cardTitle('Affectations et propositions')}${aa.map(a=>`<div class="line-item"><div class="grow"><strong>${trainerName(trainerById(a.trainerId))}</strong><div class="item-sub">Affectation ${esc(a.id)}</div></div>${badge(a.status)}</div>`).join('')}${p.map(x=>`<div class="line-item"><div class="grow"><strong>${trainerName(trainerById(x.trainerId))}</strong><div class="item-sub">Proposition ${esc(x.id)}</div></div>${badge(x.status)}</div>`).join('')}${!aa.length&&!p.length?'<div class="empty">Aucune affectation ni proposition.</div>':''}</div><div class="card" style="margin-top:18px">${cardTitle('Documents et livrables')}${sessionDocuments(s,docs)}${sessionFeedbackDeliverables(s)}</div></div><div><div class="card">${cardTitle('Traçabilité','État de démo')}${db.activity.filter(a=>a.detail.includes(String(s.id))).slice(0,5).map(a=>`<div class="line-item"><div class="grow"><strong>${esc(a.action)}</strong><div class="item-sub">${esc(a.detail)}</div></div></div>`).join('')||'<div class="empty">Aucune action enregistrée.</div>'}</div></div></div>`}
function criteria(t,s){let exact=t.skills.some(k=>k.toLowerCase()===s.topic.toLowerCase()),related=t.skills.some(k=>k.toLowerCase().includes(s.topic.toLowerCase())||s.topic.toLowerCase().includes(k.toLowerCase()));return [exact?'Expertise exacte':related?'Expertise proche':'Expertise à vérifier',t.city===s.city?'Même ville':'Déplacement à confirmer',t.available==='yes'?'Disponibilité déclarée':t.available==='no'?'Occupé déclaré':'Disponibilité inconnue']}
function staffingPage(){return operationsStaffingPage()}
function createProposal(){if(state.role!=='amo')return;let s=sessionById(state.selectedSession),t=trainerById(state.candidate);const block=staffingBlock(s,t);if(block)return flash(block);let existing=db.proposals.find(p=>p.sessionId===s.id&&p.trainerId===t.id&&!['Refusée','Expirée','Retirée'].includes(p.status));if(existing)return flash('Une proposition active existe déjà pour ce formateur');const amount=$('proposal-amount')?.valueAsNumber;const modes=[...document.querySelectorAll('input[name=proposal-mode]:checked')].map(el=>el.value);if(!Number.isFinite(amount)||amount<=0||!modes.length)return flash('Indiquez un montant et au moins une modalité.');let id='P'+(Math.max(1,...db.proposals.map(p=>Number(p.id.slice(1))))+1);db.proposals.push({id,sessionId:s.id,trainerId:t.id,status:'Brouillon',approved:false,sent:false,amount,modes,conditions:`${amount} € / jour · ${modes.join(' ou ')}`,created:parisToday(),expires:null});log('Proposition préparée',`${id} · session ${s.id}`);state.staffTab='proposals';openModal('whatsapp-draft',id)}
function approveProposal(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Brouillon');
  if(!proposal)return;
  const block=staffingBlock(sessionById(proposal.sessionId),trainerById(proposal.trainerId));
  if(block)return flash(block);
  proposal.approved=true;
  proposal.status='Autorisée à l’envoi';
  log('Autorisation humaine simulée',id);
  closeModal();
  flash('Envoi autorisé (simulation)');
}
function sendProposal(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Autorisée à l’envoi');
  if(!proposal||!proposal.approved)return;
  const session=sessionById(proposal.sessionId);
  const block=staffingBlock(session,trainerById(proposal.trainerId));
  if(block)return flash(block);
  const deadline=shiftDate(parisToday(),2);
  proposal.expires=session.date>=parisToday()&&session.date<deadline?session.date:deadline;
  proposal.status='Envoyée';
  proposal.sent=true;
  log('Envoi simulé — aucun message réel',id);
  render();
  flash('Envoi simulé enregistré.');
}
function respondProposal(id,status){
  if(state.role!=='formateur'||!['Acceptée','Refusée'].includes(status))return;
  const proposal=db.proposals.find(p=>p.id===id&&p.trainerId===state.trainerId&&p.status==='Envoyée');
  if(!proposal||proposalPastDue(proposal))return flash('Cette proposition ne peut plus recevoir de réponse.');
  if(status==='Acceptée'){
    const block=staffingBlock(sessionById(proposal.sessionId),trainerById(proposal.trainerId));
    if(block)return flash(block);
  }
  proposal.status=status;
  log('Réponse formateur : '+status,id);
  render();
  flash(status==='Acceptée'?'Réponse enregistrée · confirmation AMO attendue.':'Refus enregistré.');
}
function confirmAssignment(id){
  if(state.role!=='amo')return;
  const proposal=findStaffProposal(id,'Acceptée');
  if(!proposal)return;
  const session=sessionById(proposal.sessionId);
  const block=staffingBlock(session,trainerById(proposal.trainerId));
  if(block)return flash(block);
  const next='A'+(Math.max(0,...db.assignments.map(a=>Number(a.id.slice(1))).filter(Number.isFinite))+1);
  db.assignments.push({id:next,sessionId:session.id,trainerId:proposal.trainerId,status:'Confirmée',proposalId:id});
  // Close competing proposals when the last position is filled.
  if(!openCount(session)){
    for(const other of db.proposals){
      if(other!==proposal&&other.sessionId===session.id&&pendingProposalStates.includes(other.status)&&!db.assignments.some(a=>a.proposalId===other.id))other.status='Retirée';
    }
  }
  log('Affectation confirmée (démo)',next+' · session '+session.id);
  closeModal();
  flash('Affectation confirmée en démonstration.');
}
const documentColumns=[['AUDIT','Audit'],['CADRAGE','Cadrage (Audit)'],['PROGRAMME','Programme PDF'],['SUPPORT','Support'],['BILANS','Bilan']];
function documentDeadline(session,type){return window.HubDomain.documentDeadline(session,type,seedSessions);}
function syncDocumentDeadlines(session,force=false){
  if(!session)return;
  for(const d of db.deliverables.filter(d=>d.sessionId===session.id)){
    const due=documentDeadline(session,docCategory(d));
    if(due&&(force||!d.dueDate))d.dueDate=due;
  }
}
function documentRequiredSlots(session,trainerId=null){
  if(!session||session.status==='Annulée')return [];
  const docs=db.deliverables.filter(d=>d.sessionId===session.id&&(trainerId===null||d.owner==='interne'||d.trainerId===trainerId));
  const assigned=[...new Set(db.assignments.filter(a=>a.sessionId===session.id&&['Confirmée','Réalisée','À revalider'].includes(a.status)).map(a=>a.trainerId))];
  const slot=(type,title,owner,tid)=>({title,type,formationId:session.formationId,sessionId:session.id,owner,trainerId:tid,versions:[],status:'À fournir',dueDate:documentDeadline(session,type)});
  return documentColumns.flatMap(([type,title])=>{
    const existing=docs.filter(d=>docCategory(d)===type);
    if(!['PROGRAMME','SUPPORT'].includes(type))return existing.length?existing:[slot(type,title,'interne')];
    const expected=trainerId===null?assigned:[trainerId];
    if(!expected.length)return existing.length?existing:[slot(type,title,'formateur')];
    return [...existing,...expected.filter(tid=>!existing.some(d=>d.owner==='formateur'&&d.trainerId===tid)).map(tid=>slot(type,title,'formateur',tid))];
  }).concat(docs.filter(d=>!documentColumns.some(([key])=>key===docCategory(d))));
}
function formationDocumentSlots(f,person=false){
  return db.sessions.filter(s=>s.formationId===f.id&&s.status!=='Annulée'&&(!person||trainerSessionAccess(s.id))).flatMap(s=>documentRequiredSlots(s,person?state.trainerId:null));
}
function docCategory(d){return window.HubDomain.docCategory(d);}
function docConformity(d){if(d?.status==='Non applicable')return 'na';if(['Refusé','Correction demandée'].includes(d?.status))return 'refused';if(!d||!d.versions?.length||d.status==='À fournir')return 'miss';const file=d.versions.at(-1).filename||'';if(docCategory(d)==='PROGRAMME'&&!/\.pdf$/i.test(file))return 'part';return 'ok';}
function documentMatrix(f,person=false){
  const ds=formationDocumentSlots(f,person);
  return documentColumns.map(([key,label])=>{
    const matches=ds.filter(d=>docCategory(d)===key);
    const d=['refused','miss','part','ok','na'].map(status=>matches.find(item=>docConformity(item)===status)).find(Boolean);
    return {key,label,d,status:d?docConformity(d):'na'};
  });
}
function docStatsFor(f,person=false){
  const matrix=documentMatrix(f,person), docs=formationDocumentSlots(f,person).filter(d=>docConformity(d)!=='na');
  const conform=docs.filter(d=>docConformity(d)==='ok').length;
  return {matrix,conform,toCheck:docs.filter(d=>docConformity(d)==='ok'&&d.status!=='Validé').length,verified:docs.filter(d=>docConformity(d)==='ok'&&d.status==='Validé').length,missing:docs.filter(d=>['miss','refused','part'].includes(docConformity(d))).length,percentage:docs.length?Math.round(100*conform/docs.length):0};
}
function matrixStatus(x){let icon=x.status==='na'?'—':x.status==='ok'?mobileIcon('check',15):x.status==='part'?'~':mobileIcon('close',15),word=x.status==='na'?'Non applicable':x.status==='refused'?'Refusé':x.status==='ok'?'Présent et conforme':x.status==='part'?'Présent, format non conforme':'Manquant';return `<span class="v19-marker ${x.status}" title="${esc(x.label+': '+word)}" aria-label="${esc(x.label+': '+word)}">${icon}</span>`;}
function deliverableTitle(doc) {
  return doc.id?`<button type="button" class="document-title document-link" onclick="openModal('document-preview','${esc(doc.id)}')">${esc(doc.title)}</button>`:`<strong>${esc(doc.title)}</strong>`;
}
function docGridRow(f,work){let stats=docStatsFor(f);return `<tr><td><strong>${esc(clientOf(f).name)}</strong><div class="item-sub">${esc(f.title)} · ${formationDates(f.id)}</div><button class="ghost tiny" onclick="openFolder('${f.id}')">Dossier ↗</button></td>${stats.matrix.map(x=>`<td style="text-align:center"><button class="v19-marker-button" onclick="openDocumentCell('${f.id}','${x.key}')" aria-label="Voir ${esc(x.label)} pour ${esc(clientOf(f).name)}">${matrixStatus(x)}${x.d?'<small class="v19-view-label">Voir</small>':''}</button></td>`).join('')}<td><strong>${amoDocumentStatus(work)}</strong><div class="item-sub">${work.open.length} obligation(s) ouverte(s)</div></td></tr>`;}
function docMobileCard(f,work){let st=docStatsFor(f),name=clientOf(f).name;return `<div class="card v19-mobile-doc"><div class="card-head"><div><h3 class="section-title">${esc(name)}</h3><p class="section-caption">${esc(f.title)}</p><p class="item-sub">${formationDates(f.id)}</p></div>${badge(amoDocumentStatus(work))}</div><div class="v19-mini-status">${st.matrix.map(x=>`<button class="v19-marker-button" aria-label="Voir ${esc(x.label)}" onclick="openDocumentCell('${f.id}','${x.key}')">${matrixStatus(x)}<small>${esc(x.key==='PROGRAMME'?'Prog.':x.key==='CADRAGE'?'Cadrage':x.label)}</small></button>`).join('')}</div><div class="folder-progress"><strong>${st.percentage}%</strong><span>${work.open.length} obligation(s) ouverte(s)</span></div>${progress(st.percentage,name)}<div class="v19-inline-counts"><span>${st.missing} manquants</span><span>${st.verified} validés</span></div><button class="primary" style="width:100%" onclick="openFolder('${f.id}')">Voir les documents ↗</button></div>`;}
function docDate(f){let dates=db.sessions.filter(s=>s.formationId===f.id).map(s=>s.date).sort();let later=dates.filter(d=>d>=parisToday());return later[0]||dates.at(-1)||'';}
function setDocSort(value){state.docSort=value;render();}

function docLine(d,person=false){let latest=d.versions.at(-1),canUpload=person&&d.owner==='formateur'&&d.trainerId===state.trainerId;return `<div class="doc-row"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><button class="document-title" onclick="openModal('document-preview','${d.id}')">${esc(d.title)}</button><div class="item-sub">${person?(d.owner==='interne'?'AMO':latest?.uploader==='amo'?'Déposé par l’AMO':'Formateur'):esc(d.type)} · ${latest?'Version '+latest.number+' · '+esc(latest.filename):'Aucune version déposée'}</div></div>${badge(d.status)}${canUpload?`<button class="ghost" onclick="openModal('upload','${d.id}')">${latest?'Nouvelle version':'Déposer'} ↗</button>`:!person&&['Déposé','En vérification','Refusé'].includes(d.status)?`<button class="ghost" onclick="openModal('review','${d.id}')">Vérifier ↗</button>`:''}</div>`}
function documentsPage(){
 const opts=[['open','À traiter'],['pending','En attente'],['completed','Terminées'],['all','Toutes']];
 const filter=opts.some(([key])=>key===state.filter)?state.filter:'open';
 state.filter=filter;
 const work=new Map(formations.map(f=>[f.id,amoDocumentWork(f)]));
 const query=state.search.trim().toLowerCase();
 let list=formations.filter(f=>{
   const status=work.get(f.id).state;
   const matches=filter==='all'||status===filter||(filter==='open'&&status==='pending');
   return matches && (f.title+' '+clientOf(f).name).toLowerCase().includes(query);
 });
 if(state.docSort==='name')list.sort((a,b)=>clientOf(a).name.localeCompare(clientOf(b).name,'fr'));
 else if(state.docSort==='worst')list.sort((a,b)=>work.get(b.id).open.length-work.get(a.id).open.length);
 else list.sort((a,b)=>docDate(a).localeCompare(docDate(b)));
 const full=formations.filter(f=>work.get(f.id).state==='completed').length;
 const buttons=`<div class="toolbar v19-doc-tools"><div class="group"><button class="${state.docSort==='calendar'?'primary':'secondary'} tiny" onclick="setDocSort('calendar')">Calendrier</button><button class="${state.docSort==='worst'?'primary':'secondary'} tiny" onclick="setDocSort('worst')">Les plus incomplets</button><button class="${state.docSort==='name'?'primary':'secondary'} tiny" onclick="setDocSort('name')">A à Z</button></div><button class="secondary tiny" onclick="flash('Google Drive et Agenda non connectés dans la démo')">Revérifier (démo)</button></div>`;
 const totalCards=`<div class="v19-doc-summary"><div class="card"><small>Dossiers terminés</small><strong>${full}/${formations.length}</strong></div>${documentColumns.map(([key,label])=>{let n=formations.filter(f=>docStatsFor(f).matrix.find(x=>x.key===key)?.status==='ok').length;return `<div class="card"><small>${esc(label)}</small><strong>${n}/${formations.length}</strong></div>`}).join('')}</div>`;
 const empty='<div class="empty">Aucun dossier pour ce filtre.</div>';
 return `${intro('Livrables <em>& bilans.</em>','Suivez les obligations documentaires et retrouvez l’historique des dossiers.')}
 ${filtersBar('Rechercher un client ou une formation…',opts)}${buttons}
 ${list.length?`<div class="v19-doc-desktop"><div class="table-wrap"><table class="tbl v19-matrix"><thead><tr><th>Client</th>${documentColumns.map(x=>`<th>${esc(x[1])}</th>`).join('')}<th>Statut du dossier</th></tr></thead><tbody>${list.map(f=>docGridRow(f,work.get(f.id))).join('')}</tbody></table></div></div>
 <div class="v19-doc-mobile"><div class="v19-mobile-docs">${list.map(f=>docMobileCard(f,work.get(f.id))).join('')}</div></div>`:empty}
 <div class="v19-doc-legend"><span>${matrixStatus({status:'na',label:'Non applicable'})} Non applicable</span><span>${matrixStatus({status:'ok',label:'Conforme'})} Présent conforme</span><span>${matrixStatus({status:'part',label:'Non conforme'})} Format non conforme</span><span>${matrixStatus({status:'miss',label:'Manquant'})} À fournir</span><span>${matrixStatus({status:'refused',label:'Refusé'})} Refusé</span></div>
 <p class="footnote">Une coche atteste la conformité de présence/format dans cette démo, pas la validation métier du contenu. Les fichiers n'ont pas été vérifiés sur Google Drive.</p>
 ${totalCards}
 ${amoTrainerFeedback()}
 <div class="card" style="margin-top:18px">${cardTitle('Suivi des relances','Rappel PWA puis WhatsApp 48 h après : démonstration uniquement')}${db.reminders.map(r=>`<div class="line-item"><div class="grow"><strong>${esc(db.deliverables.find(d=>d.id===r.deliverableId)?.title||'Livrable')}</strong><div class="item-sub">${esc(r.channel)} · ${esc(r.status)}${r.followUp?' · WhatsApp : '+esc(r.followUp):''} · ${esc(r.at)}</div></div></div>`).join('')||'<div class="empty">Aucune relance.</div>'}<button class="secondary tiny" onclick="simulateDueReminders()">Vérifier les rappels</button> <button class="secondary tiny" onclick="testReminderAfter48h()">Tester 48 h (démo)</button></div>`;
}
function openFolder(id){state.selectedDocGroup=id;openModal('folder',id)}
function simulatePwaReminder(id){if(state.role!=='amo')return;let d=db.deliverables.find(x=>x.id===id);if(!d||d.status!=='À fournir'||d.versions?.length>0)return flash('Livrable déjà déposé ou non éligible');if(d.owner!=='formateur')return flash('Relance formateur non applicable');if(db.reminders.some(r=>r.deliverableId===id&&r.channel==='PWA'))return flash('Premier rappel déjà envoyé dans la démo');db.reminders.push({id:'R'+Date.now(),deliverableId:id,channel:'PWA',status:'Simulée — non envoyée',followUp:'En attente',at:new Date().toISOString()});log('Rappel PWA simulé',id);closeModal();flash('Notification PWA simulée · aucun push réel')}
function simulateDueReminders(silent=false){
  const count=recordReminderResolution();
  if(!silent){
    render();
    flash(count?count+' seconde(s) relance(s) WhatsApp simulée(s)':'Aucune seconde relance éligible après 48 h');
  }
  return count;
}
function testReminderAfter48h(){
  if(state.role!=='amo')return;
  const reminder=db.reminders.find(r=>r.channel==='PWA'&&!['Annulée','Terminée'].includes(r.followUp)&&!db.reminders.some(other=>other.deliverableId===r.deliverableId&&other.channel==='WhatsApp'));
  if(!reminder)return flash('Aucune relance en attente du délai de 48 h.');
  reminder.at=new Date(Date.now()-49*3600000).toISOString();
  save();
  simulateDueReminders();
}
function docFolder(id,person=false){
 const f=formations.find(x=>x.id===id);if(!f)return '<div class="empty">Dossier introuvable.</div>';
 const st=docStatsFor(f,person);
 const top=`<div class="folder-header"><strong>${esc(clientOf(f).name)} · ${esc(f.title)}<small class="item-sub"> · ${formationDates(f.id)}</small></strong><span>${st.percentage}% conformes</span></div>${progress(st.percentage,'Dossier '+clientOf(f).name)}<div class="v19-inline-counts"><span>${st.missing} à fournir ou corriger</span><span>${st.toCheck} à vérifier</span><span>${st.verified} validé(s)</span></div>`;
 const sessions=db.sessions.filter(s=>s.formationId===id&&s.status!=='Annulée'&&(!person||trainerSessionAccess(s.id))).sort((a,b)=>a.date.localeCompare(b.date));
 return top+sessions.map(s=>`<section class="mission-documents">${cardTitle('Session du '+fmtDate(s.date))}${documentRequiredSlots(s,person?state.trainerId:null).map(d=>{
   if(person)return trainerSessionDocumentRow(d);
   const item={d,key:docCategory(d),label:d.title,status:docConformity(d)},latest=d.versions.at(-1);
   const create=`prepareMissingDoc('${f.id}','${item.key}',${s.id},${d.trainerId??'null'})`;
   return `<div class="doc-row"><span>${matrixStatus(item)}</span><div class="grow">${deliverableTitle(d)}<div class="item-sub">${esc(d.status)} · ${d.trainerId?esc(trainerById(d.trainerId)?.name)+' · ':''}${d.versions.length} version(s) · Échéance ${fmtDate(d.dueDate)}</div>${latest?`<div class="item-sub">Dernière version : ${esc(latest.filename)}</div>`:''}</div><div class="action-wrap">${d.id?`<button class="secondary tiny" onclick="openModal('upload-internal','${d.id}')">Déposer</button>${d.versions.length?`<button class="secondary tiny" onclick="openModal('review','${d.id}')">Vérifier</button>`:''}${d.owner==='formateur'&&d.status==='À fournir'?`<button class="secondary tiny" onclick="simulatePwaReminder('${d.id}')">Rappel PWA</button>`:''}`:`<button class="secondary tiny" onclick="${create}">Créer et déposer</button>`}</div></div>`;
 }).join('')}</section>`).join('')+(person?'':amoTrainerFeedback(id))+'<p class="footnote">Les fichiers déposés sont conservés dans ce navigateur.</p>';
}
function prepareMissingDoc(id,key,sessionId,trainerId=null){
 if(state.role!=='amo')return flash('Accès réservé à l’équipe interne');
 const f=formations.find(x=>x.id===id),s=sessionId?sessionById(sessionId):db.sessions.filter(s=>s.formationId===id&&s.status!=='Annulée').sort((a,b)=>a.date.localeCompare(b.date))[0];
 if(!f||!s||s.formationId!==id||s.status==='Annulée')return flash('Session indisponible');
 const slots=documentRequiredSlots(s).filter(d=>docCategory(d)===key&&(trainerId===null||d.trainerId===trainerId));
 if(slots.length>1&&trainerId===null)return openFolder(id);
 const slot=slots[0];if(!slot)return flash('Type inconnu');
 if(slot.id)return openModal('upload-internal',slot.id);
 const did='D'+(Math.max(0,...db.deliverables.map(d=>Number(String(d.id).slice(1))||0))+1);
 db.deliverables.push({...slot,id:did});
 log('Livrable manquant créé en démo',did+' · '+key);openModal('upload-internal',did);
}
function reportingPage(){let report=monthlyReport(),month=state.monthlyMonth,within=s=>s.date?.startsWith(month),ss=db.sessions.filter(within),aa=db.assignments.filter(a=>ss.some(s=>s.id===a.sessionId)&&['Confirmée','Réalisée'].includes(a.status)),d=db.deliverables.filter(x=>ss.some(s=>s.id===x.sessionId)),delivered=d.filter(x=>x.versions.length>0),onTime=delivered.filter(x=>x.versions.at(-1)?.at&&x.versions.at(-1).at.slice(0,10)<=x.dueDate).length;let perTrainer=trainers.map(t=>{let assignments=aa.filter(a=>a.trainerId===t.id),rate=reliabilityScore(t);return {t,assignments,rate}}).filter(x=>x.assignments.length>0);return `${intro('Monthly <em>AMO.</em>','Reporting mensuel des formations, du staffing, du NPS, des cartons et de la ponctualité documentaire.')}<div class="toolbar"><div class="group"><label for="report-month">Période</label><input id="report-month" class="field" type="month" value="${esc(month)}" onchange="state.monthlyMonth=this.value;render()"><button class="primary tiny" onclick="exportMonthlyChart()">Télécharger le rapport animé</button><button class="secondary tiny" onclick="exportMonthlyTable()">Télécharger le tableau</button><button class="secondary tiny" onclick="exportMonthly()">Exporter le CSV</button><button class="secondary tiny" onclick="dashboardGo('documents','completed')">Historique des livrables</button></div><span class="badge purple">Données fictives · pondérations non validées</span></div><div class="cards">${metric('Sessions',ss.length,'Dans la période')}${metric('Affectations',aa.length,'Confirmées / réalisées')}${metric('Formateurs mobilisés',perTrainer.length,'Profils distincts')}${metric('Livrables déposés',delivered.length+'/'+d.length,'Sur la période')}${metric('Bonus du mois',report.bonuses.length,report.bonusPoints+' points attribués')}</div>${monthlyBonusPanel(report)}${preparationPanel(report.preparation)}<div class="two-col"><div class="card">${cardTitle('Activité des formateurs','Missions et clients couverts sur la période')}<div class="table-wrap"><table class="tbl monthly-report-table"><thead><tr><th>Formateur</th><th>Missions</th><th>Clients</th><th>NPS indicatif</th></tr></thead><tbody>${perTrainer.map(x=>`<tr><td>${trainerName(x.t)}</td><td>${x.assignments.length}</td><td>${[...new Set(x.assignments.map(a=>clientOf(formOf(sessionById(a.sessionId))).name))].map(esc).join(', ')}</td><td>${(()=>{const n=report.trainersByMission.find(t=>t.id===x.t.id)?.nps;return Number.isFinite(n)?reportNumber(n)+' /10':'—'})()}</td></tr>`).join('')||'<tr><td colspan="4">Aucune affectation dans la période</td></tr>'}</tbody></table></div></div><div class="card">${cardTitle('Ponctualité et fiabilité','Échantillon fictif, ne sert pas à évaluer des personnes réelles')}<div class="line-item"><div class="grow">Livrables déposés avant échéance (données disponibles)</div><strong>${delivered.length?Math.round(onTime/delivered.length*100)+'%':'Non mesurable'}</strong></div><div class="line-item"><div class="grow">Pool Numéro 10 (référentiel fictif)</div><strong>${trainers.filter(t=>t.rating.includes('Numéro 10')).length}</strong></div><div class="line-item"><div class="grow">Cartons rouges</div><strong>${trainers.filter(t=>trainerProfileField(t.id).redCard).length}</strong></div><p class="footnote">Le score de fiabilité avec bonus/malus est une grille proposée, non validée ni appliquée. Les évaluations par mission et causes des retards restent nécessaires pour des résultats fiables.</p></div></div><div class="card" style="margin-top:18px">${cardTitle('Grille proposée de fiabilité','À valider métier avant tout score calculé ou décision')}<div class="table-wrap"><table class="tbl monthly-report-table"><thead><tr><th>Critère</th><th>Poids proposé</th><th>Base de calcul attendue</th></tr></thead><tbody><tr><td>Ponctualité des livrables</td><td>30 %</td><td>Versions déposées avant échéance et responsabilités identifiées</td></tr><tr><td>NPS et satisfaction</td><td>40 %</td><td>Évaluations contextualisées par session</td></tr><tr><td>Retours de mission</td><td>10 %</td><td>Débriefs et incidents vérifiés</td></tr><tr><td>Incidents vérifiés</td><td>20 %</td><td>Justifications, sources et possibilité de rectification</td></tr></tbody></table></div><p class="footnote">Aucun bonus ou malus réel calculé ou appliqué. Les critères peuvent être modifiés après concertation.</p></div>`}
function toggleTrainerHomeAgenda(){
  state.trainerHomeAgendaOpen=!state.trainerHomeAgendaOpen;
  render();
  $('trainer-home-agenda-toggle')?.focus({preventScroll:true});
}

function trainerHomeAgenda(){
  return `<section id="trainer-home-agenda" class="trainer-home-agenda" aria-label="Mon agenda" ${state.trainerHomeAgendaOpen?'':'hidden'}>${state.trainerHomeAgendaOpen?calendarUI(true):''}</section>`;
}

function trainerHome(){
  const t=trainerById(state.trainerId);
  const today=parisToday();
  const proposals=db.proposals.filter(p=>p.trainerId===t.id&&p.status==='Envoyée');
  const missions=trainerMissionsInCalendar(t.id).filter(s=>s.date>=today).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
  const next=missions[0];
  const docs=trainerDocuments().filter(trainerDocPending);
  const finished=completedTrainerMissionCount(t.id);
  return `<section class="amo-hero trainer-hero"><div><div class="eyebrow">${fmtDate(today,{weekday:'long',day:'numeric',month:'long'})}</div><h1 class="headline">Bonjour <em>${esc(t.name.split(' ')[0])}</em></h1><p>${proposals.length} proposition(s) à examiner · ${docs.length} livrable(s) à traiter</p></div>
    <div class="amo-next"><small>PROCHAINE MISSION</small>${next?`<strong>${esc(next.title)}</strong><span>${fmtDate(next.date)} · ${next.start}</span><button class="secondary tiny" onclick="openModal('mission-info',${next.id})">Voir la mission</button>`:'<strong>Aucune mission à venir</strong>'}</div></section>
    <div class="home-shortcuts"><button id="trainer-home-agenda-toggle" class="secondary tiny" aria-expanded="${Boolean(state.trainerHomeAgendaOpen)}" aria-controls="trainer-home-agenda" onclick="toggleTrainerHomeAgenda()">${mobileIcon('calendar',17)} Mon agenda</button><button class="secondary tiny" onclick="go('trainer-docs')">${mobileIcon('docs',17)} Mes livrables</button></div>
    ${trainerHomeAgenda()}
    <div class="overview-metrics">${metric('Propositions',proposals.length,'À examiner','trainer-missions','proposals')}${metric('Livrables',docs.length,'À traiter','trainer-docs','open')}${metric('Missions réalisées',finished,'Terminées','trainer-missions','finished')}${metric('NPS moyen',trainerNps(t.id),'Évaluations disponibles')}</div>
    <div class="overview-grid"><section class="card">${cardTitle('À traiter en priorité')}
      ${proposals.map(p=>`<div class="priority-row"><div><strong>${esc(clientOf(formOf(sessionById(p.sessionId))).name)}</strong><div class="item-sub">Proposition de mission</div></div><button class="primary tiny" onclick="dashboardGo('trainer-missions','proposals')">Répondre</button></div>`).join('')}
      ${docs.slice(0,4).map(d=>`<div class="priority-row"><div><strong>${esc(d.title)}</strong><div class="item-sub">${esc(d.status)} · ${fmtDate(d.dueDate)}</div></div><button class="secondary tiny" onclick="${trainerDocumentAction(d)}">Ouvrir</button></div>`).join('')}
      ${!proposals.length&&!docs.length?'<p class="empty">Aucune action en attente.</p>':''}</section>
    <section class="card">${cardTitle('Prochaines missions')}
      ${missions.map(s=>`<button class="line-item clickable-row" onclick="openModal('mission-info',${s.id})"><span class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></span><span class="grow"><strong>${esc(s.title)}</strong><span class="item-sub">${esc(formOf(s).title)} · ${s.start}–${s.end}</span></span>${badge(s.status)}<span class="row-chevron" aria-hidden="true">›</span></button>`).join('')||'<p class="empty">Aucune mission à venir.</p>'}
    </section></div>`;
}
function trainerMissions(){let tid=state.trainerId,props=db.proposals.filter(p=>p.trainerId===tid),aa=db.assignments.filter(a=>a.trainerId===tid&&['Confirmée','Réalisée','À revalider'].includes(a.status)),tab=state.missionTab;return `${intro('Mes <em>missions.</em>','Propositions, missions confirmées et préparation, sans affichage des informations internes.','ESPACE FORMATEUR')}${missionPicker(tab,props,aa)}${tab==='proposals'?`<div class="card">${cardTitle('Propositions reçues','Une proposition acceptée apparaît dans votre agenda')}${props.map(p=>{let s=sessionById(p.sessionId);return `<div class="line-item pd-mission-row"><div class="grow"><strong>${esc(clientOf(formOf(s)).name)} — ${esc(formOf(s).title)}</strong><div class="item-sub">${fmtDate(s.date)} · ${s.start}–${s.end} · ${esc(s.city)} · ${esc(p.conditions)}</div></div>${badge(p.status)}${p.status==='Envoyée'&&proposalPastDue(p)?'<span class="item-sub">Délai de réponse dépassé</span>':p.status==='Envoyée'?`<div class="action-wrap"><button class="primary tiny" onclick="respondProposal('${p.id}','Acceptée')">Accepter</button><button class="secondary tiny" onclick="respondProposal('${p.id}','Refusée')">Refuser</button></div>`:''}${p.status==='Acceptée'?`<span class="item-sub">Dans votre agenda · confirmation AMO en attente</span>${missionDocumentSummary(s)}<button class="ghost" onclick="openModal('mission-info',${s.id})">Informations client</button><button class="ghost" onclick="openTrainerFolder(${s.id})">Ouvrir le dossier</button>`:''}</div>`}).join('')||'<div class="empty">Aucune proposition.</div>'}</div>`:`<div class="card">${cardTitle(tab==='upcoming'?'Missions confirmées':tab==='prepare'?'Préparation de mes missions':'Missions terminées')}${aa.filter(a=>missionMatchesTab(a,tab)).map(a=>{let s=sessionById(a.sessionId);return `<div class="line-item pd-mission-row"><div class="datebox"><strong>${s.date.slice(8)}</strong><small>${fmtDate(s.date,{month:'short'})}</small></div><div class="grow"><strong>${esc(clientOf(formOf(s)).name)}</strong><div class="item-sub">${esc(formOf(s).title)} · ${esc(s.city)} · ${s.start}–${s.end}</div></div>${badge(a.status)}${missionDocumentSummary(s)}<button class="ghost" onclick="openModal('mission-info',${s.id})">Informations client</button><button class="ghost" onclick="openTrainerFolder(${s.id})">Ouvrir le dossier</button></div>`}).join('')||'<div class="empty">Aucune mission dans cette catégorie.</div>'}</div>`}`}
function trainerCalendar(){
  const slots=db.availability.filter(a=>a.trainerId===state.trainerId).sort((a,b)=>b.date.localeCompare(a.date)||(a.start||'').localeCompare(b.start||''));
  return `<h1 class="headline">Mon agenda</h1>
    <section class="card calendar-connection" aria-label="Connexion Google Agenda">
      <span class="calendar-connection-icon">${mobileIcon('calendar',22)}</span>
      <div class="grow"><strong>Google Agenda</strong><div class="item-sub">Non connecté</div></div>
      <button class="secondary tiny" onclick="openModal('google-calendar')">Connexion</button>
    </section>${calendarUI(true)}
    <section class="card agenda-slots">${cardTitle('Créneaux déclarés')}
      ${(state.slotsExpanded?slots:slots.slice(0,4)).map(a=>`<button class="line-item clickable-row" onclick="openCalendarEvent('${a.date}','${a.id}',true)"><span class="grow"><strong>${fmtDate(a.date)}</strong><span class="item-sub">${a.start?`${esc(a.start)}–${esc(a.end)}`:'Journée entière'}${a.zone?' · '+esc(a.zone):''}</span></span>${badge(a.status)}<span class="row-chevron" aria-hidden="true">›</span></button>`).join('')||'<p class="empty">Aucun créneau déclaré.</p>'}
      ${slots.length>4?`<button class="secondary tiny" aria-expanded="${state.slotsExpanded}" onclick="changeTab('slotsExpanded',${!state.slotsExpanded})">${state.slotsExpanded?'Voir moins':`Voir plus (${slots.length-4})`}</button>`:''}
    </section>`;
}
function trainerProfile(){
  const t=trainerById(state.trainerId);
  const p=db.profiles?.[t.id]||{};
  const field=(label,name,value,type='text',required=false)=>`<label>${label}<input class="field" name="${name}" type="${type}" autocomplete="${({name:'name',city:'address-level2',email:'email',phone:'tel',linkedin:'url'})[name]||'off'}" value="${esc(value)}" ${required?'required':''}></label>`;
  const detail=(label,value)=>`<div class="info"><small>${label}</small><strong>${esc(value||'—')}</strong></div>`;
  return `<h1 class="headline">${state.profileEdit?'Modifier mon profil':'Mon profil'}</h1><div class="card profile-intro profile-edit-hero ops-profile-header">${trainerAvatar(t,64)}<div><strong>${trainerName(t)}</strong><div class="item-sub">${esc(t.city)}</div></div>
    ${state.profileEdit?'':`<button class="primary tiny" onclick="changeTab('profileEdit',true)">Modifier mon profil</button>`}</div>
    ${state.profileEdit?`<form class="profile-grid profile-editor ops-trainer-profile" onsubmit="event.preventDefault();saveTrainerProfile(this)">
      <section class="card">${cardTitle('Identité et coordonnées','Les informations utilisées pour vos missions.')}<div class="form-grid">
      ${field('Nom complet','name',t.name,'text',true)}${field('Ville','city',t.city,'text',true)}${field('Adresse e-mail','email',t.email,'email',true)}${field('Téléphone','phone',p.phone,'tel')}</div><div class="profile-picture-editor"><div class="profile-picture-preview" aria-hidden="true">${trainerAvatar(t,54)}</div><div><strong>Photo de profil</strong><p class="item-sub">Choisissez une image JPG, PNG ou WebP sur votre appareil.</p></div></div>
      <div class="profile-photo-upload"><label for="profile-photo-file">Importer une photo</label><input id="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp" onchange="selectProfilePhoto(this.files[0])"><small id="profile-photo-status" role="status"></small></div></section>
      <section class="card">${cardTitle('Profil professionnel','Présentez vos compétences et votre expérience.')}<div class="form-grid">
      ${field('Expertises déclarées (séparées par des virgules)','skills',t.skills.join(', '))}${field('LinkedIn','linkedin',p.linkedin,'url')}${field('Formations','education',p.education)}${field('Projets','projects',p.projects)}${field('Préférences de déplacement','mobility',p.mobility)}
      <label class="profile-wide">Présentation<textarea class="field" name="bio" rows="4">${esc(p.bio)}</textarea></label></div></section>
      <div class="profile-actions"><button type="button" class="secondary" onclick="changeTab('profileEdit',false)">Annuler</button><button class="primary">Enregistrer</button></div>
    </form>`:`<div class="profile-grid ops-trainer-profile"><section class="card">${cardTitle('Coordonnées')}<div class="info-grid"><div class="info"><small>E-mail</small>${safeContact(t.email,'email')}</div><div class="info"><small>Téléphone</small>${safeContact(p.phone,'phone')}</div>${detail('Ville',t.city)}<div class="info"><small>LinkedIn</small>${linkSafe(p.linkedin,'Ouvrir le profil')}</div></div></section>
      <section class="card">${cardTitle('Expérience et expertises')}<div class="profile-columns">${[...professionalFacts(t,trainerProfileField(t.id)),['Présentation',p.bio]].map(([label,value])=>professionalFactCard(label,value)).join('')}</div></section>
      <section class="card">${cardTitle('Mes indicateurs')}${detail('Ponctualité documentaire',personalPunctuality(t.id))}${detail('Gains estimés · journées réalisées',gainsEstimate(t)===null?'Non renseignés':money(gainsEstimate(t)))}${communicableMissionRatings(t.id)}</section>
      <section class="card ops-demo-role">${cardTitle('Profil de démonstration')}<label for="ops-return-amo">Changer d’espace</label>
      <select class="field" id="ops-return-amo" onchange="setRole(this.value)"><option value="trainer-${t.id}">Espace Formateur</option><option value="amo">Espace AMO</option></select></section></div>`}`;
}

function missionAuditDisplay(s){let d=db.deliverables.find(d=>d.sessionId===s.id&&docCategory(d)==='AUDIT'&&(state.role==='amo'||trainerCanReadDocument(d)));let ready=!!d?.versions?.length;return `<div class="info"><small>Audit client</small><strong>${ready?'Reçu — démo':'En attente'}</strong><p class="item-sub">${ready?'Audit référencé dans le dossier : accès réel au document après connexion Drive.':'L’audit n’a pas encore été reçu pour cette mission.'}</p></div>`;}
function missionPublicFeedback(s){let a=db.assignments.find(a=>a.sessionId===s.id&&a.trainerId===state.trainerId),r=a&&missionRatings[a.id];if(!r||!r.public)return '<div class="info"><small>Retour client</small><strong>Pas encore communiqué</strong></div>';return `<div class="info"><small>Évaluations communicables — données fictives</small><strong>NPS ${esc(r.nps??'—')}/10 · Note Certif ${esc(r.certif??'—')}/10 · Participants ${esc(r.participants??'—')}/10</strong><p class="item-sub">Mission ${esc(r.period)} · Ponctualité documentaire : à mesurer.</p></div>`;}

function modalView(){let m=state.modal,out='';if(state.role==='amo'&&['reschedule','edit-session'].includes(m.kind)){let s=sessionById(m.id),assigned=activeAssignments(s.id);out=modalBox('Modifier une session','Date, heures, lieu, modalité et affectations : toute modification substantielle exige une revalidation.',`<div class="form-grid"><label>Date<input class="field" id="new-date" type="date" value="${s.date}"></label><label>Début<input class="field" id="new-start" type="time" value="${s.start}"></label><label>Fin<input class="field" id="new-end" type="time" value="${s.end}"></label><label>Ville / lieu<input class="field" id="new-city" value="${esc(s.city)}"></label><label>Adresse (facultatif)<input class="field" id="new-address" value="${esc(s.address||'')}"></label><label>Modalité<select class="field" id="new-modality">${['Présentiel','Distanciel','Hybride'].map(v=>`<option ${s.modality===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Formateur principal<select class="field" id="new-trainer"><option value="">Ne pas modifier</option>${trainers.map(t=>`<option value="${t.id}" ${assigned.length&&assigned[0].trainerId===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label></div><div class="notif">${assigned.length} affectation(s) existante(s). Après modification, leurs statuts seront « À revalider » si nécessaire. L'AMO doit contrôler la capacité et les conflits.</div><div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="primary" onclick="saveSessionEdit(${s.id})">Enregistrer les modifications (démo)</button></div>`)}
else if(m.kind==='prepare-proposal'&&state.role==='amo'){out=proposalModal()}
else if(m.kind==='whatsapp-draft'&&state.role==='amo'){out=whatsAppPanel(m.id)}
else if(m.kind==='client-presentation-message'){out=clientPresentationMessage()}
else if(m.kind==='amo-milestones'&&state.role==='amo'){out=amoMilestonesPanel()}
else if(m.kind==='agenda-conflicts'&&state.role==='amo'){out=agendaConflictPanel()}
else if(m.kind==='hub-search'){out=hubSearchPanel()}
else if(m.kind==='hub-settings'){out=hubSettingsPanel()}
else if(m.kind==='google-calendar'&&state.role==='formateur'){out=modalBox('Connexion Google Agenda','La connexion à un compte Google sera disponible quand la synchronisation aura été configurée.',`<div class="modal-actions"><button class="primary" onclick="closeModal()">Fermer</button></div>`)}
else if(m.kind==='trainer-feedback'){out=trainerFeedbackModal(m.id)}
else if(m.kind==='document-preview'){out=documentPreview(m.id)}
else if(m.kind==='amo-notifications'&&state.role==='amo'){out=operationsInboxPanel()}
else if(m.kind==='trainer-notifications'&&state.role==='formateur'){out=operationsInboxPanel()}
else if(m.kind==='trainer-staffing'&&state.role==='amo'){out=trainerStaffingPanel(m.id)}
else if(operationalDecisions.includes(m.kind)&&state.role==='amo'){out=staffDecisionPanel(m.kind,m.id)}
else if(m.kind==='agenda-formation'&&state.role==='amo'){out=agendaFormationDetails(m.id)}
else if(m.kind==='availability'||m.kind==='calendar-event'){out=calendarEventModal(m)}
else if(m.kind==='matching'){out=matchingDetailsModal(m.id)}
else if((m.kind==='folder'&&state.role==='amo')||(m.kind==='trainer-folder'&&state.role==='formateur')){out=modalBox('Dossier de livrables',m.kind==='folder'?'Gestion interne des documents et relances':'Documents attendus pour vos missions',docFolder(m.id,m.kind==='trainer-folder')+`<div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button></div>`)}
else if(m.kind==='mission-info'&&(state.role==='amo'||trainerSessionAccess(m.id))&&sessionById(m.id)){let s=sessionById(m.id),f=formOf(s),c=clientOf(f),d=clientDetails[c.id];out=modalBox('Informations client pour la mission','Uniquement les informations utiles au formateur, sans notes internes confidentielles.',`<div class="info-grid">${[['Client',c.name],['Formation',f.title],['Date',fmtDate(s.date)],['Durée',sessionDayCount(s)+' jour(s)'],['Horaires',s.start+'–'+s.end],['Participants',s.people??'À préciser'],['Lieu',s.address||s.city],['Contact',d.contact],['Consignes',d.notesTrainer]].map(([k,v])=>`<div class="info"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('')}</div><div class="v19-mission-extra">${missionAuditDisplay(s)}${missionPublicFeedback(s)}</div><div class="modal-actions"><a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(mapsUrl(s.address,s.city))}">Ouvrir l'itinéraire ↗</a><button class="secondary" onclick="closeModal()">Fermer</button></div><p class="footnote">L’adresse précise est à renseigner ; ici le lien indique une ville fictive.</p>`)}
else if(m.kind==='upload'||m.kind==='upload-internal'){out=uploadPanel(m.id,m.kind==='upload-internal')}
else if(m.kind==='review'&&state.role==='amo'&&db.deliverables.some(d=>d.id===m.id)){let d=db.deliverables.find(x=>x.id===m.id);out=modalBox('Vérifier un livrable','Choisissez une décision pour la version déposée.',`<div class="info"><small>Livrable</small><strong>${esc(d.title)}</strong></div><label class="form-label" for="review-comment">Motif du refus (facultatif)</label><textarea class="field" id="review-comment" placeholder="Ajouter un motif…"></textarea><div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="secondary" onclick="reviewDoc('${d.id}','Refusé')">Refuser</button><button class="primary" onclick="reviewDoc('${d.id}','Validé')">Valider (démo)</button></div>`)}
return `<div class="modal-back" role="presentation" onclick="if(event.target===this)closeModal()"><div class="modal ${isOperationalModal(m.kind)?'ops-modal':''}" role="dialog" aria-modal="true" aria-label="${({'trainer-notifications':'Centre de notifications','amo-notifications':'Centre de notifications','prepare-proposal':'Préparer une proposition','whatsapp-draft':'Brouillon WhatsApp','amo-milestones':'Jalons AMO','agenda-conflicts':'Gestion des conflits','agenda-formation':'Formation','calendar-event':'Événement agenda','document-preview':'Détail du document','google-calendar':'Connexion Google Agenda','hub-settings':'Réglages'})[m.kind]||esc(m.kind)}"><button class="modal-close" aria-label="Fermer" onclick="closeModal()">×</button>${out}</div></div>`}
function saveSessionEdit(id){if(state.role!=='amo')return;let s=sessionById(id),date=$('new-date')?.value,start=$('new-start')?.value,end=$('new-end')?.value,city=$('new-city')?.value.trim(),address=$('new-address')?.value.trim(),modality=$('new-modality')?.value,tid=Number($('new-trainer')?.value||0);if(!date||!start||!end||!city||end<=start)return flash('Date, horaires et lieu valides requis');let prev=JSON.stringify([s.date,s.start,s.end,s.city,s.address||'',s.modality]);let next=JSON.stringify([date,start,end,city,address,modality]);let changed=prev!==next;let current=activeAssignments(id);if(!changed&&(!tid||current.some(a=>a.trainerId===tid)))return flash('Aucune modification');const entry={date,start,end};const trainersToCheck=new Set([...current.map(a=>a.trainerId),...db.proposals.filter(p=>p.sessionId===s.id&&p.status==='Acceptée').map(p=>p.trainerId),...(tid?[tid]:[])]);if(date!==s.date||start!==s.start||end!==s.end){const conflict=calendarConflict(entry,null,{sessionId:s.id});if(conflict)return flash(conflict)}for(const trainerId of trainersToCheck){const conflict=calendarConflict(entry,trainerId,{sessionId:s.id,allowAvailable:true});if(conflict)return flash(conflict)}Object.assign(s,{date,start,end,city,address,modality});if(changed)syncDocumentDeadlines(s,true);if(changed)s.staffingRevision=(s.staffingRevision||0)+1;if(changed||tid){current.forEach(a=>a.status='À revalider');if(tid&&!db.assignments.some(a=>a.sessionId===id&&a.trainerId===tid&&a.status==='À revalider'))db.assignments.push({id:'A'+Date.now(),sessionId:id,trainerId:tid,status:'À revalider'});}log('Modification de session démo',id+' · contrôle de revalidation requis');closeModal();flash('Modification simulée ; affectations à revalider')}
function modalBox(title,desc,content){return `<h2>${title}</h2><p>${desc}</p>${content}`}
function rescheduleSession(id){if(state.role!=='amo')return;let el=$('new-date'),date=el?.value,s=sessionById(id);if(!date||!s)return flash('Date requise');if(s.date===date)return flash('La date est inchangée');let previous=s.date;s.date=date;syncDocumentDeadlines(s,true);db.assignments.filter(a=>a.sessionId===s.id&&a.status==='Confirmée').forEach(a=>a.status='À revalider');log('Report de session (démo)',`session ${id} : ${previous} → ${date}`);closeModal();flash('Session reportée ; affectations à revalider')}
async function simulateUpload(id,internal=false){
  const file=state.uploadFile||$('upload-file')?.files?.[0];
  if(!file)return flash('Sélectionnez un fichier.');
  const d=db.deliverables.find(x=>x.id===id);
  if(!d||(internal?state.role!=='amo':d.owner!=='formateur'||d.trainerId!==state.trainerId||!trainerCanReadDocument(d)))return flash('Action non autorisée.');
  const button=document.querySelector('.modal-actions .primary');
  if(button?.disabled)return;
  if(button)button.disabled=true;
  const fileKey=crypto.randomUUID();
  try{await documentStorage('readwrite',files=>files.put(file,fileKey))}
  catch(e){if(button)button.disabled=false;return flash('Le navigateur n’a pas pu enregistrer le fichier.')}
  d.versions.push({number:d.versions.length+1,filename:file.name,fileKey,uploader:internal?'amo':'formateur',status:'Déposé',at:new Date().toISOString()});
  d.status='Déposé';
  recordReminderResolution();
  log('Livrable déposé',id);
  state.uploadFile=null;openModal('document-preview',id);
  flash('Nouvelle version enregistrée.');
}
function reviewDoc(id,status){let d=db.deliverables.find(x=>x.id===id);if(state.role!=='amo'||!d||!d.versions.length)return flash('Aucune version à vérifier');let comment=$('review-comment')?.value.trim()||'';d.status=status;d.versions.at(-1).status=status;d.versions.at(-1).comment=status==='Refusé'?comment:'';recordReminderResolution();log('Vérification documentaire simulée',`${id} : ${status}`);closeModal();flash('Décision documentaire enregistrée (simulation)')}
function breadcrumbs(pageTitle){
  let items=[['Certif-IA',state.role==='formateur'?"go('trainer-home')":"go('home')"],[pageTitle]];
  if(['session-detail','formation-detail'].includes(state.page)){
    const session=state.page==='session-detail'?sessionById(state.selectedSession):null;
    const formation=session?formOf(session):formations.find(f=>f.id===state.selectedFormation);
    if(formation)items=[['Formations',"go('formations')"],[clientOf(formation).name,session?`openFormation('${formation.id}')`:null],...(session?[[`Session du ${fmtDate(session.date,{day:'numeric',month:'long'})}`]]:[])];
  }
  if(state.page==='trainer-folder'){
    const session=sessionById(state.selectedDocGroup);
    const formation=session?formOf(session):formations.find(f=>f.id===state.selectedDocGroup);
    items=[['Mes livrables',"go('trainer-docs')"],[formation?clientOf(formation).name:'Dossier']];
  }
  return `<nav class="bread breadcrumbs" aria-label="Fil d’Ariane">${items.map(([label,action])=>action?`<button onclick="${action}">${esc(label)}</button>`:`<span aria-current="page">${esc(label)}</span>`).join('<span class="crumb-divider" aria-hidden="true">/</span>')}</nav>`;
}

function trainerDocuments(){
  return db.sessions.filter(s=>s.status!=='Annulée'&&trainerSessionAccess(s.id)).flatMap(s=>documentRequiredSlots(s,state.trainerId)).filter(d=>d.owner==='formateur'&&d.trainerId===state.trainerId);
}
function trainerDocumentAction(d){return d.id?`openModal('document-preview','${d.id}')`:`createTrainerDocument(${d.sessionId},'${d.type}')`;}

function openTrainerFolder(id){
  state.selectedDocGroup=id;
  go('trainer-folder');
}

function trainerNpsValue(id){
  return ratingAverage(completedTrainerAssignments(id).map(a=>validRating(ratingForAssignment(a)?.nps,10)));
}

function personalNps(id){
 const scores=completedTrainerAssignments(id)
   .map(a=>missionRatings[a.id]).filter(r=>r?.public===true)
   .map(r=>r.nps).filter(value=>Number.isFinite(value)&&value>=0&&value<=10);
 return trainerNps(id,scores.length?scores.reduce((sum,value)=>sum+value,0)/scores.length:null);
}

function trainerNps(id,value=trainerNpsValue(id)){
  return Number.isFinite(value)?new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(value)+' / 10':'—';
}

function photoContent(t){
  const profile=db.profiles?.[t.id];
  const photo=profile?.uploadedPhoto||profile?.photo;
  return photo?`<img src="${esc(photo)}" alt="" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${esc(t.initials)}</span>`:esc(t.initials);
}

function saveTrainerProfile(form){
  if(state.role!=='formateur')return;
  if(state.profilePhotoPending)return flash('La photo est en cours de préparation.');
  const data=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,value.trim()]));
  const previous=db.profiles?.[state.trainerId];
  const uploaded=state.profilePhotoDraft||previous?.uploadedPhoto;
  if(uploaded)data.uploadedPhoto=uploaded;else if(previous?.photo)data.photo=previous.photo;
  if(!data.name||!data.city||!data.email)return flash('Renseignez le nom, la ville et l’adresse e-mail.');
  if(data.linkedin&&!/^https:\/\//i.test(data.linkedin))return flash('Utilisez une adresse HTTPS pour LinkedIn.');
  data.skills=data.skills.split(',').map(skill=>skill.trim()).filter(Boolean);
  db.profiles||={};
  const before=db.profiles[state.trainerId];
  db.profiles[state.trainerId]=data;
  try{localStorage.setItem(DEMO_KEY,JSON.stringify({version:1,data:db}))}
  catch(e){if(before)db.profiles[state.trainerId]=before;else delete db.profiles[state.trainerId];return flash('Le navigateur ne peut pas enregistrer cette photo.')}
  state.profilePhotoDraft=null;
  state.profileEdit=false;
  render();
  flash('Profil enregistré.');
}

function pickAgendaDay(day){
  state.calendarDate=day;
  render();
}

function trainerMissionsInCalendar(trainerId){
  const result=new Map();
  const add=entry=>{
    const s=sessionById(entry.sessionId);
    if(s&&s.status!=='Annulée')result.set(s.id,{...s,title:clientOf(formOf(s)).name,status:entry.status==='Acceptée'?'Acceptée · à confirmer':entry.status,kind:'session'});
  };
  db.proposals.filter(p=>p.trainerId===trainerId&&p.status==='Acceptée').forEach(add);
  db.assignments.filter(a=>a.trainerId===trainerId&&['Confirmée','Réalisée','À revalider'].includes(a.status)).forEach(add);
  return [...result.values()];
}

function agendaEntriesOverlap(a,b){
  return a.date===b.date&&(a.start||'00:00')<(b.end||'24:00')&&(b.start||'00:00')<(a.end||'24:00');
}

function calendarConflict(entry,trainerId,options={}){
  const entries=(db.calendarEvents||[]).filter(e=>e.trainerId===trainerId&&e.id!==entry.id)
    .map(e=>options.maskPrivate&&trainerId!==null?{...e,title:'Créneau indisponible'}:e);
  if(trainerId===null)entries.push(...db.sessions.filter(s=>s.status!=='Annulée'&&s.id!==options.sessionId).map(s=>({...s,title:clientOf(formOf(s)).name})));
  if(trainerId!==null){
    entries.push(...trainerMissionsInCalendar(trainerId).filter(e=>e.id!==options.sessionId));
    entries.push(...db.availability.filter(a=>a.trainerId===trainerId&&a.id!==entry.id&&(!options.allowAvailable||a.status!=='Disponible')));
  }
  const conflict=entries.find(e=>agendaEntriesOverlap(entry,e));
  if(!conflict)return '';
  const time=conflict.start&&conflict.end?`${conflict.start}–${conflict.end}`:'journée entière';
  return `Conflit le ${fmtDate(entry.date)} avec « ${conflict.title||conflict.status} » (${time}). Choisissez un autre créneau.`;
}

function openCalendarEvent(date,id,slot=false,edit=false){
  if(slot&&state.role!=='formateur')return;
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

function parisToday(date=new Date()){return window.HubDomain.parisToday(date);}

function latestTrainerReview(trainerId,kind){
  const matches=review=>review.trainerId===trainerId&&review.kind===kind;
 if(kind!=='carton')return db.internalReviews.findLast(matches);
 const active=review=>matches(review)&&isActiveCarton(review);
 return db.internalReviews.findLast(review=>active(review)&&review.level==='rouge')||db.internalReviews.findLast(active);
}

function trainerCardLevel(t){
  return latestTrainerReview(t?.id,'carton')?.level;
}

function trainerReviewButtons(t){
  if(state.role!=='amo')return '';
  const carton=trainerCardLevel(t);
  const bonusCount=db.internalReviews.filter(review=>review.trainerId===t.id&&review.kind==='bonus').length;
  if(!carton&&!bonusCount)return '';
  const button=(kind,label,icon)=>`<button type="button" class="secondary tiny trainer-review-button ${kind}" aria-label="${label} : voir le justificatif" title="${label} : voir le justificatif" onclick="openTrainerReview(${t.id},'${kind}')">${icon}</button>`;
  return `<span class="trainer-review-buttons">${['jaune','rouge'].includes(carton)?button('carton','Carton '+carton,`<span class="trainer-warning ${carton}" aria-hidden="true"></span>`):''}${bonusCount?button('bonus','Bonus',mobileIcon('bonus',16)+`<span aria-hidden="true">${bonusCount}</span>`):''}</span>`;
}

function openTrainerReview(trainerId,kind){
  if(state.role!=='amo')return;
  const record=latestTrainerReview(trainerId,kind);
  if(!record)return;
  state.trainerDetailTab='internal';
  if(state.page==='trainer-detail'&&state.selectedTrainer===trainerId)render();
  else openTrainer(trainerId);
  const reason=$('review-reason-'+record.id);
  reason?.focus({preventScroll:true});
  reason?.scrollIntoView({block:'center'});
}

function trainerOptionLabel(t){const level=state.role==='amo'?trainerCardLevel(t):null;return t.name+(level?' · Carton '+level:'')}

function trainerCardClass(t){
  if(state.role!=='amo')return '';
  const level=trainerCardLevel(t);
  return ['jaune','rouge'].includes(level)?`warning-${level}${state.freshCard===t.id?' warning-new':''}`:'';
}

function trainerName(t){
  const level=state.role==='amo'?trainerCardLevel(t):null;
  return esc(t?.name||'')+(['jaune','rouge'].includes(level)?` <span class="trainer-warning ${level}" role="img" aria-label="Carton ${level}" title="Carton ${level}"></span>`:'');
}

function activeProposal(sessionId,trainerId){
  return db.proposals.some(p=>p.sessionId===sessionId&&p.trainerId===trainerId&&!['Refusée','Expirée','Retirée'].includes(p.status));
}

function staffingAvailable(t,s){
  if(!t||!s||['Réalisée','Annulée'].includes(s.status)||t.rating.includes('À ne pas staffer'))return false;
  const slots=db.availability.filter(a=>a.trainerId===t.id&&a.date===s.date&&a.status==='Disponible')
    .sort((a,b)=>(a.start||'00:00').localeCompare(b.start||'00:00'));
  let covered=s.start;
  for(const slot of slots){
    if((slot.start||'00:00')>covered)break;
    if((slot.end||'24:00')>covered)covered=slot.end||'24:00';
  }
  return covered>=s.end&&!calendarConflict(s,t.id,{sessionId:s.id,allowAvailable:true});
}

function prepareProposal(id){
  const s=sessionById(state.selectedSession);
  if(state.role!=='amo')return;
  const block=staffingBlock(s,trainerById(id));
  if(block)return flash(block);
  if(activeProposal(s.id,id))return flash('Une proposition active existe déjà.');
  state.candidate=id;
  openModal('prepare-proposal');
}

function proposalModal(){
  const s=sessionById(state.selectedSession),t=trainerById(state.candidate);
  if(!s||!t)return '';
  return modalBox('Préparer une proposition',esc(clientOf(formOf(s)).name)+' · '+fmtDate(s.date)+' · '+esc(s.start+'–'+s.end),`
    <div class="info"><small>Formateur disponible</small><strong>${trainerName(t)}</strong></div>
    <div class="proposal-fields"><label for="proposal-amount">Montant journalier (€)<input class="field" type="number" id="proposal-amount" min="0.01" step="0.01" inputmode="decimal" value="${t.rate}"></label>
    <fieldset><legend>Modalités possibles</legend><div class="choice-pills">${['Présentiel','Visio'].map((mode,i)=>`<div class="proposal-choice"><input id="proposal-mode-${i}" type="checkbox" name="proposal-mode" value="${mode}" ${s.modality==='Hybride'||(s.modality==='Distanciel'?'Visio':'Présentiel')===mode?'checked':''}><label for="proposal-mode-${i}">${mode}</label></div>`).join('')}</div></fieldset></div>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button class="primary" onclick="createProposal()">Créer le brouillon</button></div>`);
}

function formationDates(id){
  const dates=[...new Set(db.sessions.filter(s=>s.formationId===id).map(s=>s.date))].sort();
  return dates.length?dates.map(date=>fmtDate(date)).join(' · '):'Date à préciser';
}

function sessionMilestones(s){
  return milestones.map(([label,name],i)=>({key:s.id+'-'+s.date+'-'+i,label,name,date:shiftDate(i>=6?sessionEndDate(s):s.date,[-28,-14,-7,-3,-1,0,1,7][i]),session:s}));
}

function preparationCycle(sessions){
  const today=parisToday();
  const allSteps=amoMilestones();
  return sessions.map(s=>{
    const steps=allSteps.filter(step=>step.session.id===s.id);
    return `<details class="preparation-cycle" ${s===sessions.find(item=>item.date>=today)||sessions.length===1?'open':''}>
      <summary>Session du ${fmtDate(s.date)}</summary><div class="milestone-grid">
      ${steps.map(step=>`<div class="milestone ${step.status==='Validé'?'is-past':step.status==='À traiter'?'is-current':''}"><span class="milestone-date">${step.label} · ${fmtDate(step.date,{day:'numeric',month:'short'})}</span><strong>${step.name}</strong><small>${step.status} · ${esc(step.criterion)}</small></div>`).join('')}</div></details>`;
  }).join('');
}

function amoMilestones(){
  const today=parisToday();
  return db.sessions.filter(s=>s.status!=='Annulée').flatMap(s=>sessionMilestones(s).map((step,i)=>{
    const documents=documentRequiredSlots(s);
    const validated=key=>{const list=documents.filter(d=>docCategory(d)===key&&d.status!=='Non applicable');return list.length>0&&list.every(d=>d.status==='Validé'&&docConformity(d)==='ok');};
    const staffingComplete=openCount(s)===0;
    const checks=[
      [validated('AUDIT'),'Audit validé'],
      [validated('CADRAGE'),'Cadrage validé'],
      [validated('PROGRAMME'),'Programme validé'],
      [staffingComplete&&validated('PROGRAMME'),'Staffing complet et programme validé'],
      [staffingComplete&&validated('SUPPORT'),'Staffing complet et support validé'],
      [false,'Confirmer l’envoi du questionnaire'],
      [false,'Confirmer le débrief'],
      [validated('BILANS'),'Bilan validé']
    ];
    const [automatic,criterion]=checks[i];
    const manual=i===5||i===6;
    const status=(automatic||(manual&&db.manualMilestones?.[step.key]))?'Validé':step.date<=today?'À traiter':'À venir';
    return {...step,status,criterion,manual};
  })).sort((a,b)=>a.date.localeCompare(b.date));
}

function amoMilestonesPanel(){
  const steps=amoMilestones();
  return modalBox('Jalons AMO','Suivi par session et par critère de validation.', ['À traiter','À venir','Validé'].map(status=>{
    const rows=steps.filter(s=>s.status===status);
    return `<details class="milestone-panel-group" ${status==='À traiter'?'open':''}><summary>${status} · ${rows.length}</summary>
      ${rows.map(step=>`<div class="line-item"><div class="grow"><strong>${esc(step.name)} · ${esc(clientOf(formOf(step.session)).name)}</strong><div class="item-sub">${step.label} · ${fmtDate(step.date)} · ${esc(step.criterion)}</div></div><div class="action-wrap">
      ${step.manual&&step.status!=='À venir'?`<button class="secondary tiny" onclick="toggleManualMilestone('${step.key}')">${step.status==='Validé'?'Annuler la validation':'Valider'}</button>`:''}
      <button class="ghost tiny" onclick="openFormation('${step.session.formationId}')">Voir la formation</button></div></div>`).join('')||'<p class="empty">Aucun jalon dans cette catégorie.</p>'}</details>`;
  }).join(''));
}

function toggleManualMilestone(key){
  const step=amoMilestones().find(x=>x.key===key);
  if(state.role!=='amo'||!step?.manual||step.status==='À venir')return;
  db.manualMilestones||={};
  db.manualMilestones[key]=!db.manualMilestones[key];
  save();
  render();
}


function openDocumentCell(formationId,category){
 if(state.role!=='amo')return;
 const f=formations.find(f=>f.id===formationId);if(!f)return;
 const docs=formationDocumentSlots(f).filter(d=>docCategory(d)===category);
 if(docs.length!==1||docs[0].trainerId)return openFolder(formationId);
 const d=docs[0];openModal('document-preview',d.id||formationId+':'+category+':'+d.sessionId);
}
function documentPreview(id){
  const d=db.deliverables.find(x=>x.id===id);
  if(!d){
    if(state.role!=='amo')return '';
    const [formationId,category,sessionId]=String(id).split(':');
    const label=documentColumns.find(([key])=>key===category)?.[1];
    return modalBox(esc(label||'Document'),'À fournir',label?`<button class="primary tiny" onclick="prepareMissingDoc('${formationId}','${category}'${sessionId?','+Number(sessionId):''})">Créer et déposer</button>`:'');
  }
  const owner=state.role==='formateur'&&d.trainerId===state.trainerId&&d.owner==='formateur';
  if(state.role!=='amo'&&!trainerCanReadDocument(d))return '';
  const formateur=state.role==='formateur';
  const versions=[...d.versions].reverse();
  const latest=versions[0];
  return modalBox(esc(d.title),formateur?fmtDate(sessionById(d.sessionId)?.date):formationDates(d.formationId),`
    <div>${badge(d.status)}</div>
    ${d.status==='Refusé'&&latest?.comment?`<div class="info"><small>Motif du refus</small><strong>${esc(latest.comment)}</strong></div>`:''}
    ${versions.map(v=>`<div class="line-item"><div class="grow"><strong>${esc(v.filename)}</strong><div class="item-sub">Version ${v.number} · ${esc(v.status)}</div></div>${v.fileKey?`<div class="action-wrap">
      <button class="ghost tiny" onclick="downloadDocumentVersion('${d.id}',${v.number},true)">Ouvrir le fichier</button>
      <button class="secondary tiny" onclick="downloadDocumentVersion('${d.id}',${v.number})">${mobileIcon('download',16)} Télécharger</button>
    </div>`:'<span class="item-sub">Fichier de démonstration · téléchargement indisponible</span>'}</div>`).join('')||'<p class="empty">Aucune version déposée.</p>'}
    <div class="modal-actions">${!formateur&&latest?`<button class="secondary" onclick="openModal('review','${d.id}')">Vérifier</button>`:''}
    ${!formateur||(owner&&d.status!=='Validé')?`<button class="primary" onclick="openModal('${formateur?'upload':'upload-internal'}','${d.id}')">${d.status==='Refusé'?'Déposer une nouvelle version':'Déposer un fichier'}</button>`:''}</div>`);
}

function documentStorage(mode,action){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('certifia-hub-documents',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const connection=request.result;
      const tx=connection.transaction('files',mode);
      const operation=action(tx.objectStore('files'));
      tx.oncomplete=()=>{connection.close();resolve(operation.result)};
      tx.onabort=()=>{connection.close();reject(tx.error)};
    };
  });
}

async function downloadDocumentVersion(id,number,preview=false){
  const d=db.deliverables.find(x=>x.id===id);
  const v=d?.versions.find(x=>x.number===number);
  const canRead=()=>state.role==='amo'||trainerCanReadDocument(d);
  if(!v?.fileKey||!canRead())return;
  const currentModal=state.modal;
  try{
    const file=await documentStorage('readonly',files=>files.get(v.fileKey));
    if(!canRead()||state.modal!==currentModal)return;
    if(!file)return flash('Fichier indisponible dans ce navigateur.');
    const display=preview&&/^(application\/pdf|image\/(png|jpeg))$/.test(file.type);
    if(display){
      const url=URL.createObjectURL(file);
      const modal=$('document-file-frame');
      if(modal)URL.revokeObjectURL(modal.src);
      const frame=modal||document.createElement('iframe');
      frame.id='document-file-frame';
      frame.title='Aperçu du document';
      frame.sandbox='';
      frame.src=url;
      if(!modal)document.querySelector('.modal .modal-actions')?.before(frame);
    }else downloadBlob(file,v.filename);
  }catch(e){flash('Impossible de lire le fichier.')}
}

function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function openTrainerPlanning(id){
  state.trainerDetailTab='agenda';
  openTrainer(id);
}

function whatsAppPanel(id){
  const p=db.proposals.find(x=>x.id===id);
  const s=sessionById(p?.sessionId);
  const t=trainerById(p?.trainerId);
  if(!s||!t)return '';
  const f=formOf(s);
  const modes=p.modes||[s.modality==='Distanciel'?'Visio':s.modality];
  const location=modes.includes('Présentiel')?s.city||'À confirmer':'Visio';
  const hours=time=>Number(time.slice(0,2))+Number(time.slice(3))/60;
  const duration=hours(s.end)-hours(s.start);
  const format=(sessionDayCount(s)>1?sessionDayCount(s)+' journées de formation':duration>=6?'1 journée entière de formation':`Formation de ${s.start} à ${s.end}`)+(modes.length>1?' · Présentiel ou visio':'');
  const specialization=clientDetails[f.clientId]?.industry||s.topic||f.title;
  const text=`Bonjour ${t.name.split(' ')[0]},

Nous souhaitons te proposer une mission Certif-IA.

Client : ${clientOf(f).name}
Formation : ${f.title}
Date : ${fmtDate(s.date,{day:'numeric',month:'long',year:'numeric'})}
Horaires : ${s.start}–${s.end}
Lieu : ${location}
Format : ${format}
Sujet : ${s.topic||specialization}
${p.conditions?'Conditions : '+p.conditions+'\n':''}
Peux-tu nous confirmer ta disponibilité pour ce créneau ?

Merci,
L’équipe Certif-IA`;
  return modalBox('Brouillon WhatsApp','Brouillon fictif à relire et à copier. Aucun envoi depuis le Hub.',`
    <label for="whatsapp-text" class="form-label">Message à copier</label><textarea class="field whatsapp-text" id="whatsapp-text" rows="9">${esc(text)}</textarea>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button><button class="primary" onclick="copyWhatsApp()">Copier le message</button></div>`);
}

async function copyWhatsApp(){
  const field=$('whatsapp-text');
  try{await navigator.clipboard.writeText(field.value);flash('Message copié.')}
  catch(e){field.focus();field.select();flash('Message sélectionné. Copiez-le avec le raccourci de votre appareil.')}
}

function missionPicker(tab,proposals,assignments){
  const confirmed=assignments.filter(a=>missionMatchesTab(a,'upcoming'));
  const prep=assignments.filter(a=>missionMatchesTab(a,'prepare'));
  const views=[
    ['proposals','Propositions','mail',proposals.filter(p=>p.status==='Envoyée').length],
    ['upcoming','À venir','calendar',confirmed.length],
    ['prepare','À préparer','docs',prep.length],
    ['finished','Terminées','check',assignments.filter(a=>missionMatchesTab(a,'finished')).length]
  ];
  return `<div class="mission-picker" role="group" aria-label="Filtrer les missions">${views.map(([key,label,icon,count])=>`<button aria-pressed="${tab===key}" onclick="changeTab('missionTab','${key}')">${mobileIcon(icon,20)}<span>${label}</span><strong>${count}</strong></button>`).join('')}</div>`;
}

function uploadPanel(id,internal){
  const d=db.deliverables.find(x=>x.id===id);
  if(!d||(!internal&&(state.role!=='formateur'||d.trainerId!==state.trainerId||d.owner!=='formateur'||!trainerCanReadDocument(d)))||(internal&&state.role!=='amo'))return '';
  return modalBox(d.status==='Refusé'?'Déposer une nouvelle version':'Déposer un livrable',esc(d.title),`
    <div class="upload-drop" ondragover="event.preventDefault();this.classList.add('drag-active')" ondragleave="this.classList.remove('drag-active')" ondrop="event.preventDefault();this.classList.remove('drag-active');selectUploadFile(event.dataTransfer.files[0])">
      ${mobileIcon('docs',30)}<strong>Glissez votre fichier ici</strong><span>PDF, Word, PowerPoint, Excel, PNG ou JPEG</span>
      <label for="upload-file" class="secondary tiny">Parcourir les fichiers</label><input id="upload-file" class="upload-input" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,.png,.jpg,.jpeg" onchange="selectUploadFile(this.files[0])">
    </div><div id="upload-selection" class="upload-selection" role="status">Aucun fichier sélectionné</div>
    <div class="modal-actions"><button class="secondary" onclick="closeModal()">Annuler</button><button id="upload-submit" class="primary" disabled onclick="simulateUpload('${d.id}',${internal})">Déposer le fichier</button></div>`);
}

function selectUploadFile(file){
  const selection=$('upload-selection');
  const valid=!!file&&/\.(pdf|docx?|pptx?|xlsx|png|jpe?g)$/i.test(file.name);
  state.uploadFile=valid?file:null;
  $('upload-submit').disabled=!valid;
  selection.textContent=valid?`${file.name} · ${new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(Math.max(1,file.size/1024))} Ko`:file?'Ce format de fichier est indisponible.':'Aucun fichier sélectionné';
}

function sessionDocuments(session,docs){
 return documentRequiredSlots(session).map(d=>d.id?docLine(d):`<div class="doc-row"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><button class="document-title" onclick="prepareMissingDoc('${session.formationId}','${docCategory(d)}',${session.id},${d.trainerId??'null'})">${esc(d.title)}</button><div class="item-sub">${d.trainerId?esc(trainerById(d.trainerId)?.name)+' · ':''}Échéance ${fmtDate(d.dueDate)}</div></div>${badge('À fournir')}</div>`).join('');
}

async function selectProfilePhoto(file){
  const status=$('profile-photo-status');
  if(!status)return;
  const previousDraft=state.profilePhotoDraft;
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){
    status.textContent='Choisissez une image JPG, PNG ou WebP de 12 Mo maximum.';
    return;
  }
  const token=Symbol();
  state.profilePhotoPending=token;
  status.textContent='Préparation de la photo…';
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    if(state.profilePhotoPending!==token||!status.isConnected)return;
    const side=Math.min(image.naturalWidth,image.naturalHeight);
    const size=Math.min(384,side);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,size,size);
    ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,size,size);
    state.profilePhotoDraft=canvas.toDataURL('image/jpeg',0.86);
    const preview=document.querySelector('.profile-picture-preview .trainer-photo');
    if(preview)preview.innerHTML=`<img src="${state.profilePhotoDraft}" alt="">`;
    status.textContent=file.name+' · aperçu prêt';
  }catch(e){
    if(state.profilePhotoPending===token){state.profilePhotoDraft=previousDraft;status.textContent='Cette image n’a pas pu être ouverte.'}
  }finally{
    URL.revokeObjectURL(url);
    if(state.profilePhotoPending===token)state.profilePhotoPending=false;
  }
}

async function reportLogo(){
  try{
    const response=await fetch('assets/certifia-logo.png');
    if(!response.ok)throw new Error('Logo indisponible');
    const file=await response.blob();
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(file);
    });
    return `<img class="report-logo" src="${esc(data)}" alt="Certif-IA">`;
  }catch(e){
    return '<strong class="report-brand">Certif-IA</strong>';
  }
}

async function exportMonthlyTable(){
  const rows=monthlyTableRows();
  const month=state.monthlyMonth;
  if(!rows.length)return flash('Choisissez un mois.');
  const [columns,...data]=rows;
  const logo=await reportLogo();
  const period=fmtDate(month+'-01',{month:'long',year:'numeric'});
  const html=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Monthly AMO · Tableau</title>
    <style>${monthlyExportStyles()}
      .report-detail{padding:0;overflow:hidden}
      .preparation-row td:nth-child(2),.preparation-row td:last-child{color:var(--accent);font-weight:650}
    </style>
    <main><header>${logo}<h1>Monthly AMO · Tableau détaillé</h1><div>${esc(period)}</div></header><section class="report-detail"><div class="report-table-scroll" tabindex="0" role="region" aria-label="Tableau détaillé du Monthly AMO"><table><thead><tr>${columns.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${data.map(row=>`<tr${row[1]==='Préparation'?' class="preparation-row"':''}>${row.map(value=>`<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section></main></html>`;
  downloadBlob(new Blob([html],{type:'text/html;charset=utf-8'}),'Monthly-AMO-'+month+'-tableau.html');
}

function trainerSessionAccess(sessionId){
  sessionId=Number(sessionId);
  return db.assignments.some(a=>a.sessionId===sessionId&&a.trainerId===state.trainerId&&['Confirmée','Réalisée','À revalider'].includes(a.status))
    ||db.proposals.some(p=>p.sessionId===sessionId&&p.trainerId===state.trainerId&&p.status==='Acceptée');
}

function trainerCanReadDocument(doc){
  return !!doc&&trainerSessionAccess(doc.sessionId)&&(doc.owner==='interne'||doc.trainerId===state.trainerId);
}

function trainerMissionDocuments(session){
  return session&&trainerSessionAccess(session.id)?documentRequiredSlots(session,state.trainerId):[];
}

function trainerDocPending(doc){
  return ['miss','refused','part'].includes(docConformity(doc));
}

function missionMatchesTab(assignment,tab){
  const s=sessionById(assignment.sessionId);
  if(!s||s.status==='Annulée')return false;
  const finished=assignment.status==='Réalisée'||s.status==='Réalisée'||s.date<parisToday();
  if(tab==='finished')return finished;
  if(tab==='prepare')return !finished&&trainerMissionDocuments(s).some(d=>d.owner==='formateur'&&trainerDocPending(d));
  return !finished;
}

function missionDocumentSummary(session){
  const docs=trainerMissionDocuments(session).filter(d=>docConformity(d)!=='na');
  const amo=docs.filter(d=>d.owner==='interne'||d.versions.at(-1)?.uploader==='amo');
  const missing=docs.filter(trainerDocPending);
  const depositedAmo=amo.filter(d=>docConformity(d)==='ok').length;
  return `<span class="item-sub mission-doc-count">${docs.length-missing.length}/${docs.length} pièces disponibles · ${missing.length} à déposer ou à reprendre · AMO : ${depositedAmo}/${amo.length} déposée(s)</span>`;
}

function trainerSessionDocumentRow(doc){
  const version=doc.versions.at(-1);
  const side=doc.owner==='interne'||version?.uploader==='amo'?'AMO':'Formateur';
  const stateLabel=doc.status==='Refusé'?'Refusé · nouvelle version attendue':version?doc.status:doc.status==='Non applicable'?doc.status:'Non déposé';
  const title=deliverableTitle(doc);
  const upload=doc.owner==='formateur'&&trainerDocPending(doc)
    ?`<button class="secondary tiny" onclick="${doc.id?`openModal('upload','${doc.id}')`:`createTrainerDocument(${doc.sessionId},'${doc.type}')`}">${version?'Redéposer':'Déposer'}</button>`:'';
  return `<div class="doc-row mission-document-row"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow">${title}<div class="item-sub">${side} · ${version?esc(version.filename):'Aucun fichier déposé'}</div></div>${badge(stateLabel)}${upload}</div>`;
}

function createTrainerDocument(sessionId,type){
  if(state.role!=='formateur'||!trainerSessionAccess(sessionId))return;
  const session=sessionById(sessionId);
  const slot=trainerMissionDocuments(session).find(d=>d.type===type&&d.owner==='formateur'&&!d.id);
  if(!slot)return;
  const id='D'+(Math.max(0,...db.deliverables.map(d=>Number(String(d.id).slice(1))||0))+1);
  db.deliverables.push({...slot,id,formationId:session.formationId,trainerId:state.trainerId,dueDate:documentDeadline(session,type)});
  save();
  openModal('upload',id);
}

function trainerDocs(){
  const open=state.trainerDocsFilter==='open';
  const sessions=db.sessions.filter(s=>trainerSessionAccess(s.id)&&s.status!=='Annulée').sort((a,b)=>b.date.localeCompare(a.date));
  return `<h1 class="headline">Mes livrables</h1>
    <div class="tabs">${[['all','Tous les dossiers'],['open','À compléter']].map(([key,label])=>`<button class="${state.trainerDocsFilter===key?'selected':''}" onclick="changeTab('trainerDocsFilter','${key}')">${label}</button>`).join('')}</div>
    <div class="folder-grid">${sessions.filter(s=>!open||trainerMissionDocuments(s).some(d=>d.owner==='formateur'&&trainerDocPending(d))||trainerFeedbackDays(s).some(day=>!feedbackRecord(s.id,day,state.trainerId)?.sentAt)).map(s=>{
      const f=formOf(s),items=trainerMissionDocuments(s);
      return `<section class="card folder-card">${cardTitle(esc(clientOf(f).name),esc(f.title))}<p class="item-sub">${fmtDate(s.date)}</p>
        ${missionDocumentSummary(s)}
        <ul class="doc-preview">${items.map(d=>`<li><span>${deliverableTitle(d)} <small class="item-sub">· ${d.owner==='interne'||d.versions.at(-1)?.uploader==='amo'?'AMO':'Formateur'}</small></span><span class="action-wrap">${badge(!d.versions.length&&d.status!=='Non applicable'?'Non déposé':d.status)}</span></li>`).join('')}</ul>
        ${trainerFeedbackRows(s)}
        <button class="primary tiny" onclick="openTrainerFolder(${s.id})">Ouvrir le dossier</button>
      </section>`;
    }).join('')||'<p class="empty">Aucun dossier dans cette vue.</p>'}</div>`;
}

function trainerFolder(){
  const session=sessionById(state.selectedDocGroup);
  const formation=session?formOf(session):formations.find(f=>f.id===state.selectedDocGroup);
  const sessions=(session?[session]:db.sessions.filter(s=>s.formationId===formation?.id)).filter(s=>trainerSessionAccess(s.id));
  if(!formation||!sessions.length)return '<p class="empty">Aucun dossier accessible pour cette mission.</p>';
  return `<h1 class="headline">${esc(clientOf(formation).name)}</h1><p class="subtitle">${esc(formation.title)}</p>
    ${sessions.map(s=>`<section class="card mission-documents">${cardTitle('Session du '+fmtDate(s.date))}${missionDocumentSummary(s)}
    ${trainerMissionDocuments(s).map(trainerSessionDocumentRow).join('')}${trainerFeedbackRows(s)}</section>`).join('')}`;
}

function trainerFeedbackDays(session){
  if(!session||session.status==='Annulée')return [];
  // Explicit second day for the demo session, including browser data saved before this feature.
  return Array.from({length:sessionDayCount(session)},(_,i)=>i+1);
}

function feedbackRecord(sessionId,day,trainerId){
  return window.HubQueries.feedbackRecord(db.trainerFeedback,sessionId,day,trainerId);
}

const hubSystemTheme=window.matchMedia('(prefers-color-scheme: dark)');
const hubThemes=['light','dark','auto'];
const hubCharterFile='assets/documents/charte-collaboration-certif-ia-2026.pdf';

function currentHubTheme(){
  return document.documentElement.dataset.hubTheme||'auto';
}

function applyHubTheme(value){
  const preference=hubThemes.includes(value)?value:'auto';
  const dark=preference==='dark'||(preference==='auto'&&hubSystemTheme.matches);
  const root=document.documentElement;
  root.dataset.hubTheme=preference;
  root.dataset.hubTone=dark?'dark':'light';
  const appearance=hubAppearance[root.dataset.hubAppearance]||hubAppearance.violet;
  document.querySelector('meta[name="theme-color"]').content=dark?'#20182d':appearance.color;
}

function chooseHubTheme(value){
  if(!hubThemes.includes(value))return;
  applyHubTheme(value);
  try{localStorage.setItem('certifia-hub-theme',value)}catch(e){}
}

let hubCharterDownload;
let hubCharterShareFile;
const hubCharterFilename='Charte-Collaboration-Certif-IA-2026.pdf';

function prepareHubCharterDownload(){
  if(!navigator.canShare||!navigator.share||!isAppleMobile())return;
  hubCharterDownload||=fetch(hubCharterFile).then(response=>{
    if(!response.ok)throw new Error('Charte indisponible');
    return response.blob();
  }).then(blob=>{
    hubCharterShareFile=new File([blob],hubCharterFilename,{type:'application/pdf'});
  }).catch(()=>{hubCharterDownload=null});
}

function isAppleMobile(){
  return /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
}

function saveHubCharter(event){
  if(!hubCharterShareFile||!isAppleMobile()||!navigator.canShare?.({files:[hubCharterShareFile]}))return;
  event.preventDefault();
  const link=event.currentTarget;
  navigator.share({files:[hubCharterShareFile]}).catch(error=>{
    if(error.name==='AbortError')return;
    hubCharterShareFile=null;
    link.click();
  });
}

function monthlyBonusPanel(report){
  return `<section class="card monthly-bonus-panel">${cardTitle('Bonus attribués sur la période',trainerBonusValue+' points par bonus. Le score individuel reste plafonné à 100.')}
    ${report.bonusByTrainer.length?report.bonusByTrainer.map(t=>`<div class="line-item"><div class="grow"><strong>${trainerName(trainerById(t.id))}</strong><div class="item-sub">${t.count} bonus</div></div><span class="badge green">+${t.points} points attribués</span></div>`).join(''):'<p class="empty">Aucun bonus attribué ce mois-ci.</p>'}</section>`;
}

let savedTheme='auto';
try{savedTheme=localStorage.getItem('certifia-hub-theme')}catch(e){}
applyHubTheme(savedTheme);
hubSystemTheme.addEventListener('change',()=>{if(currentHubTheme()==='auto')applyHubTheme('auto')});

let savedAppearance='violet';try{savedAppearance=localStorage.getItem('certifia-hub-appearance')}catch(e){}applyHubAppearance(savedAppearance);
initV17();state.calendarDate=parisToday();const upcomingStaffing=db.sessions.filter(s=>s.date>=state.calendarDate&&s.status!=='Annulée'&&openCount(s)>0).sort((a,b)=>a.date.localeCompare(b.date))[0];if(upcomingStaffing)state.selectedSession=upcomingStaffing.id;try{const id=Number(localStorage.getItem(DEMO_KEY+'-active-trainer'));if(trainerById(id))state.trainerId=id}catch(e){}simulateDueReminders(true);restoreHash();deliverInboxReminders();render();setInterval(()=>{simulateDueReminders(true);refreshOperationalInbox()},60000);
window.addEventListener('hashchange',()=>{restoreHash();render()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(state.modal)closeModal();else if(state.mobileMore)closeMobileMore();}});

function sessionFeedbackDeliverables(session){
 return db.assignments.filter(a=>a.sessionId===session.id&&['Confirmée','Réalisée','À revalider'].includes(a.status)).map(a=>trainerFeedbackDays(session).map(day=>{
 const feedback=feedbackRecord(session.id,day,a.trainerId),sent=!!feedback?.sentAt;
 return `<div class="doc-row pd-feedback-document"><span class="doc-icon">${mobileIcon('docs',16)}</span><div class="grow"><strong>Retour formateur J${day}</strong><div class="item-sub">${esc(trainerById(a.trainerId)?.name||'Formateur')} · ${fmtDate(shiftDate(session.date,day-1))}</div></div>${badge(sent?'Reçu':'À fournir')}${sent?`<button class="secondary tiny" onclick="openModal('trainer-feedback','${session.id}:${day}:${a.trainerId}')">Lire</button>`:''}</div>`;
 }).join('')).join('');
}

function staffingCandidateCard(t,s,score=compatDetails(t,s),experience=candidateExperience(t,s),nps=trainerNpsValue(t.id)){
 const preferences=window.trainerAvailabilityPreferences?.(t.id);
 const reasons=new Set([...score.reasons,mobilitySummary(t,s)]);
 const capacity=preferences?.monthlyTarget;
 if(preferences?.modality)reasons.add('Préférence : '+preferences.modality);
 if(experience.similar)reasons.add('A déjà réalisé une mission sur ce sujet');
 const scoreLabel=score.total===null?'Non calculée':score.total+' %';
 if(experience.verified)reasons.add('Expertise vérifiée');
 if(experience.sameClient)reasons.add('Est déjà intervenu chez ce client');
 return `<article class="staffing-profile"><header class="staffing-profile-head">${trainerAvatar(t,42)}<div class="grow"><button type="button" class="staffing-profile-name ops-profile-link" onclick="state.trainerDetailTab='overview';openTrainer(${t.id})">${esc(t.name)} ${mobileIcon('chevron',14)}</button><div class="staffing-location">${mobileIcon('pin',13)} ${esc(t.city)}</div></div><div class="staffing-rate"><strong>${Number.isFinite(t.rate)?esc(money(t.rate)):'Non renseigné'}</strong><span>TTC / jour</span></div>${trainerReviewButtons(t)}</header>
 <div class="ops-candidate-facts">${trainerRatingBadge(t.rating)}<span class="ops-candidate-nps"><small>NPS indicatif</small><strong>${Number.isFinite(nps)?trainerNps(t.id,nps):'Non renseigné'}</strong></span></div>
 <div class="ops-candidate-availability"><span class="staffing-availability">${mobileIcon('check',14)} ${esc(score.check?.label||'Disponibilité non vérifiée')}</span><button class="ghost tiny" aria-label="Vérifier le planning de ${esc(t.name)}" onclick="openTrainerPlanning(${t.id})">Vérifier le planning</button></div>
 <div class="staffing-criteria">${[...reasons].map(r=>`<span>${esc(r)}</span>`).join('')}</div>
 <div class="ops-candidate-context">${reliabilityBadge(t)} · ${experience.finished} mission(s) terminée(s) recensée(s) · Objectif mensuel : ${capacity??'non renseigné'}<br>Satisfaction : ${trainerSatisfaction(t.id)}</div><footer class="staffing-profile-footer"><button class="staffing-match" onclick="openModal('matching',${t.id})" aria-label="Détail de compatibilité de ${esc(t.name)} : ${scoreLabel}"><span>Compatibilité indicative</span><strong>${scoreLabel}</strong><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/></svg></button><button class="primary tiny" onclick="prepareProposal(${t.id})">Préparer une proposition ${mobileIcon('chevron',14)}</button></footer></article>`;
}

function matchingDetailsModal(id){
 const t=trainerById(id),s=sessionById(state.selectedSession);
 if(state.role!=='amo'||!t||!s)return modalBox('Profil indisponible','','');
 const c=compatDetails(t,s);
 const descriptions=[
   'Les expertises et compétences IA documentées sont comparées au sujet de la session.',
   c.check?.label || 'Disponibilité non vérifiée.',
   'La grille conserve le critère de ville. La mobilité déclarée aide à interpréter le résultat.',
   'Le barème utilise les missions réalisées recensées dans l’historique local.'
 ];
 return modalBox('Détail de compatibilité',esc(t.name+' · '+clientOf(formOf(s)).name+' · '+fmtDate(s.date)),
 `<div class="match-overview"><div><span>Score global</span><strong>${c.total===null?'Non calculé':c.total+' /100'}</strong></div></div>
 <div class="match-breakdown">${c.parts.map(([name,points,max],i)=>`<section class="match-criterion"><header><h3>${esc(name)}</h3><span>${points===null?'Donnée insuffisante':points+' / '+max+' pts'}</span></header>${points===null?'':progress(Math.round(points/max*100),name)}<p>${esc(descriptions[i])}</p></section>`).join('')}</div>
 <p class="match-method">Le score additionne les quatre critères. Pondération de démonstration : expertise 40 %, disponibilité 30 %, localisation 20 %, expérience 10 %. Il aide à comparer les profils ; la confirmation du formateur reste nécessaire.</p><div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button></div>`);
}
