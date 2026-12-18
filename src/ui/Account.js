/** @type {Record<string,string>} */
const errors = {
  invalid_username:
    "Tarkista nimimerkki. Käytä 3–24 kirjainta, numeroa, yhdysmerkkiä tai alaviivaa.",
  invalid_password: "Salasanan pituuden tulee olla 15–128 merkkiä.",
  username_taken: "Nimimerkki on jo käytössä. Valitse toinen tai kirjaudu sisään.",
  invalid_credentials: "Nimimerkki tai salasana on väärin.",
};
class AccountError extends Error {}
const unavailable = "Yhteys palvelimeen epäonnistui. Yritä uudelleen.";

/** @param {string} route @param {object} [body]
 * @returns {Promise<string|null>} */
async function request(route, body) {
  const response = await fetch("/api/v1/" + route, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json", "X-Impivaara": "1" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 429)
    throw new AccountError("Liian monta yritystä. Odota minuutti ja yritä uudelleen.");
  const data = await response.json();
  if (!response.ok) throw new AccountError(errors[data.error] ?? unavailable);
  return data.user?.username ?? null;
}

export function setupAccount() {
  if (import.meta.env.VITE_API_ENABLED !== "true") return async () => {};
  const button = /** @type {HTMLButtonElement} */ (document.querySelector("#account"));
  const action = /** @type {HTMLElement} */ (document.querySelector("#account-action"));
  const name = /** @type {HTMLElement} */ (document.querySelector("#account-name"));
  const dialog = /** @type {HTMLDialogElement} */ (document.querySelector("#auth"));
  const form = /** @type {HTMLFormElement} */ (document.querySelector("#auth-form"));
  const username = /** @type {HTMLInputElement} */ (document.querySelector("#username"));
  const password = /** @type {HTMLInputElement} */ (document.querySelector("#password"));
  const submit = /** @type {HTMLButtonElement} */ (
    document.querySelector("#auth-submit")
  );
  const toggle = /** @type {HTMLButtonElement} */ (
    document.querySelector("#auth-switch")
  );
  const cancel = /** @type {HTMLButtonElement} */ (
    document.querySelector("#auth-cancel")
  );
  const error = /** @type {HTMLElement} */ (document.querySelector("#auth-error"));
  const status = /** @type {HTMLElement} */ (document.querySelector("#status"));
  let registering = false;
  let signedIn = false;
  /** @param {string|null} user */
  function showUser(user) {
    signedIn = user !== null;
    document.getElementById("achievements")?.toggleAttribute("disabled", !signedIn);
    document.getElementById("courses")?.toggleAttribute("disabled", !signedIn);
    name.textContent = user ?? "";
    name.title = user ?? "";
    action.textContent = user ? "KIRJAUDU ULOS" : "KIRJAUDU";
  }
  async function refresh() {
    button.disabled = true;
    try {
      showUser(await request("me"));
    } catch {
      showUser(null);
      name.textContent = "Ei yhteyttä";
    } finally {
      button.disabled = false;
    }
  }
  /** @param {boolean} register */
  function setMode(register) {
    registering = register;
    error.textContent = "";
    password.value = "";
    password.autocomplete = register ? "new-password" : "current-password";
    password.minLength = register ? 15 : 1;
    const title = register ? "Luo tunnus" : "Kirjaudu";
    dialog.querySelector("h2")?.replaceChildren(title);
    submit.textContent = title.toUpperCase();
    toggle.textContent = register ? "Kirjaudu" : "Luo tunnus";
    for (const hint of form.querySelectorAll("div[id$='-hint']"))
      hint.toggleAttribute("hidden", !register);
  }
  button.addEventListener("click", async () => {
    status.textContent = "";
    if (!signedIn) {
      setMode(false);
      dialog.showModal();
      return;
    }
    button.disabled = true;
    try {
      showUser(await request("auth/logout", {}));
    } catch {
      status.textContent = "Uloskirjautuminen epäonnistui. Yritä uudelleen.";
    } finally {
      button.disabled = false;
    }
  });
  toggle.addEventListener("click", () => {
    setMode(!registering);
    username.focus();
  });
  cancel.addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", (event) => {
    if (submit.disabled) event.preventDefault();
  });
  dialog.addEventListener("close", () => form.reset());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = toggle.disabled = cancel.disabled = true;
    error.textContent = "";
    try {
      const user = await request(registering ? "auth/register" : "auth/login", {
        username: username.value,
        password: password.value,
      });
      showUser(user);
      dialog.close();
    } catch (e) {
      error.textContent = e instanceof AccountError ? e.message : unavailable;
      password.value = "";
      password.focus();
    } finally {
      submit.disabled = toggle.disabled = cancel.disabled = false;
    }
  });
  void refresh();
  return refresh;
}
