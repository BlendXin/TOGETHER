'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createApp, SESSION_COOKIE } = require('../src/app');
const { hashPassword, verifyPassword } = require('../src/passwords');

let server;
let base;
let db;

before(async () => {
  db = openDb(':memory:');
  server = createApp({ db }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((r) => server.close(r)));

function post(path, fields, cookie, headers = {}) {
  return fetch(base + path, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: new URLSearchParams(fields).toString(),
  });
}

function get(path, cookie) {
  return fetch(base + path, { redirect: 'manual', headers: cookie ? { cookie } : {} });
}

function sessionCookie(res) {
  const set = res.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return set ? set.split(';')[0] : null;
}

async function signup(fields) {
  return post('/signup', { name: 'Test', password: 'password123', ...fields });
}

test('passwords are hashed and verified', () => {
  const h = hashPassword('secret-pass');
  assert.notEqual(h, 'secret-pass');
  assert.ok(verifyPassword('secret-pass', h));
  assert.ok(!verifyPassword('wrong-pass', h));
});

test('home, signup and login pages render', async () => {
  for (const path of ['/', '/signup', '/login']) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
  }
  const html = await (await get('/signup')).text();
  assert.match(html, /value="creator"/);
  assert.match(html, /value="brand"/);
});

test('creator can sign up and sees the creator dashboard', async () => {
  const res = await signup({ email: 'asha@example.in', role: 'creator', name: 'Asha' });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/dashboard');
  const cookie = sessionCookie(res);
  assert.ok(cookie);
  assert.match(res.headers.getSetCookie().join(), /HttpOnly/i);

  const dash = await get('/dashboard', cookie);
  assert.equal(dash.status, 200);
  const html = await dash.text();
  assert.match(html, /Welcome, Asha/);
  assert.match(html, /Creator dashboard/);
});

test('brand can sign up and sees the brand dashboard', async () => {
  const res = await signup({ email: 'hello@chai.co', role: 'brand', name: 'Chai Co' });
  const html = await (await get('/dashboard', sessionCookie(res))).text();
  assert.match(html, /Brand dashboard/);
});

test('password is stored only as a hash', async () => {
  await signup({ email: 'hash@example.in', role: 'creator', password: 'plaintext-check' });
  const row = db.prepare('SELECT password_hash FROM users WHERE email = ?').get('hash@example.in');
  assert.ok(row.password_hash.startsWith('scrypt$'));
  assert.ok(!row.password_hash.includes('plaintext-check'));
});

test('signup validation errors', async () => {
  assert.equal((await signup({ email: 'a@b.in', role: 'admin' })).status, 400);
  assert.equal((await signup({ email: 'not-an-email', role: 'brand' })).status, 400);
  assert.equal((await signup({ email: 'short@b.in', role: 'brand', password: 'short' })).status, 400);
  await signup({ email: 'dupe@b.in', role: 'brand' });
  const dupe = await signup({ email: 'DUPE@b.in', role: 'creator' });
  assert.equal(dupe.status, 400);
  assert.match(await dupe.text(), /already exists/);
});

test('user input is HTML-escaped', async () => {
  const res = await signup({ email: 'xss@example.in', role: 'creator', name: '<script>x</script>' });
  const html = await (await get('/dashboard', sessionCookie(res))).text();
  assert.ok(!html.includes('<script>x</script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('login works with correct password and fails otherwise', async () => {
  await signup({ email: 'login@example.in', role: 'brand', password: 'correct-horse' });

  const bad = await post('/login', { email: 'login@example.in', password: 'wrong-horse' });
  assert.equal(bad.status, 401);
  assert.equal(sessionCookie(bad), null);

  const unknown = await post('/login', { email: 'nobody@example.in', password: 'whatever1' });
  assert.equal(unknown.status, 401);

  const good = await post('/login', { email: 'LOGIN@example.in', password: 'correct-horse' });
  assert.equal(good.status, 302);
  assert.equal(good.headers.get('location'), '/dashboard');
  assert.equal((await get('/dashboard', sessionCookie(good))).status, 200);
});

test('dashboard requires login', async () => {
  const res = await get('/dashboard');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/login');
  assert.equal((await get('/dashboard', `${SESSION_COOKIE}=forged`)).status, 302);
});

test('logout needs a valid form token and ends the session', async () => {
  const res = await signup({ email: 'logout@example.in', role: 'creator' });
  const cookie = sessionCookie(res);
  const html = await (await get('/dashboard', cookie)).text();
  const csrf = html.match(/name="_csrf" value="([^"]+)"/)[1];

  assert.equal((await post('/logout', { _csrf: 'wrong' }, cookie)).status, 403);
  assert.equal((await get('/dashboard', cookie)).status, 200);

  const out = await post('/logout', { _csrf: csrf }, cookie);
  assert.equal(out.status, 302);
  assert.equal((await get('/dashboard', cookie)).status, 302);
});

test('cross-site POSTs are rejected', async () => {
  const res = await post('/login', { email: 'x@y.in', password: 'whatever1' }, null,
    { origin: 'https://evil.example' });
  assert.equal(res.status, 403);
});
