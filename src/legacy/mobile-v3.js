/* Certif-IA Hub · Mobile V3
 * Mobile-only experience on top of the existing operational data and routes.
 * No API or notification behavior is introduced. Desktop is unchanged.
 */
'use strict';
(() => {
 const isMobile = () => window.matchMedia('(max-width: 640px)').matches;
 const safe = value => esc(String(value ?? ''));
 const isAmo = () => state.role === 'amo';
 const currentToday = () => parisToday();
 const upcomingAmo = () => db.sessions.filter(s =>
   s.date >= currentToday() && !['Réalisée','Annulée'].includes(s.status) &&
   formOf(s) && formOf(s).status !== 'Annulée'
 ).sort((a,b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
 const amoAlerts = () => amoDashboardAlerts(upcomingAmo(), currentToday());
 const taskLabel = a => {
   const icon = String(a.icon || '');
   if(icon === 'call' || /cadrage|call/i.test(a.title)) return 'Cadrage';
   if(/staff/i.test(a.title) || icon === 'staff') return 'Staffing';
   if(/livrable|document|programme|bilan/i.test(a.title) || icon === 'docs') return 'Livrables';
   return 'Formations';
 };
 const statusLabel = level => level === 0 ? 'Urgent' : level === 1 ? 'Prioritaire' : 'À suivre';
 const actionCard = a => `<article class="mv3-card mv3-action-card" data-level="${a.level}">
   <div class="mv3-card-heading"><span class="mv3-symbol">${mobileIcon(a.icon || 'check',18)}</span>
     <span class="mv3-tag ${a.level === 0 ? 'urgent' : a.level === 1 ? 'priority' : ''}">${statusLabel(a.level)}</span></div>
   <strong>${safe(a.title)}</strong><p>${safe(a.detail)}</p>
   <div class="mv3-card-bottom"><span>${taskLabel(a)}</span>
     <button type="button" class="mv3-link" onclick="${a.action}">${safe(a.button)} ${mobileIcon('chevron',15)}</button></div>
 </article>`;
 function amoMobileHome(){
   const alerts = amoAlerts();
   const upcoming = upcomingAmo().slice(0,2);
   const today = currentToday();
   return `<div class="mv3-root mv3-home">
     <header class="mv3-heading"><span class="mv3-overline">ESPACE AMO · ${fmtDate(today,{day:'numeric',month:'long'})}</span>
       <h1>Bonjour<span class="mv3-accent">.</span></h1>
       <p>L'essentiel pour aujourd'hui</p></header>
     <div class="mv3-section-heading"><h2>À traiter en priorité</h2><span class="mv3-count">${alerts.length}</span></div>
     <div class="mv3-stack">${alerts.slice(0,3).map(actionCard).join('') || '<div class="mv3-card mv3-empty">Tout est à jour pour le moment.</div>'}</div>
     ${alerts.length > 3 ? `<button class="mv3-see-all" onclick="go('mobile-tasks')">Voir les ${alerts.length - 3} autres actions ${mobileIcon('chevron',16)}</button>` : ''}
     <div class="mv3-section-heading"><h2>À venir</h2><button class="mv3-section-link" onclick="go('planning')">Agenda ${mobileIcon('chevron',15)}</button></div>
     <div class="mv3-stack">${upcoming.map(s=>`<button class="mv3-card mv3-list-row" onclick="openSession(${s.id})">
       <span class="mv3-symbol">${mobileIcon('calendar',19)}</span><span class="mv3-copy">
       <strong>${safe(clientOf(formOf(s)).name)}</strong>
       <small>${safe(formOf(s).title)} · ${fmtDate(s.date,{day:'numeric',month:'short'})}</small></span>
       ${mobileIcon('chevron',18)}</button>`).join('') || '<div class="mv3-card mv3-empty">Aucune session à venir.</div>'}</div>
     </div>`;
 }
 function amoMobileTasks(){
   const all = amoAlerts();
   const filter = state.mobileV3TaskFilter || 'Tout';
   const filters = ['Tout','Cadrage','Staffing','Livrables','Formations'];
   const visible = all.filter(a => filter === 'Tout' || taskLabel(a) === filter);
   return `<div class="mv3-root mv3-tasks">
     <header class="mv3-heading"><span class="mv3-overline">PILOTAGE AMO</span><h1>À faire<span class="mv3-accent">.</span></h1>
       <p>Les actions qui nécessitent ton attention</p></header>
     <div class="mv3-filters" role="group" aria-label="Filtrer les tâches">
       ${filters.map(f => `<button type="button" class="${f===filter?'active':''}"
         onclick="mobileV3TaskFilter(${JSON.stringify(f).replace(/"/g,'&quot;')})" aria-pressed="${f===filter}">${f}</button>`).join('')}</div>
     <div class="mv3-section-heading"><h2>En cours</h2><span class="mv3-count">${visible.length}</span></div>
     <div class="mv3-stack">${visible.map(actionCard).join('') || '<div class="mv3-card mv3-empty">Aucune action à traiter dans cette catégorie.</div>'}</div>
     <div class="mv3-note">Les actions sont calculées à partir des données actuelles du Hub. Une tâche disparaît de cette vue lorsque son état métier est résolu.</div>
   </div>`;
 }
 function trainerMobileHome(){
   const trainer = trainerById(state.trainerId);
   const proposals = db.proposals.filter(p => p.trainerId === state.trainerId && p.status === 'Envoyée');
   const docs = trainerDocuments().filter(d => ['À fournir','Refusé'].includes(d.status));
   const upcoming = trainerMissionsInCalendar(state.trainerId).filter(s => s.date >= currentToday()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,2);
   return `<div class="mv3-root mv3-home">
     <header class="mv3-heading"><span class="mv3-overline">ESPACE FORMATEUR</span>
       <h1>Bonjour ${safe(trainer.name.split(' ')[0])}<span class="mv3-accent">.</span></h1>
       <p>Ton espace, simplement</p></header>
     <div class="mv3-section-heading"><h2>À traiter</h2><span class="mv3-count">${proposals.length + docs.length}</span></div>
     <div class="mv3-stack">
       ${proposals.slice(0,2).map(p => {const s = sessionById(p.sessionId);return `<button class="mv3-card mv3-list-row" onclick="dashboardGo('trainer-missions','proposals')">
         <span class="mv3-symbol">${mobileIcon('missions',18)}</span><span class="mv3-copy"><strong>Répondre à une proposition</strong><small>${safe(clientOf(formOf(s)).name)} · ${fmtDate(s.date,{day:'numeric',month:'short'})}</small></span>
         ${mobileIcon('chevron',17)}</button>`}).join('')}
       ${docs.slice(0,2).map(d=>`<button class="mv3-card mv3-list-row" onclick="go('trainer-docs')">
         <span class="mv3-symbol">${mobileIcon('docs',18)}</span><span class="mv3-copy"><strong>Livrable à compléter</strong><small>${safe(d.title)}</small></span>
         ${mobileIcon('chevron',17)}</button>`).join('')}
       ${!proposals.length && !docs.length ? '<div class="mv3-card mv3-empty">Tout est à jour pour le moment.</div>' : ''}
     </div>
     ${proposals.length + docs.length > 4 ? '<button class="mv3-see-all" onclick="go(\'trainer-missions\')">Voir mes missions</button>' : ''}
     <div class="mv3-section-heading"><h2>À venir</h2><button class="mv3-section-link" onclick="go('trainer-calendar')">Agenda ${mobileIcon('chevron',15)}</button></div>
     <div class="mv3-stack">${upcoming.map(s => `<button class="mv3-card mv3-list-row" onclick="openModal('mission-info',${s.id})">
       <span class="mv3-symbol">${mobileIcon('calendar',18)}</span><span class="mv3-copy"><strong>${safe(clientOf(formOf(s)).name)}</strong>
       <small>${safe(formOf(s).title)} · ${fmtDate(s.date,{day:'numeric',month:'short'})}</small></span>
       ${mobileIcon('chevron',17)}</button>`).join('') || '<div class="mv3-card mv3-empty">Aucune mission à venir.</div>'}</div>
     <details class="mv3-disclosure"><summary>Mes indicateurs ${mobileIcon('chevron',17)}</summary>
       <div class="mv3-metrics"><div><strong>${proposals.length}</strong><small>Propositions</small></div>
       <div><strong>${docs.length}</strong><small>Livrables</small></div>
       <div><strong>${safe(trainerNps(trainer.id))}</strong><small>NPS /10</small></div></div>
     </details></div>`;
 }
 function trainerMobileTasks(){
   const id=state.trainerId;
   const proposals=db.proposals.filter(p=>p.trainerId===id&&p.status==='Envoyée'&&
     !proposalPastDue(p));
   const docs=trainerDocuments().filter(d=>['À fournir','Refusé'].includes(d.status));
   const calls=Object.values(db.scoping?.calls||{}).filter(r=>
     r.trainerId===id&&r.status==='confirmed'&&r.date>=currentToday()&&
     formations.some(f=>f.id===r.formationId));
   const count=proposals.length+docs.length+calls.length;
   const item=(icon,title,detail,action,label,level='')=>`<article class="mv3-card mv3-action-card">
     <div class="mv3-card-heading"><span class="mv3-symbol">${mobileIcon(icon,18)}</span>
       <span class="mv3-tag ${level}">${safe(label)}</span></div>
     <strong>${safe(title)}</strong><p>${safe(detail)}</p>
     <div class="mv3-card-bottom"><span>Action à traiter</span>
       <button type="button" class="mv3-link" onclick="${action.replace(/"/g,'&quot;')}">Ouvrir ${mobileIcon('chevron',15)}</button></div>
     </article>`;
   return `<div class="mv3-root mv3-tasks">
     <header class="mv3-heading"><span class="mv3-overline">ESPACE FORMATEUR</span>
       <h1>À faire<span class="mv3-accent">.</span></h1>
       <p>Propositions, livrables et calls à préparer</p></header>
     <div class="mv3-section-heading"><h2>Mes actions</h2><span class="mv3-count">${count}</span></div>
     <div class="mv3-stack">
       ${proposals.map(p=>{const ss=sessionById(p.sessionId),f=ss&&formOf(ss);return f?item('missions','Répondre à une proposition',clientOf(f).name+' · '+fmtDate(ss.date),
         "dashboardGo('trainer-missions','proposals')",'À répondre','priority'):''}).join('')}
       ${docs.map(d=>item('docs','Livrable à compléter',d.title,
         "dashboardGo('trainer-docs','open')",'À compléter','priority')).join('')}
       ${calls.map(r=>{const f=formations.find(f=>f.id===r.formationId);return item('call','Préparer le call de cadrage',
         clientOf(f).name+' · '+fmtDate(r.date)+' · '+r.start+'–'+r.end,
         'mobileV3OpenConfirmedCall('+JSON.stringify(r.formationId)+')','Confirmé')}).join('')}
       ${count? '':'<div class="mv3-card mv3-empty">Aucune action en attente pour le moment.</div>'}
     </div>
     <div class="mv3-note">Les actions sont issues des dossiers du Hub. Les confirmations de cadrage et notifications sont locales à cette démonstration.</div>
   </div>`;
 }
 window.mobileV3OpenConfirmedCall=id=>{
   if(state.role!=='formateur')return;
   state.scopingTrainerSelected=id;
   state.scopingTrainerMobileDetail=true;
   go('trainer-scoping');
 };
 window.mobileV3TaskFilter = filter => {
   if(!['Tout','Cadrage','Staffing','Livrables','Formations'].includes(filter)) return;
   state.mobileV3TaskFilter = filter;
   render();
 };
 const originalValid = validPages;
 validPages = function(role){
   const pages = originalValid(role);
   return role === 'amo' ? [...pages,'mobile-tasks'] : [...pages,'trainer-tasks'];
 };
 const oldPageContent = pageContent;
 pageContent = function(){
   if(isMobile()){
     if(state.role==='amo' && state.page==='home') return amoMobileHome();
     if(state.role==='amo' && state.page==='mobile-tasks') return amoMobileTasks();
     if(state.role==='formateur' && state.page==='trainer-home') return trainerMobileHome();
     if(state.role==='formateur' && state.page==='trainer-tasks') return trainerMobileTasks();
   }
   if(state.role==='formateur' && state.page==='trainer-tasks') return trainerHome();
   return oldPageContent();
 };
 const oldMobileTabItems=mobileTabItems;
 mobileTabItems=function(trainer){
   return trainer ? [
     ['trainer-home','home','Accueil'],
     ['trainer-tasks','list','À faire'],
     ['trainer-calendar','calendar','Agenda'],
     ['trainer-scoping','call','Cadrage'],
     ['more','more','Plus']
   ] : [
     ['home','home','Accueil'],
     ['planning','calendar','Agenda'],
     ['mobile-tasks','list','À faire'],
     ['scoping-calls','call','Cadrage'],
     ['more','more','Plus']
   ];
 };
 const oldMobileIsActive=mobileIsActive;
 mobileIsActive=function(key,trainer){
   if(trainer&&key==='more')return Boolean(state.mobileMore)||['trainer-missions','trainer-docs','trainer-folder','trainer-profile'].includes(state.page);
   if(!trainer && key==='more'){
     return Boolean(state.mobileMore) || ['staffing','documents','formations','formation-detail','session-detail','trainers','trainer-detail','clients','client-detail','reporting'].includes(state.page);
   }
   return oldMobileIsActive(key,trainer);
 };
 mobileMoreSheet=function(){
   if(!state.mobileMore)return '';
   const trainer=state.role==='formateur';
   const choices=trainer
     ?[['trainer-missions','missions','Missions','Propositions et interventions'],['trainer-docs','docs','Livrables','Mes documents et dépôts'],['trainer-profile','profile','Profil','Mon profil formateur']]
     :[['staffing','staff','Staffing','Sessions et affectations'],['formations','missions','Formations','Dossiers et sessions'],['clients','clients','Clients','Annuaire et historique'],['trainers','trainers','Formateurs','Profils et compétences'],['documents','docs','Livrables','Documents et bilans'],['reporting','reporting','Reporting','Indicateurs et Monthly']];
   return `<div class="mobile-sheet-overlay" role="presentation" onclick="if(event.target===this)closeMobileMore()">
     <section class="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Explorer le Hub">
       <div class="mobile-sheet-grip" aria-hidden="true"></div>
       <div class="mobile-sheet-heading"><h2>Explorer le Hub</h2>
       <button type="button" class="mobile-sheet-close" aria-label="Fermer" onclick="closeMobileMore()">${mobileIcon('close',20)}</button></div>
       <div class="mobile-more-list">${choices.map(([page,icon,title,desc])=>`<button type="button" onclick="go('${page}')">
         <span class="more-section-icon">${mobileIcon(icon,20)}</span><span class="grow"><strong>${title}</strong><small>${desc}</small></span>
         ${mobileIcon('chevron',19)}</button>`).join('')}</div>
       <div class="mobile-more-settings"><label for="mobile-role-switch">Changer de profil démo</label>
         <select class="field" id="mobile-role-switch" onchange="setRole(this.value)">
           <option value="amo" ${!trainer?'selected':''}>AMO / Interne</option>
           ${trainers.map(t=>`<option value="trainer-${t.id}" ${trainer&&t.id===state.trainerId?'selected':''}>${safe(trainerOptionLabel(t))} · Formateur</option>`).join('')}
         </select>
         <button type="button" onclick="resetDemo()">Réinitialiser les données fictives</button>
       </div></section></div>`;
 };
 // Preserve deep links into a selected cadrage dossier and the existing go() behavior.
 // Refresh after all overrides are registered, including on a direct page reload.
 if(document.getElementById('app')) render();
 const media = window.matchMedia('(max-width: 640px)');
 if(typeof media.addEventListener === 'function'){
   media.addEventListener('change', () => render());
 }
})();
