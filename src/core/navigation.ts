import { parseHash,homeFor, type Role } from './router';
type NavState = {role:Role;page:string;profileEdit:boolean;clientPresentationEditing?:boolean;profilePhotoDraft?:unknown;profilePhotoPending?:boolean;mobileMore?:boolean;menuOpen:boolean;modal:unknown;search:string;filter:string;selectedSession:number;selectedFormation:string;selectedDocGroup:string|null;selectedTrainer:number;selectedClient?:string;slotsExpanded:boolean;trainerHomeAgendaOpen?:boolean;trainerPreviewDay?:unknown;trainerId:number};
export function changePage(state:NavState,page:string):void {
  Object.assign(state,{profileEdit:false,clientPresentationEditing:false,profilePhotoDraft:null,profilePhotoPending:false,page,mobileMore:false,menuOpen:false,modal:null,search:'',filter:page==='documents'?'open':'all'});
}
export function changeRole(state:NavState,value:string):void {
  Object.assign(state,{mobileMore:false,slotsExpanded:false,trainerHomeAgendaOpen:false,trainerPreviewDay:null,profileEdit:false,modal:null,menuOpen:false,search:'',filter:'all'});
  state.role=value.startsWith('trainer-')?'formateur':'amo';
  if(state.role==='formateur')state.trainerId=Number(value.split('-')[1]);
  state.page=homeFor(state.role);
}
export function restoreRoute(state:NavState,hash:string,exists:{session:(id:string)=>boolean;trainer:(id:string)=>boolean;client?:(id:string)=>boolean}):void {
  const route=parseHash(hash);
  if(!route){state.role='amo';state.page='home';return;}
  state.role=route.role;
  if(state.page!==route.page){state.clientPresentationEditing=false;state.search='';state.filter=route.page==='documents'?'open':'all';}
  state.page=route.page;state.modal=null;state.profileEdit=false;
  const id=route.detail;
  if(!id)return;
  if(route.page==='session-detail'&&exists.session(id))state.selectedSession=Number(id);
  if(route.page==='formation-detail')state.selectedFormation=id;
  if(route.page==='trainer-folder')state.selectedDocGroup=id;
  if(route.page==='trainer-detail'&&exists.trainer(id))state.selectedTrainer=Number(id);
  if(route.page==='client-detail'&&exists.client?.(id))state.selectedClient=id;
}
