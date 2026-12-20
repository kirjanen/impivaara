import { apiV1 } from "./api.js";

/** @type {Record<string,string>} */
const errors = {
  invalid_username:
    "Tarkista nimimerkki. Käytä 3–24 kirjainta, numeroa, yhdysmerkkiä tai alaviivaa.",
  invalid_password: "Salasanan pituuden tulee olla 15–128 merkkiä.",
  username_taken: "Nimimerkki on jo käytössä. Valitse toinen tai kirjaudu sisään.",
  invalid_credentials: "Nimimerkki tai salasana on väärin.",
  invalid_recovery: "Tarkista nimimerkki ja palautuskoodi. Käytetty koodi ei enää toimi.",
  terms_required: "Tutustu käyttöehtoihin ja hyväksy ne ennen rekisteröitymistä.",
  sign_in_required: "Kirjaudu uudelleen.",
};
export class AccountError extends Error {}
const unavailable = "Yhteys palvelimeen epäonnistui. Yritä uudelleen.";

/** @param {string} route @param {object} [body]
 * @returns {Promise<string|null>} */
export async function request(route, body) {
  const data = await accountRequest(route, body);
  return data.user?.username ?? null;
}

/** @param {string} route @param {object} [body] */
export async function accountRequest(route, body) {
  const response = await fetch(apiV1 + route, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json", "X-Impivaara": "1" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 429)
    throw new AccountError("Liian monta yritystä. Odota minuutti ja yritä uudelleen.");
  const data = await response.json();
  if (!response.ok) throw new AccountError(errors[data.error] ?? unavailable);
  return data;
}
