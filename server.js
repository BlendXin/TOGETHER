'use strict';

const fs = require('node:fs');
const { openDb } = require('./src/db');
const { createApp } = require('./src/app');

// Load secrets/config from .env (git-ignored) if it exists.
if (fs.existsSync('.env')) process.loadEnvFile('.env');

const port = Number(process.env.PORT) || 3000;
const db = openDb(process.env.DATABASE_PATH || 'data/together.db');
const app = createApp({
  db,
  secureCookies: process.env.NODE_ENV === 'production',
  meta: {
    appId: process.env.META_APP_ID,
    appSecret: process.env.META_APP_SECRET,
    // Must exactly match a "Valid OAuth Redirect URI" in the Meta app settings.
    redirectUri: process.env.META_REDIRECT_URI || `http://localhost:${port}/auth/instagram/callback`,
  },
});

app.listen(port, () => {
  console.log(`Together running at http://localhost:${port}`);
});
