'use strict';
// Certif-IA Hub — maquette interactive HTML, reprise fidèle du prototype fourni.
// Les données et toutes les actions restent fictives : aucune API, aucun envoi réel.
const {DEMO_KEY,trainers,clients,formations,seedSessions,initialData,trainerDetails,clientDetails,missionRatings,proposedMatchingWeights,proposedReliabilityWeights,historyScenarios}=window.HubDemoData;
function initV17(){window.HubMigrations.initializeDemo({db,historyScenarios,seedSessions,initialData,feedbackDemoSources,parisToday,shiftDate,clone,save,sessionById,docCategory,documentDeadline,feedbackRecord,syncDocumentDeadlines});}
function clientById(id){return window.HubQueries.byId(clients,id)}
function assignedTrainersOfClient(id){return window.HubQueries.trainerIdsForClient(db.sessions,formations,db.assignments,id).map(trainerById).filter(Boolean)}
function trainerProfileField(id){return trainerDetails[id]||{domain:'Non renseigné',experience:[],knowledge:[],strengths:[],improvements:[],llm:[],activity:'Inconnu',nps:null}}
function pctFor(list,mode='submitted'){return window.HubDomain.documentProgress(list,mode);}
function progress(...args){return window.HubComponents.progress(...args)}
function mapsUrl(...args){return window.HubComponents.mapsUrl(...args)}
function linkSafe(...args){return window.HubComponents.linkSafe(...args)}
function compatDetails(t,s){
 const skills=[...(t.skills||[]),...(t.verified||[]),...trainerProfileField(t.id).llm];
 const check=window.agendaV2Check?.(s,t.id,{sessionId:s.id});
 return window.HubDomain.compatibility({skills,topic:s.topic,trainerCity:t.city,sessionCity:s.city,missionCount:completedTrainerMissionCount(t.id),check,eligible:staffingAvailable(t,s)});
}
const trainerBonusValue=window.HubDomain.trainerBonusValue;
function reliabilityScore(t){
 const delivered=db.deliverables.filter(d=>d.trainerId===t.id);
 const feedbackScores=db.feedback.filter(f=>f.trainerId===t.id&&f.public===true&&Number.isFinite(f.score)).map(f=>f.score);
 const incidentLevels=db.internalReviews.filter(r=>r.trainerId===t.id&&isActiveCarton(r)&&r.verified===true).map(r=>r.level);
 return window.HubDomain.reliability({punctuality:window.HubDomain.anyDepositPunctuality(delivered),nps:trainerNpsValue(t.id),feedbackScores,incidentLevels,bonuses:db.internalReviews.filter(r=>r.trainerId===t.id&&r.kind==='bonus').length});
}

function reliabilityBadge(t){const {total:score}=reliabilityScore(t);if(score===null)return '<span class="badge">Fiabilité · non évaluée</span>';let color=score>=85?'green':score>=60?'amber':'red';return `<span class="badge ${color}" title="Score fictif illustratif — calcul métier non validé">Fiabilité ${score}% · démo</span>`;}
function isCompletedAssignment(a){return window.HubDomain.isCompletedAssignment(a,a?sessionById(a.sessionId):null);}
function completedTrainerAssignments(id){return window.HubQueries.completedAssignments(db.assignments,db.sessions,id);}
function sessionDayCount(s){return window.HubDomain.sessionDayCount(s,seedSessions);}
function sessionEndDate(s){return window.HubDomain.sessionEndDate(s,seedSessions);}
function ratingForAssignment(a,publicOnly=false){const r=isCompletedAssignment(a)?missionRatings[a.id]:null;return r&&(!publicOnly||r.public===true)?r:null;}
function validRating(v,max){return window.HubDomain.validRating(v,max);}
function ratingAverage(values){return window.HubDomain.ratingAverage(values);}
function trainerFormationRating(id,publicOnly=false){return window.HubDomain.missionRatingMetrics(completedTrainerAssignments(id).map(a=>ratingForAssignment(a)),publicOnly).formation.value;}
function trainerSatisfaction(id){const v=trainerFormationRating(id,state.role==='formateur');return v===null?'—':reportNumber(v)+' / 5';}
function completedTrainerMissionCount(id){return completedTrainerAssignments(id).length;}
function gainsEstimate(t){return window.HubDomain.estimatedGains(completedTrainerAssignments(t.id).map(a=>({rate:a.dailyRate??t.rate,days:sessionDayCount(sessionById(a.sessionId))})));}
function money(...args){return window.HubComponents.money(...args)}
function safeContact(value,type){if(!value)return '<span class="item-sub">Non renseigné</span>';let href=type==='phone'?'tel:'+String(value).replace(/[^+0-9]/g,''):'mailto:'+value;return `<a class="text-link" href="${esc(href)}">${esc(value)}</a>`;}
function responseRate(t){const r=window.HubDomain.responseMetrics(db.proposals.filter(x=>x.trainerId===t.id));return r.percent===null?'Aucune sollicitation mesurable':`${r.percent} % (${r.answered}/${r.sent} propositions démo)`;}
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
const hubDataProvider=window.HubData.createDemoProvider(()=>({clients,trainers,formations,sessions:db.sessions,proposals:db.proposals,assignments:db.assignments,deliverables:db.deliverables,availability:db.availability,ratings:missionRatings,trainerFeedback:db.trainerFeedback||[]}));
// Les schémas des versions locales antérieures restent acceptés par la démo.

