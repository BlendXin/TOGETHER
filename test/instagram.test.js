'use strict';

// Instagram login + listing tests. Uses placeholder Meta credentials and a fake
// fetch, so no real network calls are made and no real secret is needed.

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createApp, SESSION_COOKIE } = require('../src/app');
const instagram = require('../src/instagram');

const META = {
  appId: 'test-app-id',
  appSecret: 'test-app-secret-placeholder',
  redirectUri: 'http://localhost/auth/instagram/callback',
};

let server;
let base;
let db;
let calls;
let igProfile;
let failToken;
let logs;
let igCounter = 0;

async function fakeFetch(url, init = {}) {
  calls.push({ url: String(url), init });
  const json = (status, body) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json' },
  });
  if (String(url) === instagram.TOKEN_URL) {
    if (failToken) return json(400, { error_type: 'OAuthException', code: 400, error_message: 'bad code' });
    return json(200, { data: [{ access_token: 'fake-short-token', user_id: '1', permissions: 'instagram_business_basic' }] });
  }
  if (String(url).startsWith(`${instagram.GRAPH_URL}/me`)) return json(200, igProfile);
  return json(404, { error: { message: 'unexpected url' } });
}

before(async () => {
  db = openDb(':memory:');
  server = createApp({ db, meta: META, fetchImpl: fakeFetch, log: (m) => logs.push(m) }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((r) => server.close(r)));

beforeEach(() => {
  calls = [];
  logs = [];
  failToken = false;
  igCounter += 1;
  igProfile = { user_id: `178414000000${igCounter}`, username: 'asha.eats', account_type: 'MEDIA_CREATOR', followers_count: 48200 };
});

let counter = 0;
async function newUser(role = 'creator') {
  counter += 1;
  const res = await fetch(`${base}/signup`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ name: `User ${counter}`, email: `u${counter}@example.in`, password: 'password123', role }),
  });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith(SESSION_COOKIE)).split(';')[0];
  return cookie;
}

const get = (path, cookie) => fetch(base + path, { redirect: 'manual', headers: cookie ? { cookie } : {} });

function post(path, fields, cookie) {
  return fetch(base + path, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
    body: new URLSearchParams(fields).toString(),
  });
}

async function csrfFor(cookie) {
  const html = await (await get('/dashboard', cookie)).text();
  return html.match(/name="_csrf" value="([^"]+)"/)[1];
}

/** Runs the full OAuth round trip and returns the callback response. */
async function connect(cookie, { code = 'one-time-code' } = {}) {
  const start = await get('/auth/instagram', cookie);
  assert.equal(start.status, 302);
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  return get(`/auth/instagram/callback?code=${encodeURIComponent(code)}&state=${state}`, cookie);
}

test('connect button sends creator to Instagram official login without the secret', async () => {
  const cookie = await newUser();
  const html = await (await get('/dashboard', cookie)).text();
  assert.match(html, /href="\/auth\/instagram"/);

  const res = await get('/auth/instagram', cookie);
  assert.equal(res.status, 302);
  const url = new URL(res.headers.get('location'));
  assert.equal(url.origin + url.pathname, instagram.AUTHORIZE_URL);
  assert.equal(url.searchParams.get('client_id'), META.appId);
  assert.equal(url.searchParams.get('redirect_uri'), META.redirectUri);
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('scope'), 'instagram_business_basic');
  assert.match(url.searchParams.get('state'), /^[0-9a-f]{64}$/);
  assert.ok(!res.headers.get('location').includes(META.appSecret));
});

