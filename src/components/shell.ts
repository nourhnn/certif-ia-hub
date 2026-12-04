import {escapeHtml as esc} from '../utils/html';
import {mobileIcon} from './icons';
import {activeNavigationPage, type NavItem} from './navigation';
export function renderMobileDock(items:readonly NavItem[],activePage:string | undefined, counts:Readonly<Record<string,number>>={}):string {return `<nav class="mobile-dock" aria-label="Navigation principale sur téléphone">${items.map(([key,icon,label])=>`<button type="button" class="mobile-dock-item ${key===activePage?'is-active':''}" ${key===activePage?'aria-current="page"':''} aria-label="${esc(label)}" onclick="${key==='more'?'openMobileMore()':`go('${esc(key)}')`}"><span class="mobile-dock-icon">${mobileIcon(icon,22)}</span><span class="mobile-dock-label">${esc(label)}</span>${counts[key]?`<span class="mobile-dock-count" aria-hidden="true">${counts[key]}</span>`:''}</button>`).join('')}</nav>`;}
export function renderMobileHead(input:{trainer:boolean;title:string;back:boolean;target:string;logoFolder:string;actionsHtml:string;scopingBack?:boolean;referenceHead?:boolean}):string{
 const {trainer,title,back,target,logoFolder,actionsHtml,scopingBack,referenceHead}=input;
 const action=scopingBack?'scopingBackToList()':`go('${esc(target)}')`;
 return `<div class="mobile-app-head">${referenceHead&&!back?'':`<button class="mobile-brand-button${back?' mobile-back-button':''}" aria-label="${back?(target==='staffing'&&!scopingBack?'Retour au staffing':'Retour à la liste'):'Aller à l’accueil'}" onclick="${action}">${back?mobileIcon('back',22):`<img src="${esc(logoFolder)}favicon-48.png" width="33" height="33" alt=""/>`}</button>`}<div class="mobile-head-center"><span class="mobile-head-eyebrow">${referenceHead&&trainer?'CERTIF-IA HUB · FORMATEUR':trainer?'PORTAIL FORMATEUR':'CERTIF-IA HUB · AMO'}</span><strong>${esc(title)}</strong></div><div class="mobile-header-actions">${actionsHtml}</div></div>`;
}
export function desktopNav(trainer:boolean):NavItem[]{
 return trainer?[['trainer-home','home','Mon espace'],['trainer-missions','missions','Mes missions'],['trainer-calendar','calendar','Mon agenda'],['trainer-scoping','call','Call de cadrage'],['trainer-docs','docs','Mes livrables']]:[['home','home','Vue d’ensemble'],['planning','calendar','Planning global'],['staffing','staff','Staffing assisté'],['scoping-calls','call','Calls de cadrage'],['documents','docs','Livrables & bilans'],['formations','missions','Formations'],['trainers','trainers','Formateurs'],['clients','clients','Clients'],['reporting','reporting','Monthly AMO']];
}
export function shellPageTitle(nav:readonly NavItem[],page:string):string{
 const extra:Record<string,string>={'trainer-profile':'Mon profil','trainer-folder':'Dossier de livrables','session-detail':'Session','formation-detail':'Formation','mobile-tasks':'À faire','trainer-tasks':'À faire'};
 return nav.find(n=>n[0]===page)?.[2]||(Object.hasOwn(extra,page)?extra[page]:'Détails');
}
export function renderDesktopNav(nav:readonly NavItem[],page:string,fromStaff=false):string{
 const activePage=activeNavigationPage(nav,page,{fromStaff});
 return nav.map(([p,ic,label])=>`<button class="${activePage===p?'active':''}" ${activePage===p?'aria-current="page"':''} onclick="go('${esc(p)}')"><span class="ic" aria-hidden="true">${mobileIcon(ic,18)}</span>${esc(label)}</button>`).join('');
}
export function decoratePageHeading(root: HTMLElement, page: string, trainer: boolean): void {
 const heading = root.querySelector('#main-content > .headline, #main-content h1');
 const items = desktopNav(trainer);
 const key = activeNavigationPage(items, page);
 const icon = items.find(([route]) => route === key)?.[1];
 if (!heading || !icon || heading.closest('.claude-home,.claude-docs,.reference-fiche,.reference-fiche-personal') || heading.querySelector('.ds-page-icon')) return;
 heading.insertAdjacentHTML('afterbegin', `<span class="ds-page-icon" aria-hidden="true">${mobileIcon(icon, 19)}</span>`);
}

export function renderBreadcrumbs(items:readonly (readonly [string,string?, ...unknown[]] | readonly (string|null|undefined)[])[]):string{
 return `<nav class="bread breadcrumbs" aria-label="Fil d’Ariane">${items.map(([label,action])=>action?`<button onclick="${esc(action)}">${esc(label)}</button>`:`<span aria-current="page">${esc(label)}</span>`).join('<span class="crumb-divider" aria-hidden="true">/</span>')}</nav>`;
}

