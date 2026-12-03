import {describe,it,expect} from 'vitest';
import {renderMobileDock,renderMobileHead,desktopNav,shellPageTitle,renderDesktopNav,renderBreadcrumbs,renderAppShell,renderMobileMoreSheet} from '../../src/components/shell';
import {mobileTabItemsBase} from '../../src/components/navigation';
describe('shared navigation rendering',()=>{
 it('renders five buttons and only the active page marker',()=>{const html=renderMobileDock(mobileTabItemsBase(false),key=>key==='planning');expect(html.match(/<button /g)).toHaveLength(5);expect(html.match(/aria-current="page"/g)).toHaveLength(1);expect(html).toContain("openMobileMore()");});
 it('preserves desktop role navigation and fallback titles',()=>{expect(desktopNav(false)).toHaveLength(8);expect(desktopNav(true)).toHaveLength(4);expect(shellPageTitle(desktopNav(true),'trainer-profile')).toBe('Mon profil');expect(shellPageTitle([],'constructor')).toBe('Détails');});
 it('renders escaped title and existing action markup',()=>{const html=renderMobileHead({trainer:true,title:'A < B',back:true,target:'trainer-home',logoFolder:'assets/',actionsHtml:'<button>Profil</button>'});expect(html).toContain('A &lt; B');expect(html).toContain('Retour à la liste');expect(html).toContain('<button>Profil</button>');});
 it('keeps desktop current-page marker and breadcrumb escaping',()=>{expect(renderDesktopNav(desktopNav(false),'home')).toContain('aria-current="page"');const html=renderBreadcrumbs([['A < B',"go('home')"],['Dossier']]);expect(html).toContain('A &lt; B');expect(html).toContain('aria-current="page">Dossier');});
});

describe('app shell and base more sheet',()=>{
 it('renders no closed sheet, and preserves trainer options and escaping',()=>{
  const input={open:false,trainer:true,trainerId:1,trainers:[{id:1,label:'A < B'}]};
  expect(renderMobileMoreSheet(input)).toBe('');
  const html=renderMobileMoreSheet({...input,open:true});
  expect(html).toContain('role="dialog"');expect(html).toContain('aria-modal="true"');expect(html).toContain('A &lt; B');expect(html).toContain('trainer-docs');expect(html).not.toContain('Monthly AMO');
 });
 it('preserves application landmarks and evaluates dynamic fragments in their original order',()=>{
  const order:string[]=[];const fragment=(key:string)=>()=>{order.push(key);return '<p>'+key+'</p>';};
  const html=renderAppShell({trainer:false,trainerId:1,menuOpen:true,nav:desktopNav(false),page:'home',trainers:[{id:1,name:'A < B'}],mobileHeadHtml:'',breadcrumbsHtml:'',searchHtml:'',notificationsHtml:'',settingsHtml:'',profilePhotoHtml:'',contentHtml:fragment('content'),dockHtml:fragment('dock'),moreHtml:fragment('more'),modalHtml:fragment('modal')});
  expect(order).toEqual(['content','dock','more','modal']);expect(html).toContain('id="sidebar"');expect(html).toContain('id="main-content"');expect(html).toContain('sidebar-scrim');expect(html).toContain('id="toast-root" aria-live="polite"');expect(html).toContain('A &lt; B');
 });
});
