import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {chromium, webkit} from 'playwright';

const url=process.env.HUB_URL||'http://127.0.0.1:4173/';
const output=process.env.QA_OUTPUT||'/tmp/certif-phase2-captures';
const engine=process.env.QA_ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH,
  args:['--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND']}:{});
const button=(page,name)=>page.getByRole('button',{name,exact:typeof name==='string'});
async function newPage(options={}){
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',...options});
  await page.route(/^https:\/\/fonts\./,route=>route.abort());
  page.setDefaultTimeout(7000);
  return page;
}
const go=async (page,path)=>{await page.goto(url+'#/'+path,{waitUntil:'load'});await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});};
const errors=[];
await mkdir(output,{recursive:true});

try{
  const page=await newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack);});
  await go(page,'formateur/trainer-home');
  await button(page,'Mes disponibilités').click();
  await page.locator('.av2-weekdays').waitFor();
  assert.equal(await page.locator('.av2-weekdays input[type=checkbox]').count(),7);
  assert.equal(await page.locator('.av2-weekdays time[datetime]').count(),0);
  const monday=page.getByRole('switch',{name:'Lundi'});
  assert.equal(await page.getByRole('switch',{name:/Samedi|Dimanche/}).count(),2);
  await monday.check();
  await button(page,'09:00 – 18:00').click();
  await button(page,'Matin').click();
  await button(page,'Enregistrer').click();
  await button(page,'Ajouter un créneau · Lundi').click();
  await button(page,'Après-midi').click();
  await button(page,'Enregistrer').click();
  assert.equal(await page.locator('.av2-weekrow').first().locator('.av2-range').count(),2);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('tab',{name:'Disponibilités'}).click();
  assert.equal(await page.locator('.av2-weekrow').first().locator('.av2-range').count(),2);
  assert.deepEqual(await page.evaluate(()=>{
    const date=shiftDate(toISO(weekStart(parisToday())),35);
    return [['09:00','12:00'],['12:00','14:00'],['14:00','18:00']].map(([start,end])=>agendaV2Check({date,start,end},state.trainerId).state);
  }),['preference','unknown','preference']);

  assert.match(await monday.getAttribute('id'),/^av2-week-\d{4}-\d{2}-\d{2}-on$/);
  await button(page,'Cette semaine').click();
  assert.equal(await page.locator('.av2-weekdays time[datetime]').count(),7);
  await button(page,'Semaine suivante').click();
  assert.equal(await monday.isChecked(),true);
  await monday.uncheck();
  assert.equal(await monday.isChecked(),false);
  await button(page,'Semaine suivante').click();
  assert.equal(await monday.isChecked(),true);
  await button(page,'Semaine précédente').click();
  assert.equal(await monday.isChecked(),false);
  const tuesday=page.getByRole('switch',{name:'Mardi'});
  await tuesday.check();
  await button(page,'Rétablir par défaut').click();
  assert.equal(await monday.isChecked(),true);
  assert.equal(await tuesday.isChecked(),false);
  await button(page,'Semaine précédente').click();
  await button(page,'Chaque semaine').click();
  await monday.uncheck();
  assert.equal(await page.getByRole('heading',{name:'Préférences d’intervention'}).count(),0);
  await button(page,/Ajouter une période ou un jour off/).click();
  const d=await page.evaluate(()=>shiftDate(parisToday(),3));
  await page.getByLabel('Du',{exact:true}).fill(d);
  await page.getByLabel('Au (inclus)',{exact:true}).fill(d);
  await button(page,'Ajouter').click();
  assert.equal(await page.evaluate(date=>agendaV2Check({date,start:'12:00',end:'13:00'},state.trainerId).state,d),'busy');
  const dateLabel=await page.evaluate(date=>fmtDate(date),d);
  await page.getByRole('button',{name:/Congés/}).click();
  await page.getByLabel('Type',{exact:true}).selectOption('Jour off');
  await button(page,'Enregistrer').click();
  assert.equal(await page.locator('.av2-period').getByText('Jour off',{exact:true}).count(),1);
  await button(page,'Supprimer la période du '+dateLabel).click();
  assert.equal(await page.evaluate(date=>agendaV2Check({date,start:'12:00',end:'13:00'},state.trainerId).state,d),'unknown');

  const data=await page.evaluate(()=>{
    const trainerId=state.trainerId, [formation,other]=formations;
    Object.assign(db.agendaV2[trainerId],{monthlyTarget:3,modality:'Hybride'});
    const date=shiftDate(parisToday(),20);
    const session={id:901,formationId:formation.id,date,start:'09:00',end:'17:00',status:'Planifiée',
      city:'Paris',required:2,topic:'IA générative',modality:'Présentiel',people:8};
    db.sessions.push(session,{...session,id:902,formationId:other.id,date:shiftDate(date,3)},{...session,id:903,date:shiftDate(date,-4)});
    db.assignments.push({id:'qa-block',trainerId,sessionId:903,status:'Confirmée'});
    db.availability.push({id:'qa-declared',trainerId:2,date,start:'08:00',end:'18:00',status:'Disponible'});
    const check=entry=>agendaV2Check(entry,trainerId,{sessionId:entry.id});
    const statuses={without:check(session).state,mission:check({...session,date:shiftDate(date,-4)}).state};
    db.agendaV2[trainerId].weekly[new Date(date+'T12:00:00').getDay()].on=false;
    db.agendaV2[trainerId].externalAvailability={status:'connected',validUntil:new Date(Date.now()+3600000).toISOString(),
      windows:[{date,start:'08:00',end:'18:00',status:'free'}]};
    statuses.verified=check(session).state;
    statuses.staffable=staffingAvailable(trainerById(trainerId),session);
    db.agendaV2[trainerId].externalAvailability.status='unavailable';
    statuses.unavailable=check(session).state;
    delete db.agendaV2[trainerId].externalAvailability;
    db.agendaV2[trainerId].demoCalendar=true;
    statuses.simulated=check(session).state;
    statuses.score=compatDetails(trainerById(trainerId),session).total;
    db.agendaV2[trainerId].externalAvailability={status:'connected',validUntil:new Date(Date.now()+3600000).toISOString(),
      windows:[{date,start:'08:00',end:'18:00',status:'free'}]};
    // Hide every completed evaluation for this trainer, not only the original A3 fixture.
    for(const a of completedTrainerAssignments(trainerId)){if(missionRatings[a.id])missionRatings[a.id].public=false;}
    return {statuses,trainerId,formationId:formation.id,date};
  });
  assert.deepEqual(data.statuses,{without:'unknown',mission:'busy',verified:'verified',staffable:true,
    unavailable:'unavailable',simulated:'simulation',score:null});
  assert.equal(await page.evaluate(()=>personalNps(state.trainerId)),'—');
  await page.evaluate(id=>openModal('mission-info',id),902);
  const dialog=page.getByRole('dialog');
  assert.equal(await dialog.getByText('Informations client pour la mission').count(),0);
  await page.keyboard.press('Escape');

  await page.evaluate(()=>{setRole('amo');staffFor(901);});
  const candidates=page.locator('.staffing-profile');
  assert.ok(await candidates.count()>=2);
  await candidates.filter({hasText:'Libre vérifié'}).getByText('Est déjà intervenu chez ce client',{exact:true}).waitFor();
  await candidates.filter({hasText:'Libre vérifié'}).getByText(/Objectif mensuel : 3/).waitFor();
  await page.evaluate(id=>{state.trainerDetailTab='agenda';openTrainer(id);},data.trainerId);
  await page.getByText('Créneaux, missions et préférences',{exact:true}).click();
  await page.getByText('Interventions souhaitées / mois',{exact:true}).waitFor();
  assert.equal(await page.getByText('Hybride',{exact:true}).count(),1);

  await page.evaluate(({formationId,trainerId})=>{
    db.assignments.push({id:'qa-confirmed',trainerId,sessionId:901,status:'Confirmée'});
    // Explicit weekday availability within the 14-day planning horizon.
    for(let i=1;i<=12;i++){const date=shiftDate(parisToday(),i);if([0,6].includes(new Date(date+'T12:00:00').getDay()))continue;db.availability.push({id:'qa-scope-'+i,trainerId,date,start:'08:00',end:'18:00',status:'Disponible',source:'QA'});}
    openAmoScoping(formationId);
  },data);
  await page.getByRole('tab',{name:'Planifier',exact:true}).click();
  const secondParticipant=data.trainerId===6?4:6;
  await page.evaluate(id=>{
    db.assignments.push({id:'qa-confirmed-other-session',trainerId:id,sessionId:903,status:'Confirmée'});
    for(let i=1;i<=12;i++){
      const date=shiftDate(parisToday(),i);
      db.availability.push({id:'qa-joint-'+i,trainerId:id,date,start:'08:00',end:'18:00',status:'Disponible',source:'QA'});
    }
    save();
    render();
  },secondParticipant);
  await page.getByText('Participants et compte rendu', { exact: true }).click();
  await page.locator('input[name=scoping-participant][value="'+secondParticipant+'"]').check();
  await button(page,'Enregistrer les participants').click();
  const responsibility=page.getByLabel('Responsable du compte rendu');
  await responsibility.selectOption(String(secondParticipant));
  assert.equal(await responsibility.inputValue(),String(secondParticipant));
  await responsibility.selectOption(String(data.trainerId));
  assert.equal(await responsibility.inputValue(),String(data.trainerId));
  let slots=page.locator('.scope-slot');
  assert.equal(await slots.count(),6);
  await button(page,/Voir plus/).click();
  assert.ok(await slots.count()>6);
  await slots.nth(0).click();
  await slots.nth(1).click();
  // V3: client-first flow; the trainer sees only confirmed calls.
  await page.evaluate(id=>{setRole('trainer-'+id);go('trainer-scoping');},data.trainerId);
  assert.equal(await page.getByText('Aucun call confirmé pour le moment.',{exact:false}).count(),1);
  assert.equal(await page.locator('#scope-alt-date').count(),0);
  await page.evaluate(id=>{setRole('amo');openAmoScoping(id);},data.formationId);
  await page.getByRole('tab',{name:'Confirmer',exact:true}).click();
  assert.equal(await page.locator('input[name="scope-confirm-choice"]').count(),2);
  await page.locator('input[name="scope-confirm-choice"]').nth(1).check();
  page.once('dialog',dialog=>dialog.accept());
  await button(page,'Valider le créneau confirmé avec le client').click();
  assert.equal(await page.evaluate(id=>amoScopingStatus(id),data.formationId),'confirmed');
  const call=await page.evaluate(id=>Object.values(db.scoping.calls).filter(record=>record.formationId===id),data.formationId);
  assert.equal(call.length,1);
  assert.deepEqual(new Set(call[0].participantIds),new Set([secondParticipant,data.trainerId]));
  assert.equal(call[0].noteOwnerId,data.trainerId);
  assert.equal(call[0].proposals.length,1);
  await page.evaluate(id=>{setRole('trainer-'+id);go('trainer-scoping');},secondParticipant);
  await page.getByText(/Call confirmé le/).waitFor();
  assert.equal(await button(page,'Enregistrer mon compte rendu').count(),0);
  await page.evaluate(id=>{const record=db.scoping.calls['F'+id];record.date=parisToday();save();},data.formationId);
  await page.evaluate(id=>{setRole('trainer-'+id);go('trainer-scoping');},data.trainerId);
  await page.getByText(/Call confirmé le/).waitFor();
  assert.equal(await page.locator('#scope-alt-date').count(),0);
  const note=page.locator('.scope-note');
  const submit=button(note,'Enregistrer mon compte rendu');
  assert.equal(await submit.isEnabled(),false);
  const pdfContents = filename => Buffer.from('%PDF-1.4\nNote de cadrage ' + filename);
  for(const filename of ['cadrage.pdf','cadrage-final.pdf']){
    await note.getByLabel('Note accompagnant le dépôt').fill('Pièce jointe fictive pour la recette.');
    await note.locator('input[type="file"]').setInputFiles({name:filename,mimeType:'application/pdf',buffer:pdfContents(filename)});
    assert.equal(await note.locator('input[type="file"]').evaluate(input=>input.files?.[0]?.name),filename,'File must remain selected after upload');
    assert.equal(await submit.isEnabled(),true,'A file-only note must enable submission');
    await submit.click();
    await note.locator('.scope-note-file').getByText(filename,{exact:true}).waitFor();
  }
  assert.equal(await note.locator('.scope-note-file').getByText('cadrage.pdf',{exact:true}).count(),0);
  assert.equal(await page.evaluate(id=>db.scoping.calls['F'+id].noteVersions.at(-1).late,data.formationId),false);
  await page.reload();
  await page.waitForSelector('html[data-hub-ready=true]',{state:'attached'});
  await note.getByText('cadrage-final.pdf',{exact:true}).waitFor();
  await page.evaluate(id=>{setRole('amo');openAmoScoping(id);},data.formationId);
  await page.getByRole('tab',{name:'Compte rendu',exact:true}).click();
  await note.getByText('cadrage-final.pdf',{exact:true}).waitFor();
  const downloaded=page.waitForEvent('download');
  await button(note,'Télécharger la note').click();
  const download=await downloaded;
  assert.equal(download.suggestedFilename(),'cadrage-final.pdf');
  assert.deepEqual(await readFile(await download.path()),pdfContents('cadrage-final.pdf'));
  await note.locator('summary').filter({hasText:'Versions du compte rendu'}).click();
  const earlier=page.waitForEvent('download');
  await button(note,'Télécharger cette version').last().click();
  assert.deepEqual(await readFile(await (await earlier).path()),pdfContents('cadrage.pdf'));
  await button(note,'Valider le compte rendu').click();
  await page.getByRole('status').filter({hasText:'Marquez le call réalisé'}).waitFor();
  await page.evaluate(id=>{const call=db.scoping.calls['F'+id];call.date=shiftDate(parisToday(),-1);save();render();},data.formationId);
  await button(note,'Marquer le call réalisé').click();
  await note.getByLabel('Commentaire AMO').fill('Préciser la synthèse, exercice de recette.');
  await button(note,'Demander une correction').click();
  await note.getByText(/Correction demandée/).first().waitFor();
  await page.evaluate(id=>{setRole('trainer-'+id);go('trainer-scoping');},data.trainerId);
  await note.getByLabel('Rédiger ma note de cadrage', {exact:false}).fill('Synthèse fictive corrigée pour la recette. Les objectifs de formation et les prochaines étapes ont été confirmés avec les participants.');
  await note.getByLabel('Note accompagnant le dépôt').fill('Version corrigée de recette.');
  await button(note,'Enregistrer mon compte rendu').click();
  await page.waitForFunction(id=>db.scoping.calls['F'+id].noteVersions.at(-1)?.late===true,data.formationId);
  await page.evaluate(id=>{setRole('amo');openAmoScoping(id);},data.formationId);
  await page.getByRole('tab',{name:'Compte rendu',exact:true}).click();
  await button(note,'Valider le compte rendu').click();
  await page.getByText('Terminé',{exact:true}).waitFor();
  await page.evaluate(()=>{setRole('trainer-2');go('trainer-scoping');});
  assert.equal(await page.getByText('cadrage-final.pdf',{exact:true}).count(),0);

  assert.doesNotMatch(await page.locator('#main-content').innerText(),/HubSpot|Actions à suivre|Carton/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('OK disponibilités, capacité, confidentialité, staffing et cadrage');

  for(const width of [1440,1024,768,390,375,320]){
    const screen=await newPage({viewport:{width,height:900}});
    screen.on('pageerror',error=>errors.push(error.message));
    for(const theme of ['light','dark']){
      for(const route of ['trainer-home','trainer-missions','trainer-calendar','trainer-docs','trainer-scoping','trainer-profile']){
        await go(screen,'formateur/'+route);
        await screen.evaluate(theme=>applyHubTheme(theme),theme);
        await screen.locator('#main-content h1').waitFor();
        if(route==='trainer-calendar')await screen.getByRole('tab',{name:'Disponibilités'}).click();
        assert.equal(await screen.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${route} ${width} ${theme}`);
        if([390,1440].includes(width)&&['trainer-calendar','trainer-scoping','trainer-profile'].includes(route)){
          await screen.screenshot({animations:'disabled',path:`${output}/${route}-${width}-${theme}.png`});
        }
      }
    }
    if(width<=390)assert.equal(await screen.locator('.mobile-dock button:visible').count(),5);
    await screen.close();
    console.log(`OK ${width}px · six parcours Formateur, clair et sombre`);
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
}
