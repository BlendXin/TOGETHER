'use strict';

// Instagram API with Instagram Login (Meta's official OAuth flow).
// Together never sees or stores Instagram passwords: the creator signs in on
// instagram.com and Instagram sends back a one-time code, which we exchange
// server-side (using the app secret) for an access token.

const AUTHORIZE_URL = 'https://www.instagram.com/oauth/authorize';
const TOKEN_URL = 'https://api.instagram.com/oauth/access_token';
const GRAPH_URL = 'https://graph.instagram.com';
const SCOPES = ['instagram_business_basic'];
const PROFILE_FIELDS = 'user_id,username,account_type,followers_count';
const TIMEOUT_MS = 10_000;

class InstagramError extends Error {}

function isConfigured(meta) {
  return Boolean(meta && meta.appId && meta.appSecret && meta.redirectUri);
}

function authorizeUrl({ appId, redirectUri, state }) {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set('client_id', appId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', SCOPES.join(','));
  url.searchParams.set('state', state);
  return url.toString();
}

async function readJson(res, what) {
  let body;
  try { body = await res.json(); } catch { body = null; }
  if (!res.ok || !body || body.error || body.error_type) {
    const detail = body?.error_message || body?.error?.message || `HTTP ${res.status}`;
    throw new InstagramError(`${what} failed: ${detail}`);
  }
  return body;
}

async function exchangeCode({ appId, appSecret, redirectUri, code, fetchImpl }) {
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code,
    }).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await readJson(res, 'Token exchange');
  // Instagram has returned both a flat object and a { data: [ ... ] } wrapper.
  const token = body.access_token ?? body.data?.[0]?.access_token;
  if (!token) throw new InstagramError('Token exchange failed: no access token');
  return token;
}

async function fetchProfile({ accessToken, fetchImpl }) {
  const url = new URL(`${GRAPH_URL}/me`);
  url.searchParams.set('fields', PROFILE_FIELDS);
  url.searchParams.set('access_token', accessToken);
  const res = await fetchImpl(url.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await readJson(res, 'Profile fetch');
  const igUserId = String(body.user_id ?? body.id ?? '');
  if (!igUserId || !body.username) throw new InstagramError('Profile fetch failed: missing fields');
  const followers = Number.isInteger(body.followers_count) ? body.followers_count : null;
  return {
    igUserId,
    username: String(body.username),
    accountType: body.account_type ? String(body.account_type) : null,
    followersCount: followers,
  };
}

module.exports = {
  AUTHORIZE_URL, TOKEN_URL, GRAPH_URL, SCOPES,
  InstagramError, isConfigured, authorizeUrl, exchangeCode, fetchProfile,
};
