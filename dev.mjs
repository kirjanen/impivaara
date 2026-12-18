import { createServer } from "vite";
import { createApp } from "./server/src/app.js";

const api = createApp();
let web;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await Promise.all([web?.close(), api.close()]);
}
try {
  const address = await api.listen({ host: "127.0.0.1", port: 3000 });
  console.log("API", address + "/api/v1/health");
  web = await createServer({
    define: { "import.meta.env.VITE_API_ENABLED": JSON.stringify("true") },
    server: { proxy: { "/api": address } },
  });
  await web.listen();
  web.printUrls();
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stop);
} catch (error) {
  await stop();
  throw error;
}
