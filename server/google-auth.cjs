'use strict';
/**
 * Keyless Google access for the beta: Vercel's OIDC token is exchanged with Google STS
 * (workload identity federation), then the read-only service account is impersonated for a
 * short-lived access token. No Google key is stored anywhere. The provider only accepts the
 * certif-ia-hub preview environment.
 */
const config = Object.freeze({
  projectNumber: '233540114038',
  poolId: 'vercel',
  providerId: 'vercel',
  serviceAccount: 'hub-beta-reader@certif-ia-hub.iam.gserviceaccount.com',
});
const scopes = ['https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/calendar.readonly'];

function vercelOidcToken(request, env = process.env) {
  const header = request?.headers?.['x-vercel-oidc-token'];
  return typeof header === 'string' && header ? header : env.VERCEL_OIDC_TOKEN || '';
}

async function googleAccessToken(request, { env = process.env, fetchImpl = fetch } = {}) {
  const subjectToken = vercelOidcToken(request, env);
  if (!subjectToken) throw Object.assign(new Error('OIDC token unavailable'), { code: 'unauthorized' });
  const audience = `//iam.googleapis.com/projects/${config.projectNumber}/locations/global/workloadIdentityPools/${config.poolId}/providers/${config.providerId}`;
  const exchange = await fetchImpl('https://sts.googleapis.com/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      audience,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
      subjectToken,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!exchange.ok) throw Object.assign(new Error('STS exchange refused'), { code: exchange.status === 400 || exchange.status === 401 ? 'unauthorized' : 'unavailable', status: exchange.status });
  const federated = await exchange.json();
  const impersonation = await fetchImpl(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(config.serviceAccount)}:generateAccessToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + federated.access_token },
    body: JSON.stringify({ scope: scopes, lifetime: '600s' }),
    signal: AbortSignal.timeout(8000),
  });
  if (!impersonation.ok) throw Object.assign(new Error('Impersonation refused'), { code: impersonation.status === 403 ? 'forbidden' : 'unavailable', status: impersonation.status });
  const token = await impersonation.json();
  if (typeof token.accessToken !== 'string') throw Object.assign(new Error('Unexpected token'), { code: 'unavailable' });
  return token.accessToken;
}

module.exports = { googleAccessToken, googleConfig: config };
