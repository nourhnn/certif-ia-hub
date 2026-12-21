'use strict';
// Transitional classic script; declarations shared until ES module migration.
const hubAppearance={
  white:{label:'Blanc',folder:'assets/icons/white/',color:'#f8f5ff',manifest:'manifest-blanc.webmanifest'},
  violet:{label:'Violet',folder:'assets/icons/',color:'#6632bb',manifest:'manifest.webmanifest'},
  gradient:{label:'Dégradé',folder:'assets/icons/gradient/',color:'#28206d',manifest:'manifest-degrade.webmanifest'}
};

function applyHubAppearance(key){
  const choice=Object.hasOwn(hubAppearance,key)?key:'gradient';
  const appearance=hubAppearance[choice];
  document.documentElement.dataset.hubAppearance=choice;
  applyHubTheme(currentHubTheme());
  document.querySelector('link[rel="manifest"]').setAttribute('href',appearance.manifest);
  if(!document.querySelector('link[data-hub-icon]')){
    document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]').forEach(link=>link.remove());
    for(const [file,sizes,rel] of [
      ['favicon.ico','16x16 32x32 48x48','icon'],
      ...[16,32,48].map(size=>[`favicon-${size}.png`,`${size}x${size}`,'icon']),
      ['apple-touch-icon.png','180x180','apple-touch-icon']
    ]){
      const link=document.createElement('link');
      link.rel=rel;
      link.setAttribute('sizes',sizes);
      link.dataset.hubIcon=file;
      document.head.append(link);
    }
  }
  document.querySelectorAll('link[data-hub-icon]').forEach(link=>{
    const file=link.dataset.hubIcon;
    link.setAttribute('href',file==='favicon.ico'&&choice==='violet'?file:appearance.folder+file);
  });
}

function currentHubAppearance(){
  return document.documentElement.dataset.hubAppearance||'gradient';
}

function settingsButton(){
  return `<button type="button" class="hub-settings-button" aria-label="Réglages" title="Réglages" onclick="openHubSettings()">${mobileIcon('settings',21)}</button>`;
}

function openHubSettings(){
  prepareHubCharterDownload();
  openModal('hub-settings');
  $('settings-heading')?.focus();
}

function referenceSheetGrip(close){
  return `<button type="button" class="reference-sheet-grip" aria-label="Fermer en glissant"
    onclick="${close}" onpointerdown="this.dataset.start=event.clientY;this.setPointerCapture(event.pointerId)"
    onpointerup="if(event.clientY-Number(this.dataset.start)>45){${close}}"></button>`;
}

function referenceSheetHeader(title,close,id=''){
  return `<header class="reference-sheet-header"><button type="button" class="reference-sheet-close" onclick="${close}">Fermer</button>
    <h2 ${id?`id="${id}" tabindex="-1"`:''}>${title}</h2><span></span></header>`;
}

function referenceInitials(name){
  return name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join('').toUpperCase();
}

function referenceSheetRow({title,subtitle='',icon='',trailing='',initials='',photo='',large=false,danger=false,action='',href='',download=''}){
  const tag=href?'a':action?'button':'div';
  const navigation=href?`href="${esc(href)}" ${download?`download="${esc(download)}"`:'target="_blank" rel="noopener noreferrer"'}`:'';
  return `<${tag} class="reference-sheet-row" ${tag==='button'?'type="button"':''} ${navigation} ${action?`onclick="${action}"`:''}>
    ${photo?`<span class="reference-avatar reference-avatar-photo ${large?'reference-avatar-large':''}" aria-hidden="true"><img src="${esc(photo)}" alt=""></span>`:initials?`<span class="reference-avatar ${large?'reference-avatar-large':''}" aria-hidden="true">${esc(initials)}</span>`:icon?`<span class="reference-sheet-icon ${danger?'reference-sheet-danger':''}">${mobileIcon(icon,16)}</span>`:''}
    <span class="reference-sheet-copy"><strong ${large?'class="reference-profile-name"':''}>${esc(title)}</strong>${subtitle?`<small>${esc(subtitle)}</small>`:''}</span>
    ${trailing?mobileIcon(trailing,15):''}
  </${tag}>`;
}

