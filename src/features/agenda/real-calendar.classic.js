/**
 * Real-data mode only: Google Agenda shared as free/busy.
 * Loads busy windows from /api/beta/calendar into db.agendaV2[id].externalAvailability (the contract
 * already read by conflicts and staffing), and renders the trainer's connection card.
 * Kept in memory only, like every real record.
 */
(function () {
  if (window.HubRuntime.mode !== 'real') return;
  const token = () => { try { return JSON.parse(localStorage.getItem('certifia-hub-auth') || 'null')?.accessToken || ''; } catch { return ''; } };
  const link = { loaded: false, loading: false, serviceAccount: '', trainers: [], error: '', busy: false, message: '' };

  async function request(method, body) {
    const response = await fetch('/api/beta/calendar', {
      method,
      headers: { Authorization: 'Bearer ' + token(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(data?.error || 'Service indisponible.'), { code: data?.code || null });
    return data;
  }

  function apply(data) {
    link.serviceAccount = data.serviceAccount || link.serviceAccount;
    link.trainers = Array.isArray(data.trainers) ? data.trainers : [];
    db.agendaV2 ||= {};
    for (const entry of link.trainers) {
      const profile = db.agendaV2[entry.trainerId] ||= { weekly: {}, demoCalendar: false };
      profile.externalAvailability = {
        status: entry.status === 'connected' ? 'connected' : entry.status === 'unavailable' ? 'unavailable' : 'disconnected',
        validUntil: data.validUntil,
        source: 'google',
        windows: entry.windows || [],
      };
    }
  }

  async function load() {
    if (link.loading) return;
    link.loading = true;
    try { apply(await request('GET')); link.error = ''; }
    catch (error) { link.error = error.message; }
    finally { link.loading = false; link.loaded = true; if (typeof render === 'function') render(); }
  }

  function own() { return link.trainers.find(entry => entry.trainerId === state.trainerId) || null; }

  async function connect() {
    const input = document.getElementById('google-calendar-id');
    const calendarId = input?.value.trim() || '';
    if (!calendarId) { link.message = 'Indiquez l’adresse e-mail de votre Google Agenda.'; return render(); }
    link.busy = true; link.message = ''; render();
    try {
      await request('POST', { action: 'connect', calendarId });
      await load();
      flash('Google Agenda connecté : vos créneaux occupés sont pris en compte.');
    } catch (error) {
      link.message = error.message;
    } finally { link.busy = false; render(); }
  }

  async function disconnect() {
    link.busy = true; render();
    try {
      await request('POST', { action: 'disconnect' });
      const profile = db.agendaV2?.[state.trainerId];
      if (profile) delete profile.externalAvailability;
      link.trainers = link.trainers.filter(entry => entry.trainerId !== state.trainerId);
      flash('Google Agenda déconnecté. Pensez à retirer aussi le partage dans Google Agenda.');
    } catch (error) { link.message = error.message; }
    finally { link.busy = false; render(); }
  }

  async function copyServiceAccount() {
    try { await navigator.clipboard.writeText(link.serviceAccount); flash('Adresse du Hub copiée.'); }
    catch { flash('Copie impossible : sélectionnez l’adresse à la main.'); }
  }

  function statusLabel(entry) {
    if (!entry) return ['Non connecté', ''];
    if (entry.status === 'connected') return ['Connecté', 'green'];
    if (entry.status === 'not-shared') return ['Partage retiré', 'orange'];
    if (entry.status === 'unavailable') return ['Vérification indisponible', 'orange'];
    return ['Erreur', 'red'];
  }

  function connectionCard() {
    if (!link.loaded) { load(); return '<section class="card av2-pane"><p class="av2-muted">Chargement de vos calendriers…</p></section>'; }
    const entry = own();
    const [label, tone] = statusLabel(entry);
    const account = esc(link.serviceAccount || 'hub-beta-reader@certif-ia-hub.iam.gserviceaccount.com');
    const steps = `<ol class="av2-steps">
        <li>Sur ordinateur, ouvrez <strong>Google Agenda</strong> → ⚙️ <strong>Paramètres</strong> → votre agenda (sous « Paramètres de mes agendas »).</li>
        <li>Section <strong>« Partager avec des personnes ou des groupes spécifiques »</strong> → <strong>Ajouter des personnes</strong>.</li>
        <li>Collez l’adresse du Hub et choisissez <strong>« Voir uniquement les infos de disponibilité (masquer les détails) »</strong>, puis Envoyer.</li>
        <li>Revenez ici, indiquez l’adresse e-mail de votre agenda et cliquez sur <strong>Connecter</strong>.</li>
      </ol>
      <div class="av2-copyrow"><code class="av2-account">${account}</code><button type="button" class="secondary tiny" onclick="hubCalendarLink.copy()">${mobileIcon('docs', 14)} Copier</button></div>`;
    const form = entry?.status === 'connected'
      ? `<p class="av2-connected-line">${mobileIcon('check', 16)} Agenda <strong>${esc(entry.calendarId || '')}</strong> · ${entry.windows.length} créneau${entry.windows.length > 1 ? 'x' : ''} occupé${entry.windows.length > 1 ? 's' : ''} sur les prochaines semaines.</p>
         <button type="button" class="secondary tiny" ${link.busy ? 'disabled' : ''} onclick="hubCalendarLink.disconnect()">Déconnecter</button>`
      : `${steps}<label class="av2-field">Adresse e-mail de votre Google Agenda<input id="google-calendar-id" class="field" type="email" inputmode="email" autocomplete="email" placeholder="prenom.nom@gmail.com" value="${esc(entry?.calendarId || '')}"></label>
         ${link.message ? `<p class="av2-error" role="alert">${esc(link.message)}</p>` : ''}
         <button type="button" class="primary tiny" ${link.busy ? 'disabled' : ''} onclick="hubCalendarLink.connect()">${link.busy ? 'Vérification…' : 'Connecter'}</button>`;
    return `<section class="card av2-pane">
      <div class="av2-cardhead"><div><h2>Mes calendriers</h2><p>Le Hub lit uniquement vos créneaux <strong>occupés</strong>, pour éviter de vous proposer une mission quand vous n’êtes pas libre. Ni les titres, ni les lieux, ni les participants de vos rendez-vous ne sont visibles, par personne.</p></div></div>
      <div class="av2-connectrow"><div class="av2-provider">${mobileIcon('calendar', 22)}<div><strong>Google Agenda</strong><span>Partage « libre/occupé » uniquement</span></div></div><span class="badge ${tone}">${label}</span></div>
      <div class="av2-connect-body">${form}</div>
      ${link.error ? `<p class="av2-error" role="alert">${esc(link.error)}</p>` : ''}
      <p class="av2-privacy">${mobileIcon('check', 16)} Côté Certif-ia, seuls les statuts libre, occupé ou non vérifié sont visibles. Vous pouvez retirer le partage à tout moment dans Google Agenda.</p>
    </section>`;
  }

  window.hubCalendarLink = { connect, disconnect, copy: copyServiceAccount, connectionCard, load, own: () => own(), state: link };
  load();
})();
