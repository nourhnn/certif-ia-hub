import { expect, test } from '@playwright/test';

const storageKey = 'certifia-hub-html-v1-demo';

test('sent offers survive reload and unsent offers stay out of the trainer portal', async ({ page }) => {
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate((key) => {
    const persisted = JSON.parse(localStorage.getItem(key) ?? '{}');
    persisted.data.proposals.push(
      { id: 'P91', sessionId: 102, trainerId: 1, status: 'Brouillon', sent: false, conditions: 'Recette brouillon invisible' },
      { id: 'P92', sessionId: 102, trainerId: 1, status: 'Autorisée à l’envoi', sent: false, conditions: 'Recette autorisée invisible' },
      { id: 'P93', sessionId: 102, trainerId: 2, status: 'Envoyée', sent: true, conditions: 'Recette autre destinataire' },
      { id: 'P94', sessionId: 102, trainerId: 1, status: 'Envoyée', sent: true, expiresAt: '2099-01-01T10:00:00Z', conditions: 'Recette envoyée visible' },
      { id: 'P95', sessionId: 102, trainerId: 1, status: 'Refusée', sent: true, conditions: 'Recette historique refusée' },
    );
    localStorage.setItem(key, JSON.stringify(persisted));
    localStorage.setItem(key + '-active-trainer', '1');
  }, storageKey);
  await page.goto('/#/formateur/trainer-missions');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  const main = page.locator('#main-content');
  await expect(main.getByText('Recette envoyée visible', { exact: false })).toBeVisible();
  for (const text of ['Recette brouillon invisible', 'Recette autorisée invisible', 'Recette autre destinataire']) {
    await expect(main.getByText(text, { exact: false })).toHaveCount(0);
  }
  await expect(main.getByText('Recette historique refusée', { exact: false })).toBeHidden();
  await main.locator('summary').filter({ hasText: 'Historique' }).click();
  await expect(main.getByText('Recette historique refusée', { exact: false })).toBeVisible();
});

test('session cancellation preserves other sessions and the closure checklist after reload', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Annuler la session' }).click();
  await expect(page.getByRole('heading', { name: 'Annulée — clôture en cours' })).toBeVisible();
  await page.getByLabel('Informer les formateurs').check();
  await page.reload();
  await expect(page.getByLabel('Informer les formateurs')).toBeChecked();
  const data = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data, storageKey);
  expect(data.sessions.find((session: { id: number }) => session.id === 102).status).toBe('Annulée');
  expect(data.sessions.find((session: { id: number }) => session.id === 105).status).toBe('Réalisée');
  expect(data.proposals.find((proposal: { id: string }) => proposal.id === 'P1').status).toBe('Retirée');
});

