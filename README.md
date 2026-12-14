# impivaara

Simple orienteering simulator game that is playable in web browsers.
The game requires modern browser with HTML5, ES6 and WebGL support.

PS4-tier or better graphich card is recommended.

Currently the game is in early development phase. So keep waiting please...


## Development

Use Node.js 26 LTS and run `npm ci` after cloning.
Run `npm run dev` and open the local URL printed by Vite, or use
`npm start` to open the browser automatically. Stop with Ctrl+C.

Keep runtime assets in `public/`. Vite copies them into `build/` when
you run `npm run build`. Use `npm run preview` to test that build.
The old local `dist/` directory is not needed for development or deployment.
