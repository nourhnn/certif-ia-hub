function modalView(){
 const modal=state.modal;
 const staffDecision=m=>staffDecisionPanel(m.kind,m.id);
 const inbox=()=>operationsInboxPanel();
 const folder=m=>modalBox('Dossier de livrables',m.kind==='folder'?'Gestion interne des documents et relances':'Documents attendus pour vos missions',docFolder(m.id,m.kind==='trainer-folder')+`<div class="modal-actions"><button class="secondary" onclick="closeModal()">Fermer</button></div>`);
 const upload=m=>uploadPanel(m.id,m.kind==='upload-internal');
 const handlers={
   reschedule:sessionEditDialog,
   'reschedule-formation':m=>formationRescheduleDialog(m.id),
   'edit-session':sessionEditDialog,
   'prepare-proposal':()=>proposalModal(),
   'whatsapp-draft':m=>whatsAppPanel(m.id),
   'client-presentation-message':()=>clientPresentationMessage(),
   'amo-milestones':()=>amoMilestonesPanel(),
   'agenda-conflicts':()=>agendaConflictPanel(),
   'hub-search':()=>hubSearchPanel(),
   'hub-settings':()=>hubSettingsPanel(),
   'hub-terms':()=>hubTermsPanel(),
   'client-fiche-more':()=>clientFicheMorePanel(),
   'client-fiche-contact':m=>clientFicheContactPanel(m.id),
   'google-calendar':()=>modalBox('Connexion Google Agenda','La connexion à un compte Google sera disponible quand la synchronisation aura été configurée.',`<div class="modal-actions"><button class="primary" onclick="closeModal()">Fermer</button></div>`),
   'trainer-feedback':m=>trainerFeedbackModal(m.id),
   'create-extra-deliverable':m=>extraDeliverablePanel(m.id),
   'document-preview':m=>documentPreview(m.id),
   'amo-notifications':inbox,
   'trainer-notifications':inbox,
   'trainer-staffing':m=>trainerStaffingPanel(m.id),
   'trainer-observation':m=>trainerObservationPanel(m.id),
   ...Object.fromEntries(window.HubCore.staffDecisionKinds.map(kind=>[kind,staffDecision])),
   'agenda-formation':m=>agendaFormationDetails(m.id),
   availability:calendarEventModal,
   'calendar-event':calendarEventModal,
   matching:m=>matchingDetailsModal(m.id),
   folder,
   'trainer-folder':folder,
   'mission-info':m=>(state.role==='amo'||trainerSessionAccess(m.id))&&sessionById(m.id)?missionInfoDialog(m):'',
   'mission-contacts':m=>(state.role==='amo'||trainerSessionAccess(m.id))&&sessionById(m.id)?missionContactsDialog(m):'',
   upload,
   'upload-internal':upload,
   review:m=>db.deliverables.some(d=>d.id===m.id)?reviewDocumentDialog(m):'',
 };
 const content=window.HubCore.routeDialog(state.role,modal,handlers);
 return window.HubComponents.renderDialog(modal.kind,content,isOperationalModal(modal.kind));
}