function referenceSheetGroup(title,rows){
  return `${title?`<h3 class="reference-sheet-label">${title}</h3>`:''}<div class="reference-sheet-group">${rows.join('')}</div>`;
}

function hubAmoMoreSheet(){
  if(!state.mobileMore||state.role!=='amo')return '';
  const choices=[
    ['documents','docs','Livrables & bilans'],['formations','missions','Formations'],
    ['trainers','trainers','Formateurs'],['clients','clients','Clients'],['reporting','reporting','Monthly AMO']
  ];
  return `<div class="mobile-sheet-overlay reference-sheet-overlay" role="presentation" onclick="if(event.target===this)closeMobileMore()">
    <section class="mobile-more-sheet reference-sheet" role="dialog" aria-modal="true" aria-label="Plus">
      ${referenceSheetGrip('closeMobileMore()')}
      ${referenceSheetHeader('Plus','closeMobileMore()')}
      <div class="reference-sheet-body">
        ${hubRealMode()
          ?referenceSheetGroup('',[referenceSheetRow({title:'Mon compte',subtitle:'AMO · Espace interne',initials:hubAccountInitials(),large:true,trailing:'chevron',action:'openSettingsFromMore()'})])
          :referenceSheetGroup('',[referenceSheetRow({title:'Nour Hannachi',subtitle:'AMO · Espace interne',initials:'NH',large:true,trailing:'chevron',action:'openSettingsFromMore()'})])}
        ${referenceSheetGroup('Pages',choices.map(([page,icon,title])=>referenceSheetRow({title,icon,trailing:'chevron',action:`go('${page}')` })))}
        ${hubRealMode()
          ?referenceSheetGroup('Réglages',[referenceSheetRow({title:'Réglages',icon:'settings',trailing:'chevron',action:'openSettingsFromMore()'})])+hubSignOutRow()
          :referenceSheetGroup('Réglages',[
          referenceSheetRow({title:'Apparence et profil de démonstration',icon:'settings',trailing:'chevron',action:'openSettingsFromMore()'}),
          referenceSheetRow({title:'Passer en espace Formateur',subtitle:'Démo uniquement : pas un contrôle d’accès',icon:'swap',action:'swapHubDemoRole()'})
        ])}
      </div>
    </section>
  </div>`;
}

function hubRealMode(){return window.HubRuntime?.mode==='real';}

function hubSignOutRow(){
  return `<div class="reference-sheet-group reference-signout-group"><button type="button" class="reference-signout" onclick="hubSignOut()">${mobileIcon('logout',18)}<span>Se déconnecter</span></button></div>`;
}

function openSettingsFromMore(){
  state.mobileMore=false;
  openHubSettings();
}

function swapHubDemoRole(){
  setRole(state.role==='amo'?'trainer-'+state.trainerId:'amo');
}

