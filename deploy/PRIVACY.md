# Impivaaran tietosuoja ylläpitäjälle

## Ennen julkaisua

- Määritä paikalliseen `.env.local`-tiedostoon julkinen nimi ja toimiva sähköposti
  muuttujilla `VITE_PRIVACY_CONTROLLER` ja `VITE_PRIVACY_CONTACT`. Näitä tarvitaan
  myös uudella kehityskoneella. Älä laita salaisuuksia VITE-muuttujiin.
- Tarkista pelin seloste sekä ennen tunnuksen luomista että kirjautuneena.
  Ilmoita muutoksista nykyisille pelaajille. Kirjaa selosteen versio ja julkaisupäivä.
- Dokumentoi rekisterinpitäjä, käsittelytarkoitukset, tietoryhmät, vastaanottajat,
  säilytysajat, suojaukset, mahdolliset siirrot ja arvio käsittelyn riskeistä.
  Perusteeksi on oletettu pelipalvelun sopimus tilille ja kilpailulle sekä
  oikeutettu etu väärinkäytösten torjuntaan. Varmista sopimuksen syntyminen ja
  tietojen tarpeellisuus, myös tulosten ja reittien näyttämiselle. Kirjaa
  oikeutetun edun tasapainotesti. Tarkista perusteet uudelleen, jos kohderyhmä muuttuu.
- Selvitä Hetznerin, Louhen ja yhteydenottoihin käytetyn Gmailin roolit,
  käsittelysopimukset, alihankkijat, tukipääsy sekä mahdolliset ETA:n ulkopuoliset
  siirrot ja suojatoimet. Täydennä seloste toteutuvan käsittelyn mukaan.
- Määrittele ja perustele epäaktiivisten tilien, tukiviestien, lokien ja manuaalisten
  kopioiden säilytysajat. Tarkista toteutuneet poistot säännöllisesti. Sovellus ei
  poista epäaktiivisia tilejä eikä vanhoja erilliskopioita automaattisesti.
  Tarkista myös järjestelmälokit, levykopiot sekä aiemmin kerätyt IP-tiedot.
- Rajaa pääsy ylläpitäjille, käytä monivaiheista tunnistusta ja pidä järjestelmät
  ajan tasalla. Säilytä erilliset kopiot salatulla levyllä. Tietokannan pakkaus
  ei salaa sitä. Testaa palautus eristetyssä ympäristössä.

## Käyttöehdot 1 ja seloste 2 (20.12.2026)

Kirjaa toteutunut julkaisupäivä käyttöönoton yhteydessä. Ehdot koskevat uutta
rekisteröitymistä. Aiemmille tileille ei merkitä hyväksyntää takautuvasti.
Tiedota vanhoja pelaajia ja sovi tarvittaessa uusista ehdoista erikseen.
Ehtojen hyväksyntä ei ole yleinen suostumus henkilötietojen käsittelyyn.

Tarkista kuukausittain seuraavat asiat ja kirjaa päätökset ilman tarpeettomia
henkilötietoja. Tarkistuspisteet eivät käynnistä automaattista poistoa.

- Arvioi 24 kuukautta käyttämättöminä olleiden tilien ja tulosten säilytystarve.
  Pelkkä tilin luontiaika tai kilpailujen puute ei osoita viimeistä kirjautumista.
  Sovellus ei tallenna kattavaa kirjautumishistoriaa. Älä poista tilejä tällä perusteella.
- Tarkista yli 30 päivää vanhat Windows-kopiot, palautusta edeltävät turvakopiot
  sekä tekniset lokit. Poista tarpeettomat kopiot turvallisesti. Varmista ensin,
  että käytettävissä on riittävä tuore ja toimivaksi todettu palautuskopio.
- Poista päättyneiden tukiasioiden tarpeettomat viestit myös lähetetyistä ja
  roskakorista. Tarkista palveluntarjoajien todelliset säilytysajat.
