const branch = 'codex/sprint-6-beta';
if (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === branch) {
  await checkAccess();
}

async function checkAccess() {
  const token = process.env.HUB_BETA_NOTION_TOKEN;
  if (!token) {
    console.log('[notion-beta] Jeton absent.');
    return;
  }

  const dataSourceId = '430c6d0e-b96e-81fc-bb06-000b34de2e96';
  try {
    const url = new URL(`https://api.notion.com/v1/data_sources/${dataSourceId}/query`);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': '2026-03-11',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ page_size: 100 }),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });

    if (!response.ok) {
      console.log(`[notion-beta] Lecture refusée (HTTP ${response.status}).`);
      return;
    }

    const { results, has_more: hasMore } = await response.json();
    if (!Array.isArray(results) || typeof hasMore !== 'boolean') {
      console.log('[notion-beta] Format Notion inattendu.');
      return;
    }

    const profiles = results.filter(row => row.object === 'page' && !row.archived && !row.in_trash);
    const ids = profiles.map(row => row.properties?.['ID source']?.number);
    const idsVerified = ids.every(id => Number.isSafeInteger(id) && id > 0) &&
      new Set(ids).size === profiles.length;
    const complete = !hasMore && idsVerified;
    console.log(`[notion-beta] profils=${profiles.length} pagination=${hasMore} identifiants_valides_et_uniques=${idsVerified} lecture_complete=${complete}`);
  } catch {
    console.log('[notion-beta] Lecture indisponible.');
  }
}
