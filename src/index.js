import App from "./App.js";

const app = new App();
app.start();
if (import.meta.env.DEV && import.meta.env.MODE === "smoke") {
  Object.assign(window, { __impivaara: app });
}
