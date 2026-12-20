# Impivaara

**[Play Impivaara](https://impivaara.mikrowatti.fi/)** · [Public beta v1.0.0-beta.1](https://github.com/kirjanen/impivaara/tree/v1.0.0-beta.1)

Impivaara is a browser-based 3D orienteering game set in a procedurally
generated Finnish forest. Navigate by headlamp, read the contour lines on
your map and choose your own route between controls.

## How to play

Open the game in a modern browser with WebGL support. The menus are in Finnish.
Choose **Harjoitus** to practice without an account, or select **Kirjaudu**
to sign in or create an account for daily competitions (**Kisat**).

- **Keyboard and mouse:** Move with WASD or the arrow keys. Click and drag to look around.
- **Touchscreen:** Hold a finger on the playing area to run and slide it to steer.
- **Map and controls:** Look down to see the map. Visit the controls in order.
  Each control registers automatically when you get close enough.

After a race, compare split times and routes with other runners. Check
**Saavutukset** for medals and achievements.

Found a bug or have a suggestion? [Open a GitHub issue](https://github.com/kirjanen/impivaara/issues).

## Development

Use Node.js 26 LTS and run `npm ci` after cloning.
Run `npm run dev` to start the game and API. Open the local URL printed by
Vite (normally http://localhost:5173). Stop both with Ctrl+C.
Use `npm run dev:web` for the game alone, or `npm start` to also open the browser.

## Local API

Fastify uses the built-in Node SQLite module. Run these commands from the
repository root on Windows or Linux.

- `npm run server` starts the API alone on http://127.0.0.1:3000.
- `npm run db:migrate` applies pending migrations and exits.
- `npm run test:server` runs the API and database tests with isolated databases.

With `npm run dev`, Vite forwards requests under `/api` to the local API.
Open [the health check](http://localhost:5173/api/v1/health) to check the
database connection and schema version. Local development uses HTTP.
The static game build runs independently of the API.

Startup creates `server/data/impivaara.db` and applies any pending SQL files
in a transaction. Set `IMPIVAARA_DB` to use another local file. Relative paths
are resolved from `server/`. Keep data outside `public/` and `build/`.

Add migrations in `server/migrations/` with consecutive names such as
`002_users.sql`. The runner handles transactions. Applied migrations are
checked by name and SHA-256 checksum, so make changes in a new file.
The first migration defines map seeds as text to preserve exact values and
distinguishes generator versions. Signed-in play stores attempts, results,
splits and competition routes. Production requires an absolute `IMPIVAARA_DB`
path to an initialized database. Use `npm run db:migrate` with that path only
when intentionally initializing a new installation. Restore a missing production
database from backup before restarting. See [production review](PRODUCTION-REVIEW.md).

## Player accounts

Run `npm run dev` for the game with registration and login enabled.
Before publishing, configure the [privacy notice and retention procedures](deploy/PRIVACY.md).
Authenticated players can download their data or erase their account via
`POST /api/v1/account/export` and `POST /api/v1/account/delete`. Both require
the current username and password, the session cookie and the standard POST header.
The standalone game and default static builds support guest play without
sending authentication requests. For a build served with a same-origin API,
set `VITE_API_ENABLED=true` when building. Run the server with
`NODE_ENV=production` behind HTTPS for Secure cookies. Production trusts only the
direct proxy at 127.0.0.1. Run Caddy locally with the API upstream at
127.0.0.1:3000 and its default forwarded header handling. Development ignores
forwarded addresses. The routes below are internal and development paths.
Production builds use `/impivaara/api` in place of `/api`. Caddy strips
`/impivaara` before forwarding. See [production deployment](deploy/DOMAIN.md).

- `GET /api/v1/me` returns the current user or `{"user":null}`.
- `POST /api/v1/auth/register` and `POST /api/v1/auth/login` accept JSON
  with `username` and `password`. Both start a seven-day session.
  Registration also requires `termsVersion: "1"` and returns a one-time
  `recoveryCode` to save separately. Login never returns the code.
- `POST /api/v1/account/recovery-code` replaces the code after checking the
  session, username and current password. Existing users can create their first
  code here. `POST /api/v1/account/password` also requires `newPassword`.
- `POST /api/v1/auth/recover` accepts `username`, `recoveryCode` and `newPassword`.
  Changing or recovering a password ends all sessions and issues a new code.
  Sign in again with the new password. Never log response bodies or codes.
- `POST /api/v1/auth/logout` accepts `{}` and revokes the current session.
- Send `X-Impivaara: 1` on these POST requests. The browser sends the
  HttpOnly session cookie automatically on same-origin API requests.

Migration 002 adds users and sessions. Usernames are case-insensitive,
3-24 letters, numbers, underscores or hyphens. Use passwords of 15-128
characters. Migration 007 adds the recovery code digest and terms acceptance
metadata. No player email address is collected.

## Competition courses

Use `npm run dev` and sign in. KISAT opens the daily schedule. HARJOITUS
starts free practice. The server creates missing dates on GET `/api/v1/daily`
using Europe/Helsinki dates. Yesterday and the three days before it, plus
today, are open. The preceding date and tomorrow are shown as disabled.
Each account gets a single start per daily event, even after retirement.
Results must arrive before the five-day window closes at Helsinki midnight.
GET `/api/v1/achievements` returns the signed-in player and all award winners.
First finish earns a star immediately. The server finalizes medals and stars once after closing, including tied winners.
Shortest distance uses recorded metres. Ascent sums positive changes in terrain
height along the stored track, clamped to water level and rounded to 0.1 m.

The trophy opens GET `/api/v1/courses/{id}/results`. Logged-in players
can view finished competitors' tracks via GET `/api/v1/attempts/{id}/route`
after finishing or retiring in that race, or once the race closes and remains
on the schedule. The results API returns `canViewRoutes` for the current player.
Daily finishes submit game time
in milliseconds, distance in metres, sampled x/z points and rock markers.
The track records one position per race-clock second while moving, plus
punches and sharp turns. Leg distances still use every movement update.
The server checks the track against the ordered flags, but relies on the
game for timing. Equal displayed times share a rank.

Daily finishes and retirements store completed legs with cumulative times in
milliseconds and individual leg distances in metres. The results endpoint
returns these as `splits`, ranked per leg and cumulatively at each control.
Older runs without timestamps are omitted from split comparisons. Starts
include unfinished competitions and exclude practice.

Daily replay data expires when the race leaves the seven-day schedule. The server
checks at startup, on schedule requests and once a minute for a Helsinki date
change. The visible closed race keeps its tracks. Results, ascent, splits and
awards remain available. SQLite reuses freed pages for future writes.

The separate manual courses remain available via the API only.
Manage them locally from the root of the repository.

- `npm run courses -- list`
- `npm run courses -- add "Evening race"` generates fresh seeds.
- `npm run courses -- add "Ridge" 12345 67890` supplies map and course seeds.
- `npm run courses -- archive 3` hides a course without deleting attempts.
- `npm run courses -- restore 3` makes it available again.

Authenticated GET `/api/v1/courses` returns the player's first attempt status
without seeds. POST `/api/v1/courses/{id}/start` with
`{"mode":"competition","generatorVersion":1}` reserves the only ranked
attempt before returning seeds. A second competitive start returns 409.
After the first start, use mode `practice` for retries. Closing the page,
disconnecting or retiring does not restore eligibility. Abandoned starts can
remain marked started if the server never receives a retirement request.
POST `/api/v1/attempts/{id}/retire` or `/finish` with an empty JSON object
records the terminal state only for manual courses. Use the same headers as for login.
Server timestamps track the attempt lifecycle, including loading and countdown.
They are not official race times. Split times are still local.

## Repeatable practice courses

Starting from the normal menu generates a new pair of seeds on each start.
The results dialog (including retirement) has a link to the same course.
Copy the link to share it with another player on the same deployment.
For example, open <http://localhost:5173/?mapSeed=12345&courseSeed=67890&generatorVersion=1>
and press HARJOITUS. A localhost link works only on machines running the game locally.

The seed fields are strings of 1-20 digits. Leading zeros matter. An omitted seed
is randomized. Keep the map seed and change the course seed for different controls
on the same terrain. Control rocks and nearby objects can move to clear the new flags.
The version covers terrain, vegetation, rock placement and course generation.
Increment it when changing those rules. Unsupported versions are rejected.
Practice links do not create competition attempts or save results.

## Game assets

Keep runtime assets in `public/`. Vite copies them into `build/` when
you run `npm run build`. Use `npm run preview` to test that build.
The old local `dist/` directory is not needed for development or deployment.

## Browser smoke test

Run `npm test` from the project root after `npm ci`. Windows uses
Microsoft Edge. On other platforms install Chromium once with
`npx playwright install chromium`. Use `npm run test:headed` to watch.

The test starts and stops Vite on 127.0.0.1:5187. Leave this port free.
It checks WebGL, the terrain, map, course, models, resource requests,
countdown and advancing race clock. Browser errors fail the test.
Look in `test-results/` for a screenshot after a failed browser check.

## JavaScript checks

The game uses JavaScript with JSDoc types. VS Code reads `jsconfig.json` for
the files under `src/`. TypeScript only checks types and emits no files.

- `npm run check` runs all three checks below without editing files.
- `npm run typecheck` checks the game source against JSDoc and Babylon.js types.
- `npm run lint` checks JavaScript, tests and tool configuration with ESLint.
- `npm run format:check` checks Prettier formatting.
- `npm run format` rewrites files using Prettier.

Run `npm test` separately to verify the game in a browser.
