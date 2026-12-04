export type NavItem=[page:string,icon:string,label:string];
const backTargets:Readonly<Record<string,string>>={'formation-detail':'formations','session-detail':'formations','trainer-detail':'trainers','client-detail':'clients','trainer-folder':'trainer-docs','trainer-profile':'trainer-home'};
export function mobileIsDetail(page:string):boolean{return Object.hasOwn(backTargets,page);}
export function mobileBackTarget(page:string,fromStaff=false):string{return page==='trainer-detail'&&fromStaff?'staffing':Object.hasOwn(backTargets,page)?backTargets[page]:'home';}
export function mobileTabItemsBase(trainer:boolean):NavItem[]{
 return trainer
  ?[['trainer-home','home','Accueil'],['trainer-missions','missions','Missions'],['trainer-calendar','calendar','Agenda'],['trainer-scoping','phone','Cadrage'],['trainer-docs','docs','Livrables']]
  :[['home','home','Accueil'],['planning','calendar','Planning'],['scoping-calls','phone','Cadrage'],['staffing','staff','Staffing'],['more','dots','Plus']];
}
export function activeNavigationPage(
 items: readonly NavItem[],
 page: string,
 options: { mobile?: boolean; moreOpen?: boolean; fromStaff?: boolean } = {},
): string | undefined {
 if (options.mobile && options.moreOpen && items.some(([key]) => key === 'more')) return 'more';
 if (items.some(([key]) => key === page)) return page;
 const parent = mobileIsDetail(page) ? mobileBackTarget(page, options.fromStaff) :
  page === 'mobile-tasks' ? 'home' : page === 'trainer-tasks' ? 'trainer-home' : undefined;
 if (items.some(([key]) => key === parent)) return parent;
 return options.mobile && items.some(([key]) => key === 'more') ? 'more' : undefined;
}
