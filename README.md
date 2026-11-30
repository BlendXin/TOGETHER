# Together

Together connects Indian creators with brands. Creators will log in with
Instagram through Meta's official login and choose to be listed; brands browse
creators by niche and follower count.

## Status

- Step 1 — sign-up / login with a creator or brand choice, and a dashboard.
- Step 2 — creators connect Instagram via Meta's official login (handle and
  follower count are imported) and choose a niche and whether to be listed.

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm install
cp .env.example .env   # fill in values; .env is git-ignored
npm start              # http://localhost:3000
npm test
```

## Instagram login setup

1. In the Meta App Dashboard, open your app → Instagram → API setup with
   Instagram login. Copy the Instagram app ID and secret into `.env`.
2. Add `META_REDIRECT_URI` (default
   `http://localhost:3000/auth/instagram/callback`) as a valid OAuth redirect
   URI under "Set up Instagram business login".
3. While the app is in development mode, add test creators as Instagram
   testers (App roles). Only Instagram Business and Creator accounts can log in.

## Security notes

- Instagram passwords are never asked for or stored. Instagram access will use
  Meta's official login (OAuth).
- The Meta app secret lives only in `.env`, which `.gitignore` excludes.
- Together account passwords are stored as salted scrypt hashes.
- The Instagram access token is used once to read the profile and is not stored.
  Creators refresh their follower count by reconnecting.
- The Instagram login uses a single-use `state` value tied to the session.
