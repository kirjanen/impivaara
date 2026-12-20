# Impivaaran paikalliset SQLite-varmuuskopiot

## Palautuspaketti Windowsiin

Aja projektin juuressa PowerShellissä `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\Backup-Impivaara.ps1`.
Tarvitset Windowsin OpenSSH-asiakkaan, tar.exe:n ja palvelimen sudo-oikeuden.
Oletuskohde on `$HOME\Impivaara-backups`. Voit antaa esimerkiksi `-Destination D:\Varmuuskopiot`,
`-Server kirja@palvelin` ja `-Port 22`. Käytä salattua levyä. Paketti sisältää arkaluonteisia tietoja.
Vain kansiot ilman .partial-päätettä ovat tarkistettuja. Vanhoja kopioita ei poisteta.
Katso [palautusohje](RESTORE.md).

Ubuntu, Node 26 polussa /usr/local/bin/node, systemd ja flock. Asenna palvelimella projektin juuresta komennolla `sudo sh deploy/install.sh`. Asennus ottaa heti ensimmäisen kopion. Se ei käynnistä pelipalvelua uudelleen. Tarkista ajastus ja loki.

```sh
systemctl list-timers impivaara-backup.timer
sudo journalctl -u impivaara-backup.service -n 30 --no-pager
sudo ls -lh /var/backups/impivaara/
```

Ajastus on klo 04 Suomen aikaa. Sammutuksen vuoksi väliin jäänyt ajo tehdään käynnistyksen jälkeen. Päivästä säilytetään viimeisin onnistunut kopio, yhteensä 14 päivää joilta on kopio. Manuaalinen ajo korvaa saman päivän kopion. Palautusta edeltävät before-restore-kopiot säilyvät erikseen. Tarkista niiden tilankäyttö ajoittain. Kopiot sisältävät käyttäjä- ja istuntotiedot. Ne ovat vain rootin luettavissa samalla levyllä, eivät erikseen salattuja.

## Tarkistus ilman käyttökatkoa

Korvaa tiedostonimi listalta valitulla nimellä. Verify purkaa arkiston väliaikaiseen kansioon ja tarkistaa SQLite-kannan. Palautuslogiikan erillinen testi ajetaan projektin juuresta Node 26:lla.

```sh
sudo /usr/local/sbin/impivaara-db verify impivaara-2026-12-20.db.gz
node --test deploy/backup.test.mjs
```

## Palautus vain tarvittaessa

Estä julkinen pääsy peliin ennen palautusta. Varmista [poistojen täsmäytys](PRIVACY.md)
ennen liikenteen avaamista, myös palautettaessa vanha levykuva.
Palautustyökalu poistaa palautettavasta kannasta istunnot ja palautuskoodien
tiivisteet. Pelaajien on luotava uudet koodit kirjautumisen jälkeen.
Salasanat palautuvat kopion ajankohtaan. Varmista muuttuneet salasanat ennen
palvelun avaamista. Päivitä myös palvelimelle asennettu työkalu ohjeen mukaan.

Varaa huoltoikkuna ja tarkista vapaa levytila usealle kannan kopiolle. Älä päivitä palvelua samaan aikaan. Palautus korvaa kaikki valitun kopion jälkeiset muutokset ja kirjaa käyttäjät ulos. Se edellyttää toimivaa nykyistä kantaa turvakopiota varten. Jos nykyinen kanta puuttuu tai on vioittunut, tarvitaan erillinen käsin tehtävä palautus.

```sh
sudo /usr/local/sbin/impivaara-db restore impivaara-2026-12-20.db.gz
curl -fsS http://127.0.0.1:3000/api/v1/health
```

Palautus tarkistaa arkiston ennen pysäytystä, tallentaa nykyisen kannan before-restore-arkistoon ja vaihtaa tietokantatiedoston atomisesti. Jos käynnistys tai terveystarkistus epäonnistuu, ohjelma yrittää palauttaa edellisen kannan. Jos tiedostojen rinnalla on SQLite-lokitiedostoja, vaihto keskeytetään. Tarkista virhetilanteessa tuloste, palvelun tila ja lokit. Älä poista SQLite-lokitiedostoja tai .restore-hakemistoja käsin selvittämättä niiden sisältöä.

```sh
sudo systemctl status impivaara --no-pager
sudo journalctl -u impivaara -n 50 --no-pager
```

Ajastuksen pysäytys onnistuu komennolla `sudo systemctl disable --now impivaara-backup.timer`. Se ei poista kopioita. Päivitä asennetut skriptit ajamalla asennus uudelleen. Varmuuskopioiden siirto toiselle laitteelle on erillinen vaihe.
