import Game from "./Game.js";

const app = new Game();
app.start();
if (import.meta.env.DEV && import.meta.env.MODE === "smoke") {
  Object.assign(window, { __impivaara: app });
}
