/** Static demo fixtures. Not a live client or trainer database. */
export const DEMO_KEY='certifia-hub-html-v1-demo'; // conserve les données locales V1
export const trainers=[
{id:1,name:'Laurent Morel',initials:'LM',city:'Paris',skills:['Claude','IA générative','Management'],rating:'Numéro 10',rate:850,available:'yes',color:'#e8defd',accent:'#6233a9',email:'laurent@example.com',history:['Groupe Atlas','Studio Nova','Maison Oria'],verified:['Claude','IA générative']},
{id:2,name:'Sophie Bernard',initials:'SB',city:'Lyon',skills:['IA générative','ChatGPT','Automatisation'],rating:'Back-up',rate:750,available:'unknown',color:'#ffebe2',accent:'#ad5831',email:'sophie@example.com',history:['Atelier Cobalt','Groupe Atlas'],verified:['ChatGPT']},
{id:3,name:'Karim Benali',initials:'KB',city:'Bordeaux',skills:['Claude','Prompt engineering','Marketing'],rating:'Étoile montante',rate:680,available:'no',color:'#e0f2ec',accent:'#167e69',email:'karim@example.com',history:['Maison Oria'],verified:['Claude']},
{id:4,name:'Camille Dupont',initials:'CD',city:'Paris',skills:['Design','ChatGPT','Marketing'],rating:'Numéro 10',rate:900,available:'yes',color:'#e8edf9',accent:'#4268ac',email:'camille@example.com',history:['Studio Nova','Atelier Cobalt'],verified:['Design']},
{id:5,name:'Nadia Petit',initials:'NP',city:'Marseille',skills:['IA générative','Claude','RH'],rating:'À tester',rate:720,available:'unknown',color:'#ffe9ef',accent:'#b24c76',email:'nadia@example.com',history:['Groupe Atlas'],verified:[]},
{id:6,name:'Hugo Martin',initials:'HM',city:'Lille',skills:['Automatisation','ChatGPT','Data'],rating:'Back-up',rate:790,available:'no',color:'#f0eee0',accent:'#8a7b30',email:'hugo@example.com',history:['Atelier Cobalt'],verified:['Automatisation']}
];
export const clients=[{id:'C1',name:'Groupe Atlas'},{id:'C2',name:'Studio Nova'},{id:'C3',name:'Atelier Cobalt'},{id:'C4',name:'Maison Oria'},{id:'C5',name:'Cabinet Horizon Démo'}];
export const formations: Array<{id:string;clientId:string;title:string;status:string;owner:string;program?:string;sessionIds:number[]}>=[
{id:'F1',clientId:'C1',title:'IA générative — équipes métier',status:'En préparation',owner:'AMO',program:'IA générative et méthodes métier',sessionIds:[101,105]},
{id:'F2',clientId:'C2',title:'Claude pour la création',status:'Planifiée',owner:'AMO',sessionIds:[102]},
{id:'F3',clientId:'C3',title:'Automatiser ses processus',status:'En préparation',owner:'AMO',sessionIds:[103]},
{id:'F4',clientId:'C4',title:'ChatGPT pour les managers',status:'À qualifier',owner:'AMO',sessionIds:[104]}
];
export const seedSessions=[
{id:101,formationId:'F1',date:'2026-11-12',feedbackDays:2,start:'09:00',end:'17:00',city:'Paris',people:14,required:1,status:'Planifiée',topic:'IA générative',modality:'Présentiel'},
{id:102,formationId:'F2',date:'2026-11-16',start:'09:30',end:'17:30',city:'Lyon',people:10,required:2,status:'Planifiée',topic:'Claude',modality:'Présentiel'},
{id:103,formationId:'F3',date:'2026-11-19',start:'09:00',end:'17:00',city:'Bordeaux',people:18,required:1,status:'Planifiée',topic:'Automatisation',modality:'Présentiel'},
{id:104,formationId:'F4',date:'2026-11-24',start:'10:00',end:'17:00',city:'Paris',people:12,required:1,status:'Brouillon',topic:'ChatGPT',modality:'Présentiel'},
{id:105,formationId:'F1',date:'2026-10-22',start:'09:00',end:'17:00',city:'Paris',people:16,required:1,status:'Réalisée',topic:'IA générative',modality:'Présentiel'}
];
export const initialData={
sessions:seedSessions,
proposals:[{id:'P1',sessionId:102,trainerId:1,status:'Envoyée',approved:true,sent:true,conditions:'850 € / jour · Présentiel',created:'2026-11-09',expires:'2026-11-15'}],
assignments:[{id:'A1',sessionId:101,trainerId:1,status:'Confirmée'},{id:'A2',sessionId:103,trainerId:2,status:'Confirmée'},{id:'A3',sessionId:105,trainerId:1,status:'Réalisée'}],
deliverables:[
{id:'D1',formationId:'F1',sessionId:101,title:'Audit client',type:'AUDIT',owner:'interne',status:'Validé',versions:[{number:1,filename:'Audit-Groupe-Atlas.pdf',status:'Validé'}]},
{id:'D2',formationId:'F1',sessionId:101,title:'Programme de formation',type:'PROGRAMME',owner:'formateur',trainerId:1,status:'À fournir',versions:[]},
{id:'D3',formationId:'F1',sessionId:101,title:'Support pédagogique',type:'SUPPORT',owner:'formateur',trainerId:1,status:'Refusé',versions:[{number:1,filename:'Support-v1.pdf',status:'Refusé'}]},
{id:'D4',formationId:'F1',sessionId:101,title:'Bilan de formation',type:'BILANS',owner:'interne',status:'À fournir',versions:[]},
{id:'D5',formationId:'F3',sessionId:103,title:'Programme de formation',type:'PROGRAMME',owner:'formateur',trainerId:2,status:'En vérification',versions:[{number:1,filename:'Programme-Cobalt.pdf',status:'En vérification'}]},
{id:'D6',formationId:'F2',sessionId:102,title:'Programme de formation',type:'PROGRAMME',owner:'formateur',trainerId:1,status:'À fournir',versions:[]}
],availability:[{id:'AV1',trainerId:1,date:'2026-11-13',status:'Occupé',source:'déclaration'},{id:'AV2',trainerId:1,date:'2026-11-17',status:'Disponible',source:'déclaration'},{id:'AV3',trainerId:3,date:'2026-11-16',status:'Occupé',source:'déclaration'}],
activity:[],sync:[{name:'HubSpot',status:'Non connecté'},{name:'Google Agenda',status:'Non connecté'},{name:'Google Drive',status:'Non connecté'},{name:'Typeform',status:'Non connecté'}]
};