test('AMO creates a versioned complementary deliverable and can reopen it after automatic validation', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.getByRole('button', { name: 'Ajouter un livrable' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nom', { exact: true }).fill('Synthèse de recette');
  await dialog.getByLabel('Description').fill('Description fictive');
  await dialog.getByLabel('Échéance').fill('2099-01-10');
  await dialog.getByLabel('Rattachement').selectOption('formation');
  await dialog.getByLabel('Fichier', { exact: true }).uncheck();
  await dialog.getByLabel('Texte', { exact: true }).check();
  await dialog.getByLabel('Lien', { exact: true }).check();
  await dialog.getByLabel('Note vocale', { exact: true }).check();
  await dialog.getByLabel('Validation AMO obligatoire').uncheck();
  await dialog.getByRole('button', { name: 'Créer le livrable' }).click();
  await dialog.getByRole('button', { name: 'Déposer un fichier' }).click();
  await expect(dialog.getByLabel('Mode de dépôt')).toHaveValue('link');
  await expect(dialog.getByLabel('Lien HTTPS')).toBeVisible();
  await dialog.getByLabel('Mode de dépôt').selectOption('text');
  await dialog.getByLabel('Texte à déposer').fill('Contenu fictif <script>non exécuté</script>');
  await dialog.getByRole('button', { name: 'Déposer', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ajoutez une note de dépôt' })).toBeVisible();
  await dialog.getByLabel('Note accompagnant le dépôt').fill('Note fictive');
  await dialog.getByRole('button', { name: 'Déposer', exact: true }).click();
  await expect(dialog.getByText('Validé', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Contenu fictif <script>non exécuté</script>')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Déposer un fichier' })).toHaveCount(0);

  page.once('dialog', (confirmation) => void confirmation.accept());
  await dialog.getByRole('button', { name: 'Autoriser une nouvelle version' }).click();
  await dialog.getByRole('button', { name: 'Déposer une nouvelle version' }).click();
  await dialog.getByLabel('Mode de dépôt').selectOption('link');
  await dialog.getByLabel('Lien HTTPS').fill('javascript:alert(1)');
  await dialog.getByLabel('Note accompagnant le dépôt').fill('Seconde note fictive');
  await dialog.getByRole('button', { name: 'Déposer', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Indiquez une URL HTTPS valide' })).toBeVisible();
  await dialog.getByLabel('Lien HTTPS').fill('https://example.test/recette');
  await dialog.getByRole('button', { name: 'Déposer', exact: true }).click();
  await expect(dialog.getByRole('link', { name: /Ouvrir le lien/ })).toHaveAttribute('href','https://example.test/recette');
  await expect(dialog.getByText('Contenu fictif <script>non exécuté</script>')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Synthèse de recette' }).click();
  await expect(dialog.getByRole('link', { name: /Ouvrir le lien/ })).toBeVisible();
  page.once('dialog', (confirmation) => void confirmation.accept());
  await dialog.getByRole('button', { name: 'Autoriser une nouvelle version' }).click();
  await dialog.getByRole('button', { name: 'Déposer une nouvelle version' }).click();
  await dialog.getByLabel('Mode de dépôt').selectOption('audio');
  const wave = Buffer.alloc(1644);
  wave.write('RIFF', 0);
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(8000, 24);
  wave.writeUInt32LE(16000, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(wave.length - 44, 40);
  await dialog.locator('input[type=file]').setInputFiles({ name:'note-fictive.wav',mimeType:'audio/wav',buffer:wave });
  await dialog.getByLabel('Note accompagnant le dépôt').fill('Note vocale fictive de recette.');
  await dialog.getByRole('button', { name: 'Déposer', exact: true }).click();
  await dialog.getByRole('button', { name: 'Ouvrir le fichier' }).click();
  await expect(dialog.locator('audio[controls]')).toBeVisible();
  await expect.poll(() => dialog.locator('audio').evaluate(audio => (audio as HTMLAudioElement).duration)).toBeCloseTo(0.1);
});

test('a late trainer deliverable escalates once and resolves after validation', async ({ page }) => {
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const doc = saved.data.deliverables.find((item: { id: string }) => item.id === 'D3');
    doc.status = 'À fournir';
    doc.dueDate = '2020-01-01';
    localStorage.setItem(key, JSON.stringify(saved));
  }, storageKey);
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  const result = await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const active = (recipient: string) => Object.keys(saved.data.operationalNotices[recipient] ?? {})
      .filter((id) => id.startsWith('deadline:D3:') && !saved.data.operationalNotices[recipient][id].resolved);
    const counts = ['amo', 'trainer-1', 'trainer-2'].map((recipient) => active(recipient).length);
    saved.data.deliverables.find((item: { id: string }) => item.id === 'D3').status = 'Validé';
    localStorage.setItem(key, JSON.stringify(saved));
    return counts;
  }, storageKey);
  expect(result).toEqual([1, 1, 0]);
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  const open = await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    return ['amo','trainer-1'].flatMap((recipient) => Object.entries(saved.data.operationalNotices[recipient] ?? {})
      .filter(([id, notice]) => id.startsWith('deadline:D3:') && !(notice as {resolved?: boolean}).resolved));
  }, storageKey);
  expect(open).toEqual([]);
});

