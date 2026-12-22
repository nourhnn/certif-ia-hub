const { resolveCaller, prepareResponse, messages } = require('../../server/beta-session.cjs');

const sources = ['hubspot', 'notion', 'drive', 'google-calendar', 'typeform'];
const activities = new Set(['Actif', 'En pause', 'Inactif']);

/**
 * Real-data snapshot for the signed-in account. Every read uses the caller's token, so the
 * database policies decide what is returned: an AMO reads the directory, a trainer reads
 * only their own profile. Sources not yet connected are reported as pending, never filled.
 */
module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response)) return;
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  try {
    const read = async path => {
      const res = await caller.read('/rest/v1/' + path);
      if (!res.ok) throw Object.assign(new Error('read ' + res.status), { status: res.status });
      const rows = await res.json();
      if (!Array.isArray(rows)) throw new Error('unexpected');
      return rows;
    };
    const amo = caller.role === 'amo';
    // Every read uses the caller's token: RLS and column grants decide what comes back.
    const [rows, clientRows, formationRows, sessionRows, assignmentRows, documentRows, runs, deliverableRows, versionRows, contactRows, profileRows, scopingRows, professionalRows, internalRows, evaluationRows, photoRows] = await Promise.all([
      read('hub_trainer_profiles?select=trainer_id,display_name,preferred_name,activity,city,skills,models,source_observed_at&order=display_name.asc'),
      read('hub_clients?select=id,name,source_observed_at&order=name.asc'),
      amo
        ? read('hub_formations_amo?select=id,client_id,title,location,hours,participants,planned_trainer_id,drive_folder_id,source_observed_at')
        : read('hub_formations?select=id,client_id,title,location,hours,participants,source_observed_at'),
      read('hub_sessions?select=id,formation_id,date,start_time,end_time,address,status,source_observed_at&order=date.asc'),
      read('hub_assignments?select=id,session_id,trainer_id,status'),
      read('hub_documents?select=id,formation_id,session_id,kind,title,mime_type,modified_at,trainer_visible'),
      amo ? read('hub_sync_runs?select=source,status,finished_at&status=eq.succeeded&order=finished_at.desc&limit=50') : Promise.resolve([]),
      read('hub_deliverables?select=id,formation_id,session_id,trainer_id,kind,title,status,due_date&order=created_at.asc'),
      read('hub_deliverable_versions?select=id,deliverable_id,number,filename,mime_type,status,submitted_at,decision_comment,note&order=number.asc'),
      // AMO: every contact. Trainer: the deal contacts of their assigned clients (RLS).
      read('hub_client_contacts?select=id,client_id,full_name,job_title,email,phone,deal_contact' + (amo ? '' : '&deal_contact=is.true') + '&order=deal_contact.desc,full_name.asc'),
      amo ? read('hub_client_profiles?select=*') : Promise.resolve([]),
      amo ? read('hub_scoping_calls?select=formation_id,status,done_on,outside_hub') : Promise.resolve([]),
      read('hub_trainer_professional?select=trainer_id,career,education,expertise,achievements,linkedin,verticals'),
      amo ? read('hub_trainer_internal?select=*') : Promise.resolve([]),
      amo ? read('hub_evaluations?select=id,kind,submitted_at,client_label,client_id,session_id,match,recommendation,rating5,comments&order=submitted_at.desc') : Promise.resolve([]),
      // AMO: every photo; trainer: their own (RLS).
      read('hub_trainer_photos?select=trainer_id,mime_type,data_base64'),
    ]);
    // Validated with Nour (22 Dec 2026): a programme or support already filed in the client's Drive answers the
    // Hub request. Trainers may not read unshared Drive documents, so the server only reports whether one exists
    // (formation + kind), never its title or content.
    const filedInDrive = new Set();
    const pendingKinds = ['PROGRAMME', 'SUPPORT'];
    const pendingFormations = [...new Set(deliverableRows.filter(row => pendingKinds.includes(row.kind)).map(row => row.formation_id))]
      .filter(id => /^hs-deal-[0-9]+$/.test(String(id)));
    if (pendingFormations.length && process.env.HUB_SUPABASE_SECRET_KEY && process.env.HUB_SUPABASE_URL) {
      try {
        const url = new URL(`/rest/v1/hub_documents?select=formation_id,kind&kind=in.(${pendingKinds.join(',')})&formation_id=in.(${pendingFormations.join(',')})`, process.env.HUB_SUPABASE_URL);
        const res = await fetch(url, { headers: { apikey: process.env.HUB_SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + process.env.HUB_SUPABASE_SECRET_KEY }, redirect: 'error', signal: AbortSignal.timeout(5000) });
        if (res.ok) for (const row of await res.json()) filedInDrive.add(row.formation_id + '|' + row.kind);
      } catch { /* Without this check the requests simply stay « À fournir ». */ }
    }
    const trainers = rows.filter(row => Number.isSafeInteger(row?.trainer_id) && typeof row.display_name === 'string' && activities.has(row.activity)).map(row => ({
      id: row.trainer_id,
      name: row.display_name,
      preferredName: typeof row.preferred_name === 'string' ? row.preferred_name : null,
      city: typeof row.city === 'string' && row.city.trim() ? row.city : null,
      activity: row.activity,
      skills: Array.isArray(row.skills) ? row.skills.filter(value => typeof value === 'string') : [],
      models: Array.isArray(row.models) ? row.models.filter(value => typeof value === 'string') : [],
      photo: (() => {
        const image = photoRows.find(item => item.trainer_id === row.trainer_id);
        return image && /^image\/(webp|jpeg|png)$/.test(image.mime_type) && /^[A-Za-z0-9+/=]+$/.test(image.data_base64 || '') ? `data:${image.mime_type};base64,${image.data_base64}` : null;
      })(),
      professional: (() => {
        const detail = professionalRows.find(item => item.trainer_id === row.trainer_id);
        return detail ? { career: detail.career ?? null, education: detail.education ?? null, expertise: detail.expertise ?? null, achievements: detail.achievements ?? null,
          linkedin: detail.linkedin ?? null, verticals: Array.isArray(detail.verticals) ? detail.verticals : [] } : null;
      })(),
      // AMO only (RLS): coordinates, rate, Q1 status and historical figures as written in Notion.
      staffing: (() => {
        const detail = internalRows.find(item => item.trainer_id === row.trainer_id);
        return detail ? { statusQ1: detail.status_q1 ?? null, email: detail.email ?? null, phone: detail.phone ?? null,
          dailyRateTtc: detail.daily_rate_ttc === null || detail.daily_rate_ttc === undefined ? null : Number(detail.daily_rate_ttc),
          provenance: detail.provenance ?? null, notes: detail.staffing_notes ?? null, decision: detail.decision_q1 ?? null, toConfirm: detail.to_confirm ?? null,
          historicRank: detail.historic_rank ?? null, historicMissions: detail.historic_missions ?? null,
          historicNote: detail.historic_note === null || detail.historic_note === undefined ? null : Number(detail.historic_note) } : null;
      })(),
    }));
    const lastSuccess = source => runs.find(run => run.source === source)?.finished_at ?? null;
    const observed = rows.map(row => Date.parse(row?.source_observed_at)).filter(Number.isFinite);
    const status = Object.fromEntries(sources.map(source => [source, { state: 'pending', lastSuccessAt: null }]));
    if (observed.length) status.notion = { state: 'ok', lastSuccessAt: new Date(Math.max(...observed)).toISOString() };
    // A source is "ok" only once a real import succeeded; a trainer sees the state of their own data.
    // Data imported through « Rattacher les sources » counts as synchronised, even without a journaled run of that source.
    if (lastSuccess('hubspot') || formationRows.length) status.hubspot = { state: 'ok', lastSuccessAt: lastSuccess('hubspot') };
    if (lastSuccess('drive') || documentRows.length) status.drive = { state: 'ok', lastSuccessAt: lastSuccess('drive') };
    if (lastSuccess('typeform') || evaluationRows.length || !amo) status.typeform = { state: 'ok', lastSuccessAt: lastSuccess('typeform') };
    if (lastSuccess('google-calendar') || sessionRows.length) status['google-calendar'] = { state: 'ok', lastSuccessAt: lastSuccess('google-calendar') };
    const sessionIdsByFormation = new Map();
    for (const session of sessionRows) sessionIdsByFormation.set(session.formation_id, [...(sessionIdsByFormation.get(session.formation_id) || []), Number(session.id)]);
    return response.status(200).json({
      version: 1,
      generatedAt: new Date().toISOString(),
      sources: status,
      trainers,
      clients: clientRows.map(row => ({ id: row.id, name: row.name })),
      formations: formationRows.map(row => ({
        id: row.id, clientId: row.client_id, title: row.title, location: row.location ?? null, hours: row.hours ?? null,
        participants: Number.isInteger(row.participants) ? row.participants : null,
        plannedTrainerId: amo && Number.isSafeInteger(row.planned_trainer_id) ? row.planned_trainer_id : null,
        driveFolderLinked: amo ? Boolean(row.drive_folder_id) : null,
        sessionIds: sessionIdsByFormation.get(row.id) || [],
        status: (sessionIdsByFormation.get(row.id) || []).length ? 'Planifiée' : 'Sessions en attente (agenda)',
      })),
      sessions: sessionRows.map(row => ({
        id: Number(row.id), formationId: row.formation_id, date: row.date, start: row.start_time ? row.start_time.slice(0, 5) : null,
        end: row.end_time ? row.end_time.slice(0, 5) : null, city: null, address: row.address ?? null, people: null, required: 1, status: row.status, topic: null,
      })),
      assignments: assignmentRows.map(row => ({ id: row.id, sessionId: Number(row.session_id), trainerId: row.trainer_id, status: row.status })),
      proposals: [],
      deliverables: deliverableRows.map(row => ({
        id: row.id, formationId: row.formation_id, sessionId: Number(row.session_id), trainerId: row.trainer_id, kind: row.kind,
        title: row.title, status: row.status, dueDate: row.due_date ?? null, filedInDrive: filedInDrive.has(row.formation_id + '|' + row.kind),
        versions: versionRows.filter(version => version.deliverable_id === row.id).map(version => ({
          id: version.id, number: version.number, filename: version.filename, mimeType: version.mime_type, status: version.status,
          submittedAt: version.submitted_at, comment: version.decision_comment ?? null, note: version.note ?? null,
        })),
      })),
      documents: documentRows.map(row => ({
        id: row.id, formationId: row.formation_id, sessionId: row.session_id === null ? null : Number(row.session_id), kind: row.kind,
        title: row.title, mimeType: row.mime_type, modifiedAt: row.modified_at ?? null, trainerVisible: row.trainer_visible === true,
      })),
      availability: [],
      contacts: contactRows.map(row => ({
        id: row.id, clientId: row.client_id, name: row.full_name, role: row.job_title ?? null,
        email: row.email ?? null, phone: row.phone ?? null, dealContact: row.deal_contact === true,
      })),
      evaluations: evaluationRows.map(row => ({ id: row.id, kind: row.kind, submittedAt: row.submitted_at, clientLabel: row.client_label ?? null, clientId: row.client_id ?? null,
        sessionId: row.session_id ?? null, match: row.match, recommendation: row.recommendation === null ? null : Number(row.recommendation),
        rating5: row.rating5 === null ? null : Number(row.rating5), comments: row.comments && typeof row.comments === 'object' ? row.comments : {} })),
      scopingCalls: scopingRows.map(row => ({ formationId: row.formation_id, status: row.status, doneOn: row.done_on, outsideHub: row.outside_hub === true })),
      clientProfiles: profileRows.map(row => ({
        clientId: row.client_id, domain: row.domain ?? null, website: row.website ?? null, linkedin: row.linkedin ?? null,
        industry: row.industry ?? null, companyType: row.company_type ?? null, foundedYear: row.founded_year ?? null, description: row.description ?? null,
        employeesCompany: row.employees_company ?? null, employeesDeclared: row.employees_declared ?? null,
        address: row.hq_address ?? null, postalCode: row.hq_postal_code ?? null, city: row.hq_city ?? null, region: row.hq_region ?? null, country: row.hq_country ?? null,
        owner: row.owner_name ?? null, lastActivityAt: row.last_activity_at ?? null, lastContactedAt: row.last_contacted_at ?? null, hubspotUrl: row.hubspot_url ?? null,
      })),
    });
  } catch {
    return response.status(503).json({ error: messages.unavailable });
  }
};