const state=window.HubCore.createUiState(trainers.map(t=>t.id));
const $=id=>document.getElementById(id);
const esc=window.HubComponents.escapeHtml;
function save(){try{window.HubStorage.saveData(localStorage,DEMO_KEY,db)}catch(e){}}
function log(action,detail){db.activity.unshift({at:new Date().toISOString(),action,detail});db.activity=db.activity.slice(0,40);save()}
function fmtDate(...args){return window.HubDomain.fmtDate(...args)}
function weekStart(...args){return window.HubDomain.weekStart(...args)}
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
function openCount(s){return window.HubDomain.openCount(s,db.assignments)}
function staffingLabel(s){return window.HubDomain.staffingLabel(s,db.assignments,db.proposals)}
function filtersBar(placeholder,options){return window.HubComponents.renderFilterControls(state,placeholder,options)}
function onSearch(v){state.search=v;window.HubCore.renderPreservingSearchSelection(document,render)}
function onFilter(v){state.filter=v;render()}
function setRole(value){window.HubCore.changeRole(state,value);if(state.role==='formateur'){try{localStorage.setItem(DEMO_KEY+'-active-trainer',state.trainerId)}catch(e){}}navigateHash();render()}
function go(page){window.HubCore.changePage(state,page);navigateHash();render();window.scrollTo(0,0)}
function navigateHash(){const hash=window.HubCore.formatHash(state);if(location.hash!==hash)history.pushState(null,'',hash);}
function openFormation(id){state.selectedFormation=id;go('formation-detail')}
function openSession(id){state.selectedSession=Number(id);go('session-detail')}
function openTrainer(id){state.clientPresentationEditing=false;state.trainerFromStaff=state.page==='staffing';state.selectedTrainer=Number(id);go('trainer-detail')}
function staffFor(id){state.selectedSession=Number(id);state.staffTab='todo';go('staffing')}
function openModal(kind,id){window.HubComponents.setDialog(state,{kind,id});render()}
function closeModal(){window.HubComponents.setDialog(state,null);render()}
function flash(text){const r=$('toast-root');if(!r)return;r.innerHTML=`<div class="toast" role="status">${esc(text)}</div>`;setTimeout(()=>{if(r)r.innerHTML=''},3500)}
function changeTab(name,value){if(name==='profileEdit'){state.profilePhotoDraft=null;state.profilePhotoPending=false}state[name]=value;render()}
function restoreHash(){window.HubCore.restoreRoute(state,location.hash,{session:id=>Boolean(sessionById(id)),trainer:id=>Boolean(trainerById(id))});}
function validPages(role){return window.HubCore.validPages(role);}
function mobileIcon(name,size=21){return window.HubComponents.mobileIcon(name,size)}
function mobileIsDetail(page){return window.HubComponents.mobileIsDetail(page)}
function mobileBackTarget(page){return window.HubComponents.mobileBackTarget(page,state.trainerFromStaff)}
function mobileTabItems(trainer){return window.HubExtensions.mobileTabItems.run(mobileTabItemsBase,trainer);}
function mobileTabItemsBase(trainer){return window.HubComponents.mobileTabItemsBase(trainer)}
function mobileIsActive(key,trainer){return window.HubExtensions.mobileIsActive.run(mobileIsActiveBase,key,trainer);}
function mobileIsActiveBase(key,trainer){return window.HubComponents.mobileIsActiveBase(key,trainer,state)}
function mobileDock(trainer){return window.HubComponents.renderMobileDock(mobileTabItems(trainer),key=>mobileIsActive(key,trainer));}

function mobileHead(trainer,title){const back=mobileIsDetail(state.page);return window.HubComponents.renderMobileHead({trainer,title,back,target:back?mobileBackTarget(state.page):trainer?'trainer-home':'home',logoFolder:hubAppearance[currentHubAppearance()].folder,actionsHtml:hubSearchTrigger()+notificationBell()+settingsButton()+(trainer?`<button class="avatar profile-trigger" aria-label="Mon profil" onclick="go('trainer-profile')">${photoContent(trainerById(state.trainerId))}</button>`:'')});}
function openMobileMore(){state.mobileMore=true;render()}
function closeMobileMore(){state.mobileMore=false;render()}
function mobileMoreSheet(){return window.HubExtensions.mobileMoreSheet.run(mobileMoreSheetBase);}
function mobileMoreSheetBase(){return window.HubComponents.renderMobileMoreSheet({open:state.mobileMore,trainer:state.role==='formateur',trainerId:state.trainerId,trainers:state.mobileMore?trainers.map(t=>({id:t.id,label:trainerOptionLabel(t)})):[]});}
function decorateMobileTables(){document.querySelectorAll('.tbl').forEach(table=>{const th=[...table.querySelectorAll('thead th')].map(x=>x.textContent.trim());table.querySelectorAll('tbody tr').forEach(row=>{[...row.children].forEach((td,i)=>{if(td.tagName==='TD')td.setAttribute('data-mobile-label',th[i]||'Détail')})})})}

