import { useRef, useState } from "react";
import { Password, SavedCode } from "./Password.jsx";
import { Terms } from "./Terms.jsx";
import { accountRequest, AccountError } from "./Account.js";
import { Dialog } from "./Dialog.jsx";
import { Privacy } from "./Privacy.jsx";
/** @param {{onClose:()=>void,onUser:(name:string|null)=>void}} props */
export function Login({ onClose, onUser }) {
  const username = useRef(/** @type {HTMLInputElement|null} */ (null));
  const password = useRef(/** @type {HTMLInputElement|null} */ (null));
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [terms, setTerms] = useState(false);
  const [recover, setRecover] = useState(false);
  const [code, setCode] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [error, setError] = useState("");
  const title = register ? "Luo tunnus" : "Kirjaudu";
  /** @param {React.FormEvent<HTMLFormElement>} event */
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;

    const data = new FormData(form);
    setPending(true);
    setError("");
    try {
      const result = await accountRequest(
        register ? "auth/register" : "auth/login",
        Object.fromEntries(data),
      );
      onUser(result.user.username);
      if (result.recoveryCode) setCode(result.recoveryCode);
      else onClose();
    } catch (e) {
      setError(
        e instanceof AccountError
          ? e.message
          : "Yhteys palvelimeen epäonnistui. Yritä uudelleen.",
      );
      if (password.current) {
        password.current.value = "";
        password.current.focus();
      }
    } finally {
      setPending(false);
    }
  }
  if (code) return <SavedCode code={code} onClose={onClose} />;
  if (recover) return <Password mode="recover" onClose={() => setRecover(false)} />;
  return (
    <Dialog id="auth" title={title} onClose={onClose} locked={pending}>
      <form id="auth-form" onSubmit={submit}>
        <label htmlFor="username">Nimimerkki</label>
        <input
          id="username"
          ref={username}
          name="username"
          autoComplete="username"
          required
          maxLength={48}
          aria-describedby="name-hint"
        />
        <div id="name-hint" hidden={!register}>
          3–24 merkkiä. Käytä kirjaimia, numeroita, yhdysmerkkiä tai alaviivaa. Valitse
          nimimerkki, josta sinua ei tunnista. Muut pelaajat näkevät kisatuloksesi ja
          pelireittisi.
        </div>
        <label htmlFor="password">Salasana</label>
        <input
          key={String(register)}
          id="password"
          ref={password}
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={register ? 15 : 1}
          maxLength={128}
          required
          aria-describedby="password-hint"
        />
        <div id="password-hint" hidden={!register}>
          15–128 merkkiä. Voit käyttää pitkää salalausetta.
        </div>
        <button
          type="button"
          className="privacy-link"
          disabled={pending}
          onClick={() => setPrivacy(true)}
        >
          Tietosuoja ja evästeet
        </button>
        <button
          type="button"
          className="privacy-link"
          disabled={pending}
          onClick={() => setTerms(true)}
        >
          Käyttöehdot
        </button>
        {register ? (
          <label className="terms-check">
            <input type="checkbox" name="termsVersion" value="1" required /> Hyväksyn
            käyttöehdot
          </label>
        ) : (
          <button
            type="button"
            className="privacy-link"
            disabled={pending}
            onClick={() => setRecover(true)}
          >
            Unohditko salasanan?
          </button>
        )}
        <div id="auth-error" role="alert">
          {error}
        </div>
        <button type="submit" id="auth-submit" disabled={pending}>
          {title.toUpperCase()}
        </button>
      </form>
      <div className="auth-links">
        <button
          id="auth-switch"
          disabled={pending}
          onClick={() => {
            setRegister(!register);
            setError("");
            username.current?.focus();
          }}
        >
          {register ? "Kirjaudu" : "Luo tunnus"}
        </button>
        <button id="auth-cancel" disabled={pending} onClick={onClose}>
          Peruuta
        </button>
      </div>
      {terms && <Terms onClose={() => setTerms(false)} />}
      {privacy && <Privacy onClose={() => setPrivacy(false)} />}
    </Dialog>
  );
}
