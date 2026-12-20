import { useState } from "react";
import { Dialog } from "./Dialog.jsx";
import { Password } from "./Password.jsx";
import { Terms } from "./Terms.jsx";
import { apiV1 } from "./api.js";

const controller = import.meta.env.VITE_PRIVACY_CONTROLLER;
const contact = import.meta.env.VITE_PRIVACY_CONTACT;

/** @param {{onClose:()=>void,user?:string|null,onDeleted?:()=>void,onSignedOut?:()=>void}} props */
export function Privacy({ onClose, user, onDeleted, onSignedOut }) {
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const deleting = action === "delete";
  /** @param {React.FormEvent<HTMLFormElement>} event */
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = new FormData(form).get("password");
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(apiV1 + "account/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Impivaara": "1" },
        body: JSON.stringify({ username: user, password }),
      });
      if (!response.ok) {
        setMessage(
          response.status === 429
            ? "Odota minuutti ennen uutta yritystä."
            : "Tarkista salasana ja kirjaudu tarvittaessa uudelleen.",
        );
        return;
      }
      if (deleting) {
        if ((await response.json()).user !== null) throw new Error();
        onDeleted?.();
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = "impivaara.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setAction("");
      setMessage("Lataus käynnistetty. Säilytä tiedosto turvallisesti.");
    } catch {
      setMessage("Yhteys katkesi. Päivitä sivu ja tarkista tilanne.");
    } finally {
      form.reset();
      setBusy(false);
    }
  }
  if (user && (action === "password" || action === "recovery-code"))
    return (
      <Password
        mode={action}
        user={user}
        onSignedOut={onSignedOut}
        onClose={() => setAction("")}
      />
    );
  if (action === "terms") return <Terms onClose={() => setAction("")} />;
  return (
    <Dialog id="privacy" title="Tietosuoja ja evästeet" onClose={onClose} locked={busy}>
      {user && (
        <section>
          <h3>Omat tiedot · {user}</h3>
          {!action ? (
            <>
              <button onClick={() => setAction("password")}>Vaihda salasana</button>
              <button onClick={() => setAction("recovery-code")}>
                Luo uusi palautuskoodi
              </button>
              <button
                onClick={() => {
                  setAction("export");
                  setMessage("");
                }}
              >
                Lataa omat tiedot
              </button>
              <button
                onClick={() => {
                  setAction("delete");
                  setMessage("");
                }}
              >
                Poista tunnus
              </button>
            </>
          ) : (
            <form onSubmit={submit}>
              <p>
                {deleting
                  ? "Poistat pysyvästi tunnuksesi, suorituksesi, tuloksesi ja reittisi. Kaikki istunnot päättyvät. Varmuuskopioissa tietoja voi säilyä pidempään."
                  : "JSON-tiedosto sisältää tunnuksesi tiedot, istuntojen päättymisajat ja tallessa olevat pelitietosi."}
              </p>
              <label>
                Nykyinen salasana
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  disabled={busy}
                />
              </label>
              <button type="submit" disabled={busy}>
                {deleting ? "Poista tunnus pysyvästi" : "Lataa JSON"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setAction("");
                  setMessage("");
                }}
              >
                Peruuta
              </button>
            </form>
          )}
          <div role="status">{message}</div>
        </section>
      )}
      <p>Seloste 2 · 20.12.2026</p>
      {!action && (
        <button className="privacy-link" onClick={() => setAction("terms")}>
          Käyttöehdot
        </button>
      )}
      <p>
        Voit harjoitella ilman tunnusta. Vapaa harjoitus ei tallennu pelaajatilille.
        Kirjautumalla voit osallistua kilpailuihin. Palvelua ei ole suunnattu lapsille.
      </p>
      <details open>
        <summary>Kirjautuminen ja evästeet</summary>
        <p>
          Kun luot tunnuksen tai kirjaudut, tallennamme selaimeen välttämättömän
          impivaara_session-evästeen enintään seitsemäksi päiväksi. Se pitää sinut
          kirjautuneena. Uloskirjautuminen poistaa evästeen. Jos estät sen, kirjautuminen
          ei toimi. Peli ei käytä mainos- tai analytiikkaevästeitä.
        </p>
      </details>
      <details>
        <summary>Mitä tallennamme ja miksi?</summary>
        <p>
          Tilin ja kilpailun tarjoamiseksi käsittelemme nimimerkkiä, käyttäjätunnistetta,
          tilin luontiaikaa, suolattua salasanatiivistettä sekä istunnon tunnisteen
          tiivistettä ja päättymisaikaa. Uusille tileille tallennetaan myös hyväksytty
          käyttöehtoversio ja hyväksymishetki. Salasanan palautusta varten säilytämme vain
          uusimman palautuskoodin tiivisteen. Perusteena on pyytämäsi pelipalvelun
          toteuttaminen (sopimus).
        </p>
        <p>
          Radasta tallentuvat pelitapa, ajankohta, tila, tulos, matka, nousu, väliajat,
          saavutukset ja pelimaailman reittipisteet. Peli ei tarvitse GPS-sijaintiasi.
          Muut kirjautuneet pelaajat näkevät nimimerkin, kilpailutuloksia, väliaikoja ja
          saavutuksia. Kisareitti näkyy heille oman suorituksen tai keskeytyksen jälkeen
          tai kilpailun sulkeuduttua.
        </p>
        <p>
          Palvelin käsittelee IP-osoitetta yhteyden muodostamiseen ja väärinkäytösten
          rajoittamiseen. Palvelun suojaaminen perustuu rekisterinpitäjän oikeutettuun
          etuun. Pelin normaaleista API-pyynnöistä ei kirjoiteta käyttölokia.
          Virhetilanteissa voi syntyä teknisiä lokitietoja.
        </p>
      </details>
      <details>
        <summary>Säilytys, suojaus ja palveluntarjoajat</summary>
        <p>
          Yhteys on salattu HTTPS:llä. Palvelin sijaitsee Hetznerin palvelussa Suomessa.
          Louhi hoitaa verkkotunnuksen nimipalvelua. Ylläpito käsittelee tietoja myös
          varmuuskopioissa. Jos otat yhteyttä sähköpostilla, viestisi käsitellään Googlen
          Gmailissa pyyntösi hoitamiseksi. Lähetä vain asian käsittelyyn tarvittavat
          tiedot.
        </p>
        <p>
          Tilin tiedot ja tuloshistoria säilyvät tilin poistoon asti. Päiväkisojen
          kilpailureitit poistetaan tulosten vahvistamisen jälkeen, kun rata poistuu
          kisakalenterista. Vanhentuneet istunnot siivotaan tunnin välein ja
          käynnistyksessä. Palautuskoodi korvataan käytön, salasanan vaihdon tai uuden
          koodin luonnin yhteydessä. Pelkkä käyttämättömyys ei poista tiliä.
        </p>
        <p>
          Poisto koskee aktiivista tietokantaa heti. Palvelimella säilytetään enintään 14
          päivittäistä tietokantakopiota. Hetznerin seitsemän levykuvaa vaihtuvat
          kierrossa. Erilliset palautuskopiot poistetaan käsin, kun niitä ei enää tarvita
          palautukseen. Varmuuskopioita käytetään vain palautukseen. Tukiviestejä
          säilytetään asian selvittämisen ajan ja virhelokeja vain vian tai
          tietoturvatapahtuman tutkimiseen tarvittavan ajan.
        </p>
      </details>
      <details>
        <summary>Oikeutesi</summary>
        <p>
          Kirjautuneena voit ladata tietosi ja poistaa tilisi päävalikon kohdassa Omat
          tiedot ja tietosuoja. Voit myös pyytää ylläpidolta tietojen tarkastamista,
          oikaisua, poistoa, siirtoa tai käsittelyn rajoittamista sekä vastustaa
          oikeutettuun etuun perustuvaa käsittelyä. Vastaamme yleensä kuukauden kuluessa.
          Älä lähetä salasanaasi tai palautuskoodiasi.
        </p>
        <p>
          Voit tehdä valituksen{" "}
          <a href="https://tietosuoja.fi/" target="_blank" rel="noreferrer">
            tietosuojavaltuutetulle
          </a>
          .
        </p>
      </details>
      <details>
        <summary>Rekisterinpitäjä ja yhteydenotot</summary>
        <p>
          {controller && contact
            ? controller + " · " + contact
            : "Luonnos – ylläpitäjän tiedot puuttuvat."}
        </p>
      </details>
      <button disabled={busy} onClick={onClose}>
        Sulje
      </button>
    </Dialog>
  );
}