test('successful callback saves handle and followers, and discards the token', async () => {
  const cookie = await newUser();
  const res = await connect(cookie);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/dashboard?connected=1');

  // Code exchanged server-side with the secret; profile fetched with the token.
  const tokenCall = calls.find((c) => c.url === instagram.TOKEN_URL);
  const sent = new URLSearchParams(tokenCall.init.body);
  assert.equal(tokenCall.init.method, 'POST');
  assert.equal(sent.get('client_secret'), META.appSecret);
  assert.equal(sent.get('code'), 'one-time-code');
  assert.equal(sent.get('redirect_uri'), META.redirectUri);
  const meCall = calls.find((c) => c.url.startsWith(`${instagram.GRAPH_URL}/me`));
  assert.equal(new URL(meCall.url).searchParams.get('access_token'), 'fake-short-token');

  const html = await (await get('/dashboard?connected=1', cookie)).text();
  assert.match(html, /@asha\.eats/);
  assert.match(html, /48,200/);
  assert.match(html, /Not listed/);

  // Nothing token-like or password-like is stored anywhere in the database.
  const dump = JSON.stringify([
    db.prepare('SELECT * FROM creator_profiles').all(),
    db.prepare('SELECT * FROM sessions').all(),
  ]);
  assert.ok(!dump.includes('fake-short-token'));
  assert.ok(!dump.includes(META.appSecret));
  const cols = db.prepare('PRAGMA table_info(creator_profiles)').all().map((c) => c.name);
  assert.ok(!cols.some((c) => /token|password/i.test(c)));
});

test('callback rejects a missing, wrong or reused state', async () => {
  const cookie = await newUser();
  assert.equal((await get('/auth/instagram/callback?code=x', cookie)).status, 400);

  await get('/auth/instagram', cookie);
  assert.equal((await get('/auth/instagram/callback?code=x&state=forged', cookie)).status, 400);

  const start = await get('/auth/instagram', cookie);
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  assert.equal((await get(`/auth/instagram/callback?code=x&state=${state}`, cookie)).status, 302);
  // The same state cannot be replayed.
  assert.equal((await get(`/auth/instagram/callback?code=x&state=${state}`, cookie)).status, 400);
  assert.equal(calls.filter((c) => c.url === instagram.TOKEN_URL).length, 1);
});

test('a state from another session is rejected', async () => {
  const alice = await newUser();
  const mallory = await newUser();
  const start = await get('/auth/instagram', mallory);
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  assert.equal((await get(`/auth/instagram/callback?code=x&state=${state}`, alice)).status, 400);
});

test('creator cancelling on Instagram shows a friendly message', async () => {
  const cookie = await newUser();
  const start = await get('/auth/instagram', cookie);
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const res = await get(`/auth/instagram/callback?error=access_denied&state=${state}`, cookie);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /cancelled/);
  assert.equal(calls.length, 0);
});

test('Instagram API failure is handled without leaking details', async () => {
  failToken = true;
  const cookie = await newUser();
  const res = await connect(cookie);
  assert.equal(res.status, 502);
  const html = await res.text();
  assert.match(html, /could not connect to Instagram/);
  assert.ok(!html.includes('bad code'));
  assert.ok(!html.includes(META.appSecret));
  assert.ok(!logs.join().includes(META.appSecret));
});

test('one Instagram account cannot be linked to two Together accounts', async () => {
  igProfile.user_id = 'shared-ig-id';
  await connect(await newUser());
  const res = await connect(await newUser());
  assert.equal(res.status, 409);
  assert.match(await res.text(), /already linked/);
});

test('brands cannot connect Instagram or set a listing', async () => {
  const brand = await newUser('brand');
  assert.equal((await get('/auth/instagram', brand)).status, 403);
  assert.equal((await get('/auth/instagram/callback?code=x&state=y', brand)).status, 403);
  assert.equal((await post('/creator/listing', { niche: 'food', listed: 'on', _csrf: await csrfFor(brand) }, brand)).status, 403);
});

test('Instagram routes require login', async () => {
  assert.equal((await get('/auth/instagram')).headers.get('location'), '/login');
  assert.equal((await get('/auth/instagram/callback?code=x&state=y')).headers.get('location'), '/login');
});