function hubSettingsPanel(){
  const trainer=state.role==='formateur';
  const person=trainer?trainerById(state.trainerId):null;
  const theme=currentHubTheme();
  const real=hubRealMode();
  const preview=hubMobilePreviewEmbedded();
  const profileOrder=[1,4,5,2,3,6];
  const order=id=>profileOrder.indexOf(id)<0?profileOrder.length:profileOrder.indexOf(id);
  const profiles=[...trainers].sort((a,b)=>order(a.id)-order(b.id));
  return `<div class="reference-settings">
    ${referenceSheetGrip('closeModal()')}
    ${referenceSheetHeader('Réglages','closeModal()','settings-heading')}
    <div class="reference-sheet-body">
      ${person?referenceSheetGroup('',[referenceSheetRow({title:person.name,subtitle:'Mon profil'+(person.email?' · '+person.email:''),initials:referenceInitials(person.name),photo:db.profiles?.[person.id]?.photo||'',large:true,trailing:'chevron',action:"go('trainer-profile')"})]):''}
      <h3 class="reference-sheet-label">Apparence</h3>
      <div class="reference-segment" role="group" aria-label="Apparence">${[['auto','Auto'],['light','Clair'],['dark','Sombre']].map(([key,label])=>`
        <button id="hub-theme-${key}" type="button" aria-pressed="${theme===key}" onclick="setReferenceTheme('${key}')">${label}</button>`).join('')}</div>
      ${real?'':referenceSheetGroup('Profil de démonstration',[
        referenceSheetRow({title:'AMO / Espace interne',initials:'NH',trailing:trainer?'':'check',action:"setRole('amo')"}),
        ...profiles.map(item=>referenceSheetRow({title:'Formateur · '+item.name,initials:referenceInitials(item.name),trailing:trainer&&item.id===state.trainerId?'check':'',action:`setRole('trainer-${Number(item.id)}')`}))
      ])}
      ${referenceSheetGroup('Informations et documents',[
        referenceSheetRow({title:'Mentions légales',subtitle:'Site officiel de Certif-ia',icon:'docs',trailing:'link',href:'https://www.certif-ia.fr/legal/mentions-l%C3%A9gales'}),
        referenceSheetRow({title:'Conditions d’utilisation',subtitle:real?'Version 1.1 · bêta privée':'Version 1.0 · projet à valider · mode démonstration actif',icon:'edit',trailing:'chevron',action:"openModal('hub-terms')"}),
        referenceSheetRow({title:'Charte de collaboration Certif-ia',subtitle:'Télécharger le PDF · Version 2026',icon:'docs',trailing:'download',href:hubCharterFile,download:hubCharterFilename,action:'saveHubCharter(event)'})
      ])}
      ${real?hubSignOutRow():referenceSheetGroup('Affichage',[
        referenceSheetRow({title:preview?'Revenir à l’affichage normal':'Aperçu mobile (iPhone)',icon:preview?'display':'mobile',action:'toggleHubMobilePreview()'}),
        ...(trainer?[referenceSheetRow({title:'Passer en espace AMO',subtitle:'Démo uniquement : pas un contrôle d’accès',icon:'swap',action:'swapHubDemoRole()'})]:[]),
        referenceSheetRow({title:'Réinitialiser la démo',icon:'reset',danger:true,action:'resetDemo()'})
      ])}
      ${real?'':'<p class="reference-sheet-foot">La séparation AMO / Formateur de la maquette n’est pas une sécurité : une vraie authentification sera nécessaire.</p>'}
    </div>
  </div>`;
}

function setReferenceTheme(theme){
  chooseHubTheme(theme);
  document.querySelectorAll('.reference-segment button').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.id==='hub-theme-'+theme));
  });
}

function hubMobilePreviewEmbedded(){
  return window.parent!==window&&new URLSearchParams(location.search).has('hub-mobile-preview');
}

function toggleHubMobilePreview(){
  if(hubMobilePreviewEmbedded()){
    window.parent.closeHubMobilePreview();
    return;
  }
  if($('hub-mobile-preview'))return;
  closeModal();
  const url=new URL(location.href);
  url.searchParams.set('hub-mobile-preview','1');
  const dialog=document.createElement('dialog');
  dialog.id='hub-mobile-preview';
  dialog.setAttribute('aria-label','Aperçu mobile');
  dialog.innerHTML=`<button type="button" class="reference-preview-exit">Quitter l’aperçu</button>
    <iframe title="Certif-ia Hub sur iPhone"></iframe>`;
  dialog.querySelector('iframe').src=url.href;
  dialog.querySelector('button').onclick=closeHubMobilePreview;
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeHubMobilePreview();});
  document.body.append(dialog);
  dialog.showModal();
}

function closeHubMobilePreview(){
  const preview=$('hub-mobile-preview');
  if(!preview)return;
  preview.close();
  preview.remove();
  location.reload();
}

