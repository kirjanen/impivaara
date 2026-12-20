import { useState } from "react";
import { accountRequest, AccountError } from "./Account.js";
import { Dialog } from "./Dialog.jsx";

/** @param {{code:string,onClose:()=>void,signedOut?:boolean}} props */
export function SavedCode({ code, onClose, signedOut }) {
  return (
    <Dialog id="saved-code" title="Tallenna palautuskoodi" onClose={onClose} locked>
      {signedOut && (
        <p>
          Salasana on vaihdettu ja kaikki istunnot suljettu. Kirjaudu uudelleen uudella
          salasanalla.
        </p>
      )}
      <p>
        Kopioi koodi nyt turvalliseen paikkaan. Se näytetään vain kerran. Tällä koodilla
        ja nimimerkilläsi voi vaihtaa salasanasi.
      </p>
      <input
        aria-label="Uusi palautuskoodi"
        readOnly
        value={code}
        onFocus={(e) => e.currentTarget.select()}
      />
      <p>
        Koodi toimii kerran. Aiemmat koodit eivät enää toimi. Älä lähetä koodia edes
        ylläpidolle.
      </p>
      <button onClick={onClose}>Olen tallentanut koodin</button>
    </Dialog>
  );
}

/** @param {{mode:string,user?:string,onClose:()=>void,onSignedOut?:()=>void}} props */
export function Password({ mode, user, onClose, onSignedOut }) {
  const recover = mode === "recover";
  const rotate = mode === "recovery-code";
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** @param {React.FormEvent<HTMLFormElement>} e */
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!rotate && data.newPassword !== data.repeat)
      return setError("Salasanat eivät täsmää.");
    if (!rotate && data.newPassword === data.password)
      return setError("Valitse nykyisestä poikkeava salasana.");
    delete data.repeat;
    if (user) data.username = user;
    setBusy(true);
    setError("");
    try {
      const result = await accountRequest(
        recover ? "auth/recover" : "account/" + mode,
        data,
      );
      if (!result.recoveryCode) throw new Error();
      setCode(result.recoveryCode);
    } catch (err) {
      setError(
        err instanceof AccountError
          ? err.message
          : "Yhteys katkesi. Tarkista tilanne kirjautumalla uudelleen.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (code)
    return (
      <SavedCode
        code={code}
        signedOut={!rotate}
        onClose={() => {
          if (!rotate) onSignedOut?.();
          onClose();
        }}
      />
    );
  const title = rotate
    ? "Luo uusi palautuskoodi"
    : recover
      ? "Palauta pääsy tilille"
      : "Vaihda salasana";
  return (
    <Dialog id="password-tools" title={title} onClose={onClose} locked={busy}>
      <p>
        {rotate
          ? "Uusi koodi mitätöi aiemman. Tallenna se heti."
          : "Vaihto sulkee kaikki istunnot ja antaa uuden palautuskoodin."}
      </p>
      <form onSubmit={submit}>
        {recover ? (
          <>
            <label>
              Nimimerkki
              <input name="username" required autoComplete="username" maxLength={48} />
            </label>
            <label>
              Palautuskoodi
              <input
                name="recoveryCode"
                required
                autoComplete="off"
                spellCheck={false}
                type="password"
                maxLength={32}
              />
            </label>
          </>
        ) : (
          <label>
            Nykyinen salasana
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              maxLength={128}
            />
          </label>
        )}
        {!rotate && (
          <>
            <label>
              Uusi salasana (15–128 merkkiä)
              <input
                type="password"
                name="newPassword"
                autoComplete="new-password"
                minLength={15}
                maxLength={128}
                required
              />
            </label>
            <label>
              Toista uusi salasana
              <input
                type="password"
                name="repeat"
                autoComplete="new-password"
                minLength={15}
                maxLength={128}
                required
              />
            </label>
          </>
        )}
        <div role="alert">{error}</div>
        <button disabled={busy}>{title}</button>
      </form>
      <button disabled={busy} onClick={onClose}>
        Peruuta
      </button>
    </Dialog>
  );
}
