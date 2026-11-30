'use strict';

const { NICHES, NICHE_LABELS } = require('./niches');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout({ title, user, csrfToken, body }) {
  const nav = user
    ? `<span>Signed in as ${escapeHtml(user.name)} (${escapeHtml(user.role)})</span>
       <form method="post" action="/logout" class="inline">
         <input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">
         <button type="submit">Log out</button>
       </form>`
    : `<a href="/login">Log in</a> <a href="/signup">Sign up</a>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Together</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 40rem; margin: 0 auto; padding: 1rem; color: #1f2328; background: #fff; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; border-bottom: 1px solid #ddd; padding-bottom: .5rem; }
    header a { margin-left: .75rem; }
    .brand { font-weight: 700; font-size: 1.25rem; text-decoration: none; color: inherit; margin: 0; }
    form.stack { display: grid; gap: .75rem; max-width: 24rem; }
    label { display: grid; gap: .25rem; }
    fieldset { border: 1px solid #ddd; }
    .inline { display: inline; }
    input, button, select { font: inherit; padding: .5rem; }
    .error { color: #b42318; background: #fef3f2; padding: .5rem; border-radius: 4px; }
    .notice { color: #05603a; background: #ecfdf3; padding: .5rem; border-radius: 4px; }
    .muted { color: #59636e; font-size: .9rem; }
    a.button { display: inline-block; padding: .5rem .9rem; background: #1f2328; color: #fff; border-radius: 4px; text-decoration: none; }
    section { border-top: 1px solid #eee; margin-top: 1rem; }
  </style>
</head>
<body>
  <header><a class="brand" href="/">Together</a><nav>${nav}</nav></header>
  <main>${body}</main>
</body>
</html>`;
}

function errorBox(error) {
  return error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : '';
}

function homePage() {
  return `<h1>Together</h1>
  <p>Connecting Indian creators with brands.</p>
  <p><a href="/signup">Create an account</a> or <a href="/login">log in</a>.</p>`;
}

function signupPage({ error, values = {} }) {
  const role = values.role;
  return `<h1>Sign up</h1>
  ${errorBox(error)}
  <form method="post" action="/signup" class="stack">
    <fieldset>
      <legend>I am a…</legend>
      <label><span><input type="radio" name="role" value="creator" ${role === 'creator' ? 'checked' : ''} required> Creator</span></label>
      <label><span><input type="radio" name="role" value="brand" ${role === 'brand' ? 'checked' : ''}> Brand</span></label>
    </fieldset>
    <label>Name <input name="name" value="${escapeHtml(values.name)}" required maxlength="100"></label>
    <label>Email <input type="email" name="email" value="${escapeHtml(values.email)}" required maxlength="254"></label>
    <label>Password (for Together — not your Instagram password)
      <input type="password" name="password" required minlength="8" autocomplete="new-password"></label>
    <button type="submit">Create account</button>
  </form>
  <p>Already have an account? <a href="/login">Log in</a>.</p>`;
}

function loginPage({ error, values = {} }) {
  return `<h1>Log in</h1>
  ${errorBox(error)}
  <form method="post" action="/login" class="stack">
    <label>Email <input type="email" name="email" value="${escapeHtml(values.email)}" required></label>
    <label>Password <input type="password" name="password" required autocomplete="current-password"></label>
    <button type="submit">Log in</button>
  </form>
  <p>New here? <a href="/signup">Sign up</a>.</p>`;
}

function noticeBox(notice) {
  return notice ? `<p class="notice" role="status">${escapeHtml(notice)}</p>` : '';
}

function formatCount(n) {
  return Number.isInteger(n) ? n.toLocaleString('en-IN') : 'not available';
}

function creatorSection({ profile, csrfToken, instagramEnabled }) {
  const csrf = `<input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">`;
  if (!profile) {
    const connect = instagramEnabled
      ? `<p><a class="button" href="/auth/instagram">Connect Instagram</a></p>`
      : `<p><em>Instagram login is not configured on this server yet.</em></p>`;
    return `<h2>Creator dashboard</h2>
    <section>
      <h3>Instagram</h3>
      <p>Connect your Instagram Business or Creator account using Instagram's official login.
         You sign in on instagram.com — Together never sees your Instagram password.</p>
      ${connect}
    </section>`;
  }

  const options = NICHES.map(([value, label]) =>
    `<option value="${value}" ${profile.niche === value ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
  const status = profile.listed
    ? `<strong>Listed</strong> — brands can find you${profile.niche ? ` under ${escapeHtml(NICHE_LABELS.get(profile.niche))}` : ''}.`
    : '<strong>Not listed</strong> — brands cannot see your profile.';

  return `<h2>Creator dashboard</h2>
  <section>
    <h3>Instagram</h3>
    <p>Connected as <strong>@${escapeHtml(profile.ig_username)}</strong></p>
    <p>Followers: <strong>${formatCount(profile.followers_count)}</strong></p>
    <p class="muted">Last updated ${escapeHtml(profile.updated_at)} UTC.
      ${instagramEnabled ? '<a href="/auth/instagram">Refresh from Instagram</a>' : ''}</p>
    <form method="post" action="/auth/instagram/disconnect" class="inline">
      ${csrf}<button type="submit">Disconnect Instagram</button>
    </form>
  </section>
  <section>
    <h3>Listing</h3>
    <p>${status}</p>
    <form method="post" action="/creator/listing" class="stack">
      ${csrf}
      <label>Niche
        <select name="niche">
          <option value="">Choose a niche…</option>
          ${options}
        </select>
      </label>
      <label><span><input type="checkbox" name="listed" value="on" ${profile.listed ? 'checked' : ''}>
        List me so brands can find me</span></label>
      <button type="submit">Save</button>
    </form>
  </section>`;
}

function dashboardPage({ user, profile, csrfToken, instagramEnabled, notice, error }) {
  const roleSection = user.role === 'creator'
    ? creatorSection({ profile, csrfToken, instagramEnabled })
    : `<h2>Brand dashboard</h2>
       <p>Next: browse creators by niche and follower count.</p>
       <p><em>Creator search is coming in a later step.</em></p>`;
  return `<h1>Welcome, ${escapeHtml(user.name)}</h1>${noticeBox(notice)}${errorBox(error)}${roleSection}`;
}

module.exports = { escapeHtml, layout, homePage, signupPage, loginPage, dashboardPage };
