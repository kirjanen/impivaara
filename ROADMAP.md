# Impivaaran pitkän aikavälin tavoitteet

Tavoitteena on suunnistuskilpailu, jossa kaikki osallistujat kohtaavat saman maaston
ja radan. Jokaiselta käyttäjältä hyväksytään tulos vain radan ensimmäiseltä yritykseltä.
Suorituksen jälkeen suunnistaja voi verrata reitinvalintojaan ja väliaikojaan muiden
suorituksiin.

## Tavoitteet

- [ ] **Toistettava rata.** Luo rata satunnaisesti ja tallenna siemenluku, jolla
      sama rata voidaan luoda muille käyttäjille. Varmista, että maaston muodot,
      kasvillisuus, lähtö, rastit, rastijärjestys ja maali ovat samat kaikille.
- [ ] **Yksi virallinen yritys käyttäjää ja rataa kohti.** Kirjaa ensimmäinen yritys
      jo lähdössä. Jos käyttäjä keskeyttää ja aloittaa alusta, uusi yritys ei voi
      tuottaa virallista tulosta. Sääntö koskee samaa rataa myös eri laitteilla.
- [ ] **Rastiväliajat.** Tallenna jokaiselta rastilta ja maalista sekä edelliseltä
      rastilta kulunut aika että kokonaisaika lähdöstä. Ensimmäinen rastiväli alkaa
      lähtöpisteestä.
- [ ] **Kuljettu reitti.** Tallenna aikaleimalliset sijainnit lähdöstä maaliin.
      Yhdistä leimaukset reittiin, jotta yksittäisen rastivälin voi näyttää kartalla.
- [ ] **Palvelintallennus.** Säilytä yritys, tulos, väliajat ja reitti palvelimella.
      Liitä ne käyttäjään ja radan yksilöivään tunnisteeseen.
- [ ] **Suoritusten vertailu.** Näytä saman radan tulokset, aikaerot ja rastiväliajat.
      Piirrä valittujen suunnistajien reitit samalle kartalle, jotta reitinvalintoja
      voi vertailla myös rastiväli kerrallaan.

## Toteutusideoita myöhempää arviointia varten

- Käytä erillisiä siemenlukuja maastolle, kasvillisuudelle ja radalle. Tallenna myös
  generaattorin versio, asetukset ja rastikoordinaatit. Testaa, että rata voidaan
  toistaa eri laitteilla ja että vanha suoritus näkyy oikealla kartalla päivitysten jälkeen.
- Anna palvelimen vahvistaa lähtöaika ja tarkistaa rastijärjestys. Estä rinnakkaiset
  viralliset yritykset myös silloin, kun sama käyttäjä avaa radan kahdessa välilehdessä.
- Mahdollista suoritusten toisto yhteisellä aikajanalla. Laske rastiväleittäin kuljettu
  matka, linnuntie-etäisyys ja nousumetrit.

## Avoimet kysymykset

- Mikä tapahtuma kuluttaa ensimmäisen yrityksen, ja milloin rata näytetään käyttäjälle?
- Miten samaa suoritusta voi jatkaa yhteyskatkon tai selaimen sulkeutumisen jälkeen?
- Milloin samalla radalla voi harjoitella tai katsella muiden reittejä?
- Keille tallennetut reitit näkyvät ja kuinka pitkään niitä säilytetään?