// V1.7 — Informations enrichies fictives. Les données privées Notion/HubSpot ne sont pas publiées.
export const trainerDetails={
1:{linkedin:'',domain:'IA générative, accompagnement des équipes',experience:['Animation d’ateliers IA (exemple fictif)','Conduite du changement (exemple fictif)'],knowledge:['Claude','Prompt engineering','Transformation métiers'],strengths:['Pédagogie et clarté (démo)'],improvements:['Préparer plus de cas métiers spécifiques (démo)'],nps:9.2,activity:'Actif',llm:['Claude','GPT'],redCard:false},
2:{linkedin:'',domain:'Automatisation et outils collaboratifs',experience:['Formation aux outils numériques (démo)'],knowledge:['ChatGPT','Automatisation','Copilot'],strengths:['Approche concrète (démo)'],improvements:['Approfondir les cas avancés (démo)'],nps:8.9,activity:'Actif',llm:['GPT'],redCard:false},
3:{linkedin:'',domain:'Marketing et prompt engineering',experience:['Conseil marketing digital (démo)'],knowledge:['Claude','Marketing'],strengths:['Exemples créatifs (démo)'],improvements:['Approfondir les cas techniques (démo)'],nps:null,activity:'Actif',llm:['Claude'],redCard:false},
4:{linkedin:'',domain:'Design et création',experience:['Ateliers design (démo)'],knowledge:['GPT','Design'],strengths:['Adaptation créative (démo)'],improvements:['Formaliser les supports (démo)'],nps:9.5,activity:'Actif',llm:['GPT'],redCard:false},
5:{linkedin:'',domain:'Ressources humaines',experience:['Accompagnement RH (démo)'],knowledge:['Claude','RH'],strengths:['Écoute (démo)'],improvements:['Expérience à confirmer (démo)'],nps:null,activity:'En pause',llm:['Claude'],redCard:false},
6:{linkedin:'',domain:'Data et automatisation',experience:['Formation data (démo)'],knowledge:['Automatisation','GPT'],strengths:['Rigueur (démo)'],improvements:['Disponibilité à confirmer (démo)'],nps:8.7,activity:'Actif',llm:['GPT'],redCard:false}
};
export const clientDetails={
C1:{industry:'Services professionnels',employees:85,city:'Paris',address:'',website:'',contact:'Contact client non renseigné',hubspot:'Référence HubSpot à connecter',notesTrainer:'Accueil au siège, informations logistiques à confirmer'},
C2:{industry:'Création et communication',employees:36,city:'Lyon',address:'',website:'',contact:'Contact client non renseigné',hubspot:'Référence HubSpot à connecter',notesTrainer:'Matériel de projection à confirmer'},
C3:{industry:'Industrie et conseil',employees:120,city:'Bordeaux',address:'',website:'',contact:'Contact client non renseigné',hubspot:'Référence HubSpot à connecter',notesTrainer:'Présentiel, vérifier les prérequis'},
C4:{industry:'Conseil et management',employees:60,city:'Paris',address:'',website:'',contact:'Contact client non renseigné',hubspot:'Référence HubSpot à connecter',notesTrainer:'Préparation orientée managers'},
C5:{industry:'Comptabilité (démo)',employees:10,city:'Paris',address:'',website:'',contact:'Contact client non renseigné',hubspot:'Référence HubSpot à connecter',notesTrainer:'Informations à confirmer'}
};
export const missionRatings: Record<string,{score:number|null;period?:string;nps:number|null;certif?:number;participants?:number;public?:boolean;source:string;formation5?:number}>={'A3':{score:9.1,period:'2026-10',nps:9.1,certif:9.3,participants:9.0,public:true,source:'Évaluation fictive'},'A2':{score:null,period:'2026-11',nps:null,source:'À évaluer'},'A1':{score:null,period:'2026-11',nps:null,source:'À évaluer'}};
export const proposedMatchingWeights={expertise:40,availability:30,localisation:20,experience:10};
export const proposedReliabilityWeights={delivery:30,nps:40,feedback:10,incidents:20}; // V1.9, démonstration non approuvée métier

