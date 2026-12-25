# Are We a Match?

Create a compatibility quiz, share one link with multiple people, and see who matches your preferences. Guests can answer without an account. Those who meet your match score can choose to leave a social handle, email address, or phone number and a message.

The creator app is for adults 18 and older. Participants confirm their own age. Scores describe how often answers agree and are intended for fun.

## Choose a mode on the home page or in New quiz

- **Dating** compares preferences across dates, communication, shared living and future plans. Existing quizzes stay in this mode.
- **Friendship** compares social habits, communication and hangout preferences. Both compatibility modes award partial credit.
- **Bestie challenge** asks friends to guess your answers. Only an exact answer earns that question’s weight, including exact checkbox sets and scale values. Reaching the target counts as a match on the dashboard.

Bestie creators can enable a top 10 leaderboard. Only respondents who opt in can appear. Anyone with the invitation link can access the ranked nicknames and percentages. Ties share rank, with earlier submissions filling the ten available places first. Saving changes starts a new board. Old scores remain in the private dashboard. Withdrawing removes a response from rankings.

## How it works

Start from a template and edit without signing in. To keep your work, continue to sign-in in the same browser within an hour. Once signed in, **Save privately** stores a complete quiz as paused. **Publish quiz** makes the link live.

1. **Create a profile.** Choose a display name, bio, and avatar. Use **My profile** (`/profile`) to review your details and **Edit profile** (`/profile/edit`) to change them. Saving a profile requires an 18+ declaration, so the editor restores it for existing profiles. Guest age confirmation lasts for the quiz in the current browser tab. Answer and contact sharing require separate consent. Guests see these when they open your quiz.
2. **Build a quiz.** Browse 24 templates across three modes. Preview a set and use it or append only new prompts. Each mode also has a bank of 40 individual questions. You can edit any question or write your own. Each quiz can have 1–50 questions using any combination of single choice, checkboxes and 1–5 scales. Pick your preferred answer(s) and give each question a weight of 1, 2, or 3.
3. **Set the match threshold.** Choose 1–100%. The default is 70%. Publish the quiz and copy its link, or use Share on supported devices. Anyone with the link can open a live quiz. You can edit, pause, reopen, or delete it later.
4. **Collect responses.** Guests enter a nickname and agree to share their answers and score with you. The server calculates the result. Only guests who match can submit contact details, and sharing requires separate consent.
5. **Review the dashboard.** Compare each guest’s answers with yours, filter by quiz or match status, find responses with contact details, and sort by date or score. The dashboard refreshes every 15 seconds while open. Select Refresh to check immediately or use the response count on a quiz card to jump to its submissions.

### How scoring works

For Dating and Friendship, single choice scores an exact match. Checkboxes score shared selections divided by all distinct selections. On a scale, each step apart reduces credit by 25 percentage points. The server divides the sum of weighted credits by the total question weight, multiplies by 100, and rounds to the nearest whole percent. A score equal to the threshold counts as a match.

For example, if three questions have weights **3, 2, and 1** and a guest agrees on the first and third, they earn 4 of 6 points. Their score is **67%**, below the default 70% threshold.

### What the dashboard counts

| Metric | Meaning |
| --- | --- |
| Opens | Times the app loaded a live quiz invitation, including repeat opens |
| Total | Saved submissions for the selected quiz or all quizzes |
| Matched / Didn’t match | Submissions at or above the threshold / below it |
| Match rate | Matched submissions divided by total submissions, rounded to a whole percent |
| Contacts | Submissions with voluntarily shared contact details |

After migration 004 a per-quiz browser identifier blocks duplicate submissions. Clearing site data, using another browser or withdrawing permits another submission. Each response keeps a snapshot of the quiz, so edits leave earlier answers and scores intact. Deleting a response removes it from the totals.

## Sharing

Open **Sharing and colors** in the builder to choose a theme or a unique /q/your-quiz address. The original ID link still works. Use **Edit profile** to opt into a /u/your-handle page and explicitly list individual quizzes. Pausing hides listed quizzes. Sharing a URL can expose the title and description in cached link previews. Changing a custom address releases it for reuse.

Download the invitation QR from a live quiz card. Guests can download a separate PNG showing their percentage and match status. The card excludes names, answers and contact information.

Optional email alerts require server-only RESEND_API_KEY and MATCH_FROM (a verified Resend sender). Redeploy and opt in from Edit profile. Alerts are limited to one per creator every 15 minutes. Review /privacy and /terms, including the support channel, before public launch.

## Run the local demo

Use Node.js 24 and npm. From the repository root, leave `SUPABASE_SECRET_KEY` unset and run the following in a POSIX shell.

```sh
npm ci
LOCAL_DEMO=1 npm run dev -- -H 127.0.0.1 -p 3010
```

