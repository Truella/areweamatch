# Are We a Match?

Next.js, TypeScript, Tailwind and PostgreSQL. Use Node 24 and npm ci.

## Try it locally

Run `LOCAL_DEMO=1 npm run dev -- -H 127.0.0.1 -p 3010` without DATABASE_URL.
Open http://127.0.0.1:3010 and create a profile. Share the quiz URL with a separate browser context on this computer. The demo uses PGlite in .local-db and a random browser token instead of Supabase Auth. Clearing site data or resetting demo access loses access. Only use synthetic data and never expose demo mode publicly.

Run `npm test` and `node test.cjs` with this server running and Chromium at /usr/bin/chromium. The former exercises the creator and guest flows. The latter checks the original two-person quiz at /classic.html. Run `npm run build` to check the production bundle.

## Hosted setup

1. In a fresh Supabase project apply the SQL in supabase/migrations in order. Public schema tables have RLS enabled with no browser policies. The Next API verifies creator JWTs via Supabase Auth and scopes SQL to that creator. Use a server-only database connection with table owner privileges. Never expose the connection string to browsers.
2. In Supabase Auth set Site URL and allowed redirects to the app origin. Enable email magic links and configure Google OAuth. Profile photos use the public avatars bucket. Only upload photos intended to be public.
3. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY before building. Set DATABASE_URL to the private Supabase pooler PostgreSQL URI with verified TLS. Use a trusted CA via NODE_EXTRA_CA_CERTS if needed. Use .env.local for development or hosting secrets in production. Leave LOCAL_DEMO unset.
4. Run npm run build and npm start or import the Next.js project into Vercel. Verify email, Google, uploads, creator isolation, guest submission and deletion with test accounts before inviting users.

## Privacy and operations

- Anyone with a live link can answer. Counts measure submissions, not verified individuals. Open counts include revisits. Weighted similarity rounds to the nearest percent before threshold comparison. Changes affect new responses only. Quiz deletion cascades to responses.
- The creator sees submitted answers. Only matches can opt into contact sharing. A random local receipt allows withdrawal in the same browser. Keep site data until withdrawal. This cannot erase copies a creator made. Age is self-attested. Guest responses persist until removed. Reports go to the reports table for manual review.
- Dashboard updates poll every 15 seconds while open. For public launch add shared rate limiting, moderation workflows, retention rules, abuse monitoring, and pagination. Repeated submissions can reveal preferences through score comparisons. Do not use sensitive questions.
- Classic links expose both answer sets after completion and expire after seven days. Existing SQLite data stays separate. To run only the legacy SQLite app use node server.js on port 3000. No old data is automatically transferred.
