# Impivaaran julkaisu mikrowatti.fi-palvelimelle

Caddy palvelee peliä vain osoitteessa https://impivaara.mikrowatti.fi.
Pääosoite ja www palauttavat 404. Vanha IP-sivusto poistuu. Palvelin kuuntelee
paikallisesti porttia 3000. Tuotantotilan eväste käyttää polkua /impivaara/api.
Pelaajien pitää ladata sivu uudelleen ja kirjautua uudestaan.

## Windows, projektin juuresta

Luo projektin juureen Gitin ulkopuolinen `.env.local` ja määritä
`VITE_PRIVACY_CONTROLLER` (rekisterinpitäjän nimi) ja `VITE_PRIVACY_CONTACT`
(yhteyssähköposti). Molemmat julkaistaan selaimelle. Tarkista [tietosuojaohje](PRIVACY.md).

```powershell
$env:VITE_API_ENABLED = 'true'
$env:VITE_API_BASE = '/impivaara/api'
npm.cmd run build
if ($LASTEXITCODE) { throw 'Build failed' }
tar.exe -czf "impivaara-domain.tar.gz" build src server/src server/migrations deploy/Caddyfile deploy/domain.sh deploy/backup.mjs
if ($LASTEXITCODE) { throw 'Archive failed' }
scp "impivaara-domain.tar.gz" kirja@62.238.115.192:
ssh kirja@62.238.115.192
```

## Ubuntu, olemassa oleva asennus

Tämä päivitys olettaa, että systemd-yksikössä on suoraan määritelty
`NODE_ENV=production` ja `IMPIVAARA_DB=/var/lib/impivaara/impivaara.db`.
Kannan pitää olla alustettu ennen palvelun käynnistystä. Uudelle palvelimelle
palautetaan ensin tietokanta [palautusohjeen](RESTORE.md) mukaan.
Päivitys asentaa myös palautustyökalun, joka mitätöi kopion istunnot ja
palautuskoodit palautuksen yhteydessä. Työkalun päivitys säilyy, vaikka
selainpeli ja taustapalvelu palautettaisiin aiempaan versioon.

Varaa lyhyt käyttökatko palvelun uudelleenkäynnistykselle. Tarkista ennen
hyväksyntää, ettei Caddyfilen vaihto poista muiden palveluiden asetuksia.
Päivitys korvaa tiedostoja hakemistoissa src ja server/src. Yhdistä paikalliset muutokset ensin.

```bash
stage=$(mktemp -d)
tar -xzf ~/impivaara-domain.tar.gz -C "$stage" && bash "$stage/deploy/domain.sh"
```

Skripti varmistaa ohjelmatiedostot ja tietokannan. Migraatio 008 arkistoi
generaattorin 1 radat tuloksineen ja luo aktiivisista erillisradoista uudet
versiot. Päiväradat luodaan uudelleen kalenteria avattaessa. Kesken olevat
vanhat suoritukset eivät jatku. Aiemmat tulokset eivät siirry uusille radoille.

Ennen migraation asennusta skripti yrittää palauttaa tiedostot virhetilanteessa.
Sen jälkeen palautus on manuaalinen. Tarkista loki ja skeeman versio ennen
palautusta. Älä käynnistä vanhaa koodia skeemalla 8. Palauta tarvittaessa
yhdessä vanhat ohjelmatiedostot, migraatiot ja päivitystä edeltävä tietokanta
[palautusohjeen](RESTORE.md) mukaan. Huomioi päivityksen jälkeiset kirjaukset.

Tarkista selaimessa kirjautuminen, koodin luonti ja rata.
Tarkista myös pääosoitteet (404) ja varmista, ettei IP enää avaa peliä.

```bash
curl -I https://mikrowatti.fi
curl -I https://www.mikrowatti.fi
curl -fsS https://impivaara.mikrowatti.fi/impivaara/api/v1/health
curl -I https://62.238.115.192
```

IP-osoitteen TLS-yhteys voi päättyä varmennevirheeseen. Jos joudut palaamaan
vaiheeseen 1, aseta save-muuttuja skriptin tulostamaan hakemistoon ja aja
seuraavat komennot. Julkaisun uudet staattiset tiedostot jäävät levylle.

```bash
save=/var/backups/impivaara-domain.XXXXXXXX
sudo cp -a "$save/Caddyfile" /etc/caddy/
sudo cp -a "$save/app.js" "$save/auth.js" /opt/impivaara/server/src/
if sudo test -f "$save/privacy.js"; then sudo cp -a "$save/privacy.js" /opt/impivaara/server/src/; fi
sudo cp -a "$save/impivaara/." /var/www/impivaara/
sudo systemctl restart impivaara
sudo systemctl reload caddy
```
