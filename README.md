# impivaara

Simple orienteering simulator game that is playable in web browsers.
The game requires modern browser with HTML5, ES6 and WebGL support.

PS4-tier or better graphich card is recommended.

Currently the game is in early development phase. So keep waiting please...

## Try it online

[Launch Impivaara](https://kirjanen.github.io/impivaara/)

## Development

Use Node.js 26 LTS and run `npm ci` after cloning.
Run `npm run dev` and open the local URL printed by Vite, or use
`npm start` to open the browser automatically. Stop with Ctrl+C.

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
