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
 window.HubRender.pagePipeline.register('mobile',function(next){
   if(isMobile()){
     if(state.role==='amo' && state.page==='mobile-tasks') return amoMobileTasks();
     if(state.role==='formateur' && state.page==='trainer-tasks') return trainerMobileTasks();
   }
   if(state.role==='formateur' && state.page==='trainer-tasks') return trainerHome();
   return next();
 });

 window.HubExtensions.mobileMoreSheet.register(function(base){
   if(!state.mobileMore)return '';
   if(state.role==='amo')return hubAmoMoreSheet();
   const trainer=state.role==='formateur';
   const choices=trainer
     ?[['trainer-tasks','list','À faire','Actions et échéances'],['trainer-profile','profile','Profil','Mon profil formateur']]
     :[['mobile-tasks','list','À faire','Actions et échéances'],['formations','missions','Formations','Dossiers et sessions'],['clients','clients','Clients','Annuaire et historique'],['trainers','trainers','Formateurs','Profils et compétences'],['documents','docs','Livrables','Documents et bilans'],['reporting','reporting','Reporting','Indicateurs et Monthly']];
   return `<div class="mobile-sheet-overlay" role="presentation" onclick="if(event.target===this)closeMobileMore()">
     <section class="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Explorer le Hub">
       <div class="mobile-sheet-grip" aria-hidden="true"></div>
       <div class="mobile-sheet-heading"><h2>Explorer le Hub</h2>
       <button type="button" class="mobile-sheet-close" aria-label="Fermer" onclick="closeMobileMore()">${mobileIcon('close',20)}</button></div>
       <div class="mobile-more-list">${choices.map(([page,icon,title,desc])=>`<button type="button" onclick="go('${page}')">
         <span class="more-section-icon">${mobileIcon(icon,20)}</span><span class="grow"><strong>${title}</strong><small>${desc}</small></span>
         ${mobileIcon('chevron',19)}</button>`).join('')}</div>
       ${window.HubRuntime.mode==='real'?`<div class="mobile-more-settings"><p class="side-note">${safe(hubAccountLabel())} · Bêta privée</p><button type="button" onclick="hubSignOut()">Se déconnecter</button></div>`:''}
       <div class="mobile-more-settings" ${window.HubRuntime.mode==='real'?'hidden':''}><label for="mobile-role-switch">Changer de profil démo</label>
         <select class="field" id="mobile-role-switch" onchange="setRole(this.value)">
           <option value="amo" ${!trainer?'selected':''}>AMO / Interne</option>
           ${trainers.map(t=>`<option value="trainer-${t.id}" ${trainer&&t.id===state.trainerId?'selected':''}>${safe(trainerOptionLabel(t))} · Formateur</option>`).join('')}
         </select>
         <button type="button" onclick="resetDemo()">Réinitialiser les données fictives</button>
       </div></section></div>`;
 });
 // Preserve deep links into a selected cadrage dossier and the existing go() behavior.
 // Refresh after all overrides are registered, including on a direct page reload.
 if(document.getElementById('app')) render();
 const media = window.matchMedia('(max-width: 640px)');
 if(typeof media.addEventListener === 'function'){
   media.addEventListener('change', () => render());
 }
})();
