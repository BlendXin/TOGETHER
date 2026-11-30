# Together

Together connects Indian creators with brands. Creators will log in with
Instagram through Meta's official login and choose to be listed; brands browse
creators by niche and follower count.

## Status

Step 1 — sign-up / login with a creator or brand choice, and a dashboard.

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env   # fill in values; .env is git-ignored
npm start              # http://localhost:3000
npm test
```

## Security notes

- Instagram passwords are never asked for or stored. Instagram access will use
  Meta's official login (OAuth).
- The Meta app secret lives only in `.env`, which `.gitignore` excludes.
- Together account passwords are stored as salted scrypt hashes.
