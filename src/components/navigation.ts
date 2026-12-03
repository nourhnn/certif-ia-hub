export type NavItem=[page:string,icon:string,label:string];
const backTargets:Readonly<Record<string,string>>={'formation-detail':'formations','session-detail':'formations','trainer-detail':'trainers','client-detail':'clients','trainer-folder':'trainer-docs','trainer-profile':'trainer-home'};
export function mobileIsDetail(page:string):boolean{return Object.hasOwn(backTargets,page);}
export function mobileBackTarget(page:string,fromStaff=false):string{return page==='trainer-detail'&&fromStaff?'staffing':Object.hasOwn(backTargets,page)?backTargets[page]:'home';}
export function mobileTabItemsBase(trainer:boolean):NavItem[]{
 return trainer
  ?[['trainer-home','home','Accueil'],['trainer-missions','missions','Missions'],['trainer-calendar','calendar','Agenda'],['trainer-scoping','call','Cadrage'],['more','more','Plus']]
  :[['home','home','Accueil'],['planning','calendar','Agenda'],['staffing','staff','Staffing'],['scoping-calls','call','Cadrage'],['more','more','Plus']];
}
export function mobileIsActiveBase(key:string,trainer:boolean,state:{page:string;mobileMore?:boolean}){
 if(key==='more'){
  const extraPages=trainer
   ?['trainer-docs','trainer-folder','trainer-profile']
   :['documents','formations','formation-detail','session-detail','trainers','trainer-detail','clients','client-detail','reporting'];
  return Boolean(state.mobileMore)||extraPages.includes(state.page);
 }
 return state.page===key;
}