function render(){return window.HubRender.renderPipeline.run(renderBase)}
function renderBase(){syncOperationalNotices();const frame=$('document-file-frame');if(frame)URL.revokeObjectURL(frame.src);let trainer=state.role==='formateur';if(!validPages(state.role).includes(state.page))state.page=trainer?'trainer-home':'home';let nav=window.HubComponents.desktopNav(trainer);let pageTitle=window.HubComponents.shellPageTitle(nav,state.page);let people=trainerById(state.trainerId);document.title='Certif-IA Hub — '+pageTitle;
$('app').innerHTML=window.HubComponents.renderAppShell({trainer,trainerId:state.trainerId,menuOpen:state.menuOpen,nav,page:state.page,trainers,mobileHeadHtml:mobileHead(trainer,pageTitle),breadcrumbsHtml:breadcrumbs(pageTitle),searchHtml:hubSearchTrigger(),notificationsHtml:notificationBell(),settingsHtml:settingsButton(),profilePhotoHtml:trainer?photoContent(people):'',contentHtml:()=>pageContent(),dockHtml:()=>mobileDock(trainer),moreHtml:()=>mobileMoreSheet(),modalHtml:()=>state.modal?modalView():''});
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
function pageContent(){return window.HubRender.pagePipeline.run(pageContentBase)}
function pageContentBase(){return ({home:homePage,planning:planningPage,formations:formationsPage,'formation-detail':formationDetail,'session-detail':sessionDetail,trainers:trainersPage,'trainer-detail':trainerDetail,clients:clientsPage,'client-detail':clientDetail,staffing:staffingPage,documents:documentsPage,reporting:reportingPage,'trainer-home':trainerHome,'trainer-missions':trainerMissions,'trainer-calendar':trainerCalendar,'trainer-docs':trainerDocs,'trainer-folder':trainerFolder,'trainer-profile':trainerProfile})[state.page]?.()||homePage()}
// Le module de présentation fournit l’accueil après l’initialisation du Hub.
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
return window.HubComponents.renderDialog(m.kind,out,isOperationalModal(m.kind))}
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
  return window.HubComponents.renderBreadcrumbs(items);
}

function trainerNpsValue(id){
  return window.HubDomain.missionRatingMetrics(completedTrainerAssignments(id).map(a=>ratingForAssignment(a))).recommendation.value;
}

function personalNps(id){
 return trainerNps(id,window.HubDomain.missionRatingMetrics(completedTrainerAssignments(id).map(a=>ratingForAssignment(a)),true).recommendation.value);
}

function trainerNps(id,value=trainerNpsValue(id)){
  return Number.isFinite(value)?new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(value)+' / 10':'—';
}

function parisToday(date=new Date()){return window.HubDomain.parisToday(date);}

function trainerFeedbackDays(session){
  if(!session||session.status==='Annulée')return [];
  // Explicit second day for the demo session, including browser data saved before this feature.
  return Array.from({length:sessionDayCount(session)},(_,i)=>i+1);
}

function feedbackRecord(sessionId,day,trainerId){
  return window.HubQueries.feedbackRecord(db.trainerFeedback,sessionId,day,trainerId);
}

hubThemeSettings.initialize(()=>localStorage);

let savedAppearance='violet';try{savedAppearance=localStorage.getItem('certifia-hub-appearance')}catch(e){}applyHubAppearance(savedAppearance);
initV17();state.calendarDate=parisToday();const upcomingStaffing=db.sessions.filter(s=>s.date>=state.calendarDate&&s.status!=='Annulée'&&openCount(s)>0).sort((a,b)=>a.date.localeCompare(b.date))[0];if(upcomingStaffing)state.selectedSession=upcomingStaffing.id;try{const id=Number(localStorage.getItem(DEMO_KEY+'-active-trainer'));if(trainerById(id))state.trainerId=id}catch(e){}simulateDueReminders(true);restoreHash();deliverInboxReminders();render();setInterval(()=>{simulateDueReminders(true);refreshOperationalInbox()},60000);
window.HubCore.bindNavigationEvents(window,document,{onRoute:()=>{restoreHash();render()},onEscape:()=>{if(state.modal)closeModal();else if(state.mobileMore)closeMobileMore();}});
