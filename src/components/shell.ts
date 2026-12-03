import {escapeHtml as esc} from '../utils/html';
import {mobileIcon} from './icons';
import type {NavItem} from './navigation';
export function renderMobileDock(items:readonly NavItem[],isActive:(key:string)=>boolean):string {return `<nav class="mobile-dock" aria-label="Navigation principale sur téléphone">${items.map(([key,icon,label])=>`<button type="button" class="mobile-dock-item ${isActive(key)?'is-active':''}" ${isActive(key)?'aria-current="page"':''} aria-label="${esc(label)}" onclick="${key==='more'?'openMobileMore()':`go('${esc(key)}')`}"><span class="mobile-dock-icon">${mobileIcon(icon,22)}</span><span class="mobile-dock-label">${esc(label)}</span></button>`).join('')}</nav>`;}
export function renderMobileHead(input:{trainer:boolean;title:string;back:boolean;target:string;logoFolder:string;actionsHtml:string}):string{
 const {trainer,title,back,target,logoFolder,actionsHtml}=input;
 return `<div class="mobile-app-head"><button class="mobile-brand-button" aria-label="${back?'Retour à la liste':'Aller à l’accueil'}" onclick="go('${esc(target)}')">${back?mobileIcon('back',22):`<img src="${esc(logoFolder)}favicon-48.png" width="33" height="33" alt=""/>`}</button><div class="mobile-head-center"><span class="mobile-head-eyebrow">${trainer?'PORTAIL FORMATEUR':'CERTIF-IA HUB · AMO'}</span><strong>${esc(title)}</strong></div><div class="mobile-header-actions">${actionsHtml}</div></div>`;
}
export function desktopNav(trainer:boolean):NavItem[]{
 return trainer?[['trainer-home','home','Mon espace'],['trainer-missions','missions','Mes missions'],['trainer-calendar','calendar','Mon agenda'],['trainer-docs','docs','Mes livrables']]:[['home','home','Vue d’ensemble'],['planning','calendar','Planning global'],['staffing','staff','Staffing assisté'],['documents','docs','Livrables & bilans'],['formations','missions','Formations'],['trainers','trainers','Formateurs'],['clients','clients','Clients'],['reporting','reporting','Monthly AMO']];
}
export function shellPageTitle(nav:readonly NavItem[],page:string):string{
 const extra:Record<string,string>={'trainer-profile':'Mon profil','trainer-folder':'Dossier de livrables','session-detail':'Session','formation-detail':'Formation','mobile-tasks':'À faire','trainer-tasks':'À faire'};
 return nav.find(n=>n[0]===page)?.[2]||(Object.hasOwn(extra,page)?extra[page]:'Détails');
}
export function renderDesktopNav(nav:readonly NavItem[],page:string):string{
 return nav.map(([p,ic,label])=>`<button class="${page===p?'active':''}" ${page===p?'aria-current="page"':''} onclick="go('${esc(p)}')"><span class="ic" aria-hidden="true">${mobileIcon(ic,18)}</span>${esc(label)}</button>`).join('');
}
export function renderBreadcrumbs(items:readonly (readonly [string,string?, ...unknown[]] | readonly (string|null|undefined)[])[]):string{
 return `<nav class="bread breadcrumbs" aria-label="Fil d’Ariane">${items.map(([label,action])=>action?`<button onclick="${esc(action)}">${esc(label)}</button>`:`<span aria-current="page">${esc(label)}</span>`).join('<span class="crumb-divider" aria-hidden="true">/</span>')}</nav>`;
}