- Palautuskoodi on salaisuus. Älä pyydä koodia tai salasanaa sähköpostissa.
  Käyttäjän tietovientiin ei sisälly tiivisteitä.

## Pelaajan pyyntö

Kirjaa pyyntö ja määräaika. Varmista henkilöllisyys suhteellisesti, ensisijaisesti
kirjautuneen tilin kautta. Älä pyydä salasanaa sähköpostissa. JSON-vienti sisältää
pelitietokannan pelaajatiedot. Tarkista erikseen mahdolliset viestit ja lokit sekä
muiden henkilöiden oikeudet. Toimita vastaus turvallisesti. Käsittele myös oikaisu,
rajoitus, vastustus ja siirto tapauskohtaisesti. Vastaa yleensä kuukauden kuluessa.
Jos jatkoaika on tarpeen, ilmoita siitä ja perusteesta ensimmäisen kuukauden aikana.
Kerro myös mahdollisen kieltäytymisen peruste ja muutoksenhakukeinot.

## Poistojen täsmäytys

Poisto kattaa aktiivisen SQLite-kannan. Vanhat kopiot eivät päivity jälkikäteen.
Pidä ne erillään normaalista käytöstä. Älä avaa vanhaa kopiota verkkoon sellaisenaan.

1. Säilytä uusin luotettava käyttäjätilanne erillään palautettavasta kopiosta.
   Vertaa ennen palautusta luotua turvakopiota ja palautettavaa kantaa eristetyssä
   ympäristössä. Vertaa tunnistetta, luontiaikaa ja tilikohtaista suolaa, sillä
   tunniste ja nimimerkki voivat tulla käyttöön uudelleen.
2. Tarkista puuttuvat tilit ja myöhemmät poistot. Älä yhdistä vanhan tilin tuloksia
   uuteen tiliin. Käytä vahvistettuihin poistoihin palvelimen
   `server/src/privacy.js`-moduulin `erasePlayer(db, id)`-toimintoa offline-kopiossa.
   Tyhjennä istunnot ja tarkista eheys sekä poistot ennen käyttöönottoa.
3. Varmuuskopiossa voi olla vanha salasana tai jo käytetty palautuskoodi.
   Tarkista muuttuneet tunnistetiedot ennen liikenteen avaamista. Uusi
   palautustyökalu tyhjentää palautuskoodit automaattisesti. Mitätöi myös käsin palautetun
   version 7 tai uudemman kannan koodit komennolla
   `UPDATE users SET recovery_hash=NULL;` eristetyssä kannassa.
   Ohjeista luomaan uudet koodit kirjautumisen jälkeen.
4. Jos uusinta tilannetta ei ole saatavilla, poistojen tunnistamista ei voi taata.
   Pidä palautus suljettuna, kunnes tilanne on selvitetty. Hävitä väliaikaiset kopiot.

## Tietoturvaloukkaus

Rajaa vahinko, dokumentoi tapahtuma, ajankohdat, vaikutukset ja toimet.
Arvioi riski henkilöille. Ilmoita valvontaviranomaiselle mahdollisuuksien mukaan
72 tunnissa tiedon saamisesta, ellei riski ole epätodennäköinen. Korkean riskin
tilanteessa ilmoita myös asianosaisille ilman aiheetonta viivytystä, ellei poikkeus sovellu.

## Viranomaisohjeet

- [EU:n yleinen tietosuoja-asetus](https://eur-lex.europa.eu/legal-content/FI/TXT/?uri=CELEX:32016R0679)
- [Traficomin evästeohje](https://www.traficom.fi/files/media/file/Ev%C3%A4steohjeistus_palveluntarjoajille.pdf)
- [Oikeus poistaa tiedot](https://www.tietosuoja.fi/organisaatiot/rekisteroidyn-oikeudet/oikeus-poistaa-tiedot/)
- [Tietoturvaloukkaukset](https://www.tietosuoja.fi/organisaatiot/tietoturvaloukkaukset/)
