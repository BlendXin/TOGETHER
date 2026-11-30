'use strict';

const crypto = require('node:crypto');
const express = require('express');
const { hashPassword, verifyPassword } = require('./passwords');
const views = require('./views');

const SESSION_COOKIE = 'together_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = new Set(['creator', 'brand']);

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function createApp({ db, secureCookies = false }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));

  const stmt = {
    insertUser: db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    insertSession: db.prepare('INSERT INTO sessions (id, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)'),
    sessionUser: db.prepare(`
      SELECT s.id AS session_id, s.csrf_token, u.id, u.name, u.email, u.role
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`),
    deleteSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
  };

  function startSession(res, userId) {
    const id = crypto.randomBytes(32).toString('hex');
    stmt.insertSession.run(id, userId, crypto.randomBytes(32).toString('hex'), Date.now() + SESSION_TTL_MS);
    res.cookie(SESSION_COOKIE, id, {
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookies,
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  }

  function render(res, req, title, body, status = 200) {
    res.status(status).type('html').send(
      views.layout({ title, user: req.user, csrfToken: req.csrfToken, body }),
    );
  }

  // Load the current user from the session cookie.
  app.use((req, res, next) => {
    const sid = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    const row = sid ? stmt.sessionUser.get(sid, Date.now()) : undefined;
    if (row) {
      req.user = { id: row.id, name: row.name, email: row.email, role: row.role };
      req.sessionId = row.session_id;
      req.csrfToken = row.csrf_token;
    }
    next();
  });

  // Cross-site request protection: reject POSTs whose Origin is another site.
  app.use((req, res, next) => {
    if (req.method === 'POST' && req.headers.origin) {
      let originHost;
      try { originHost = new URL(req.headers.origin).host; } catch { originHost = null; }
      if (originHost !== req.headers.host) return res.status(403).send('Cross-site request blocked');
    }
    next();
  });

  function requireLogin(req, res, next) {
    if (!req.user) return res.redirect('/login');
    next();
  }

  function requireCsrf(req, res, next) {
    const sent = String(req.body?._csrf ?? '');
    const ok = req.csrfToken && sent.length === req.csrfToken.length &&
      crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(req.csrfToken));
    if (!ok) return res.status(403).send('Invalid form token');
    next();
  }

  app.get('/', (req, res) => {
    if (req.user) return res.redirect('/dashboard');
    render(res, req, 'Home', views.homePage());
  });

  app.get('/signup', (req, res) => {
    if (req.user) return res.redirect('/dashboard');
    render(res, req, 'Sign up', views.signupPage({}));
  });

  app.post('/signup', (req, res) => {
    const name = String(req.body.name ?? '').trim();
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');
    const role = String(req.body.role ?? '');
    const values = { name, email, role };

    let error;
    if (!ROLES.has(role)) error = 'Please choose whether you are a creator or a brand.';
    else if (!name || name.length > 100) error = 'Please enter your name (up to 100 characters).';
    else if (!EMAIL_RE.test(email) || email.length > 254) error = 'Please enter a valid email address.';
    else if (password.length < 8 || password.length > 200) error = 'Password must be 8–200 characters.';
    else if (stmt.userByEmail.get(email)) error = 'An account with that email already exists.';
    if (error) return render(res, req, 'Sign up', views.signupPage({ error, values }), 400);

    const { lastInsertRowid } = stmt.insertUser.run(name, email, hashPassword(password), role);
    startSession(res, Number(lastInsertRowid));
    res.redirect('/dashboard');
  });

  app.get('/login', (req, res) => {
    if (req.user) return res.redirect('/dashboard');
    render(res, req, 'Log in', views.loginPage({}));
  });

  app.post('/login', (req, res) => {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');
    const user = email ? stmt.userByEmail.get(email) : undefined;
    if (!user || !verifyPassword(password, user.password_hash)) {
      return render(res, req, 'Log in',
        views.loginPage({ error: 'Incorrect email or password.', values: { email } }), 401);
    }
    if (req.sessionId) stmt.deleteSession.run(req.sessionId);
    startSession(res, user.id);
    res.redirect('/dashboard');
  });

  app.post('/logout', requireLogin, requireCsrf, (req, res) => {
    stmt.deleteSession.run(req.sessionId);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.redirect('/');
  });

  app.get('/dashboard', requireLogin, (req, res) => {
    render(res, req, 'Dashboard', views.dashboardPage({ user: req.user }));
  });

  return app;
}

module.exports = { createApp, SESSION_COOKIE };
