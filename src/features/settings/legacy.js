'use strict';
// Transitional classic script; declarations shared until ES module migration.
const hubAppearance={
  white:{label:'Blanc',folder:'assets/icons/white/',color:'#f8f5ff',manifest:'manifest-blanc.webmanifest'},
  violet:{label:'Violet',folder:'assets/icons/',color:'#6632bb',manifest:'manifest.webmanifest'},
  gradient:{label:'Dégradé',folder:'assets/icons/gradient/',color:'#28206d',manifest:'manifest-degrade.webmanifest'}
};

function applyHubAppearance(key){
  const choice=Object.hasOwn(hubAppearance,key)?key:'violet';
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
  return document.documentElement.dataset.hubAppearance||'violet';
}

function chooseHubAppearance(key){
  if(!Object.hasOwn(hubAppearance,key))return;
  applyHubAppearance(key);
  try{localStorage.setItem('certifia-hub-appearance',key)}catch(e){}
  render();
  $('hub-icon-'+key)?.focus();
  $('appearance-status').textContent='Variante sélectionnée : '+hubAppearance[key].label+'.';
}

function settingsButton(){
  return `<button type="button" class="hub-settings-button" aria-label="Réglages" title="Réglages" onclick="openHubSettings()">${mobileIcon('settings',21)}</button>`;
}

function openHubSettings(){
  prepareHubCharterDownload();
  openModal('hub-settings');
  $('settings-heading')?.focus();
}

function hubSettingsPanel(){
  const selected=currentHubAppearance(),theme=currentHubTheme();
  return `<h2 id="settings-heading" tabindex="-1">Réglages</h2>
    <fieldset class="theme-field"><legend>Thème</legend>
      <div class="theme-options">${[['light','Clair','sun'],['dark','Sombre','moon'],['auto','Automatique','display']].map(([key,label,icon])=>`<label class="theme-option"><input id="hub-theme-${key}" name="hub-theme" type="radio" value="${key}" ${theme===key?'checked':''} onchange="chooseHubTheme(this.value)"><span class="theme-option-content">${mobileIcon(icon,21)}<strong>${label}</strong></span></label>`).join('')}</div>
      <p class="item-sub">Automatique suit le thème de ton appareil. Tes réglages sont enregistrés sur cet appareil.</p>
    </fieldset>
    <fieldset class="appearance-field"><legend>Icône et couleur du Hub</legend>
      <div class="appearance-options">${Object.entries(hubAppearance).map(([key,item])=>`<label class="appearance-option" for="hub-icon-${key}">
        <input id="hub-icon-${key}" name="hub-icon" type="radio" value="${key}" ${selected===key?'checked':''} onchange="chooseHubAppearance(this.value)">
        <img src="${item.folder}pwa-192.png" width="64" height="64" alt=""><strong>${item.label}</strong>
      </label>`).join('')}</div>
      <p class="item-sub">Sur mobile, pour changer l’icône de l’écran d’accueil, supprime le raccourci du Hub, retourne sur le site dans ton navigateur, puis réinstalle l’application depuis le site web.</p>
      <div class="sr-announcement" id="appearance-status" role="status"></div>
    </fieldset>
    <section class="settings-documents" aria-label="Tests de démonstration">
      <h3>Données de test</h3>
      <p class="item-sub">Laurent · Groupe Atlas · session du jour, J1 et J2 à compléter. Laurent · session passée, retour envoyé. Sophie · Atelier Cobalt, brouillon à reprendre.</p>
      <button class="secondary" onclick="resetDemo()">Réinitialiser les données fictives</button>
    </section>
    <section class="settings-documents" aria-label="Informations et documents">
      <h3>Informations et documents</h3>
      <a class="settings-document" href="https://www.certif-ia.fr/legal/mentions-l%C3%A9gales" target="_blank" rel="noopener noreferrer"><span>${mobileIcon('docs',18)}</span><div><strong>Mentions légales</strong><small>Site officiel de Certif-IA</small></div>${mobileIcon('chevron',18)}</a>
      <details class="settings-document settings-terms"><summary><span>${mobileIcon('docs',18)}</span><div><strong>Conditions d’utilisation</strong><small>Version de démonstration</small></div>${mobileIcon('chevron',18)}</summary>
        <div class="settings-terms-body"><p>Ce Hub permet de tester les parcours AMO et formateur avec des données fictives. Utilisez des informations et des fichiers de démonstration.</p>
        <p>Les réglages, les modifications et les fichiers importés sont conservés dans le navigateur de cet appareil. Les propositions et notifications sont simulées dans le Hub.</p></div>
      </details>
      <a class="settings-document" href="${hubCharterFile}" download="${hubCharterFilename}" onclick="saveHubCharter(event)"><span>${mobileIcon('docs',18)}</span><div><strong>Charte de collaboration Certif-IA</strong><small>Télécharger le PDF · Version 2026</small></div>${mobileIcon('download',18)}</a>
    </section>`;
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

