const unavailable = { error: 'Le service d’accès bêta est indisponible.' };
const unauthorized = { error: 'Une session valide est requise.' };
const forbidden = { error: 'Aucun accès bêta actif pour ce compte.' };

module.exports = async function handler(request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Méthode non autorisée.' });
  }

  const authorization = request.headers.authorization;
  if (typeof authorization !== 'string' || !/^Bearer [\w.-]+$/i.test(authorization)) {
    return response.status(401).json(unauthorized);
  }

  const { HUB_SUPABASE_URL, HUB_SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!HUB_SUPABASE_URL || !HUB_SUPABASE_PUBLISHABLE_KEY) {
    return response.status(503).json(unavailable);
  }

  try {
    const origin = new URL(HUB_SUPABASE_URL);
    if (origin.protocol !== 'https:' || origin.username || origin.password) {
      return response.status(503).json(unavailable);
    }

    const read = (path) => fetch(new URL(path, origin), {
      headers: { authorization, apikey: HUB_SUPABASE_PUBLISHABLE_KEY },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    const identity = await read('/auth/v1/user');
    if (identity.status === 401 || identity.status === 403) {
      return response.status(401).json(unauthorized);
    }
    if (!identity.ok) return response.status(503).json(unavailable);

    const user = await identity.json();
    if (typeof user?.id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(user.id)) {
      return response.status(503).json(unavailable);
    }
    if (user.is_anonymous === true) return response.status(403).json(forbidden);

    // Use the caller’s session for the membership query so RLS also applies.
    const membership = await read(
      '/rest/v1/hub_memberships?select=role,trainer_id&active=eq.true&user_id=eq.' + user.id,
    );
    if (!membership.ok) return response.status(503).json(unavailable);
    const rows = await membership.json();
    if (!Array.isArray(rows) || rows.length > 1) return response.status(503).json(unavailable);
    if (!rows.length) return response.status(403).json(forbidden);

    const row = rows[0];
    if (row?.role === 'amo' && row.trainer_id === null) {
      return response.status(200).json({ role: 'amo' });
    }
    if (row?.role === 'formateur' && Number.isSafeInteger(row.trainer_id) && row.trainer_id > 0) {
      return response.status(200).json({ role: 'formateur', trainerId: row.trainer_id });
    }
    return response.status(503).json(unavailable);
  } catch {
    return response.status(503).json(unavailable);
  }
};
