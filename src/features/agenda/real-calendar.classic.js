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
        rangeStart: String(data.timeMin || '').slice(0, 10) || null,
        rangeEnd: String(data.timeMax || '').slice(0, 10) || null,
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
    const calendarId = draftEmail();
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

  function sessionEmail() {
    try { return JSON.parse(localStorage.getItem('certifia-hub-auth') || 'null')?.email || ''; } catch { return ''; }
  }
  function draftEmail() {
    const field = document.getElementById('google-calendar-id');
    if (field) link.draft = field.value.trim();
    return link.draft ?? (own()?.calendarId || sessionEmail());
  }
  /** Opens the sharing settings of this exact calendar when the address is known, else Google Agenda settings. */
  function openShare() {
    const email = draftEmail().toLowerCase();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const id = valid ? btoa(unescape(encodeURIComponent(email))).replace(/=+$/, '') : '';
    const url = valid
      ? `https://calendar.google.com/calendar/r/settings/calendar/${id}?authuser=${encodeURIComponent(email)}`
      : 'https://calendar.google.com/calendar/r/settings';
    window.open(url, '_blank', 'noopener');
    link.opened = true;
    render();
  }

  function connectionCard() {
    if (!link.loaded) { load(); return '<section class="card av2-pane"><p class="av2-muted">Chargement de vos calendriers…</p></section>'; }
    const entry = own();
    const [label, tone] = statusLabel(entry);
    const account = esc(link.serviceAccount || 'hub-beta-reader@certif-ia-hub.iam.gserviceaccount.com');
    const head = `<div class="av2-connectrow"><div class="av2-provider">${mobileIcon('calendar', 22)}<div><strong>Google Agenda</strong><span>Vos créneaux occupés, rien d’autre</span></div></div><span class="badge ${tone}">${label}</span></div>`;
    if (entry?.status === 'connected') {
      return `<section class="card av2-pane">${head}
        <div class="av2-connect-body">
          <p class="av2-connected-line">${mobileIcon('check', 16)} <span><strong>${esc(entry.calendarId || '')}</strong> est connecté · ${entry.windows.length} créneau${entry.windows.length > 1 ? 'x' : ''} occupé${entry.windows.length > 1 ? 's' : ''} sur les prochaines semaines. Le reste de votre agenda compte comme disponible.</span></p>
          <button type="button" class="secondary tiny" ${link.busy ? 'disabled' : ''} onclick="hubCalendarLink.disconnect()">Déconnecter</button>
        </div>
        <p class="av2-privacy">${mobileIcon('check', 16)} Ni les titres, ni les lieux, ni les participants de vos rendez-vous ne sont visibles, par personne.</p>
      </section>`;
    }
    const email = esc(draftEmail());
    return `<section class="card av2-pane av2-gcal">
      ${head}
      <p class="av2-gcal-intro">Connectez votre agenda une seule fois : vos créneaux libres comptent comme disponibles et le Hub évite de vous proposer une mission quand vous êtes déjà pris. Seuls vos créneaux <strong>occupés</strong> sont lus. Un événement marqué « Disponible » dans Google ne bloque rien.</p>
      <ol class="av2-gcal-steps">
        <li><span class="av2-step-num">1</span><div class="av2-step-body"><strong>Votre adresse Google Agenda</strong>
          <input id="google-calendar-id" class="field" type="email" inputmode="email" autocomplete="email" placeholder="prenom.nom@gmail.com" value="${email}" oninput="hubCalendarLink.state.draft=this.value.trim()"></div></li>
        <li><span class="av2-step-num">2</span><div class="av2-step-body"><strong>Partagez-le avec le Hub</strong>
          <span>Copiez l’adresse du Hub et ouvrez Google Agenda. Dans le menu de gauche : <em>Paramètres de mes agendas</em> → <em>votre nom</em> → <em>Partager avec des personnes ou des groupes spécifiques</em> → <em>Ajouter des personnes et des groupes</em>. Collez l’adresse.</span>
          <p class="av2-gcal-warning">${mobileIcon('bell', 15)}<span>Changez l’autorisation : Google propose « Voir les détails des événements ». Choisissez <strong>« Afficher uniquement les informations de disponibilité (masquer les détails) »</strong>, puis Envoyer.</span></p>
          <div class="av2-gcal-actions"><button type="button" class="secondary tiny" onclick="hubCalendarLink.copy()">${mobileIcon('docs', 14)} Copier l’adresse du Hub</button><button type="button" class="${link.opened ? 'secondary' : 'primary'} tiny" onclick="hubCalendarLink.openShare()">${mobileIcon('link', 14)} Ouvrir Google Agenda</button></div></div></li>
        <li><span class="av2-step-num">3</span><div class="av2-step-body"><strong>Revenez ici et connectez</strong>
          ${link.message ? `<p class="av2-error" role="alert">${esc(link.message)}</p>` : ''}
          <button type="button" class="${link.opened ? 'primary' : 'secondary'} tiny av2-gcal-connect" ${link.busy ? 'disabled' : ''} onclick="hubCalendarLink.connect()">${link.busy ? 'Vérification…' : 'Connecter mon agenda'}</button></div></li>
      </ol>
      <details class="av2-gcal-help"><summary>Besoin d’aide ?</summary>
        <p>Si « Ouvrir Google Agenda » arrive sur les paramètres généraux, vérifiez l’adresse de l’étape 1 : elle doit être celle de votre compte Google.</p>
        <p>Le partage se fait depuis un <strong>ordinateur</strong> (l’application mobile Google Agenda ne permet pas de partager).</p>
        <p>Dans Google Agenda : ⚙️ Paramètres → votre agenda, à gauche → <em>Partager avec des personnes ou des groupes spécifiques</em> → <em>Ajouter des personnes et des groupes</em>, autorisation <em>« Afficher uniquement les informations de disponibilité (masquer les détails) »</em>. Adresse du Hub : <code class="av2-account">${account}</code></p>
        <p>Si Google refuse le partage, votre agenda dépend sans doute d’une entreprise qui bloque les partages externes : utilisez votre agenda personnel ou prévenez Certif-ia.</p>
      </details>
      ${link.error ? `<p class="av2-error" role="alert">${esc(link.error)}</p>` : ''}
      <p class="av2-privacy">${mobileIcon('check', 16)} Ni les titres, ni les lieux, ni les participants de vos rendez-vous ne sont visibles, par personne. Vous pouvez retirer le partage à tout moment.</p>
    </section>`;
  }

  window.hubCalendarLink = { connect, disconnect, copy: copyServiceAccount, openShare, connectionCard, load, own: () => own(), state: link };
  load();
})();