export function renderMobileMoreSheet(input:{open:boolean;trainer:boolean;trainerId:number;trainers:readonly {id:number;label:string}[]}):string{
 if(!input.open)return '';
 const {trainer,trainerId,trainers}=input;
 const choices=trainer
  ?[['trainer-tasks','list','À faire','Actions et échéances'],['trainer-profile','profile','Profil','Mon profil formateur']]
  :[['mobile-tasks','list','À faire','Actions et échéances'],['documents','docs','Livrables','Documents et bilans'],['formations','missions','Formations','Dossiers et sessions'],['trainers','trainers','Formateurs','Annuaire & profils'],['clients','clients','Clients','Annuaire & historique'],['reporting','reporting','Monthly AMO','Rapport mensuel']];
 return `<div class="mobile-sheet-overlay" role="presentation" onclick="if(event.target===this)closeMobileMore()"><section class="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Tous les modules"><div class="mobile-sheet-grip" aria-hidden="true"></div><div class="mobile-sheet-heading"><h2>Explorer le Hub</h2><button type="button" aria-label="Fermer" class="mobile-sheet-close" onclick="closeMobileMore()">${mobileIcon('close',20)}</button></div><div class="mobile-more-list">${choices.map(([page,icon,title,desc])=>`<button type="button" onclick="go('${page}')"><span class="more-section-icon">${mobileIcon(icon,20)}</span><span class="grow"><strong>${title}</strong><small>${desc}</small></span>${mobileIcon('chevron',19)}</button>`).join('')}</div><div class="mobile-more-settings"><label for="mobile-role-switch">Changer de profil démo</label><select class="field" id="mobile-role-switch" onchange="setRole(this.value)"><option value="amo" ${!trainer?'selected':''}>AMO / Interne</option>${trainers.map(t=>`<option value="trainer-${t.id}" ${trainer&&t.id===trainerId?'selected':''}>${esc(t.label)} · Formateur</option>`).join('')}</select><button type="button" onclick="resetDemo()">Réinitialiser les données fictives</button></div></section></div>`;
}

export interface ShellInput {trainer:boolean;trainerId:number;fromStaff?:boolean;menuOpen:boolean;nav:readonly NavItem[];page:string;trainers:readonly {id:number;name:string}[];mobileHeadHtml:string;breadcrumbsHtml:string;searchHtml:string;notificationsHtml:string;settingsHtml:string;profilePhotoHtml:string;contentHtml:()=>string;dockHtml:()=>string;moreHtml:()=>string;modalHtml:()=>string}
/** HTML fragments are produced by trusted internal renderers; keep legacy evaluation order for content and overlays. */
export function renderAppShell(input:ShellInput):string{
 const {trainer,trainers}=input;
 const referenceShell=['home','trainer-home','trainer-calendar','documents','trainer-docs','client-detail','trainer-detail','trainer-profile'].includes(input.page);
 const logo=referenceShell
  ?'<img src="assets/agenda-logo-light.png" class="agenda-shell-logo agenda-shell-logo-light" alt="Certif-IA"><img src="assets/agenda-logo-dark.png" class="agenda-shell-logo agenda-shell-logo-dark" alt="Certif-IA">'
  :'<img src="assets/certifia-logo.png" class="brand-logo" alt="Certif-IA">';
 return `<div class="app"><aside class="sidebar ${input.menuOpen?'open':''}" id="sidebar"><div>${logo}<div class="logo-sub">Hub · ${referenceShell?'Espace de travail':'Espace de démonstration'}</div></div><div class="nav-label">${referenceShell?(trainer?'MON ESPACE':'PILOTAGE'):trainer?'ESPACE FORMATEUR':'ESPACE INTERNE'}</div><nav class="nav" aria-label="Navigation principale">${renderDesktopNav(input.nav,input.page,input.fromStaff)}</nav><div class="side-bottom"><div class="nav-label">SIMULER UN PROFIL</div><select class="role-select" aria-label="Profil de démonstration" onchange="setRole(this.value)"><option value="amo" ${!trainer?'selected':''}>AMO / Espace interne</option>${trainers.map(t=>`<option value="trainer-${t.id}" ${trainer&&t.id===input.trainerId?'selected':''}>Formateur · ${esc(t.name)}</option>`).join('')}</select><p class="side-note">Démo locale · données et actions fictives<br>Aucune connexion aux outils réels</p><button class="reset-demo" onclick="resetDemo()">↺ Réinitialiser la démo</button></div></aside>${input.menuOpen?'<button class="sidebar-scrim" aria-label="Fermer le menu" onclick="toggleMenu()"></button>':''}<div class="shell"><header class="topbar">${input.mobileHeadHtml}<div class="top-start"><button class="mobile-menu" aria-label="Ouvrir le menu" onclick="toggleMenu()">${mobileIcon('menu',16)}</button>${input.breadcrumbsHtml}</div><div class="top-right">${referenceShell?'<span class="agenda-demo-tag">Espace de démonstration</span>':''}${trainer?`${input.searchHtml}${input.notificationsHtml}<button type="button" class="reference-preview-trigger" aria-label="Aperçu mobile" title="Aperçu mobile" onclick="toggleHubMobilePreview()">${mobileIcon('mobile',19)}</button>${input.settingsHtml}<button class="avatar profile-trigger" aria-label="Mon profil" title="Mon profil" onclick="go('trainer-profile')">${input.profilePhotoHtml}</button>`:`${input.searchHtml}${input.notificationsHtml}<button type="button" class="reference-preview-trigger" aria-label="Aperçu mobile" title="Aperçu mobile" onclick="toggleHubMobilePreview()">${mobileIcon('mobile',19)}</button>${input.settingsHtml}<button type="button" class="avatar reference-more-trigger" aria-label="Plus" onclick="openMobileMore()">NH</button>`}</div></header><main class="main" id="main-content" tabindex="-1">${input.contentHtml()}</main></div></div>${input.dockHtml()}${input.moreHtml()}${input.modalHtml()}<div id="toast-root" aria-live="polite"></div>`;
}
