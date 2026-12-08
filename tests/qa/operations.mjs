import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit, devices } from 'playwright';

const url = process.env.HUB_URL || 'http://127.0.0.1:4173/';
const output = process.env.QA_OUTPUT || '/tmp/certifia-operations-qa';
const useWebKit = process.env.QA_ENGINE === 'webkit';
const options = useWebKit ? {} : { executablePath: process.env.CHROME_PATH };
const browser = await (useWebKit ? webkit : chromium).launch(options);
const results = [];
const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const dialog = page => page.getByRole('dialog');
const inbox = async page => {
  await button(page,/^Notifications/).click();
  await dialog(page).getByRole('heading',{name:'Centre de notifications'}).waitFor();
  return dialog(page);
};
const proposal = page => page.locator('#staff-proposal-P2');
const storage = 'certifia-hub-html-v1-demo';
await mkdir(output,{recursive:true});

async function run(name, test, viewport={width:390,height:844}) {
  const context = await browser.newContext({
    ...(viewport.width<=430?devices['iPhone 13']:{}),
    ...(viewport.width<=430&&!useWebKit?{defaultBrowserType:'chromium'}:{}),
    viewport, reducedMotion:'reduce', serviceWorkers:'block'
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  try {
    await test(page);
    assert.deepEqual(errors,[]);
    results.push({name,passed:true});
  } catch (error) {
    results.push({name,passed:false,error:String(error),errors});
  } finally {
    console.log(results.at(-1));
    await context.close();
  }
}

async function chooseRole(page, target) {
  const role = target === 'amo' ? target : 'trainer-' + target;
  const mobileSwitch = page.getByLabel('Changer de profil démo');
  if (await mobileSwitch.isVisible()) {
    await mobileSwitch.selectOption(role);
  } else {
    await button(page,'Réglages').filter({visible:true}).first().click();
    const settings = page.getByRole('dialog',{name:'Réglages',exact:true});
    await settings.locator(`button[onclick="setRole('${role}')"]`).click();
  }
  await page.waitForURL(target === 'amo' ? '**/#/interne/home' : '**/#/formateur/trainer-home');
}

async function prepare(page) {
  await page.goto(url+'#/interne/staffing');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
  const candidate = page.locator('.staffing-profile').first();
  await candidate.waitFor();
  const action = button(candidate,/Préparer une proposition/);
  const id = Number((await action.getAttribute('onclick')).match(/\d+/)[0]);
  await action.click();
  await button(dialog(page),'Créer le brouillon').click();
  await dialog(page).waitFor({state:'hidden'});
  assert.equal(await button(proposal(page),'Suggestion WhatsApp').count(),0);
  assert.equal(await button(proposal(page),'Simuler l’envoi').count(),0);
  const draft = await page.evaluate((trainerId)=>{
    return Object.values(db.operationalNotices?.['trainer-'+trainerId]||{}).some(notice=>notice.event==='P2:sent');
  },id);
  assert.equal(draft,false);
  await button(proposal(page),'Autoriser').click();
  await button(dialog(page),'Autoriser la proposition').click();
  await button(proposal(page),'Simuler l’envoi').click();
  await button(proposal(page),'Suggestion WhatsApp').waitFor();
  return id;
}

try {
  if (!useWebKit) {
    await run('Staffing · autorisation, réponse, confirmation et remplacement', async page=>{
      const trainer = await prepare(page);
      await button(proposal(page),'Suggestion WhatsApp').click();
      await dialog(page).getByLabel('Message à copier').waitFor();
      page.once('dialog',confirmation=>confirmation.accept());
      await button(dialog(page),'Déclarer un envoi manuel').click();
      const tracked = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data.proposals.find(p=>p.id==='P2').whatsAppHistory,storage);
      assert.equal(tracked.at(-1).action,'declared');
      await button(dialog(page),'Fermer').first().click();
      await chooseRole(page,trainer);
      const messages = await inbox(page);
      const notice = messages.locator('.ops-notice').filter({hasText:'Nouvelle proposition de mission'}).first();
      await notice.locator('.ops-notice-title').click();
      await page.waitForURL('**/#/formateur/trainer-missions');
      await button(page,'Accepter').first().click();
      await button(page.locator('.mobile-app-head'),'Profil et options').click();
      await chooseRole(page,'amo');
      const incoming = await inbox(page);
      await incoming.locator('.ops-notice').filter({hasText:'Proposition acceptée'}).first().locator('.ops-notice-title').click();
      await page.waitForURL('**/#/interne/staffing');
      assert.equal(await button(proposal(page),'Confirmer').count(),0);
      const status = await page.evaluate(storage=>JSON.parse(localStorage.getItem(storage)).data.assignments.find(a=>a.proposalId==='P2')?.status,storage);
      assert.equal(status,'Confirmée');
      await button(page,/^Confirmées/).click();
      await button(page,'Remplacer').last().click();
      await button(dialog(page),'Remplacer le formateur').click();
      const data = await page.evaluate(storage=>JSON.parse(localStorage.getItem(storage)).data,storage);
      assert.equal(data.assignments.find(a=>a.proposalId==='P2').status,'Remplacée');
      assert.equal(data.proposals.find(p=>p.id==='P2').status,'Retirée');
    });

    await run('Staffing · envoi groupé, dernière place, répétition et liste de remplacement',async page=>{
      await page.goto(url+'#/interne/staffing');
      await page.waitForSelector('html[data-hub-ready=true]',{state:'attached'});
      await page.evaluate(()=>{
        const session=sessionById(102);
        session.required=1;
        db.proposals.find(p=>p.id==='P1').status='Retirée';
        state.selectedSession=session.id;
        prepareProposal(1);
      });
      const draft=dialog(page);
      await draft.getByText('Ajouter d’autres formateurs').click();
      await draft.locator('input[name=proposal-trainer][value="6"]').check();
      await draft.getByLabel('Activer la liste de remplacement').check();
      await button(draft,'Créer le brouillon').click();
      const p2=page.locator('#staff-proposal-P2'),p3=page.locator('#staff-proposal-P3');
      await p2.getByText('Brouillon',{exact:true}).waitFor();
      await p3.getByText('Brouillon',{exact:true}).waitFor();
      await button(p2,'Autoriser').click();
      await button(draft,'Autoriser la proposition').click();
      await button(p2,'Simuler l’envoi').click();
      await p3.getByText('Envoyée',{exact:true}).waitFor();
      const result=await page.evaluate(()=>{
        setRole('trainer-1');
        respondProposal('P2','Acceptée');
        respondProposal('P2','Acceptée');
        setRole('trainer-6');
        respondProposal('P3','Acceptée');
        joinStaffBackup('P3');
        return { assignments:db.assignments.filter(a=>a.sessionId===102), backup:db.proposals.find(p=>p.id==='P3') };
      });
      assert.equal(result.assignments.length,1);
      assert.equal(result.assignments[0].trainerId,1);
      assert.equal(result.backup.status,'Liste de remplacement');
      assert.ok(result.backup.backupJoinedAt);
      await page.evaluate(id=>{setRole('amo');go('staffing');changeStaffAssignment(id,true);},result.assignments[0].id);
      await button(page,'Préparer une nouvelle proposition').click();
      await button(draft,'Créer le brouillon').click();
      const p4=page.locator('#staff-proposal-P4');
      await button(p4,'Autoriser').click();
      await button(draft,'Autoriser la proposition').click();
      await button(p4,'Simuler l’envoi').click();
      const replacement=await page.evaluate(()=>{
        const proposal=db.proposals.find(p=>p.id==='P4');
        db.proposals.push({...proposal,id:'P5',trainerId:1,backupAllowed:false});
        setRole('trainer-'+proposal.trainerId);
        respondProposal('P4','Acceptée');
        return {trainer:proposal.trainerId,closed:db.proposals.find(p=>p.id==='P5').status,assignments:db.assignments.filter(a=>a.sessionId===102&&a.status==='Confirmée')};
      });
      assert.equal(replacement.trainer,6);
      assert.equal(replacement.closed,'Retirée');
      assert.equal(replacement.assignments.length,1);
      assert.equal(replacement.assignments[0].proposalId,'P4');
    });

    await run('Staffing · relances persistées et expiration horodatée',async page=>{
      const trainer=await prepare(page);
      const schedule=await page.evaluate(()=>{
        const proposal=db.proposals.find(p=>p.id==='P2'), now=Date.now();
        proposal.sentAt=new Date(now-8000).toISOString();
        proposal.expiresAt=new Date(now+10000).toISOString();
        syncOperationalNotices();
        proposal.sentAt=new Date(now-40000).toISOString();
        syncOperationalNotices();
        syncOperationalNotices();
        return proposal.expiresAt;
      });
      assert.ok(schedule);
      await page.reload();
      await page.waitForSelector('html[data-hub-ready=true]',{state:'attached'});
      const outcome=await page.evaluate(trainerId=>{
        const trainerNotices=db.operationalNotices['trainer-'+trainerId];
        const keys=Object.keys(trainerNotices).filter(key=>key==='P2:response-reminder');
        const whatsApp=db.operationalNotices.amo['P2:whatsapp-reminder'];
        const proposal=db.proposals.find(p=>p.id==='P2');
        proposal.expiresAt=new Date(Date.now()-1000).toISOString();
        syncOperationalNotices();
        setRole('trainer-'+trainerId);
        respondProposal('P2','Acceptée');
        return { count:keys.length, whatsApp:!!whatsApp, resolved:trainerNotices['P2:response-reminder']?.resolved, status:proposal.status, assigned:db.assignments.some(a=>a.proposalId==='P2') };
      },trainer);
      assert.deepEqual(outcome,{count:1,whatsApp:true,resolved:true,status:'Expirée',assigned:false});
      await page.goto(url+'#/interne/staffing');
      await button(page,/^Propositions en cours/).click();
      await page.locator('.ops-archive summary').click();
      await button(proposal(page),'Renouveler').click();
      await button(dialog(page),'Créer le brouillon').click();
      await page.locator('#staff-proposal-P3').getByText('Brouillon',{exact:true}).waitFor();
      const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data.proposals,storage);
      assert.equal(saved.find(p=>p.id==='P2').status,'Expirée');
      assert.equal(saved.find(p=>p.id==='P3').sent,false);
    });

    await run('Staffing · refus archivé et conflit d’agenda bloquant', async page=>{
      const trainer = await prepare(page);
      await chooseRole(page,trainer);
      await page.locator('.mobile-dock').getByRole('button',{name:'Missions',exact:true}).click();
      await page.evaluate(()=>{
        const proposal=db.proposals.find(p=>p.id==='P2');
        const session=sessionById(proposal.sessionId);
        db.calendarEvents ||= [];
        db.calendarEvents.push({id:'qa-block',title:'Indisponibilité QA',trainerId:proposal.trainerId,date:session.date,start:session.start,end:session.end});
        save();
      });
      await button(page,'Accepter').first().click();
      await page.getByRole('status').filter({hasText:'Conflit'}).waitFor();
      await button(page,'Refuser').first().click();
      await button(page.locator('.mobile-app-head'),'Profil et options').click();
      await chooseRole(page,'amo');
      const panel = await inbox(page);
      await panel.locator('.ops-notice').filter({hasText:'Proposition refusée'}).first().locator('.ops-notice-title').click();
      await proposal(page).getByText('Refusée',{exact:true}).waitFor();
    });

    await run('Staffing · absence de réponse et clôture explicite',async page=>{
      await page.goto(url+'#/interne/staffing');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      await page.evaluate(()=>{const p=db.proposals.find(p=>p.id==='P1');p.expires=shiftDate(parisToday(),-1);p.created=shiftDate(parisToday(),-3);save();render();});
      await button(page,/^Propositions en cours/).click();
      const late = page.locator('#staff-proposal-P1');
      await late.getByText(/Réponse en retard/).waitFor();
      await button(late,'Clôturer sans réponse').click();
      await button(dialog(page),'Clôturer sans réponse').click();
      await page.getByText(/^Historique/).click();
      await late.getByText('Expirée',{exact:true}).waitFor();
      const panel=await inbox(page);
      await panel.getByText('Proposition sans réponse',{exact:true}).waitFor();
    });

    await run('Staffing · choix de session mobile, filtres combinés et NPS',async page=>{
      await page.goto(url+'#/interne/staffing');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      const sessions=page.getByRole('combobox',{name:'Session à examiner'});
      await sessions.waitFor();
      const previous=await sessions.inputValue();
      const next=await sessions.locator('option').evaluateAll((options,current)=>options.find(option=>option.value!==current)?.value,previous);
      assert.ok(next);
      await sessions.selectOption(next);
      assert.equal(await page.locator('#ops-session-'+next).getAttribute('aria-pressed'),'true');
      assert.equal(await sessions.inputValue(),next);
      assert.equal(await page.getByText('Choisir un candidat',{exact:true}).count(),0);
      await page.getByLabel('Trier par').selectOption('nps');
      assert.equal(await page.getByLabel('Trier par').inputValue(),'nps');
      const rating=page.locator('#ops-candidate-rating');
      assert.equal(await rating.isVisible(),false);
      await page.getByText('Filtres',{exact:true}).click();
      await rating.locator('option').nth(1).waitFor({state:'attached'});
      const category=await rating.locator('option').nth(1).textContent();
      await rating.selectOption({label:category});
      const card=page.locator('.staffing-profile').first();
      await card.getByText('NPS indicatif',{exact:true}).waitFor();
      await card.getByText(category,{exact:true}).waitFor();
      await page.getByLabel('Même ville que la session').check();
      assert.equal(await page.getByLabel('Même ville que la session').isChecked(),true);
    });

    await run('Notifications · filtres, lecture et persistance', async page=>{
      await page.goto(url);
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      const panel = await inbox(page);
      await panel.getByLabel('Type',{exact:true}).selectOption('alert');
      const first = panel.locator('li.ops-notice').first();
      await first.getByText('Alerte',{exact:true}).waitFor();
      await button(first,'Marquer comme lue').click();
      await first.getByText(/· Lue/).waitFor();
      await button(panel,'Tout marquer comme lu').click();
      await panel.getByLabel('Type',{exact:true}).selectOption('unread');
      await panel.getByText('Aucune notification pour ces filtres.',{exact:true}).waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.opsTrigger),'notifications');
      await page.reload();
      assert.equal(await button(page,'Notifications').count(),1);
    });

    await run('Notifications · épinglage, rappel et sélection multiple', async page=>{
      await page.goto(url);
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      const panel=await inbox(page);
      const cards=panel.locator('.ops-notice');
      const count=await cards.count();
      const key=await cards.nth(1).getAttribute('data-notice-key');
      const item=panel.locator(`[data-notice-key="${key}"].ops-notice`);
      await button(item,'Épingler').click();
      assert.equal(await cards.first().getAttribute('data-notice-key'),key);
      await item.getByLabel('Programmer un rappel',{exact:true}).click();
      await item.getByLabel('Rappel push (démo)').selectOption('15');
      await item.getByText(/Rappel prévu/).waitFor();
      await button(panel,'Tout marquer comme lu').click();
      await button(panel,'Sélectionner').click();
      await item.getByRole('checkbox').click();
      assert.equal(await item.getByRole('checkbox').getAttribute('aria-checked'),'true');
      await button(panel,'Marquer comme non lues').click();
      assert.ok(await item.evaluate(node=>node.classList.contains('ops-notice-unread')));
      await button(panel,'Tout sélectionner').click();
      await button(panel,'Supprimer la sélection').click();
      assert.equal(await cards.count(),0);
      await button(panel,'Annuler la suppression').click();
      assert.equal(await cards.count(),count);
      await page.evaluate(key=>{
        db.operationalNotices.amo[key].read=true;
        db.operationalNotices.amo[key].remindAt=Date.now()-1;
        refreshOperationalInbox();
      },key);
      await item.getByText('Rappel arrivé à échéance',{exact:true}).waitFor();
    });

    await run('Notifications · balayages tactiles gauche et droite', async (page)=>{
      await page.goto(url);
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      const panel=await inbox(page);
      const cards=panel.locator('.ops-notice');
      const key=await cards.first().getAttribute('data-notice-key');
      const item=panel.locator(`[data-notice-key="${key}"].ops-notice`);
      await button(panel,'Tout marquer comme lu').click();
      const session=await page.context().newCDPSession(page);
      async function swipe(direction){
        const heading=item.locator('.ops-notice-title');
        await heading.scrollIntoViewIfNeeded();
        const box=await heading.boundingBox();
        const x=box.x+box.width/2,y=box.y+box.height/2;
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        for (const distance of [22,55,95,110]) {
          await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+direction*distance,y}]});
        }
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await swipe(1);
      await item.locator('.ops-notice-meta').getByText(/Non lue/).waitFor();
      await swipe(-1);
      await item.waitFor({state:'hidden'});
      await page.reload();
      await inbox(page);
      assert.equal(await item.count(),0);
    });

    await run('Relances · délai 48 h, doublons et annulation après dépôt', async page=>{
      await page.goto(url+'#/interne/documents');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      await page.evaluate(()=>{
        simulatePwaReminder('D2');
        simulatePwaReminder('D2');
        simulatePwaReminder('D6');
        openModal('upload-internal','D6');
      });
      await dialog(page).locator('input[type=file]').setInputFiles({
        name:'programme-qa.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')
      });
      const exception=dialog(page).getByLabel('Justification de la dérogation');
      if(await exception.isVisible())await exception.fill('Dérogation de recette pour déposer avant la validation du cadrage.');
      await dialog(page).getByLabel('Note accompagnant le dépôt').fill('Programme de démonstration déposé pour recette.');
      await button(dialog(page),'Déposer le fichier').click();
      await dialog(page).locator('dd').getByText('programme-qa.pdf',{exact:true}).waitFor();
      const savedException=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data.deliverables.find(doc=>doc.id==='D6').programException,storage);
      assert.equal(savedException.actor,'amo');
      const counts = await page.evaluate(()=>{
        const eligible=db.reminders.find(r=>r.deliverableId==='D2');
        eligible.at=new Date(Date.now()-49*3600000).toISOString();
        const first=recordReminderResolution();
        const second=recordReminderResolution();
        return {first,second,pwa:db.reminders.filter(r=>r.channel==='PWA').length,
          whatsapp:db.reminders.filter(r=>r.channel==='WhatsApp').length,cancelled:db.reminders.find(r=>r.deliverableId==='D6').followUp};
      });
      assert.deepEqual(counts,{first:1,second:0,pwa:2,whatsapp:1,cancelled:'Annulée'});
    });

    await run('Fiche Formateur · données professionnelles et confidentialité', async page=>{
      await page.goto(url+'#/interne/trainers');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      await page.locator('.directory-row').filter({hasText:'Laurent Morel'}).click();
      await button(page,'Expertises').click();
      await page.getByText('LLM et outils maîtrisés',{exact:true}).waitFor();
      await button(page,'Performances').click();
      await page.getByText('Satisfaction 40 %, ponctualité 30 %, incidents vérifiés 20 %, retours de missions 10 %',{exact:true}).waitFor();
      await button(page,'Interne').click();
      await page.locator('#review-kind').selectOption('carton');
      await page.locator('#review-level').selectOption('jaune');
      await page.getByLabel('Justificatif / contexte').fill('Note de démonstration privée pour le test.');
      await button(page,'Enregistrer').click();
      await page.getByText('Note de démonstration privée pour le test.',{exact:true}).waitFor();
      await page.getByText('Actions correctives · 0',{exact:true}).click();
      await page.getByLabel('Nouvelle action corrective').fill('Vérification corrective de démonstration.');
      await button(page,'Ajouter au suivi').click();
      await page.getByText('Actions correctives · 1',{exact:true}).waitFor();
      await button(page.getByRole('group',{name:'Actions formateur'}),'Staffing').click();
      await dialog(page).getByRole('heading',{name:'Proposer une mission'}).waitFor();
      await button(dialog(page),'Voir la proposition').first().click();
      await page.locator('#staff-proposal-P1').waitFor();
      await button(page,/^À staffer/).click();
      const candidate = page.locator('.staffing-profile').first();
      const candidateName = await candidate.locator('.staffing-profile-name').innerText();
      await button(candidate,/Vérifier le planning de/).click();
      await page.waitForURL('**/#/interne/trainer-detail/*');
      await page.getByRole('heading',{name:candidateName.trim(),exact:true}).waitFor();
      await button(page.getByRole('group',{name:'Sections de la fiche'}),'Disponibilités').click();
      await page.getByText('Créneaux, missions et préférences',{exact:true}).click();
      await page.getByRole('heading',{name:'Disponibilités déclarées',exact:true}).waitFor();
      await button(page.locator('.mobile-app-head'),'Retour au staffing').click();
      await page.waitForURL('**/#/interne/staffing');
      await button(candidate,candidateName.trim()).click();
      await button(page.getByRole('group',{name:'Actions formateur'}),'Staffing').click();
      await button(dialog(page),'Préparer').first().click();
      await dialog(page).getByRole('heading',{name:'Préparer une proposition'}).waitFor();
      await page.keyboard.press('Escape');
      await chooseRole(page,1);
      await button(page.locator('#main-content'),'Mon profil').click();
      await page.getByText('Ponctualité des livrables',{exact:true}).waitFor();
      assert.doesNotMatch(await page.locator('#app').innerHTML(),/Note de démonstration privée|Carton jaune|Vérification corrective de démonstration/);
      await button(page,'Modifier mon profil').click();
      await page.getByLabel('Préférences de déplacement',{exact:true}).fill('Paris et visio');
      await button(page,'Enregistrer').click();
      await page.locator('.fiche-facts').getByText('Paris et visio',{exact:true}).waitFor();
    });
  }

  const sizes = useWebKit ? [[390,844]] : [[375,667],[390,844],[768,1024],[1440,900]];
  for (const [width,height] of sizes) {
    await run('Rendu des trois modules · '+width+' × '+height,async page=>{
      const capture = async key=>{
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        await page.screenshot({path:`${output}/${useWebKit?'webkit-':''}${width}-${key}.png`,animations:'disabled',scale:'css'});
      };
      await page.goto(url+'#/interne/staffing');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      await page.getByRole('heading',{level:1}).waitFor();
      await capture('staffing');
      if(width<=430){
        await page.locator('.ops-job[aria-pressed=true]').click();
        await capture('candidats');
        await page.evaluate(()=>window.scrollTo(0,0));
      }
      await inbox(page);
      await capture('notifications');
      await page.goto(url+'#/interne/trainer-detail');
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      await page.getByRole('heading',{level:1}).waitFor();
      await capture('fiche-formateur');
      await button(page.locator('#main-content'),'Mon profil').click();
  await page.waitForSelector('html[data-hub-ready="true"]',{state:'attached'});
      await page.getByRole('heading',{name:'Mon profil.',exact:true}).waitFor();
      await capture('profil-formateur');
    },{width,height});
  }
} finally {
  await writeFile(`${output}/${useWebKit?'webkit':'chromium'}.json`,JSON.stringify(results,null,2));
  await browser.close();
}
assert.ok(results.every(r=>r.passed),'Échec des contrôles Playwright');
