'use strict';
const { resolveCaller, prepareResponse } = require('../../server/beta-session.cjs');

// Best-effort per-instance quota: a signed-in beta member gets a few syntheses per minute.
const recent = new Map();
const WINDOW_MS = 60_000, MAX_PER_WINDOW = 6;
function overQuota(userId, now = Date.now()) {
  const hits = (recent.get(userId) || []).filter(at => now - at < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) { recent.set(userId, hits); return true; }
  hits.push(now); recent.set(userId, hits);
  return false;
}

/** POST {day, text} — summarises a trainer's own feedback with Groq. Beta members only. */
module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response, 'POST')) return;
  const origin = request.headers.origin;
  if (origin) {
    try { if (new URL(origin).host !== request.headers.host) return response.status(403).json({ error: 'Origine non autorisée.' }); }
    catch { return response.status(403).json({ error: 'Origine non autorisée.' }); }
  }
  if (!String(request.headers['content-type'] || '').startsWith('application/json')) {
    return response.status(415).json({ error: 'Format attendu : JSON.' });
  }
  if (Number(request.headers['content-length'] || 0) > 100000) return response.status(413).json({ error: 'Retour trop long.' });

  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  if (overQuota(caller.userId)) return response.status(429).json({ error: 'Trop de synthèses d’affilée. Réessayez dans une minute.' });

  let input;
  try { input = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; }
  catch { return response.status(400).json({ error: 'Requête invalide.' }); }

  const {
    sourcePassages, extractSummary, feedbackValidationError,
    feedbackInstructions, feedbackSchema, parseFeedbackSelection,
  } = await import('../../server/retours-formateur.mjs');
  const { day, text } = input || {};
  const validation = feedbackValidationError(day, text);
  if (validation) return response.status(validation.status).json({ error: validation.error });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return response.status(503).json({ error: 'Synthèse indisponible pour le moment. Vous pouvez relire et envoyer votre texte.' });

  const passages = sourcePassages(text);
  try {
    const completion = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: 'openai/gpt-oss-20b',
        messages: [
          { role: 'system', content: feedbackInstructions(day) },
          { role: 'user', content: JSON.stringify(passages.map((passage, index) => ({ numero: index + 1, passage }))) },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'retour_formateur', strict: false, schema: feedbackSchema(passages.length) } },
        reasoning_effort: 'low',
        max_completion_tokens: 1000,
      }),
    });
    if (completion.status === 429) return response.status(429).json({ error: 'Quota de synthèse atteint. Réessayez plus tard.' });
    if (completion.status === 401 || completion.status === 403) return response.status(503).json({ error: 'Synthèse indisponible pour le moment. Vous pouvez relire et envoyer votre texte.' });
    if (!completion.ok) throw new Error('Groq indisponible');
    const data = await completion.json();
    const selection = parseFeedbackSelection(data.choices?.[0]?.message?.content || '{}', passages);
    const summary = extractSummary(day, passages, selection);
    if (!summary) return response.status(422).json({ error: 'Aucun passage exploitable. Ajoutez des faits concrets sur la formation.' });
    return response.status(200).json({ summary });
  } catch {
    return response.status(503).json({ error: 'Synthèse indisponible. Vous pouvez enregistrer un brouillon ou envoyer votre texte.' });
  }
};