Open [the local app](http://127.0.0.1:3010), create a profile, and publish a quiz. Open the copied link in a private window on the same computer to try the guest experience. Return to the creator window to check the response.

**Keep demo mode local and use sample data.** It stores PostgreSQL data in `.local-db/` using PGlite and identifies the creator with a random browser token. Clearing site data or resetting demo access loses access to that profile. Demo data does not automatically transfer to Supabase.

### Tests and build

Run the browser tests in another terminal with the demo running on port 3010. Both use Playwright and expect Chromium at `/usr/bin/chromium`.

| Command | What it checks |
| --- | --- |
| `node --test data-api.test.mjs` | Function permissions, stale revisions and mocked Supabase requests (no server needed) |
| `node landing-test.cjs` | Guest template selection, sign-in recovery, private saving and publishing |
| `node profile-test.cjs` | Profile navigation, age checks, edits, cancellation and guest consent |
| `node friendship-test.cjs` | Mode selection, exact guesses, ranking and withdrawal |
| `node mixed-test.cjs` | Mixed scoring, sharing, result download and duplicate checks |
| `npm test` | Creator setup, mobile guest submissions, threshold behavior, contact restrictions, creator isolation, withdrawal, and pausing |
| `node test.cjs` | Both participants see a 70% result in the classic quiz |
| `npm run build` | TypeScript checks and the Next.js production build |

## Configure Supabase

The app uses Next.js, React, TypeScript, and Tailwind CSS. Hosted mode uses Supabase Auth, PostgreSQL, and Storage. It requires a server runtime for scoring and protected dashboard queries.

1. Apply [001_social.sql](supabase/migrations/001_social.sql) followed by [002_storage.sql](supabase/migrations/002_storage.sql), [003_data_api.sql](supabase/migrations/003_data_api.sql) and [004_sharing.sql](supabase/migrations/004_sharing.sql) in order. If 001–003 are installed, run only 004 in the Supabase SQL Editor. Enable the Data API with the public schema exposed.
2. In Supabase Auth, configure the site URL and allowed redirects for your app origin. Enable email magic links and configure Google OAuth.
3. Leave `LOCAL_DEMO` unset. Set the variables below in `.env.local` for development or in your hosting provider’s environment settings. Never commit credentials.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL, available to the browser at build time |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe publishable key, required at build time |
| `SUPABASE_SECRET_KEY` | Server-only secret key from Supabase Project Settings → API Keys → Secret keys. Never prefix it with NEXT_PUBLIC or put it in client code. |

4. In Vercel, set the key for the relevant environment and redeploy. Remove the old `DATABASE_URL` after the switch. The server uses the Supabase Data API over HTTPS. To build locally, run `npm run build` followed by `npm start`, or deploy the Next.js app on Vercel.
5. Before inviting users, test email and Google sign-in, photo uploads, creator isolation, guest submissions, and deletion against the hosted project. The local demo bypasses hosted authentication and storage.

Check Vercel function logs for `Quiz API failure`. A `MISSING_…` code identifies a missing variable. For `PGRST202`, check migrations 003 and 004 and the Data API schema cache. For `42501`, check service role privileges. Never grant browser roles access to the function.

## Data and privacy

The [API](pages/api/social.ts) verifies creator access tokens through Supabase Auth and checks quiz ownership. The application tables have row-level security enabled with no direct browser policies.

| Data | Visibility and retention |
| --- | --- |
| `profiles` | Guests see the creator’s display name, bio, and avatar. Uploaded photos use the public `avatars` bucket. |
| `quizzes` | Live links show questions and choices. The server keeps preferred answers and weights out of the invitation. Repeated attempts can still reveal preferences through score comparisons. |
| `responses` | Creators see nicknames, answers, scores, and any shared contact details. Responses persist until withdrawn, removed by the creator, or deleted with the quiz. |
| `reports` | Guest reports are stored for manual review. |
| `classic` | Anyone with a completed classic link can see both answer sets. Links expire after seven days. |

**To withdraw a response**, reopen the quiz link in the same browser and select **Delete my response**. The browser stores a receipt needed for deletion. Clearing site data removes that receipt. Withdrawal cannot erase copies the creator already saved.

Before a public launch, define retention and moderation procedures, add shared rate limiting and abuse monitoring, and paginate large dashboards. Avoid collecting sensitive information in quiz questions.

## Classic two-person quiz

Open [the classic quiz](http://127.0.0.1:3010/classic.html) in the running demo to compare two people’s answers to ten fixed questions. Each agreement earns ten percentage points. This mode uses one guest per link.

To run the original SQLite version separately, use `node server.js` on port 3000. It reads `pairs.db` independently of the Next.js app. Existing SQLite records are not imported automatically.
