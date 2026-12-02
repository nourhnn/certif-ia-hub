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
function toggleMenu(){state.menuOpen=!state.menuOpen;render()}
function resetDemo(){if(!confirm('Réinitialiser toutes les interactions de démonstration ?'))return;db=clone(initialData);initV17();save();state.modal=null;state.candidate=null;render();flash('Données de démonstration réinitialisées')}
function pageContent(){return ({home:homePage,planning:planningPage,formations:formationsPage,'formation-detail':formationDetail,'session-detail':sessionDetail,trainers:trainersPage,'trainer-detail':trainerDetail,clients:clientsPage,'client-detail':clientDetail,staffing:staffingPage,documents:documentsPage,reporting:reportingPage,'trainer-home':trainerHome,'trainer-missions':trainerMissions,'trainer-calendar':trainerCalendar,'trainer-docs':trainerDocs,'trainer-folder':trainerFolder,'trainer-profile':trainerProfile})[state.page]?.()||homePage()}
// Le module de présentation fournit l’accueil après l’initialisation du Hub.
function reportingPage(){let report=monthlyReport(),month=state.monthlyMonth,within=s=>s.date?.startsWith(month),ss=db.sessions.filter(within),aa=db.assignments.filter(a=>ss.some(s=>s.id===a.sessionId)&&['Confirmée','Réalisée'].includes(a.status)),d=db.deliverables.filter(x=>ss.some(s=>s.id===x.sessionId)),delivered=d.filter(x=>x.versions.length>0),onTime=delivered.filter(x=>x.versions.at(-1)?.at&&x.versions.at(-1).at.slice(0,10)<=x.dueDate).length;let perTrainer=trainers.map(t=>{let assignments=aa.filter(a=>a.trainerId===t.id),rate=reliabilityScore(t);return {t,assignments,rate}}).filter(x=>x.assignments.length>0);return `${intro('Monthly <em>AMO.</em>','Reporting mensuel des formations, du staffing, du NPS, des cartons et de la ponctualité documentaire.')}<div class="toolbar"><div class="group"><label for="report-month">Période</label><input id="report-month" class="field" type="month" value="${esc(month)}" onchange="state.monthlyMonth=this.value;render()"><button class="primary tiny" onclick="exportMonthlyChart()">Télécharger le rapport animé</button><button class="secondary tiny" onclick="exportMonthlyTable()">Télécharger le tableau</button><button class="secondary tiny" onclick="exportMonthly()">Exporter le CSV</button><button class="secondary tiny" onclick="dashboardGo('documents','completed')">Historique des livrables</button></div><span class="badge purple">Données fictives · pondérations non validées</span></div><div class="cards">${metric('Sessions',ss.length,'Dans la période')}${metric('Affectations',aa.length,'Confirmées / réalisées')}${metric('Formateurs mobilisés',perTrainer.length,'Profils distincts')}${metric('Livrables déposés',delivered.length+'/'+d.length,'Sur la période')}${metric('Bonus du mois',report.bonuses.length,report.bonusPoints+' points attribués')}</div>${monthlyBonusPanel(report)}${preparationPanel(report.preparation)}<div class="two-col"><div class="card">${cardTitle('Activité des formateurs','Missions et clients couverts sur la période')}<div class="table-wrap"><table class="tbl monthly-report-table"><thead><tr><th>Formateur</th><th>Missions</th><th>Clients</th><th>NPS indicatif</th></tr></thead><tbody>${perTrainer.map(x=>`<tr><td>${trainerName(x.t)}</td><td>${x.assignments.length}</td><td>${[...new Set(x.assignments.map(a=>clientOf(formOf(sessionById(a.sessionId))).name))].map(esc).join(', ')}</td><td>${(()=>{const n=report.trainersByMission.find(t=>t.id===x.t.id)?.nps;return Number.isFinite(n)?reportNumber(n)+' /10':'—'})()}</td></tr>`).join('')||'<tr><td colspan="4">Aucune affectation dans la période</td></tr>'}</tbody></table></div></div><div class="card">${cardTitle('Ponctualité et fiabilité','Échantillon fictif, ne sert pas à évaluer des personnes réelles')}<div class="line-item"><div class="grow">Livrables déposés avant échéance (données disponibles)</div><strong>${delivered.length?Math.round(onTime/delivered.length*100)+'%':'Non mesurable'}</strong></div><div class="line-item"><div class="grow">Pool Numéro 10 (référentiel fictif)</div><strong>${trainers.filter(t=>t.rating.includes('Numéro 10')).length}</strong></div><div class="line-item"><div class="grow">Cartons rouges</div><strong>${trainers.filter(t=>trainerProfileField(t.id).redCard).length}</strong></div><p class="footnote">Le score de fiabilité avec bonus/malus est une grille proposée, non validée ni appliquée. Les évaluations par mission et causes des retards restent nécessaires pour des résultats fiables.</p></div></div><div class="card" style="margin-top:18px">${cardTitle('Grille proposée de fiabilité','À valider métier avant tout score calculé ou décision')}<div class="table-wrap"><table class="tbl monthly-report-table"><thead><tr><th>Critère</th><th>Poids proposé</th><th>Base de calcul attendue</th></tr></thead><tbody><tr><td>Ponctualité des livrables</td><td>30 %</td><td>Versions déposées avant échéance et responsabilités identifiées</td></tr><tr><td>NPS et satisfaction</td><td>40 %</td><td>Évaluations contextualisées par session</td></tr><tr><td>Retours de mission</td><td>10 %</td><td>Débriefs et incidents vérifiés</td></tr><tr><td>Incidents vérifiés</td><td>20 %</td><td>Justifications, sources et possibilité de rectification</td></tr></tbody></table></div><p class="footnote">Aucun bonus ou malus réel calculé ou appliqué. Les critères peuvent être modifiés après concertation.</p></div>`}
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
function modalBox(title,desc,content){return `<h2>${title}</h2><p>${desc}</p>${content}`}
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
