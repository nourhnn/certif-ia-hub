import {describe,it,expect} from 'vitest';
import {renderMobileDock,renderMobileHead,desktopNav,shellPageTitle,renderDesktopNav,renderBreadcrumbs} from '../src/components/shell';
import {mobileTabItemsBase} from '../src/components/navigation';
describe('shared navigation rendering',()=>{
 it('renders five buttons and only the active page marker',()=>{const html=renderMobileDock(mobileTabItemsBase(false),key=>key==='planning');expect(html.match(/<button /g)).toHaveLength(5);expect(html.match(/aria-current="page"/g)).toHaveLength(1);expect(html).toContain("openMobileMore()");});
 it('preserves desktop role navigation and fallback titles',()=>{expect(desktopNav(false)).toHaveLength(8);expect(desktopNav(true)).toHaveLength(4);expect(shellPageTitle(desktopNav(true),'trainer-profile')).toBe('Mon profil');expect(shellPageTitle([],'constructor')).toBe('Détails');});
 it('renders escaped title and existing action markup',()=>{const html=renderMobileHead({trainer:true,title:'A < B',back:true,target:'trainer-home',logoFolder:'assets/',actionsHtml:'<button>Profil</button>'});expect(html).toContain('A &lt; B');expect(html).toContain('Retour à la liste');expect(html).toContain('<button>Profil</button>');});
 it('keeps desktop current-page marker and breadcrumb escaping',()=>{expect(renderDesktopNav(desktopNav(false),'home')).toContain('aria-current="page"');const html=renderBreadcrumbs([['A < B',"go('home')"],['Dossier']]);expect(html).toContain('A &lt; B');expect(html).toContain('aria-current="page">Dossier');});
});