test('rescheduling records previous dates and deadlines', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data.sessions
    .find((session: { id: number }) => session.id === 102).date as string, storageKey);
  await page.getByRole('button', { name: /Reporter la session/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Date', { exact: true }).fill('2098-12-10');
  await dialog.getByRole('button', { name: 'Enregistrer les modifications (démo)' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  const result = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data.sessions
    .find((session: { id: number }) => session.id === 102), storageKey);
  expect(result.date).toBe('2098-12-10');
  expect(result.scheduleHistory.at(-1)).toMatchObject({ date: before, deadlines: expect.any(Array) });
});

test('partial formation cancellation preserves the completed session and approved audit', async ({ page }) => {
  await page.goto('/#/interne/formation-detail/F1');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  page.once('dialog', (confirmation) => void confirmation.accept());
  await page.getByRole('button', { name: 'Annuler les sessions restantes' }).click();
  await expect(page.getByRole('heading', { name: 'Annulation partielle · Clôture en cours' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Annulation partielle · Clôture en cours' })).toBeVisible();
  const states = await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}').data;
    return {
      completed: data.sessions.find((session: { id: number }) => session.id === 105).status,
      upcoming: data.sessions.find((session: { id: number }) => session.id === 101).status,
      audit: data.deliverables.find((doc: { id: string }) => doc.id === 'D1').status,
    };
  }, storageKey);
  expect(states).toEqual({ completed:'Réalisée', upcoming:'Annulée', audit:'Validé' });
});

test('complementary deposits reject duplicates within the same attachment scope', async ({ page }) => {
  await page.goto('/#/interne/session-detail/101');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  const dialog = page.getByRole('dialog');
  for (const scope of ['session', 'assignment', 'assignment']) {
    await page.getByRole('button', { name: 'Ajouter un livrable' }).click();
    await dialog.getByLabel('Nom', { exact: true }).fill('Pièce fictive unique');
    await dialog.getByLabel('Échéance').fill('2099-01-10');
    await dialog.getByLabel('Rattachement').selectOption(scope);
    if (scope === 'assignment') {
      const trainer = await dialog.getByLabel('Responsable').locator('option').nth(1).getAttribute('value');
      expect(trainer).toBeTruthy();
      await dialog.getByLabel('Responsable').selectOption(trainer ?? '');
    }
    await dialog.getByRole('button', { name: 'Créer le livrable' }).click();
    await dialog.getByRole('button', { name: 'Fermer', exact: true }).first().click();
  }
  const scopes = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data.deliverables
    .filter((document: { title: string }) => document.title === 'Pièce fictive unique')
    .map((document: { attachment: { kind: string } }) => document.attachment.kind), storageKey);
  expect(scopes).toEqual(['session','assignment']);
});

test('rescheduling a formation preserves completed sessions and shifts pending ones together', async ({ page }) => {
  await page.goto('/#/interne/formation-detail/F1');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const template = saved.data.sessions.find((session: { id: number }) => session.id === 101);
    saved.data.sessions.push({ ...template, id: 901, date: '2098-01-02' });
    template.date = '2098-01-01';
    localStorage.setItem(key, JSON.stringify(saved));
  }, storageKey);
  await page.reload();
  await page.getByRole('button', { name: 'Reporter la formation' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nouvelle date de la première session').fill('2098-02-01');
  await dialog.getByRole('button', { name: 'Enregistrer le report' }).click();
  await expect(dialog).toHaveCount(0);
  const result = await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}').data;
    const find = (id: number) => data.sessions.find((session: { id: number }) => session.id === id);
    return { first:find(101).date, next:find(901).date, completed:find(105).status, audit:data.deliverables.find((doc: {id:string}) => doc.id === 'D1').status };
  }, storageKey);
  expect(result).toEqual({ first:'2098-02-01', next:'2098-02-02', completed:'Réalisée', audit:'Validé' });
});

