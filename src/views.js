'use strict';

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
    input, button { font: inherit; padding: .5rem; }
    fieldset { border: 1px solid #ddd; }
    .inline { display: inline; }
    .error { color: #b42318; background: #fef3f2; padding: .5rem; border-radius: 4px; }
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

function dashboardPage({ user }) {
  const roleSection = user.role === 'creator'
    ? `<h2>Creator dashboard</h2>
       <p>Next: connect your Instagram account with Meta's official login and choose whether to be listed for brands.</p>
       <p><em>Instagram connection is coming in the next step.</em></p>`
    : `<h2>Brand dashboard</h2>
       <p>Next: browse creators by niche and follower count.</p>
       <p><em>Creator search is coming in a later step.</em></p>`;
  return `<h1>Welcome, ${escapeHtml(user.name)}</h1>${roleSection}`;
}

module.exports = { escapeHtml, layout, homePage, signupPage, loginPage, dashboardPage };
