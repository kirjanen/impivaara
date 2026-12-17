import { createApp } from "./app.js";

const app = createApp({ logger: true });
try {
  await app.listen({ host: "127.0.0.1", port: 3000 });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => app.close());
} catch (error) {
  await app.close();
  throw error;
}
