export type Role = 'amo' | 'formateur';
const routes = {
  amo: ['home','planning','formations','formation-detail','session-detail','trainers','trainer-detail','clients','client-detail','staffing','documents','reporting','scoping-calls','mobile-tasks','linking'],
  formateur: ['trainer-home','trainer-missions','trainer-calendar','trainer-docs','trainer-profile','trainer-folder','trainer-scoping','trainer-tasks']
} as const;
export type Page = typeof routes.amo[number] | typeof routes.formateur[number];
export function validPages(role: Role): readonly Page[] { return routes[role]; }
export function homeFor(role:Role): Page { return role==='formateur'?'trainer-home':'home'; }
export interface Route { role:Role; page:Page; detail?:string }
export function parseHash(hash:string): Route | null {
  const match=hash.match(/^#\/(interne|formateur)\/([a-z-]+)(?:\/([A-Za-z0-9-]+))?$/);
  if(!match)return null;
  const role:Role=match[1]==='formateur'?'formateur':'amo';
  if(!validPages(role).includes(match[2] as Page))return {role,page:homeFor(role)};
  return {role,page:match[2] as Page,...(match[3]?{detail:match[3]}:{})};
}
type HashState = {role:Role;page:string;selectedSession?:number;selectedFormation?:string;selectedDocGroup?:string|null;selectedTrainer?:number;selectedClient?:string};
export function formatHash(state:HashState):string {
  const details:Record<string,string|number|null|undefined>={'session-detail':state.selectedSession,'formation-detail':state.selectedFormation,'trainer-folder':state.selectedDocGroup,'trainer-detail':state.selectedTrainer,'client-detail':state.selectedClient};
  const detail=details[state.page];
  return '#/'+(state.role==='formateur'?'formateur':'interne')+'/'+state.page+(detail?'/'+encodeURIComponent(detail):'');
}
