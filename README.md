# Kartografi

*Kartografi* on selainpohjainen työkalu RLML-karttojen muokkaamiseen ja tulostettavien
mustavalkoisten vektorikarttojen (SVG) tekemiseen. Tyyli on vanhan
kaiverretun merikartan kaltainen: rosoinen rantaviiva, vaakaviivoitettu meri
(matalikko tummin), vuoret, kukkulat, havu- ja lehtimetsä, pensaikko, palmut,
joet, aarre ja kraken. Samalla työkalulla piirretään myös luolien ja laivojen
pohjapiirrokset (ks. *Tyylit*).

Pelin kevyempi visualisointi tehdään erikseen; tämä työkalu on paperille.

## Asennus puhelimeen tai koneelle

Työkalu on asennettava verkkosovellus (PWA). Kun se on julkaistu
https-osoitteessa (julkaistu versio: https://saamac1.github.io/kartografi/), avaa sivu ja

- **iPhone/iPad:** Safari → Jaa → *Lisää Koti-valikkoon*
- **Android:** Chrome → valikko → *Asenna sovellus*
- **Mac/PC:** Chromen osoiterivin asennuskuvake

Asennettu sovellus aukeaa omaan ikkunaansa ja toimii ilman verkkoa.
Päivitys tulee käyttöön seuraavalla avauksella. Ennen julkaisua aja
`node tools/build-sw.js`, joka päivittää välimuistin tiedostolistan ja
version (testi tarkistaa, ettei se ole unohtunut).

GitHub Pages: repon *Settings → Pages → Deploy from a branch*, haara
`main`, kansio `/ (root)`.

## Käyttö

Avaa `index.html` selaimessa. Rakennusvaihetta tai palvelinta ei tarvita, ja
tiedostot ovat tavallisia skriptejä, joten `file://` toimii.

Yläpalkin välilehdet ovat järjestyksessä **Tiedosto** (kartasto: avaus,
tallennus, esimerkit, karttakortit, uusi kartta ja valitun kartan tiedot),
**Kartan luku** (editori lukutilassa), **Kartan muokkaus** (selite ja
sivellin), **Alueet** (nimetyt alueet), **Lähdekoodi** (kartaston
RLML-tiedostot tekstinä), **Nimet**, **Tulostus** ja **Ohje**. Sovellus avautuu ensimmäisellä kerralla Tiedosto-välilehdelle ja
sen jälkeen viimeksi käytetylle välilehdelle.

Kartan luku-, Kartan muokkaus- ja Alueet-välilehdillä editorin alalaidassa
ovat vasemmalla valinnat *Näytä alueet* (nimettyjen alueiden rajat) ja *Esikatselu*: kun se ei ole valittuna, esikatselu piilotetaan ja
kartta saa koko tilan. Valinnat pysyvät paikallaan, kun esikatselu kytketään. Valittu alue näkyy esikatselussa punaisena. Valinta muistetaan kullekin näistä välilehdistä
erikseen. Nimet- ja Tulostus-välilehdillä esikatselu näkyy aina asetusten
vieressä; Tiedosto- ja Lähdekoodi-välilehdillä esikatselua ei ole. Kumoa ja Tee uudelleen
ovat yläpalkissa aina näkyvissä.

- **Selite (Kartan muokkaus -välilehti):** valitse piirrettävä pala. Valittu
  pala ja siveltimen koko näkyvät selitepalkin yläreunassa. Sivellinkoko 1–5 ruutua.
  *⧉ Kelluva* irrottaa sivupaneelin (Kartan muokkaus- ja Alueet-välilehdillä) siirrettäväksi ikkunaksi editorin päälle
  (vedä otsikosta, kulmasta muutat kokoa). Merikartalla *Lisää selitteeseen*
  näyttää oletuspalat, joita kartan legendassa ei vielä ole.
- **Uusi pala** (Kartan muokkaus -välilehti, selitteen alla): tile (esimerkiksi `MARSH` tai
  `FLOOR with KEY`), merkki ja piirtotapa: merikartalla laji, luolassa ja laivassa laji,
  kuvio ja symboli. Pala tulee legendiin, ja jos piirtotapa eroaa siitä, minkä Kartografi
  valitsisi muuten, paperityyliin tulee rivi (`- PEAT marsh`). *Valittu pala* avaa
  siveltimen palan muokattavaksi; merkin vaihto vaihtaa sen myös piirroksessa.
- **Piirtotapa datasta:** palan laji haetaan paperityylin riveistä: ensin kartaston tai
  pelin tyyli, sitten Kartografin sisäänrakennettu tyyli (`src/style-default.js`), ja vasta
  lopuksi nimen osista. Nimiavaruus ohitetaan (`STD.FOREST.conifer` on havumetsä).
- **Biomien lajit:** suo (`MARSH`), kaislikko (`REEDS`), lumi (`SNOW`), jää (`ICE`),
  tunturi (`FELL`), kivikko (`STONES`), laava (`LAVA`) ja tuhka (`ASH`, `BASALT`,
  `OBSIDIAN`) piirtyvät merikartalle ja selitteeseen.
- **Uudet merikartan palat:** rantakallio `C` (`CLIFF`), hiekkaranta `s`
  (`SAND`), rakennukset `h` (`GRASS with HOUSE`), linnan rauniot `R`
  (`GRASS with CASTLE_RUINS`) sekä koristeet luurankoluola `S`
  (`ROCK with SKULL_CAVE`) ja tulivuori `V` (`VOLCANO`). Koristeesta piirretään
  yksi kuva yhtenäistä aluetta kohden, ja kuva kasvaa alueen mukana. Vuoriston
  sisäosan huiput piirretään korkeampina kuin reunojen.
- **Esikatselu seuraa kursoria:** kun kartta on zoomattu niin, ettei se mahdu
  kerralla näkyviin, esikatselu vierittää editorin kursorin kohdan näkyviin
  (punainen ruutu). Esikatselua voi myös siirrellä vetämällä.
- **Kartan luku / Kartan muokkaus (välilehdet):** kartta pysyy ruudulla
  samassa kohdassa, kun välilehteä vaihdetaan. Lukutilassa
  karttaa vieritetään vetämällä ja napsautus näyttää ruudun tiedot
  (maasto ja aluepolku); mitään ei voi muuttaa vahingossa. Muokkaustilassa:
  - hiiren vasen nappi piirtää, oikea poimii palan kartalta, Vaihto + napsautus täyttää yhtenäisen alueen
  - näppäimistö toimii kuten vimin korvaustila: nuolet liikuttavat kursoria
    (Vaihto = 5 askelta), kirjoitettu merkki korvaa ruudun ja kursori siirtyy
    oikealle, Enter siirtää seuraavalle riville kirjoituksen aloitussarakkeeseen,
    Askelpalautin siirtää vasemmalle, Home/End/PageUp/PageDown, Ctrl+Z / Ctrl+Y
  - palan valinta selitteestä vaihtaa muokkaustilaan ja maaston piirtoon
- **Esikatselu (oikealla):** päivittyy muokatessa; piilossa olevaa
  esikatselua ei piirretä. Zoom-painikkeet (−, Sovita, +), *Lehtijako* ja
  *Irrota ikkunaksi* ovat esikatselun alalaidassa. *Irrota ikkunaksi* avaa sen
  omaan ikkunaansa (esim. toiselle näytölle); ikkunan sulkeminen palauttaa sen.
  *Lehtijako* näyttää A4-lehtien rajat.
- **Tiedosto-välilehti:** pienoiskartta näyttää nykyisen kartan (napsautus
  avaa muokkauksen). Kartan korvaavat toiminnot (generointi, tyhjä kartta,
  koon tai tyylin muutos, esimerkin tai tiedostojen avaus, lähdekoodin luku)
  voi perua yläpalkin *Palauta edellinen* -painikkeella (10 viimeisintä).
  Lähdekoodin lukemattomat muutokset säilyvät, kunnes ne luetaan tai perutaan.
- **Generoi (Tiedosto-välilehti):** uusi saaristo annetulla siemenellä ja koolla. Sama siemen ja koko
  tuottavat aina saman kartan. Rannoille tulee yhtenäisinä pätkinä
  rantakallioita (etenkin ylänköjen ja vuorten vierellä) ja hiekkarantoja
  (matalilla rannoilla). Suurimmille saarille tulee kylä (2–5 taloa) rannan
  tuntumaan, mieluiten joen varteen, ja kukkuloille linnan rauniot.
- **Nimetyt alueet (Alueet-välilehti):** maastoa ei piirretä tällä
  välilehdellä: kartta vierii vetämällä ja napsautus valitsee kohdan alueen.
  *Lisää* luo alueen nimestä. Valitse alue
  listasta ja
  - *Rajaa*: raahaa suorakulmio alueelle, kulmakahvasta muutat kokoa, oikea
    napsautus poistaa suorakulmion
  - *Siirrä*: tartu alueeseen kartalla ja raahaa (tai nuolinäppäimet). Alue
    siirtyy sisältöineen ja sisempine alueineen; tyhjäksi jäävä osa täytetään
    vedellä (legendan ensimmäinen WATER-pala).
  - *Valmis* tai Esc palaa maaston piirtoon ja poistaa valinnan.
  Lista näyttää hierarkian, ja alla näkyvät tarkistusten huomautukset.
- **Nimet-välilehti:** kartan otsikko ja alueet listana hierarkian mukaan.
  Alueen napsautus näyttää sen esikatselussa punaisena ja avaa sen nimen
  piirron asetukset: koko, väli, paikka (automaattinen, maalla, vedessä,
  keskellä tai ruudussa x,y), piilotus ja pisteviivareuna. Tyhjä kenttä
  käyttää tason oletusta, ja tasojen oletukset ovat omana listanaan.
  *Tekstinä* näyttää samat asetukset `areas.labels paper`- ja kielitiedoston riveinä.
- **Lähdekoodi (Tiedosto-välilehti):** kartta, paperityyli ja kielitiedosto tekstinä; muokkaa ja lue takaisin.
- Kartta tallentuu selaimen muistiin automaattisesti; *Tallenna RLML* lataa
  sen tiedostona.

### Puhelimessa

Kapealla näytöllä välilehtiä on yksi lisää: kartta ja esikatselu ovat eri
välilehdillä (*Kartan muokkaus* ja *Esikatselu*; *Kartan luku* näyttää pelkän
kartan). Kartan muokkaus- ja Alueet-välilehdillä paneeli
on editorin yläpuolella, ja välilehtirivi vierii sivusuunnassa. Selitepalkki
on yksi rivi, joka näyttää valitun palan; sen napautus avaa kartan päälle
saman värillisen tiililistan kuin työpöydän selitepalkissa (lopussa legendasta
puuttuvat oletuspalat). Palan valinta tai napautus muualle sulkee listan.
Puhelin aloittaa lukutilassa, jossa yksi sormi vierittää. Muokkaustilassa yksi
sormi piirtää ja kaksi sormea vierittää. Kumoa ja Tee uudelleen ovat
yläpalkissa. Esikatselua ei voi irrottaa omaksi
ikkunakseen.

## Karttalehdet (atlas)

Ison kartan voi tallentaa karttalehtinä (RLML, dataformaatit 8.12):

```
atlas MAAILMA sheet 64x48 grid 10x14 fill WATER

legend:
- ~ WATER
- . GRASS

areas:
- 120,40 size 90x60 as NORSUSAARI

## B10

map MAAILMA.B10

```
(64 × 48 ruudun piirros)
```

areas:
- 3,4 size 6x5 as LAHDE
```

- `sheet` on lehden koko ja `grid` lehtien määrä (sarakkeet × rivit).
  Lehti on tavallinen kartta `MAAILMA.<sarake><rivi>`: kirjain on sarake,
  numero rivi (`A01` vasen yläkulma, Z:n jälkeen `AA`). Puuttuva lehti on
  `fill`-tileä.
- Atlaksen `legend:`, `vars:` ja `areas:` koskevat kaikkia lehtiä; atlaksen
  alueet ovat atlaksen koordinaateissa. Lehden omat alueet ja `at:`-rivit ovat
  lehden koordinaateissa.
- Työkalu kokoaa lehdet yhdeksi kartaksi. Lehtikohtainen alue näkyy nimellä
  `B10.LAHDE`, ja sen nimi on kielitiedostossa `MAAILMA.B10.LAHDE.NAME`.
  Jos samalla merkillä on eri lehdissä eri merkitys, merkki vaihdetaan ja
  siitä varoitetaan.
- Tallennus jakaa kartan lehdiksi. Kokonaan täyttöä olevat lehdet jätetään
  pois. Valittavissa on yksi tiedosto tai lehti per tiedosto
  (`maailma.rlml.md` atlaksen ja legendan kanssa sekä `maailma-A01.rlml.md`
  …). Lähdekoodi-välilehdellä lehtitiedostot ovat yhden välilehden alla.
- Tiedosto → *Karttalehdet*: *Jaa karttalehdiksi*, *Muuta lehtijakoa*
  (lehtikohtaiset alueet nimetään uudelleen `B10_LAHDE`, koska tunnukset
  vaihtuvat), tallennustapa ja *Pura lehtijako*. *Muuta kokoa* pyöristää
  atlaksen kokonaisiin lehtiin.
- Pelissä lehdeltä toiselle kuljetaan reunan yli (moottori, luku 6.10).

## Isot kartat

Editori piirtää vain näkyvän osan kartasta, joten satojen ruutujen kartat
(esim. 640 × 640) toimivat lukemisessa ja muokkauksessa. Yli 160 × 160
ruudun kartasta esikatselu näyttää 120 × 90 ruudun otteen kursorin ympäriltä
ja siirtyy kursorin mukana; koko kartan SVG olisi satoja megatavuja.
Tulostus ja vienti piirtävät koko kartan erikseen, mikä voi kestää ja vaatia
paljon muistia. Koko kuva yhdelle arkille -tilassa tulostus varoittaa, jos
ruutu jää alle 2 mm:n; isolle kartalle sopivat A4-lehdet.

## Tulostus

- **Koko kuva yhdelle arkille:** valitse paperi (A4–A0) ja suunta; kartta
  skaalataan marginaalien sisään.
- **A4-lehdet liimausreunoin:** valitse ruudun koko millimetreinä ja
  liimausreunan leveys. Jokaisella lehdellä on oikeassa ja alareunassa
  liimausalue (katkoviiva, "LIIMA"), vasemmassa ja yläreunassa leikkausmerkit
  ("LEIKKAA"), kohdistusristit samoissa karttakohdissa molemmilla lehdillä,
  lehden tunnus (A1, B1 …) sekä pieni lehtikaavio.
  Leikkaa lehti LEIKKAA-reunasta ja liimaa se edellisen lehden liima-alueen
  päälle niin, että ristit osuvat päällekkäin.
- Viivavahvuudet annetaan millimetreinä (oletus: piirto 0,3, ranta 0,6, ohut
  0,15, meri 0,18 mm), joten ne pysyvät samoina kartan koosta riippumatta.
- *Tulosta…* avaa selaimen tulostusikkunan oikealla sivukoolla. *Lataa
  tulostussivu (HTML)* tekee tiedoston, jonka voi avata ja tulostaa myöhemmin.
  Tulosta 100 %:n koossa (ei "sovita sivulle").
- *Lataa SVG* tallentaa vektorikuvan ja *Lataa PNG* saman kuvan rasterina
  (96, 150 tai 300 dpi, valkoinen pohja). Hyvin suuri kuva pienennetään
  16 megapikseliin, koska puhelinselaimet eivät piirrä isompaa.
- claude.ai-artefaktissa tiedostot tallennetaan claude.ai:n
  tallennusvahvistuksen kautta; *Tulosta…* ja *Irrota ikkunaksi* eivät ole
  siellä käytettävissä (lataa tulostussivu ja tulosta se selaimesta).

## RLML

Työkalu lukee ja kirjoittaa RLML-dataformaattia (`~/rlml/dataformaatit`).
Kartta on kolmessa tiedostossa, koska RLML pitää merkityksen, tekstit ja
ulkoasun erillään:

| tiedosto | sisältö | luku |
|----------|---------|------|
| `NIMI.rlml.md` | kartat: `map`, piirros, `legend:`, alueet `areas:` | 8, 8.11 |
| `NIMI.paper.rlml.md` | paperikartan tyyli: `maps.theme paper`, `tiles.glyphs paper`, `areas.labels paper` | 9.6 |
| `NIMI.fi.rlml.md` | kielitiedosto: kartan ja alueiden näkyvät nimet | 10 |

*Avaa…* hyväksyy yhden tai useamman tiedoston kerralla ja tunnistaa lajin
sisällöstä; karttatiedosto on pakollinen. *Tallenna RLML* tallentaa kaikki
kolme. Tiedosto-välilehden lähdekoodissa voi muokata kutakin tiedostoa erikseen.

````
# KAPTEENI AALTOLAN KARTTA

map MERIKARTTA size 64x44

```
~~~~..^^TT...
```

legend:
- ~ WATER
- . GRASS
- T FOREST.conifer
- K WATER with KRAKEN

areas:
- 8,6 size 26x17 as NORSUSAARI
- 30,3 size 7x6 as NORSUSAARI
- 14,9 size 7x5 as VAARAVUORI
````

```
maps.theme paper
- default sea

tiles.glyphs paper
- KRAKEN decor

areas.labels paper
- level 0 size 11 spacing wide
- SYNKKA_SYVA size 9 place water
- VAARAVUORI outline dotted
```

```
language fi
MERIKARTTA.NAME Kapteeni Aaltolan kartta
MERIKARTTA.NORSUSAARI.NAME Norsusaari
MERIKARTTA.VAARAVUORI.NAME Vaaravuori
```

Vanhat kokeilumuodot (kartan sisäiset `style paper`, `labels paper`,
`tiles paper`, `text fi`, legendin `decor` ja `labels:`) luetaan edelleen
ja tallennetaan uusiin muotoihin.

### Alueet (`areas:`)

- `- x,y size LxK as NIMI`: suorakulmio ruutuina (0,0 vasen yläkulma).
  Saman nimen rivit muodostavat yhdisteen.
- Ruutu kuuluu kaikkiin alueisiin, joihin se osuu. Alue A on alueen B
  vanhempi, jos kaikki B:n ruudut ovat A:ssa ja A on suurempi (pienin
  tällainen). Taso = vanhempien määrä.
- Ruudun tarkin alue on pienin sen sisältävä; tasatilanteessa myöhemmin
  määritelty. Editorin tilarivi näyttää polun, esim. *Norsusaari › Vaaravuori*.
- Osittaisesta päällekkäisyydestä varoitetaan; vanhempaa ei silloin synny.
- Editori yhdistää saman alueen rajaukset: toisen sisään jäävä suorakulmio
  poistetaan, ja kaksi suorakulmiota, joiden yhdiste on suorakulmio,
  yhdistetään yhdeksi.

### Kartan piirtotapa (`maps.theme paper`)

| tapa   | piirto |
|--------|--------|
| `sea`  | merikartta (oletus) |
| `cave` | luola: luonnonseinät rosoisina, rakennetut (`WALL.ornament`, ovet) suorina, kallio viivoitettu seinän vierestä |
| `ship` | laiva: runko umpiviivoitettuna, kansilankut, ympärillä vaakaviivoitettu meri |

Kartan laji valitaan, kun kartta luodaan (Tiedosto → *Uusi kartta*), ja se
kirjoitetaan tälle riville. Jos rivi puuttuu, laji päätellään paloista:
seinät ja lattiat tekevät luolan, runko ja kansi laivan. Lajia voi vaihtaa
muokkaamalla riviä Lähdekoodi-välilehdellä.

### Palojen piirto (`tiles.glyphs paper`)

Palan piirto päätellään legendan nimestä (`WALL.moss`, `FLOOR with CHEST`,
`STAIR.down as TO_DEEP`, `HULL.port`…). Rivi `- TILE [LAJI] [määreet] [decor]`
ohittaa päättelyn:

```
tiles.glyphs paper
- WALL.crystal solid straight pattern runes
- FLOOR.bridge floor pattern planks
- MARSH shrubs
- KRAKEN decor
```

Lajit: merikartalla `water`, `grass`, `shrubs`, `conifer`, `deciduous`,
`palm`, `mountain`, `hill`, `river`, `treasure`, `kraken`, `cliff`, `beach`,
`building`, `ruins`, `skullcave`, `volcano`; luolassa ja
laivassa `solid`, `floor`, `void`, `door`, `stairs`, `exit`. Määreet `rough`,
`straight`, `thin`, `pattern planks|boards|gangplank|moss|runes`,
`symbol NIMI`, `locked`, `up`, `down`. `decor` jättää palan pois
selitteestä (Tulostus-välilehden *Selitteessä*-valinnat asettavat sen).
Sama koskee luola- ja laivakarttojen `at:`-rivein sijoitettuja kohteita:
`- CREW decor` jättää kaikki `with CREW.…` -kohteet (miehistön) pois
selitteestä.
Tunnistamaton pala piirretään lattiana, jonka keskellä on sen merkki.
Poistumat (`as TO_DEEP`) saavat nimen kielitiedoston avaimesta
`KARTTA.TO_DEEP.NAME` tai tunnisteesta.

### Alueiden nimet (`areas.labels paper`)

`- level N` tai `- ALUE [in KARTTA]` ja valinnaisesti `size N` (16 = ruudun
korkeus), `spacing wide|normal`, `place land|water|center`, `at x,y`, `hide`,
`outline dotted`. Oletus < tasosääntö < nimisääntö. `land` sijoittaa nimen
alueen maaruutujen painopisteeseen, `water` syvimpään kohtaan; piirtäjä
siirtää nimeä, jos se osuisi toiseen nimeen, selitteeseen tai vuoriin.
Ilman `in`-määrettä sääntö koskee tiedoston kaikkia karttoja.

### Nimet (kielitiedosto)

`KARTTA.NAME` on kartan otsikko ja `KARTTA.ALUE.NAME` alueen nimi. Ilman
nimeä näytetään tunniste muokattuna (`SYNKKA_SYVA` → *Synkka syva*).
Nimet-välilehdellä niitä muokataan kartta kerrallaan.

## Esimerkit

*Esimerkit*-valikosta avautuvat Kapteeni Aaltolan seikkailun kartat
(Meriskorpionin kansi ja ruuma, luola ja sen alin kerros) sekä merikartta.
Kumpikin on kolmena tiedostona kansiossa `examples/`; valikon sisältö kootaan niistä komennolla
`node tools/build-examples.js`.

## Kartasto: monta karttaa ja tiedostoa

Kartasto on joukko karttoja sekä niiden yhteinen paperityyli ja nimet.
Se voi koostua useasta karttatiedostosta ja kielitiedostosta.

- **Tiedosto**-välilehti: kartaston nimi, avaus, esimerkit ja tallennus;
  karttakortit (napsautus valitsee, kaksoisnapsautus avaa muokkauksen);
  *Uusi kartta* lajin mukaan (merikartta, luola, laiva), koon ja sisällön
  (generoitu tai tyhjä) kanssa: *Lisää kartastoon*, *Korvaa valittu* tai
  *Aloita uusi kartasto*; valitun kartan tunnus, otsikko, koko ja poisto.
  Kartan laji kirjoitetaan paperityylin `maps.theme paper` -riville, joten
  piirtotapaa ei valita erikseen. Ilman riviä laji päätellään paloista
  (seinät ja lattiat → luola, runko ja kansi → laiva).
- **Lähdekoodi**-välilehti: kartaston tiedostot omilla välilehdillään,
  vasemmalla karttakortit (napsautus näyttää kartan `map`-rivin). *+ Uusi
  tiedosto* lisää kartta- tai kielitiedoston (tai paperityylin, jos sitä ei
  vielä ole). Muokkaukset odottavat (•), kunnes *Hyväksy muutokset* ottaa
  kaikkien tiedostojen muutokset käyttöön kerralla; ✕ poistaa tiedoston
  hyväksyttäessä. Kaikki kartaston korvaavat toiminnot voi perua yläpalkin
  *Palauta edellinen* -painikkeella.

Ensimmäinen kielitiedosto on ensisijainen: sen nimet näkyvät kartoissa ja
Nimet-välilehdellä. Muiden kielten tiedostot säilyvät sellaisinaan.
Osiot, joita työkalu ei tunne (`at:`, `vars:`…), säilyvät.

*Generoi* tekee merikartalle saariston ja luolakartalle luolaston
(soluautomaatti, portaat, aarteet, himmelisali). Laivoille ei ole
generaattoria.

## Kuvasto: omat symbolit

**Kuvasto**-välilehti listaa kartan symbolilliset palat: merikartalla metsät, vuoret,
talot, rauniot, tulivuori, luurankoluola, aarre, kraken, suo …; luolassa ja laivassa
ovet, portaat, poistumat, soihdut, tynnyrit, tykit, arkut ja muut symbolit,
`at:`-riveillä sijoitetut kohteet sekä pelin omat kohteet, joille Kartografilla ei ole
symbolia ja jotka se piirtää kirjaimena (`FLOOR with RAT`).

- **Vie SVG** antaa Kartografin oman symbolin SVG-tiedostona. Se on kartan yksiköissä
  (ruutu on 16 yksikköä), ja kiinnityskohta on origossa. Tiedostoa voi muokata
  esimerkiksi Inkscapessa.
- **Lataa kuva…** korvaa symbolin SVG- tai PNG-kuvalla. Useampi kuva kerralla on
  vaihtoehtoja, joista arvotaan yksi kuhunkin kohtaan. SVG puhdistetaan: skriptit,
  tapahtumat ja ulkoiset viittaukset poistetaan.
- **Kohta** (alareuna tai keskikohta), **Koko** (ruutu tai alueen mukaan, kuten
  tulivuori) ja **Tiheys** (kuvia ruutua kohden) säätävät sijoitusta.
- **Palauta oletus** tuo Kartografin oman symbolin takaisin.

Valinta tallentuu paperityylin riviksi (dataformaatit 9.6):

```
tiles.glyphs paper
- KRAKEN kraken symbol kuvat/kalmari.svg
- FOREST.conifer conifer symbol kuvat/kuusi-1.svg kuvat/kuusi-2.svg density 2
```

Kuvat säilyvät selaimessa. **Tallenna** lataa ne kartaston muiden tiedostojen kanssa,
ja **Avaa…** ottaa ne takaisin, kun ne valitaan yhdessä kartaston tiedostojen kanssa.
Projektitilassa kuva tallentuu heti pelin kansioon `kuvat/`, ja tyylin rivit tallentuvat
pelin paperityyliin **Tallenna projektiin** -painikkeella (alla). Luolassa ja laivassa
kuva korvaa palan symbolin (myös oven, portaat ja poistuman), ja Kartografin oma
symboli jää riville: `- BARREL symbol barrel kuvat/tynnyri.svg`.

## Projektitila: RLML-pelin kartat

RLML:n komento `rlml mapeditor PELI [KARTTA]` käynnistää paikallisen palvelimen, joka
tarjoaa Kartografin ja pelin kartat. Komento tulostaa osoitteen ja avaa sen selaimessa.
Kartografin kansion se löytää valitsimella `--app`, ympäristömuuttujalla
`RLML_KARTOGRAFI` tai RLML-repon vierestä (`../kartografi`).

- **Tiedosto**-välilehden **Projekti**-osio listaa pelin kartat tiedostoittain. Kartan
  napsautus avaa sen editoriin, ja osoitteen `#map=NIMI` avaa sen suoraan.
- **Tallenna projektiin** (yläpalkissa ja osiossa, `Ctrl+S`) kirjoittaa vain kartan
  muuttuneet rivit: piirroksen rivit, otsikon koon sekä legendin ja alueiden rivit.
  Muu tiedosto (RogueScript, `at:`- ja `vars:`-rivit, kommentit, muut kartat) pysyy
  tavulleen ennallaan. Piste painikkeessa kertoo tallentamattomista muutoksista.
- RLML tarkistaa koko pelin kartan kanssa ennen kirjoitusta. Virheet näkyvät
  Projekti-osiossa, ja **Tallenna virheistä huolimatta** kirjoittaa silti.
- Jos tiedosto muuttui avaamisen jälkeen, mitään ei kirjoiteta. Avaa kartta uudelleen.
- **Uusi kartta projektiin** tekee seinän ympäröimän pohjan pelin seinä- ja
  lattiatileistä tiedostoon `maps/nimi.rlml` tai annettuun tiedostoon, jonka peli lataa.
- Kartta, jonka otsikossa on määreitä, joita Kartografi ei muokkaa (`extends`,
  `transient`), tai jonka piirros ei ole koodiaidassa, avautuu vain luettavaksi.
  Generoituja karttoja muokataan niiden generaattorissa.
- **Paperityyli:** kartan avaus lukee pelin paperityylin (`tiles.glyphs paper`,
  `maps.theme paper`) ja sen kuvat. Uuden palan ja kuvaston rivit tallentuvat
  Tallenna projektiin -painikkeella rivitarkasti pelin tyylitiedostoon. Jos pelillä ei
  ole paperityyliä, se tehdään tiedostoon, jonka peli lataa (esimerkiksi
  `style/paper.rlml`, kun pelissä on `include style/*`). Kuvaston kuvat tallentuvat heti
  kansioon `kuvat/`.
- Projektin karttaa ei tallenneta selaimen kartastoon. Kielitiedostoa ei vielä muokata
  projektiin.

## Rakenne

```
index.html          käyttöliittymä
manifest.json, sw.js, icons/   asennettava sovellus (PWA)
css/app.css
src/style-default.js  sisäänrakennettu paperityyli: palojen lajit ja symbolit
src/symbols.js      kuvasto: kuvien puhdistus, sijoitus ja vienti
src/rlml.js         RLML-tiedoston luku ja kirjoitus
src/font.js         päätteellinen kursiivi viivafontti
src/areas.js        alueet: yhdisteet, hierarkia, tarkistukset
src/tiles.js        palojen luokittelu (luola/laiva) ja oletukset
src/renderer.js     merikartta SVG:ksi (yksikkö 16 / ruutu, viivat millimetreinä)
src/dungeon.js      luola- ja laivakartat SVG:ksi
src/generator.js    satunnainen saaristo ja luolasto
src/print.js        arkki- ja lehtijako, tulostus-HTML
src/editor.js       ruudukkoeditori
src/project.js      projektitila: kartan lohkon muokkaus rivitarkasti ja rlml-palvelimen rajapinta
src/rlmlwasm.js     RLML:n generointi wasmilla (vendor/rlml/)
src/main.js         kytkennät
tests/              yksikkötestit (node --test)
examples/           esimerkkikartat (merikartta, pelin neljä karttaa)
```

## RLML-generaattori

Uuden merikartan oletussisältö **RLML-generaattori** ajaa RLML:n
vakiokirjaston generaattorit RLML:n omalla moottorilla (wasm). **Maasto**-napit
valitsevat generaattorin:
- yksittäiset maastot: saaristo, lehtimetsä, suo, taiga, tundra, vuoristo,
  aavikko, savanni, sademetsä ja tuhkamaa
- koko maailma `WORLD` (256 × 120), jossa maastot jatkuvat toisiinsa.

Luolan oletus on vanha generaattori, koska vakiokirjastossa ei ole luolageneraattoria.
Projektitilassa napeissa ovat ensin pelin omat generaattorit.

Generaattorin parametrit ovat nuppeja, ja nupin tai siemenen muutos generoi
valitun kartan uudelleen. Vakiokirjaston nuppien nimet näkyvät suomeksi
(englanninkielinen nimi on vihjeenä). Jokaisella maastolla on **Korkeuserot**
(tasainen–jyrkkä) ja **Kumpareiden koko** (saaristolla **Saaret**) sekä
biomin omat nupit, esimerkiksi järvet, lumi, laava, kukkulat ja palmut.
Maailmalla on lisäksi **Lämpö** ja **Kosteus**. Kartan koko on nupeissa
**Leveys** ja **Korkeus**, kun generaattori antaa sen parametreina
(`size width x height`); vakiokirjaston maastot ovat oletuksena 64 × 30 ja
maailma 256 × 120. **Valitun kartan koko** asettaa Leveyden ja Korkeuden
valitun kartan mitoiksi nuppien rajoissa, joten korvaava kartta on saman
kokoinen. Generoitu kartta generoidaan heti uudelleen. **Näytä kartalla** näyttää generaattorin
paikallisen kentän tai alueen esikatselussa (skooppi), ja tietorivi kertoo
yritykset, hylkäykset ja ajan. Generoidun maailman voi jakaa karttalehdiksi.

Moduuli on hakemistossa `vendor/rlml/`. Se päivitetään RLML:n reposta yhdellä komennolla:

```
npm run rlml                # oletus ../rlml; toinen polku: npm run rlml -- POLKU
```

Komento kääntää wasmin (`tools/build-rlml.js`, wasm-bindgen `--target web`) ja kopioi
kirjaston, päivittää välimuistin tiedostolistan (`tools/build-sw.js`) ja ajaa yksikkötestit.
`vendor/rlml/VERSION` kertoo RLML-commitin. Jos RLML:ssä on commitoimattomia muutoksia,
versiossa on merkintä `-dirty`: commitoi RLML ensin, jotta versio on toistettavissa.

**CI.** GitHub Actions (`.github/workflows/test.yml`) ajaa jokaisesta pushista ja pull
requestista `npm test` ja `npm run test:ui`. Wasm on valmiina repossa, joten Rustia ei tarvita.

Projektitilassa (`rlml mapeditor`) generaattorit tulevat pelistä ja vakiokirjastosta, ja ne ajaa
RLML-palvelin (`/api/generators`, `/api/gen`). Projektin generoitu kartta avautuu karttalistasta
vain luettavana, ja nupit generoivat sen uudelleen.

Selain lataa wasm-moduulin vain verkko-osoitteesta (GitHub Pages, `rlml
mapeditor` tai `python3 -m http.server`), ei `file://`-osoitteesta.

**Korkeuskäyrät** (Tulostus → Mukaan) piirtää maalle korkeuskäyrät.
Generoidulla kartalla korkeudet tulevat RLML:stä, ja muulla kartalla ne
lasketaan lajista: kukkula 2, vuori 5, tunturi 3. Valinta on oletuksena pois
päältä, ja selain muistaa sen.

## Testit

```
npm test          # jäsennys, piirto, generaattori, tulostus (ei riippuvuuksia)
RLML_BIN=…/rlml RLML_GAMES=peli1:peli2 npm test   # lisäksi projektitila oikeaa palvelinta vasten
npm run test:ui   # käyttöliittymä oikeassa selaimessa (Puppeteer)
```

Testit käyttävät Noden omaa testiajuria. `npm test` ei tarvitse asennettuja
paketteja. Käyttöliittymätestit (`tests/ui/`) avaavat `index.html`:n headless
Chromessa ja tarkistavat välilehdet, mobiiliasettelun, esikatselun kursorin
seuraamisen ja kelluvan paneelin. Ne vaativat ensin `npm install`, joka
asentaa Puppeteerin ja lataa selaimen (`allowScripts` sallii Puppeteerin
asennusskriptin). RLML-generaattorin testi palvelee sovelluksen omalla http-palvelimellaan,
koska wasm-moduuli ei lataudu `file://`-osoitteesta. Kuvakaappaukset saa talteen ympäristömuuttujalla:
`UI_SHOTS=/polku/kansioon npm run test:ui`.
