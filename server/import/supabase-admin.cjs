'use strict';
/** Server-only writer for the projection tables (secret key, bypasses RLS). Never imported by the browser. */
function adminClient(env = process.env, fetchImpl = fetch) {
  const { HUB_SUPABASE_URL: url, HUB_SUPABASE_SECRET_KEY: key } = env;
  if (!url || !key) throw Object.assign(new Error('Supabase server access not configured'), { code: 'not-configured' });
  const origin = new URL(url);
  if (origin.protocol !== 'https:') throw Object.assign(new Error('Insecure Supabase URL'), { code: 'not-configured' });
  async function call(path, init = {}) {
    const response = await fetchImpl(new URL('/rest/v1/' + path, origin), {
      ...init,
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      // PostgREST error codes and messages describe the schema, never row content.
      const detail = await response.json().catch(() => null);
      throw Object.assign(new Error('Supabase ' + response.status), { code: 'unavailable', status: response.status, detail: detail ? { code: detail.code ?? null, message: String(detail.message ?? '').slice(0, 200) } : null });
    }
    // `return=minimal` answers 201/204 with an empty body.
    const body = await response.text();
    return body ? JSON.parse(body) : null;
  }
  return {
    select: (table, query) => call(`${table}?${query}`),
    /** Upsert on the primary key; only the columns present in the rows are updated. */
    upsert: (table, rows, onConflict = 'id') => rows.length ? call(`${table}?on_conflict=${onConflict}`, {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows),
    }) : null,
    insert: (table, row) => call(table, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) }),
    update: (table, filter, patch) => call(`${table}?${filter}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }),
    remove: (table, filter) => call(`${table}?${filter}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }),
  };
}

/** Journal every import, including failures, without source content. */
async function journal(db, source, scope, requestedBy, run) {
  const [entry] = await db.insert('hub_sync_runs', { source, scope, requested_by: requestedBy });
  try {
    const counts = await run();
    await db.update('hub_sync_runs', `id=eq.${entry.id}`, { status: 'succeeded', finished_at: new Date().toISOString(), counts });
    return { runId: entry.id, status: 'succeeded', counts };
  } catch (error) {
    const errorCode = [error?.code || 'unavailable', error?.status, error?.detail?.code].filter(Boolean).join(':');
    await db.update('hub_sync_runs', `id=eq.${entry.id}`, { status: 'failed', finished_at: new Date().toISOString(), error_code: errorCode }).catch(() => undefined);
    return { runId: entry.id, status: 'failed', errorCode, detail: error?.detail ?? null };
  }
}

module.exports = { adminClient, journal };
