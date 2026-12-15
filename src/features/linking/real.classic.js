/**
 * Rattachement des sources (AMO, mode réel). Two steps: the server proposes, the AMO validates.
 * Nothing is written before « Valider et importer ». Proposals stay in memory on this page only.
 */
(function () {
  const store = window.HubLinking = { phase: 'idle', data: null, rows: {}, filter: 'review', error: '', progress: null };
  const token = () => JSON.parse(localStorage.getItem('certifia-hub-auth') || 'null')?.accessToken || '';
  async function sync(body) {
    const response = await fetch('/api/beta/sync', { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(data?.error || 'Action impossible.'), { code: data?.code, source: data?.source });
    return data;
  }
  const sourceError = error => error.code === 'forbidden' && error.source ? `${error.source} refuse l’accès au compte du Hub.` : error.code === 'free-busy-only' ? 'L’agenda contact@ n’est partagé qu’en disponibilités.' : error.message;

  function choiceFor(deal) {
    if (!store.rows[deal.dealId]) {
      store.rows[deal.dealId] = {
        include: true,
        folderId: deal.suggestedFolderId || '',
        trainerId: deal.suggestedTrainerId ?? '',
        eventIds: deal.events.filter(event => event.score >= 1).map(event => event.id),
        result: null,
      };
    }
    return store.rows[deal.dealId];
  }
  const needsReview = deal => { const c = choiceFor(deal); return !c.folderId || !c.eventIds.length || (deal.trainerLabel && !c.trainerId); };

  window.linkingPropose = async () => {
    store.phase = 'loading'; store.error = ''; render();
    try { store.data = await sync({ action: 'propose-links', since: '2026-11-01' }); store.rows = {}; store.phase = 'ready'; }
    catch (error) { store.phase = 'idle'; store.error = sourceError(error); }
    render();
  };
  window.linkingSet = (dealId, key, value) => {
    const choice = store.rows[dealId]; if (!choice) return;
    if (key === 'event') choice.eventIds = choice.eventIds.includes(value) ? choice.eventIds.filter(id => id !== value) : [...choice.eventIds, value];
    else if (key === 'trainerId') choice.trainerId = value === '' ? '' : Number(value);
    else choice[key] = value;
    render();
  };
  window.linkingFilter = value => { store.filter = value; render(); };
  window.linkingTrainers = async () => {
    store.notion = { state: 'loading' }; render();
    try {
      const run = await sync({ action: 'import-notion' });
      if (run.status !== 'succeeded') throw Object.assign(new Error(run.errorCode === 'unauthorized' ? 'Notion refuse l’accès : reconnectez l’intégration du Hub à la page des formateurs.' : 'Mise à jour Notion impossible.'), {});
      const c = run.counts || {};
      store.notion = { state: 'ok', text: `${c.upserted ?? 0} formateur(s) à jour · ${c.created ?? 0} nouveau(x) · ${c.professionalProfiles ?? 0} profil(s) professionnel(s)${c.invalid?.length ? ' · ' + c.invalid.length + ' fiche(s) incomplète(s)' : ''}${c.conflicts?.length ? ' · ' + c.conflicts.length + ' conflit(s)' : ''}` };
    } catch (error) { store.notion = { state: 'error', text: error.message || 'Mise à jour Notion impossible.' }; }
    render();
  };
  window.linkingTypeform = async () => {
    store.typeform = { state: 'loading' }; render();
    try {
      const run = await sync({ action: 'import-typeform' });
      if (run.status !== 'succeeded') throw new Error(run.errorCode === 'unauthorized' ? 'Typeform refuse la clé du Hub.' : 'Import Typeform impossible.');
      const c = run.counts || {};
      store.typeform = { state: 'ok', text: `${c.read ?? 0} réponse(s) lue(s) · ${(c.auto ?? 0) + (c.amo ?? 0)} rattachée(s) · ${c.ambiguous ?? 0} ambiguë(s) · ${c.unmatched ?? 0} sans session · ${c.unknownClient ?? 0} client non reconnu. Rechargez le Hub pour voir les résultats.` };
    } catch (error) { store.typeform = { state: 'error', text: error.message || 'Import Typeform impossible.' }; }
    render();
  };
  window.linkingEvaluation = async (evaluationId, value) => {
    if (!value) return;
    try { await sync({ action: 'link-evaluation', evaluationId, sessionId: Number(value) }); (store.linkedEvaluations ||= new Set()).add(evaluationId); }
    catch (error) { flash(error.message); }
    render();
  };
  function evaluationsBlock() {
    // Scope validated with Nour: answers since 1 November. A client absent from the Hub has no session to choose.
    const recent = (window.HubDemoData.realEvaluations || []).filter(item => item.submittedAt >= '2026-11-01');
    const pending = recent.filter(item => ['ambiguous', 'unmatched'].includes(item.match) && !store.linkedEvaluations?.has(item.id));
    const absent = recent.filter(item => item.match === 'unknown-client');
    const absentLabels = [...absent.reduce((map, item) => map.set((item.clientLabel || 'Client non saisi').trim(), (map.get((item.clientLabel || 'Client non saisi').trim()) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
    const labels = { ambiguous: 'Plusieurs sessions possibles', unmatched: 'Aucune session ce jour-là', 'unknown-client': 'Client non reconnu' };
    const sessionsNear = item => db.sessions.filter(session => session.status !== 'Annulée' && Math.abs(Date.parse(session.date) - Date.parse(item.submittedAt.slice(0, 10))) <= 7 * 86400000
      && (!item.clientId || formOf(session)?.clientId === item.clientId)).sort((a, b) => a.date.localeCompare(b.date));
    const rows = pending.slice(0, 60).map(item => {
      const options = sessionsNear(item);
      return `<li class="linking-evaluation"><span class="grow"><strong>${esc(fmtDate(item.submittedAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }))} · ${esc(item.clientLabel || 'Client non saisi')}</strong>
        <small>${item.kind === 'nps' ? 'NPS ' + (item.recommendation ?? '—') + '/10' : 'Note ' + (item.rating5 ?? '—') + '/5'} · ${labels[item.match]}</small></span>
        <select class="field" aria-label="Session à rattacher" onchange="linkingEvaluation('${esc(item.id)}',this.value)"><option value="">${options.length ? 'Choisir la session…' : 'Aucune session à ± 7 jours'}</option>
        ${options.map(session => `<option value="${session.id}">${esc(fmtDate(session.date, { day: 'numeric', month: 'short' }))} · ${esc(clientOf(formOf(session)).name)}</option>`).join('')}</select></li>`;
    }).join('');
    return `<section class="linking-typeform"><h2 class="section-title">Évaluations Typeform</h2>
      <p class="item-sub">Notes et remarques anonymes des formulaires NPS et fin de formation, rattachées par client et date. Réservé à l’AMO.</p>
      <div class="linking-notion"><button class="secondary tiny" ${store.typeform?.state === 'loading' ? 'disabled' : ''} onclick="linkingTypeform()">${store.typeform?.state === 'loading' ? 'Import des évaluations…' : 'Importer les évaluations Typeform'}</button>${store.typeform?.text ? `<span class="${store.typeform.state === 'error' ? 'is-error' : ''}" role="status">${esc(store.typeform.text)}</span>` : ''}</div>
      ${recent.length ? `<p class="item-sub">Depuis le 1er novembre : ${recent.filter(item => ['auto', 'amo'].includes(item.match)).length} rattachée(s) · ${pending.length} à rattacher · ${absent.length} d’un client absent du Hub.</p>` : ''}
      ${absent.length ? `<details class="linking-orphans"><summary>Clients absents du Hub · ${absentLabels.length}</summary><p class="item-sub">Réponses dont le client n’a pas de transaction AMO importée, ou n’a pas été saisi.</p><p>${absentLabels.map(([label, count]) => esc(label) + ' (' + count + ')').join(' · ')}</p></details>` : ''}
      ${pending.length ? `<details class="linking-orphans linking-pending-evaluations" open><summary>À rattacher à la main · ${pending.length}</summary><ul class="linking-evaluations">${rows}</ul>${pending.length > 60 ? '<p class="item-sub">60 premières affichées, les plus récentes d’abord.</p>' : ''}</details>` : ''}
    </section>`;
  }
  const notionBlock = () => `<div class="linking-notion"><button class="secondary tiny" ${store.notion?.state === 'loading' ? 'disabled' : ''} onclick="linkingTrainers()">${store.notion?.state === 'loading' ? 'Mise à jour des formateurs…' : 'Mettre à jour les formateurs depuis Notion'}</button>${store.notion?.text ? `<span class="${store.notion.state === 'error' ? 'is-error' : ''}" role="status">${esc(store.notion.text)}</span>` : ''}</div>`;

  /** Guest emails that will become trainer aliases: only an unknown, single external guest per chosen event. */
  function guestAliases(deal, choice) {
    // Never when the trainer already has an address, nor when HubSpot lists several trainers.
    if (!choice.trainerId || deal.multipleTrainers || deal.trainerEmails?.[choice.trainerId]) return [];
    const emails = new Set();
    for (const event of deal.events.filter(item => choice.eventIds.includes(item.id))) {
      if (event.guests.length === 1 && event.guests[0].trainerId === null) emails.add(event.guests[0].email);
    }
    return [...emails];
  }

  window.linkingApply = async () => {
    const deals = (store.data?.deals || []).filter(deal => choiceFor(deal).include && !choiceFor(deal).result?.ok);
    if (!deals.length) return;
    store.phase = 'applying'; store.progress = { done: 0, total: deals.length }; render();
    for (const deal of deals) {
      const choice = choiceFor(deal);
      try {
        const result = await sync({ action: 'apply-link', dealId: deal.dealId, folderId: choice.folderId || null, eventIds: choice.eventIds,
          trainerId: choice.trainerId === '' ? null : choice.trainerId, trainerLabel: deal.trainerLabel, multipleTrainers: deal.multipleTrainers, guestEmails: guestAliases(deal, choice) });
        const steps = result.counts?.steps || result.steps || {};
        choice.result = { ok: true, documents: steps.drive?.documents ?? null, sessions: steps.calendar?.sessions ?? null,
          warnings: [steps.drive?.error && 'Drive : ' + steps.drive.error, steps.calendar?.error && 'Agenda : ' + steps.calendar.error].filter(Boolean) };
      } catch (error) { choice.result = { ok: false, error: sourceError(error) }; }
      store.progress.done += 1; render();
    }
    store.phase = 'done'; render();
  };

  const optionList = (items, selected) => items.map(([value, label]) => `<option value="${esc(String(value))}" ${String(selected) === String(value) ? 'selected' : ''}>${esc(label)}</option>`).join('');
  function dealRow(deal) {
    const choice = choiceFor(deal), data = store.data;
    const suggested = new Set(deal.folderCandidates.map(item => item.id));
    const folderOptions = [['', 'Aucun dossier Drive'], ...deal.folderCandidates.map(item => [item.id, `${item.name} · ${Math.round(item.score * 100)} %`]),
      ...data.folders.filter(item => !suggested.has(item.id)).map(item => [item.id, item.name])];
    const trainerOptions = [['', deal.trainerLabel ? 'Profil non rattaché' : 'Aucun formateur dans HubSpot'], ...data.trainers.map(item => [item.id, item.name])];
    const aliases = guestAliases(deal, choice);
    const result = choice.result;
    return `<article class="linking-row ${choice.include ? '' : 'is-excluded'}" data-deal="${esc(deal.dealId)}">
      <header class="linking-row-head">
        <label class="linking-include"><input type="checkbox" ${choice.include ? 'checked' : ''} onchange="linkingSet('${esc(deal.dealId)}','include',this.checked)"><span class="sr-only">Inclure</span></label>
        <div class="grow"><h3>${esc(deal.companyName || deal.dealName || 'Transaction sans nom')}</h3>
          <p>${esc([deal.dealName !== deal.companyName ? deal.dealName : null, deal.date ? 'Formation HubSpot ' + fmtDate(deal.date, { day: 'numeric', month: 'short' }) : 'Date HubSpot inconnue'].filter(Boolean).join(' · '))}</p></div>
        ${result ? `<span class="badge ${result.ok ? (result.warnings.length ? 'orange' : 'green') : 'red'}">${result.ok ? 'Importé' : 'Échec'}</span>` : needsReview(deal) ? '<span class="badge orange">À vérifier</span>' : '<span class="badge">Prêt</span>'}
      </header>
      <div class="linking-fields">
        <label class="linking-field"><span>Dossier Drive</span><select class="field" onchange="linkingSet('${esc(deal.dealId)}','folderId',this.value)">${optionList(folderOptions, choice.folderId)}</select>
          ${deal.folderAlreadyLinked ? '<small>Déjà rattaché</small>' : !choice.folderId ? '<small>La fiche client indiquera « Aucun dossier Drive rattaché ».</small>' : ''}</label>
        <label class="linking-field"><span>Formateur${deal.trainerLabel ? ' · HubSpot : ' + esc(deal.trainerLabel) : ''}</span><select class="field" onchange="linkingSet('${esc(deal.dealId)}','trainerId',this.value)">${optionList(trainerOptions, choice.trainerId)}</select>
          ${deal.multipleTrainers ? '<small>Plusieurs formateurs dans HubSpot : seul le premier est repris pendant la bêta.</small>' : ''}</label>
      </div>
      <fieldset class="linking-events"><legend>Sessions dans l’agenda contact@</legend>
        ${deal.events.length ? deal.events.map(event => `<label class="linking-event"><input type="checkbox" ${choice.eventIds.includes(event.id) ? 'checked' : ''} onchange="linkingSet('${esc(deal.dealId)}','event','${esc(event.id)}')">
          <span><strong>${esc(fmtDate(event.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</strong> · ${esc(event.summary)}${event.guests.length ? `<small>${event.guests.map(guest => esc(guest.email)).join(', ')}</small>` : ''}</span></label>`).join('')
          : '<p class="item-sub">Aucun événement ne porte ce nom de client. Les sessions pourront être rattachées plus tard.</p>'}
        ${aliases.length ? `<p class="item-sub">Sera relié au formateur choisi : ${aliases.map(esc).join(', ')}</p>` : ''}
      </fieldset>
      ${result ? `<p class="linking-result ${result.ok ? '' : 'is-error'}" role="status">${result.ok ? `${result.documents ?? 0} document(s) Drive · ${result.sessions ?? 0} session(s)${result.warnings.length ? ' · ' + result.warnings.map(esc).join(' · ') : ''}` : esc(result.error)}</p>` : ''}
    </article>`;
  }

  window.linkingPage = function linkingPage() {
    const head = `${intro('Rattacher les <em>sources.</em>', 'Transactions HubSpot gagnées depuis le 1er novembre : le Hub propose le dossier Drive, les sessions de l’agenda et le formateur. Rien n’est importé avant votre validation.')}`;
    if (window.HubRuntime.mode !== 'real') return head + '<p class="empty">Disponible dans la bêta privée, sur les données réelles.</p>';
    if (state.role !== 'amo') return head + '<p class="empty">Réservé aux AMO.</p>';
    if (!store.data) return `${head}${notionBlock()}${evaluationsBlock()}<div class="linking-start">${store.error ? `<p class="empty" role="alert">${esc(store.error)}</p>` : ''}
      <button class="primary" ${store.phase === 'loading' ? 'disabled' : ''} onclick="linkingPropose()">${store.phase === 'loading' ? 'Lecture de HubSpot, du Drive et de l’agenda…' : 'Calculer les propositions'}</button>
      <p class="item-sub">Lecture seule : HubSpot, le dossier « 4. CLIENTS » du Drive et l’agenda contact@.</p></div>`;
    const deals = store.data.deals;
    const counts = { review: deals.filter(needsReview).length, ready: deals.filter(deal => !needsReview(deal)).length, all: deals.length };
    const shown = deals.filter(deal => store.filter === 'all' || (store.filter === 'review' ? needsReview(deal) : !needsReview(deal)));
    const selected = deals.filter(deal => choiceFor(deal).include && !choiceFor(deal).result?.ok).length;
    const busy = store.phase === 'applying';
    return `${head}${notionBlock()}${evaluationsBlock()}
      <div class="linking-toolbar"><div class="linking-tabs" role="group" aria-label="Filtrer les transactions">${[['review', 'À vérifier', counts.review], ['ready', 'Prêtes', counts.ready], ['all', 'Toutes', counts.all]].map(([key, label, count]) => `<button type="button" aria-pressed="${store.filter === key}" onclick="linkingFilter('${key}')">${label}<small>${count}</small></button>`).join('')}</div>
        <button class="ghost tiny" ${busy ? 'disabled' : ''} onclick="linkingPropose()">Recalculer</button></div>
      <div class="linking-list">${shown.map(dealRow).join('') || '<p class="empty">Aucune transaction dans cette vue.</p>'}</div>
      <details class="linking-orphans"><summary>Dossiers Drive sans transaction depuis le 1er novembre · ${store.data.foldersWithoutDeal.length}</summary><p class="item-sub">Clients plus anciens ou dossiers sans transaction AMO gagnée : rien n’est importé pour eux.</p><p>${store.data.foldersWithoutDeal.map(esc).join(' · ')}</p></details>
      <div class="linking-footer" role="region" aria-label="Validation">
        <span>${busy ? `Import en cours · ${store.progress.done}/${store.progress.total}` : store.phase === 'done' ? 'Import terminé. Rechargez le Hub pour voir les données.' : `${selected} transaction(s) sélectionnée(s)`}</span>
        ${store.phase === 'done' ? '<button class="secondary" onclick="location.reload()">Recharger le Hub</button>' : ''}
        <button class="primary" ${busy || !selected ? 'disabled' : ''} onclick="linkingApply()">Valider et importer</button></div>`;
  };
  // hub.js renders once before this script loads: a deep link to this page needs one more render.
  if (state.page === 'linking') render();
})();
