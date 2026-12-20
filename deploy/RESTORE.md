# Impivaaran siirto uudelle Ubuntu-palvelimelle

Säilytä koko päivätty kansio salatulla levyllä. Arkisto sisältää käyttäjätiedot,
istunnot ja mahdolliset asetussalaisuudet salaamattomina. Vältä julkaisua tai
palvelimen päivitystä kopioinnin aikana. Tietokannan tilanne vastaa kopioinnin alkua.

Paketti sisältää palvelimella olevan sovelluksen riippuvuuksineen, julkaistun
selainpelin, erillisen SQLite-kopion, Caddyn asetukset ja Impivaaran systemd-yksiköt.
Git-historia, vanhat yövarmistukset, käyttöjärjestelmä, SSH-avaimet, palomuuri,
DNS ja Caddyn automaattiset varmenteet jäävät ulkopuolelle. Jos Caddyfile viittaa
omiin avaimiin /etc/caddy-hakemiston ulkopuolella, siirrä ne erikseen.

## Tarkista ja pura

Käytä uutta tyhjää palvelinta. Aja Windowsissa valmiin kopion kansiosta
`scp server.tar.gz server.sha256 kirja@UUSI_IP:~/` korvattuasi käyttäjän ja osoitteen.
Suorita sitten palvelimella seuraavat
komennot samassa Bash-istunnossa. Keskeytä virhetilanteessa.

```bash
cd ~
chmod 600 server.tar.gz
sha256sum -c server.sha256
work=$(mktemp -d)
tar -xzf server.tar.gz -C "$work" --no-same-owner
cd "$work"
cat recovery/versions.txt
cat etc/systemd/system/impivaara.service
cat etc/caddy/Caddyfile
```

Asenna vastaava Node.js ja npm, Caddy sekä sqlite3. Varmista että
`/usr/local/bin/node -v` vastaa versions.txt-tiedostoa. Tarkista palveluyksikön
käyttäjä, polut ja mahdolliset ympäristötiedostot. Alla oletetaan käyttäjä impivaara.

## Palauta uudelle koneelle

```bash
sudo systemctl stop caddy
sudo useradd --system --user-group --home-dir /var/lib/impivaara --shell /usr/sbin/nologin impivaara
sudo install -d -o impivaara -g impivaara -m 700 /var/lib/impivaara
gzip -dk recovery/impivaara.db.gz
sqlite3 recovery/impivaara.db 'DELETE FROM sessions;'
if sqlite3 recovery/impivaara.db "SELECT name FROM pragma_table_info('users')" | grep -qx recovery_hash; then
    sqlite3 recovery/impivaara.db 'UPDATE users SET recovery_hash=NULL;'
fi
sqlite3 -readonly recovery/impivaara.db 'PRAGMA integrity_check; PRAGMA foreign_key_check;'
```

Jatka vain jos tulos on yksi rivi `ok` ja kohteessa ei ole aikaisempaa kantaa.
Kun verkkotunnus säilyy, säilytä Caddyfilen nimet. Vaihda Louhessa pääosoitteen,
www:n ja Impivaaran A-tietueet uuteen IP-osoitteeseen. Jos käytät wildcardia,
tarkista ennen sen muuttamista myös muut aliverkkotunnukset. Tarkista AAAA-tietueet.
Vaiheen 2 paketissa julkinen polku on /impivaara/api ja sisäinen /api.
Palauta aina saman julkaisun selainpeli, palvelinkoodi ja Caddyfile yhdessä.

```bash
nano etc/caddy/Caddyfile
sudo install -o impivaara -g impivaara -m 600 recovery/impivaara.db /var/lib/impivaara/impivaara.db
sudo mkdir -p /var/www
sudo cp -a opt/impivaara /opt/
sudo cp -a var/www/impivaara /var/www/
sudo cp -a --no-preserve=ownership etc/. /etc/
sudo chown -R root:root /opt/impivaara /var/www/impivaara /etc/systemd/system/impivaara* /etc/caddy
sudo chown root:caddy /etc/caddy/Caddyfile
sudo chmod 640 /etc/caddy/Caddyfile
sudo systemctl daemon-reload
sudo caddy validate --config /etc/caddy/Caddyfile
# Ennen palvelun avaamista tarkista alla oleva poistojen täsmäytysohje.
sudo systemctl enable --now impivaara
curl -fsS http://127.0.0.1:3000/api/v1/health
```

Pidä Caddy pysäytettynä. Varmista ennen julkaisua, ettei palautus tuo takaisin
poistettuja tilejä. Katso [poistojen täsmäytys](PRIVACY.md). Jos et voi todentaa
tilannetta, älä avaa palautettua kantaa pelaajille.

Tarkista että sekä status että database ovat ok. Jos koneen arkkitehtuuri vaihtui,
asenna riippuvuudet uudelleen ennen käynnistystä komennolla
`npm ci --workspace impivaara-server --omit=dev` sovelluskansiossa kirjoitusoikeudet
omaavana tavallisena käyttäjänä. Tarkista tarvittaessa `sudo journalctl -u impivaara -n 50`.

```bash
sudo sh /opt/impivaara/deploy/install.sh
sudo systemctl enable --now caddy
systemctl list-timers impivaara-backup.timer
```

Salli palomuurissa SSH sekä verkkoliikenne portteihin 80 ja 443.
Testaa vaiheen 2 paketin julkinen API komennolla
`curl -fsS https://impivaara.mikrowatti.fi/impivaara/api/v1/health`.
Jos käytät Caddyn sisäistä varmentajaa, uuden koneen juurivarmenteeseen täytyy luottaa erikseen.
Kokeile selaimella kirjautumista, ratoja ja tuloksia ennen liikenteen siirtoa.
Poista lopuksi palvelimelta siirtopaketti ja väliaikainen purkuhakemisto.
