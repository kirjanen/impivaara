import { Dialog } from "./Dialog.jsx";

/** @param {{onClose:()=>void}} props */
export function Terms({ onClose }) {
  return (
    <Dialog id="terms" title="Käyttöehdot" onClose={onClose} back="Sulje">
      <p>Versio 1 · 20.12.2026</p>
      <p>
        Impivaara on maksuton suunnistuspeli. Voit harjoitella ilman tiliä. Kilpailuihin
        osallistuminen edellyttää henkilökohtaista tunnusta. Palvelua ei ole suunnattu
        lapsille.
      </p>
      <h3>Reilu kilpailu</h3>
      <p>
        Valitse asiallinen nimimerkki, joka ei loukkaa muita tai esiinny toisen nimissä.
        Älä huijaa, muokkaa tuloksia, kierrä kilpailurajoituksia tai häiritse palvelua.
        Nimimerkkisi, tulokset, väliajat ja saavutukset näkyvät muille kirjautuneille
        pelaajille. He voivat tarkastella kisareittiäsi oman suorituksensa tai
        keskeytyksensä jälkeen tai kilpailun sulkeuduttua.
      </p>
      <h3>Tunnuksesi</h3>
      <p>
        Säilytä salasana ja kertakäyttöinen palautuskoodi turvallisesti erillään. Älä
        luovuta niitä muille. Jos kadotat molemmat, pääsyä tilille ei välttämättä voi
        palauttaa. Voit lopettaa käytön ja poistaa tilisi kohdassa Omat tiedot ja
        tietosuoja.
      </p>
      <p>
        Ylläpito voi poistaa sääntöjen vastaisen tuloksen tai rajoittaa tilin käyttöä.
        Vakava tai toistuva rikkomus voi johtaa tilin poistamiseen. Voit pyytää ylläpitoa
        tarkistamaan päätöksen.
      </p>
      <h3>Palvelun muutokset</h3>
      <p>
        Peliä kehitetään harrastuksena. Käyttökatkot ja tietojen menetykset ovat
        mahdollisia. Palvelua voidaan muuttaa tai se voidaan lopettaa. Olennaisista
        muutoksista ilmoitetaan pelissä mahdollisuuksien mukaan etukäteen. Ehdot eivät
        rajoita lain turvaamia oikeuksiasi.
      </p>
      <p>
        Ylläpitäjä: {import.meta.env.VITE_PRIVACY_CONTROLLER} ·{" "}
        {import.meta.env.VITE_PRIVACY_CONTACT}
      </p>
    </Dialog>
  );
}
