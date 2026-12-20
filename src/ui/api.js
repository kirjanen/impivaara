// Only same-origin paths may receive credentials.
const base =
  import.meta.env.VITE_API_BASE || (import.meta.env.PROD ? "/impivaara/api" : "/api");
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*api$/.test(base)) throw new Error("Invalid VITE_API_BASE");
export const apiV1 = base + "/v1/";