function hubTermsPanel(){
  return `<div class="reference-settings reference-terms">${referenceSheetGrip('openHubSettings()')}${referenceSheetHeader('Conditions d’utilisation','openHubSettings()')}
  <div class="reference-sheet-body">${hubRealMode()?`<div class="cgu-demo cgu-beta"><b>${mobileIcon('warning',14)} Bêta privée</b><p>Vous utilisez une version bêta du Hub, ouverte à un groupe restreint d’invités. Elle fonctionne avec les <strong>données réelles</strong> de Certif-ia : les règles de confidentialité ci-dessous s’appliquent pleinement.</p><p>Certaines fonctions sont encore en cours de branchement : des informations peuvent manquer, être incomplètes ou ne pas encore être enregistrées (par exemple les disponibilités saisies à la main). Une erreur ou un manque se signale à Nour Hannachi, qui pilote la bêta.</p><p>Google Agenda : si vous le connectez, le Hub lit uniquement vos créneaux occupés, jamais le contenu de vos rendez-vous. Vous pouvez retirer ce partage à tout moment.</p></div>`:`<div class="cgu-demo"><b>${mobileIcon('warning',14)} Version de démonstration</b><p>Ce Hub permet de tester les parcours AMO et formateur avec des données fictives. Utilisez uniquement des informations et des fichiers de démonstration.</p><p>Les réglages, les modifications et les fichiers importés sont conservés dans le navigateur de cet appareil. Les propositions et notifications sont simulées dans le Hub : aucun message n’est envoyé.</p></div>`}
<p class="s" style="margin:14px 0 4px">${hubRealMode()?'Version 1.1 · bêta privée · 21 décembre 2026':'Version 1.0 · décembre 2026'} · <b>projet à valider par Certif-ia</b> avant un usage hors bêta. Les éléments entre crochets sont à compléter.</p>
<section class="reference-terms-section"><h3><span>1</span>Objet</h3><p>Certif-ia Hub est l’outil interne de Certif-ia pour organiser les formations : suivi des clients, staffing, calls de cadrage, livrables, planning et évaluations. Les présentes conditions fixent les règles d’accès et d’usage applicables à tous les utilisateurs : équipes Certif-ia (AMO, AMF, opérations) et formateurs.</p><p>Utiliser le Hub vaut acceptation de ces conditions et de la Charte de collaboration Certif-ia, qui prévaut en cas de contradiction sur la relation avec le formateur.</p></section>
<section class="reference-terms-section"><h3><span>2</span>Accès et compte</h3><ul><li>L’accès est personnel, nominatif et non cessible. Il est ouvert par Certif-ia et peut être suspendu à tout moment.</li><li>Vous protégez vos identifiants et vous déconnectez sur un appareil partagé.</li><li>Chaque utilisateur n’accède qu’aux informations nécessaires à son rôle. Un formateur ne voit que ses propositions, ses missions et les documents qui lui sont communiqués.</li><li>Toute perte, tout vol ou tout accès suspect est signalé sans délai à [contact sécurité à compléter].</li></ul></section>
<section class="reference-terms-section"><h3><span>3</span>Confidentialité</h3><ul><li>Les informations sur les clients (identité, contacts, audits, notes de cadrage, programmes, évaluations) et sur Certif-ia (tarifs, TJM, classements, observations internes) sont confidentielles.</li><li>Elles servent uniquement à préparer et réaliser les missions confiées. Il est interdit de les copier, exporter, transférer ou partager hors du Hub et des outils autorisés par Certif-ia.</li><li>Cette obligation continue après la fin de la collaboration, pendant [durée à compléter].</li></ul></section>
<section class="reference-terms-section"><h3><span>4</span>Données personnelles</h3><p>Certif-ia, responsable du traitement, traite les données des utilisateurs, des clients et des participants pour gérer les formations, le staffing, la facturation et la qualité, sur la base du contrat et de son intérêt légitime.</p><ul><li>Ne saisissez que les données strictement utiles. N’y mettez ni données sensibles (santé, opinions, etc.) ni commentaires sans lien avec la mission.</li><li>Les disponibilités déclarées sont visibles par les équipes Certif-ia. Les agendas personnels ne sont jamais affichés : seuls les créneaux déclarés et, si vous connectez Google Agenda, vos créneaux libres ou occupés le sont, sans titre, lieu ni participant.</li><li>Un formateur affecté à une mission voit le contact client de cette mission (nom, fonction, coordonnées professionnelles) pour la préparer : il ne l’utilise qu’à cette fin.</li><li>Durées de conservation : [à compléter]. Hébergement : [à compléter].</li><li>Vous pouvez exercer vos droits d’accès, de rectification, d’effacement, de limitation et d’opposition auprès de [contact RGPD à compléter], et saisir la CNIL.</li></ul></section>
<section class="reference-terms-section"><h3><span>5</span>Usages interdits</h3><ul><li>Déposer des fichiers malveillants, contournés ou sans droit d’usage.</li><li>Accéder ou tenter d’accéder à des données qui ne vous sont pas destinées, ou tester la sécurité du Hub sans autorisation écrite.</li><li>Saisir des informations fausses, notamment sur vos disponibilités, vos compétences ou vos livrables.</li><li>Utiliser les contenus du Hub pour démarcher directement les clients de Certif-ia en dehors du cadre prévu par la Charte.</li></ul></section>
<section class="reference-terms-section"><h3><span>6</span>Documents et propriété intellectuelle</h3><p>Vous garantissez disposer des droits sur les documents que vous déposez. Les supports, programmes et bilans produits pour une mission sont soumis aux règles de la Charte de collaboration et du contrat applicable. Le Hub, sa marque et ses contenus restent la propriété de Certif-ia.</p></section>
<section class="reference-terms-section"><h3><span>7</span>Intelligence artificielle</h3><p>Les fonctions d’IA du Hub (synthèses, suggestions de staffing) assistent l’utilisateur et ne décident jamais à sa place : chaque proposition, validation ou envoi reste une décision humaine. Les résultats peuvent être inexacts et doivent être vérifiés. Ne soumettez à ces fonctions que les données nécessaires.</p></section>
<section class="reference-terms-section"><h3><span>8</span>Disponibilité et responsabilité</h3><p>Certif-ia fait ses meilleurs efforts pour assurer le fonctionnement du Hub, sans garantir une disponibilité continue. Les intégrations externes (agenda, CRM, stockage) dépendent de services tiers. Vous restez responsable des actions réalisées avec votre compte.</p></section>
<section class="reference-terms-section"><h3><span>9</span>Manquements</h3><p>Un usage contraire à ces conditions ou à la Charte peut entraîner la suspension de l’accès, un carton dans le suivi interne et, selon la gravité, la fin de la collaboration, sans préjudice d’autres recours.</p></section>
<section class="reference-terms-section"><h3><span>10</span>Évolution des conditions</h3><p>Ces conditions peuvent évoluer. Les utilisateurs sont informés de toute modification importante dans le Hub, et une nouvelle acceptation peut être demandée.</p></section>
  <p class="reference-sheet-foot">Texte de travail : à faire relire par un juriste avant usage opérationnel.</p></div></div>`;
}

const hubCharterFile='assets/documents/charte-collaboration-certif-ia-2026.pdf';
const hubThemeSettings=window.HubCore.createThemeSettings(
  document,
  window.matchMedia('(prefers-color-scheme: dark)'),
  ()=>(hubAppearance[document.documentElement.dataset.hubAppearance]||hubAppearance.violet).color
);
const {current:currentHubTheme,apply:applyHubTheme}=hubThemeSettings;
function chooseHubTheme(value){hubThemeSettings.choose(value,()=>localStorage)}
let hubCharterDownload;
let hubCharterShareFile;
const hubCharterFilename='Charte-Collaboration-Certif-ia-2026.pdf';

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

