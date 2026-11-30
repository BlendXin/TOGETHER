'use strict';

const crypto = require('node:crypto');
const express = require('express');
const { hashPassword, verifyPassword } = require('./passwords');
const instagram = require('./instagram');
const { NICHE_LABELS } = require('./niches');
const views = require('./views');

const SESSION_COOKIE = 'together_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = new Set(['creator', 'brand']);

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore */ }
    }
  }
  return out;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * @param {object} opts
 * @param {import('node:sqlite').DatabaseSync} opts.db
 * @param {boolean} [opts.secureCookies]
 * @param {{appId?: string, appSecret?: string, redirectUri?: string}} [opts.meta]
 * @param {typeof fetch} [opts.fetchImpl] injectable for tests
 * @param {(msg: string) => void} [opts.log]
 */
function createApp({ db, secureCookies = false, meta = {}, fetchImpl = globalThis.fetch, log = console.error }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));

  const stmt = {
    insertUser: db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    insertSession: db.prepare('INSERT INTO sessions (id, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)'),
    sessionUser: db.prepare(`
      SELECT s.id AS session_id, s.csrf_token, s.oauth_state, u.id, u.name, u.email, u.role
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`),
    deleteSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
    setOauthState: db.prepare('UPDATE sessions SET oauth_state = ? WHERE id = ?'),
    profileByUser: db.prepare('SELECT * FROM creator_profiles WHERE user_id = ?'),
    profileByIgId: db.prepare('SELECT user_id FROM creator_profiles WHERE ig_user_id = ?'),
    upsertProfile: db.prepare(`
      INSERT INTO creator_profiles (user_id, ig_user_id, ig_username, ig_account_type, followers_count)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        -- A different Instagram account must be listed again deliberately.
        listed          = CASE WHEN creator_profiles.ig_user_id = excluded.ig_user_id
                               THEN creator_profiles.listed ELSE 0 END,
        ig_user_id      = excluded.ig_user_id,
        ig_username     = excluded.ig_username,
        ig_account_type = excluded.ig_account_type,
        followers_count = excluded.followers_count,
        updated_at      = datetime('now')`),
    updateListing: db.prepare(
      "UPDATE creator_profiles SET niche = ?, listed = ?, updated_at = datetime('now') WHERE user_id = ?"),
    deleteProfile: db.prepare('DELETE FROM creator_profiles WHERE user_id = ?'),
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

  function renderDashboard(req, res, { notice, error, status = 200 } = {}) {
    const profile = req.user.role === 'creator' ? stmt.profileByUser.get(req.user.id) : undefined;
    render(res, req, 'Dashboard', views.dashboardPage({
      user: req.user,
      profile,
      csrfToken: req.csrfToken,
      instagramEnabled: instagram.isConfigured(meta),
      notice,
      error,
    }), status);
  }

  // Load the current user from the session cookie.
  app.use((req, res, next) => {
    const sid = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    const row = sid ? stmt.sessionUser.get(sid, Date.now()) : undefined;
    if (row) {
      req.user = { id: row.id, name: row.name, email: row.email, role: row.role };
      req.sessionId = row.session_id;
      req.csrfToken = row.csrf_token;
      req.oauthState = row.oauth_state;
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

  function requireCreator(req, res, next) {
    if (req.user.role !== 'creator') return res.status(403).send('Only creator accounts can do this');
    next();
  }

  function requireCsrf(req, res, next) {
    if (!safeEqual(req.body?._csrf, req.csrfToken)) return res.status(403).send('Invalid form token');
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
    let notice;
    if (req.query.connected) notice = 'Your Instagram account is connected.';
    else if (req.query.saved) notice = 'Your listing settings are saved.';
    renderDashboard(req, res, { notice });
  });

  // --- Instagram (Meta official login) ------------------------------------

  // Step 1 of OAuth: send the creator to instagram.com to approve access.
  app.get('/auth/instagram', requireLogin, requireCreator, (req, res) => {
    if (!instagram.isConfigured(meta)) {
      return renderDashboard(req, res, {
        error: 'Instagram login is not configured on this server yet.', status: 503,
      });
    }
    const state = crypto.randomBytes(32).toString('hex');
    stmt.setOauthState.run(state, req.sessionId);
    res.redirect(instagram.authorizeUrl({ appId: meta.appId, redirectUri: meta.redirectUri, state }));
  });

  // Step 2 of OAuth: Instagram sends the creator back here with a one-time code.
  app.get('/auth/instagram/callback', requireLogin, requireCreator, async (req, res) => {
    const expectedState = req.oauthState;
    stmt.setOauthState.run(null, req.sessionId); // single use

    if (!safeEqual(req.query.state, expectedState)) {
      return renderDashboard(req, res, {
        error: 'That Instagram sign-in link has expired or is invalid. Please try again.', status: 400,
      });
    }
    if (req.query.error) {
      return renderDashboard(req, res, { error: 'Instagram connection was cancelled.' });
    }
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code || !instagram.isConfigured(meta)) {
      return renderDashboard(req, res, { error: 'Instagram did not return a sign-in code.', status: 400 });
    }

    let profile;
    try {
      const accessToken = await instagram.exchangeCode({
        appId: meta.appId, appSecret: meta.appSecret, redirectUri: meta.redirectUri, code, fetchImpl,
      });
      profile = await instagram.fetchProfile({ accessToken, fetchImpl });
      // The access token is deliberately discarded here, not stored.
    } catch (err) {
      log(`Instagram connect failed for user ${req.user.id}: ${err.message}`);
      return renderDashboard(req, res, {
        error: 'We could not connect to Instagram. Please try again in a moment.', status: 502,
      });
    }

    const owner = stmt.profileByIgId.get(profile.igUserId);
    if (owner && owner.user_id !== req.user.id) {
      return renderDashboard(req, res, {
        error: 'That Instagram account is already linked to another Together account.', status: 409,
      });
    }

    stmt.upsertProfile.run(
      req.user.id, profile.igUserId, profile.username, profile.accountType, profile.followersCount,
    );
    res.redirect('/dashboard?connected=1');
  });

  app.post('/auth/instagram/disconnect', requireLogin, requireCreator, requireCsrf, (req, res) => {
    stmt.deleteProfile.run(req.user.id);
    res.redirect('/dashboard');
  });

  // --- Listing choice ------------------------------------------------------

  app.post('/creator/listing', requireLogin, requireCreator, requireCsrf, (req, res) => {
    const profile = stmt.profileByUser.get(req.user.id);
    if (!profile) {
      return renderDashboard(req, res, {
        error: 'Connect your Instagram account before choosing to be listed.', status: 400,
      });
    }
    const niche = String(req.body.niche ?? '');
    const listed = req.body.listed === 'on' || req.body.listed === '1';
    if (niche && !NICHE_LABELS.has(niche)) {
      return renderDashboard(req, res, { error: 'Please choose a niche from the list.', status: 400 });
    }
    if (listed && !niche) {
      return renderDashboard(req, res, {
        error: 'Choose your niche so brands can find you, then turn on listing.', status: 400,
      });
    }
    stmt.updateListing.run(niche || null, listed ? 1 : 0, req.user.id);
    res.redirect('/dashboard?saved=1');
  });

  return app;
}

module.exports = { createApp, SESSION_COOKIE };
