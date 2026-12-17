# impivaara

Simple orienteering simulator game that is playable in web browsers.
The game requires modern browser with HTML5, ES6 and WebGL support.

PS4-tier or better graphich card is recommended.

Currently the game is in early development phase. So keep waiting please...

## Try it online

[Launch Impivaara](https://kirjanen.github.io/impivaara/)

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
distinguishes generator versions. Gameplay does not yet write to the database.

## Player accounts

Run `npm run dev` for the game with registration and login enabled.
The standalone game and default static builds support guest play without
sending authentication requests. For a build served with a same-origin API,
set `VITE_API_ENABLED=true` when building. Run the server with
`NODE_ENV=production` behind HTTPS for Secure cookies.

- `GET /api/v1/me` returns the current user or `{"user":null}`.
- `POST /api/v1/auth/register` and `POST /api/v1/auth/login` accept JSON
  with `username` and `password`. Both start a seven-day session.
- `POST /api/v1/auth/logout` accepts `{}` and revokes the current session.
- Send `X-Impivaara: 1` on these POST requests. The browser sends the
  HttpOnly session cookie automatically on same-origin API requests.

Migration 002 adds users and sessions. Usernames are case-insensitive,
3-24 letters, numbers, underscores or hyphens. Use passwords of 15-128
characters. No email address or password recovery is configured.
The game does not yet save results or routes to player accounts.

## Repeatable practice courses

Starting from the normal menu generates a new pair of seeds on each start.
The results dialog (including retirement) has a link to the same course.
Copy the link to share it with another player on the same deployment.
For example, open <http://localhost:5173/?mapSeed=12345&courseSeed=67890&generatorVersion=1>
and press ALOITA. A localhost link works only on machines running the game locally.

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