/* Historical demo scenarios: stable IDs, no real people or external records. */
export const historyScenarios=trainers.flatMap((t,i)=>Array.from({length:2},(_,j)=>{
  const n=i*2+j, id=2001+n, formationId='FH'+id;
  const client=clients[(i+j)%4], topic=t.skills[j%t.skills.length];
  const nps=[9.0,9.4,8.5,9.1,8.2,8.8,9.3,9.7,8.0,8.6,8.5,9.0][n];
  return {id,formationId,trainerId:t.id,clientId:client.id,topic,city:t.city,rate:t.rate,nps,note:[4.4,4.7,4.2,4.5,4.1,4.4,4.6,4.8,4.0,4.3,4.2,4.5][n],people:8+n%9,offset:-(12+n*2)};
}));
for(const h of historyScenarios){
  formations.push({id:h.formationId,clientId:h.clientId,title:h.topic+' — atelier métier',status:'Réalisée',owner:'AMO',sessionIds:[h.id]});
  missionRatings['AH'+h.id]={score:h.nps,nps:h.nps,formation5:h.note,public:true,source:'Évaluation fictive'};
}

export const feedbackDemoSources={
  1:'Nous avions 10 participants sur les 12 inscrits. Les binômes ont amélioré leurs réponses grâce aux exemples métier. Deux personnes ont récupéré leur accès en changeant de navigateur. Un participant a travaillé en binôme, son accès reste à vérifier. Demain, je propose un exemple guidé pour les débutants. Le client demande un exercice sur les comptes rendus, son ajout reste à confirmer.',
  2:'Les 11 participants ont suivi la deuxième journée. Trois participants ont terminé le dernier exercice sans relance. Un poste de prêt a permis au participant bloqué de travailler seul. Son poste habituel reste à vérifier. Deux personnes demandent une fiche mémo. Le client a évoqué un atelier de suivi, sans engagement ni date confirmée.'
};