test('a configured trainer return awaits AMO review and locks after validation', async ({ page }) => {
  await page.goto('/#/interne/session-detail/101');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate('configureFeedbackReview(101,true)');
  await page.goto('/#/formateur/trainer-folder/101');
  const row = page.locator('.doc-row').filter({ hasText: 'Retour formateur J1' }).first();
  await row.getByRole('button', { name: /Rédiger|Reprendre/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Votre retour').fill('Retour fictif de recette. Les participants ont terminé plusieurs exercices, puis le groupe a préparé les étapes de la prochaine séance.');
  await dialog.getByLabel('Note accompagnant le dépôt').fill('Note fictive de retour formateur.');
  await dialog.getByRole('button', { name: 'Envoyer à l’AMO' }).click();
  await expect(dialog).toHaveCount(0);
  await page.goto('/#/interne/session-detail/101');
  await page.evaluate("openModal('trainer-feedback','101:1:1')");
  await expect(dialog.getByText('À valider', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Valider le retour' }).click();
  await expect(dialog.getByText('Validé', { exact: true })).toBeVisible();

  await page.goto('/#/formateur/trainer-folder/101');
  await row.getByRole('button', { name: 'Consulter' }).click();
  await expect(dialog.getByText('Validé', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Enregistrer les modifications' })).toHaveCount(0);
});

test('full formation closure persists when all checklist items have been checked', async ({ page }) => {
  await page.goto('/#/interne/formation-detail/F2');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  page.once('dialog', (confirmation) => void confirmation.accept());
  await page.getByRole('button', { name: 'Annuler les sessions restantes' }).click();
  const checklist = page.getByRole('group', { name: 'Actions de clôture de la formation' });
  for (const option of await checklist.getByRole('checkbox').all()) await option.check();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Formation annulée · Clôturée' })).toBeVisible();
});

test('formation support keeps one reference across two assignments for the same trainer', async ({ page }) => {
  await page.goto('/#/interne/session-detail/101');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.getByRole('button', { name: 'Support pédagogique', exact: true }).click();
  page.once('dialog', (confirmation) => void confirmation.accept());
  await page.getByRole('button', { name: 'Utiliser comme support commun' }).click();
  await expect(page.getByText('Support commun à la formation')).toBeVisible();
  await page.goto('/#/formateur/trainer-folder/105');
  await expect(page.getByRole('button', { name: 'Support pédagogique', exact: true })).toHaveCount(1);
  const documents = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data.deliverables
    .filter((doc: {type:string; formationId:string; trainerId:number}) => doc.type==='SUPPORT'&&doc.formationId==='F1'&&doc.trainerId===1),storageKey);
  expect(documents).toHaveLength(1);
  expect(documents[0]).toMatchObject({ id:'D3',attachment:{kind:'formation',id:'F1'} });
});

test('the common photo deliverable appears in the global list and validates after deposit', async ({ page }) => {
  await page.goto('/#/formateur/trainer-docs');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  const advanced = page.locator('.delivery-tools');
  if ((await advanced.getAttribute('open')) === null) await advanced.locator('summary').click();
  await advanced.getByRole('button', { name: 'Liste globale' }).click();
  const list = page.getByRole('region', { name: 'Liste globale des livrables' });
  const row = list.locator('.mission-documents').filter({ hasText: 'Photos de formation' }).first();
  await row.getByRole('button', { name: 'Déposer' }).click();
  const dialog = page.getByRole('dialog');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0xkAAAAASUVORK5CYII=', 'base64');
  await dialog.locator('input[type=file]').setInputFiles({ name: 'photo-fictive.png', mimeType:'image/png', buffer:png });
  await expect(dialog.getByLabel('Note accompagnant le dépôt (facultative)')).toBeVisible();
  await expect(dialog.getByLabel('Mode de dépôt').locator('option')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Déposer le fichier' }).click();
  await expect(dialog.getByText('Validé', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Déposer un fichier' })).toHaveCount(0);
});

test('AMO can explicitly make a complementary deposit note optional', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await page.getByRole('button', { name: 'Ajouter un livrable' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nom', { exact: true }).fill('Lien sans note de recette');
  await dialog.getByLabel('Échéance').fill('2099-12-03');
  await dialog.getByLabel('Fichier', { exact: true }).uncheck();
  await dialog.getByLabel('Lien', { exact: true }).check();
  const noteRequired = dialog.getByLabel('Note de dépôt obligatoire');
  await expect(noteRequired).toBeChecked();
  await noteRequired.uncheck();
  await dialog.getByRole('button', { name: 'Créer le livrable' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Lien sans note de recette' }).click();
  await dialog.getByRole('button', { name: 'Déposer un fichier' }).click();
  await expect(dialog.getByLabel('Note accompagnant le dépôt (facultative)')).toBeVisible();
  await dialog.getByLabel('Lien HTTPS').fill('https://example.test/recette');
  await dialog.getByRole('button', { name: 'Déposer', exact: true }).click();
  await expect(dialog.getByRole('link', { name: /Ouvrir le lien/ })).toHaveAttribute('href', 'https://example.test/recette');
  await expect(dialog.getByText('Déposé', { exact: true }).first()).toBeVisible();
});
