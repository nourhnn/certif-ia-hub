// The hosted demo has no authenticated trainer identity or per-actor quota.
module.exports = function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Méthode non autorisée.' });
  }
  return response.status(503).json({
    error: 'Synthèse indisponible sur la démo hébergée. Vous pouvez relire et enregistrer votre texte.',
  });
};