test('listing requires a connected account, a valid niche and a form token', async () => {
  const cookie = await newUser();
  let csrf = await csrfFor(cookie);
  assert.equal((await post('/creator/listing', { niche: 'food', listed: 'on', _csrf: csrf }, cookie)).status, 400);

  await connect(cookie);
  csrf = await csrfFor(cookie);
  assert.equal((await post('/creator/listing', { niche: 'food', listed: 'on', _csrf: 'nope' }, cookie)).status, 403);
  assert.equal((await post('/creator/listing', { niche: 'not-a-niche', listed: 'on', _csrf: csrf }, cookie)).status, 400);
  assert.equal((await post('/creator/listing', { niche: '', listed: 'on', _csrf: csrf }, cookie)).status, 400);

  const ok = await post('/creator/listing', { niche: 'food', listed: 'on', _csrf: csrf }, cookie);
  assert.equal(ok.status, 302);
  let html = await (await get('/dashboard?saved=1', cookie)).text();
  assert.match(html, /<strong>Listed<\/strong>/);
  assert.match(html, /value="food" selected/);

  // Unticking the box unlists the creator but keeps the niche.
  await post('/creator/listing', { niche: 'food', _csrf: csrf }, cookie);
  html = await (await get('/dashboard', cookie)).text();
  assert.match(html, /Not listed/);
  assert.match(html, /value="food" selected/);
});

test('refreshing keeps the listing; switching Instagram account unlists', async () => {
  const cookie = await newUser();
  igProfile.user_id = 'refresh-ig-id';
  await connect(cookie);
  await post('/creator/listing', { niche: 'travel', listed: 'on', _csrf: await csrfFor(cookie) }, cookie);

  igProfile.followers_count = 50000;
  await connect(cookie);
  let html = await (await get('/dashboard', cookie)).text();
  assert.match(html, /50,000/);
  assert.match(html, /<strong>Listed<\/strong>/);

  igProfile = { ...igProfile, user_id: 'different-ig-id', username: 'other.account' };
  await connect(cookie);
  html = await (await get('/dashboard', cookie)).text();
  assert.match(html, /@other\.account/);
  assert.match(html, /Not listed/);
});

test('disconnect removes the Instagram link and listing', async () => {
  const cookie = await newUser();
  await connect(cookie);
  const csrf = await csrfFor(cookie);
  assert.equal((await post('/auth/instagram/disconnect', { _csrf: 'nope' }, cookie)).status, 403);
  assert.equal((await post('/auth/instagram/disconnect', { _csrf: csrf }, cookie)).status, 302);
  const html = await (await get('/dashboard', cookie)).text();
  assert.match(html, /Connect Instagram/);
  assert.ok(!html.includes('@asha.eats'));
});

test('Instagram handle from the API is HTML-escaped', async () => {
  igProfile.user_id = 'xss-ig-id';
  igProfile.username = '<img src=x onerror=alert(1)>';
  const cookie = await newUser();
  await connect(cookie);
  const html = await (await get('/dashboard', cookie)).text();
  assert.ok(!html.includes('<img src=x'));
});

test('without Meta credentials the connect button is hidden', async () => {
  const db2 = openDb(':memory:');
  const s2 = createApp({ db: db2, meta: {} }).listen(0);
  await new Promise((r) => s2.once('listening', r));
  const b2 = `http://127.0.0.1:${s2.address().port}`;
  try {
    const res = await fetch(`${b2}/signup`, {
      method: 'POST', redirect: 'manual',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'name=A&email=a@b.in&password=password123&role=creator',
    });
    const cookie = res.headers.getSetCookie()[0].split(';')[0];
    const html = await (await fetch(`${b2}/dashboard`, { headers: { cookie } })).text();
    assert.match(html, /not configured/);
    assert.equal((await fetch(`${b2}/auth/instagram`, { redirect: 'manual', headers: { cookie } })).status, 503);
  } finally {
    await new Promise((r) => s2.close(r));
  }
});

test('database created before step 2 is migrated', () => {
  const { DatabaseSync } = require('node:sqlite');
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'together-')), 'old.db');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL,
            csrf_token TEXT NOT NULL, expires_at INTEGER NOT NULL)`);
  old.close();
  const migrated = openDb(file);
  const cols = migrated.prepare('PRAGMA table_info(sessions)').all().map((c) => c.name);
  assert.ok(cols.includes('oauth_state'));
  migrated.close();
  fs.rmSync(path.dirname(file), { recursive: true });
});
