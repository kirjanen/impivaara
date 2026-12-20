# Impivaaran tuotantovalmius 20.12.2026

Paikallinen tarkistus perustuu masterin versioon `2d1effd` ja haaran
`codex/security-review` muutoksiin. Kohde on yhden palvelimen asennus, jossa
Caddy välittää pyynnöt paikalliselle Fastify-prosessille ja tiedot ovat SQLitessa.
Palvelimen todellisia asetuksia tai kuormankestoa ei tarkistettu tässä työssä.

## Korjaukset ja niiden vaikutus

- **Tietokanta.** Tuotanto tarvitsee absoluuttisen polun olemassa olevaan,
  alustettuun kantaan. Puuttuva tai tyhjä kanta keskeyttää käynnistyksen.
  Kehitysympäristö ja erillinen alustustoiminto toimivat kuten ennenkin.
  Julkaisuskripti tarkistaa, että palveluyksikön kanta vastaa varmistettavaa polkua.
- **Palautus.** Päivitetty työkalu poistaa palautettavasta kannasta istunnot ja
  kertakäyttöisten koodien tiivisteet. Palautuksen jälkeen pelaajat luovat uudet
  koodit. Vanhat salasanat ja jo poistetut tilit on edelleen täsmäytettävä
  erikseen ennen liikenteen avaamista. Katso [ylläpito-ohje](deploy/PRIVACY.md).
- **API.** Vastausten välimuisti on estetty. Virhevastaukset eivät sisällä
  sisäisiä poikkeusviestejä. Pyyntörungon oletusraja on 4 KiB, suorituksen
  lähetyksellä on erillinen 3 000 000 tavun raja. Vastaanoton aikaraja on
  30 sekuntia. Se ei rajoita palvelimen laskenta-aikaa.
- **Selainsuojaus.** [Caddyfile](deploy/Caddyfile) rajaa skriptit omaan
  alkuperään, estää kehystämisen ja rajoittaa selaimen laiteoikeuksia.
  Tyyleissä sallitaan edelleen sivun sisäiset määritykset. HSTS on voimassa
  vuoden vain pelin verkkotunnuksella. Muut mikrowatti.fi-palvelut säilyvät
  erillisinä. Katso [OWASP:n otsakeohje](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html).
- **Kehitys ja julkaisu.** Viten estolistalla ovat myös ylläpitohakemisto ja
  varmistuspaketit. Pidä salaiset tiedostot silti poissa public- ja build-kansioista.
  GitHub Pagesin checkout ei säilytä Git-tunnistetta seuraaville vaiheille.
  Pages julkaisee edelleen staattisen vierasversion. Hetzner päivitetään erikseen.

## Tarkistetut sovellustoiminnot

Salasanoille käytetään Argon2id-tiivistystä ja satunnaista suolaa. Istuntojen
ja palautuskoodien tunnisteista säilytetään tiivisteet. Salasanan vaihtaminen
ja palauttaminen sulkevat istunnot. Eväste on tuotannossa Secure, HttpOnly ja
SameSite=Strict, polku on `/impivaara/api`. Kirjautumiseen, palautukseen ja
tilitoimintoihin sovelletaan pyyntörajoja. Fastify luottaa tuotannossa suoraan
paikalliseen välityspalvelimeen. POST-pyynnöillä on oma otsaketarkistus.

Tilin vienti ja poisto vaativat nykyisen salasanan. Kilpailun tiedot sidotaan
kirjautuneeseen käyttäjään. Tarkistetuissa kyselyissä pelaajan tiedot annetaan
SQL-parametreina. Käyttöliittymä näyttää nimimerkit tekstinä. Suorituksista
tarkistetaan reittiä, rastijärjestystä ja väliaikoja. Aika on edelleen selaimen
ilmoittama ja yritysraja on tilikohtainen. Tämä on huomioitava kilpailun säännöissä.

## Ennen tuotantojulkaisua

1. Tee tuore tarkistettu varmistus. Harjoittele palautus erillisessä ympäristössä.
   Tarkista käyttöoikeudet ja tietojen säilytys [tietosuojaohjeen](deploy/PRIVACY.md) mukaan.
2. Luo uusi julkaisupaketti [julkaisuohjeella](deploy/DOMAIN.md). Varmista,
   että mukana ovat migraatio 007 ja päivitetty palautustyökalu. Tarkista
   palvelimella Node- ja riippuvuusversiot sekä palvelun käyttäjä ja tiedostopolut.
3. Tarkista Caddyn validointi ja asetusten erot ennen hyväksyntää. Varmista
   HTTPS, uudet vastausotsakkeet, evästeasetukset, vanhan API-polun 404 ja
   `https://impivaara.mikrowatti.fi/impivaara/api/v1/health` (skeema 7).
   Tarkista, että Fastify kuuntelee vain osoitteessa 127.0.0.1:3000.
4. Varmista palvelimella varmistusajastin, lokien säilytys, levytila ja
   valvonta. Älä tallenna lokeihin salasanoja, palautuskoodeja tai evästeitä.
5. Mittaa ennen laajempaa avaamista samanaikaisten maaliintulojen ja
   tietovientien kuormitus. Maaston laskenta, pakkaus ja SQLite-työ ovat
   osittain synkronisia. Kuormitustestaus on erillinen vaihe.

## Paikallinen todennus

Windows, Node.js 26.15.0. Palvelin- ja palautustestit käyttävät testikantoja.
Selaimen tuotantotesti lukee CSP:n Caddyfilestä ja käyttää Viten esikatselua.
Caddy ei ollut asennettuna paikallisesti. Palvelimen tarkistus kuuluu käyttöönottoon.

- `node --test server/tests/*.test.js deploy/backup.test.mjs` läpäisi 21 testiä.
- `npm run lint` ja `npm run typecheck` läpäistiin.
- `npm audit` ilmoitti 0 tunnettua haavoittuvuutta tarkistushetkellä.
- `bash -n` hyväksyi asennus- ja vientiskriptit.
- `npm test -- --workers=1` läpäisi kaikki 34 testiä. Kahden työntekijän
  rinnakkaisajossa lähtölaskennan havainto aikakatkaistiin kerran (33/34).
  Peli oli kuvakaappauksessa käynnissä. Testin aikarajaa ei muutettu.
