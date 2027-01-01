# Lozingenviewer OD NHN – eerste versie (2026)

Een zelfstandige statische Leaflet-viewer met uitsluitend openbare brongegevens. 
De bestaande grondverzetviewer wordt niet gewijzigd.

## Lokaal testen

Pak de ZIP uit. Open een terminal in de map met index.html en start bijvoorbeeld
`python -m http.server 8000`. Open http://localhost:8000. Het rechtstreeks openen
van index.html via file:// ondersteunt niet altijd het ophalen van GeoJSON.

Het gedeelde toegangswachtwoord is ingesteld in config.js (password).
Wijzig ook version na een wachtwoordwijziging om eerdere browsersessies opnieuw
te laten inloggen. Er is geen echte authenticatie: het wachtwoord en alle
kaartbestanden zijn in de broncode openbaar. Sla hier geen interne of
persoonsgegevens op. robots.txt/noindex zijn alleen verzoeken aan zoekmachines.

## GitHub Pages publiceren

1. Maak een afzonderlijke repository, bijvoorbeeld lozingenviewer.
2. Upload de INHOUD van deze map naar de root (index.html moet bovenaan staan).
3. Kies Settings → Pages → Deploy from a branch → main / (root).
4. Open de URL die GitHub toont en test de pagina met een privévenster.
5. Verspreid de link en het gedeelde wachtwoord alleen intern.

GitHub Pages is in deze opzet openbaar en de wachtwoordpagina voorkomt alleen
toevallige toegang. Een privérepository maakt de website niet privé; bij GitHub
Free is Pages voor publieke repository's beschikbaar. Er zijn geen nieuwe
accounts nodig voor de gebruikers.

## Geodata

De authentieke GIO's zijn bijgevoegd in data/source. De kaartbestanden bevatten
de geometrieën uit versie 2026, gepubliceerd 17 december 2025, zonder
vereenvoudiging, met conversie EPSG:28992 → EPSG:4326 en 8 decimalen.
data/manifest.json bevat de exacte FRBRExpression, bronlinks, aantallen en
geometriecontrole. De polygononderdelen zijn geen aantallen afzonderlijk benoemde
waterlichamen. Bij actualisatie: vervang de GML's en pas IDs/versie aan in
scripts/convert_gio.py, daarna opnieuw converteren met Python met GDAL.

Kaartlagen: aangewezen en niet-aangewezen oppervlaktewaterlichaam, kwetsbaar
gebied oppervlaktewater en beheergebied. Achtergrondkaart en adreszoeker: PDOK.
De locatiecheck bepaalt overlap op basis van de werkelijke aangewezen
geometrieën; geen overlap betekent niet automatisch niet-aangewezen.
Controleer kaartlagen en het echte uitstroompunt. Ronding en bronactualiteit
kunnen bij een grenslocatie gevolgen hebben. Normen: artikelen 3.3 en 3.9–3.15
Waterschapsverordening HHNK 2026 (https://lokaleregelgeving.overheid.nl/CVDR702775/3).
Normtabellen 3.1/3.2 zijn uit de geconsolideerde tekst overgenomen.
Geen aanvullende HHNK-afspraken opgenomen. Deze versie is nog geen volledige
juridische beslisboom en verwerkt geen gemeentelijk beleid, Bal-uitzonderingen,
maatwerk, meetkwaliteit of interne bodemgegevens. De viewer geeft signaleringen
en een normenoverzicht, geen automatische definitieve toestemming.

## Actualisatie / volgende fase

Controleer bij nieuwe regelgeving (ook 2027) zowel de geldigheid van de GIO's als
de juridische regels. Vervang vervolgens de verouderde gegevens en normtabellen.
Later kunnen KRW, grondwaterkwaliteit, chloride, BRO, overige kaartlagen,
uitgebreide toetsing en rapportage worden toegevoegd.

## Grondwater – versie 0.2 (18 december 2026)

- PDOK BRT WMTS: officiële Kadaster-URL, volgorde tegelkolom/tegelrij (x/y).
- Zoet-zout: provinciale Storymaps-kaartlaag 253 (Deltares 2020); diepte van
  het 1.000 mg/l chloridegrensvlak in m NAP. Geen volledig 3D-zoutmodel.
- Kwel en infiltratie: actuele modelkaart uit de Klimaateffectatlas
  (ArcGIS ImageServer KEA/Kwel_en_infiltratie_huidig).
- Grondwaterbeschermingsgebieden: PDOK, AM.DrinkingWaterProtectionArea.
- BRO: PDOK Grondwatermonitoring in samenhang – GMW, GLD, GAR en filters.
  De objecten worden in het kaartbeeld geladen met zoomdrempels en een maximum
  van 1.200 objecten per laag; zoom verder in bij een beperkt resultaat.
  GLD: recente metingen uit gekozen CSV-reeks (max. 10 MB in de viewer),
  volledige bron-CSV's en XML blijven beschikbaar. GAR: pas op verzoek één
  object uit de publieke BRO-uitgifteservice. De parameter-ID's zijn gekoppeld
  aan de openbare BRO-parameterlijst (momentopname 18-12-2026,
  zie https://www.bro-productomgeving.nl/bpo/latest/grondwatermonitoring/grondwatersamenstellingsonderzoek-gar/catalogus-gar/actuele-parameterlijst/parameterlijst).
  Chloride (ID 508): alleen expliciet gemeten, goedgekeurde, niet-gecensureerde
  concentraties met herkenbare eenheid (mg/l, µg/l, g/l) worden in het
  geopende GAR-onderzoek geclassificeerd. De indicatieve indeling zoet <150, brak 150–<1000, zout ≥1000
  mg/l is geen emissiegrenswaarde. Verschillende filters en datums blijven apart.
  Niet alle GAR-objecten bevatten labresultaten. De GAR-laag is geen gebiedsdekkende chloridekaart en zegt niets over concentraties op niet-bemonsterde plekken.
- Verontreinigingen: openbare provinciale bodemspoedlocaties met geregistreerd
  verspreidingsrisico (oi_bodemvisie/MapServer/44). Historisch, inclusief
  beheerste/afgehandelde locaties; niet gelijk aan grondwaterpluimen of volledig
  BIS-bestand. Voor volledige gebiedscontouren zijn aanvullende bevoegde
  brondata en passende toegangsbeveiliging vereist.
- Alle nieuwe lagen staan standaard uit, met bronlinks, legenda waar van
  toepassing en statusmeldingen. De gegevens zijn signalerend en worden niet
  gebruikt voor automatische lozingstoetsing. Alleen publieke gegevens.

## BRO SAD – versie 0.3

Aanvullende peilbuizen uit milieuhygiënisch bodemonderzoek (BRO SAD), naast de
reguliere GMW-peilbuizen. De officiële PDOK SAD WMS-laag
`sad_measurement_point` is op de server gefilterd via OGC Filter
`type = peilbuis`. Grondboringen en andere meetpunttypen worden niet getoond.
Het nationale GeoPackage hoeft niet te worden gedownload. De laag staat standaard
uit en is te zien vanaf zoomniveau 14 (de bron heeft een maximale schaalnoemer
van 50.000). Bij aanklikken wordt één WMS GetFeatureInfo-verzoek gedaan.
De viewer filtert ook de bevraagde resultaten op type en afstand tot het
aangeklikte punt en toont meerdere registraties als deze dicht bij elkaar liggen.
De oorspronkelijke locatiecheck blijft actief wanneer geen peilbuis nabij
het aangeklikte punt is gevonden; de peilbuisinspectie verandert de
geselecteerde lozingslocatie niet.

De kenmerken zijn meetpuntnaam, meetpuntdatum, type, einddiepte,
meetpuntidentificatie en coördinaten. Einddiepte is geen filterdiepte.
WMS bevat niet de grondwatermonsters of analysestoffen; deze staan in de
volledige SAD-gegevens. Er is nog geen koppeling met individuele SAD-objecten
en monsters; nabijgelegen onderzoeken mogen niet zomaar gekoppeld worden.
Historische peilbuizen zijn niet noodzakelijk nog aanwezig.
Bron: https://www.pdok.nl/ogc-webservices/-/article/bro-milieuhygi%C3%ABnisch-bodemonderzoek-sad-

## Versie 0.4 – onderzoeksgebied en grondwateranalyses bij de lozingscheck

- Selecteer het feitelijke **lozingspunt** afzonderlijk van het
  **onderzoeksgebied van de grondwateronttrekking**. Teken een vlak met
  hoekpunten en rond het af, of klik binnen een PDOK BRK-perceel.
  De perceelgeometrie komt rechtstreeks uit de OGC API
  `https://api.pdok.nl/kadaster/brk-kadastrale-kaart/ogc/v1/collections/perceel/items`.
  De kadastrale kaart is indicatief, niet bedoeld voor exacte grensbepaling.
  De gebiedsoppervlakte is indicatief; maximale begrenzing 2 × 2 km
  voor incidentele SAD-raadpleging.
- Klik **Zoek grondwateranalyses**. Een POST naar de openbare
  BRO SAD-service `https://publiek.broservices.nl/sq/sad/v1/characteristics/searches`
  zoekt kandidaatonderzoeken op de omhullende rechthoek. Sinds versie 0.8
  worden alle gevonden kandidaten automatisch opgehaald, met maximaal drie
  gelijktijdige verzoeken. Geen landsdekkende bulkdownload of bevraging
  bij kaartnavigatie. Een individuele SAD-XML is beperkt tot 15 MB.
  Bij onvolledige raadpleging, ontbrekende coördinaten of bronfouten
  wordt dit vermeld. Onderzoekscontouren zijn geen meetpuntlocaties:
  grondwatermeetpunten worden binnen het geselecteerde vlak gefilterd
  (inclusief perceelvorm en eventuele gaten; RD-benaderingsconversie,
  grenslocaties controleren). Alleen de grondwatermonsters en bijbehorende
  veld-/labmetingen worden opgenomen, nooit grondanalyses.
- Meetwaarden met datum, peilbuis, filterstelling, monster, stof, eenheid,
  hoedanigheid, rapportagegrens en BRO-ID zijn zichtbaar; de opgehaalde
  waarden zijn exporteerbaar als CSV. De stoffen en hoedanigheden komen
  uit de BRO Refcodes-service (SAD Parameter en Condition versie 1.1,
  momentopname 18-12-2026).
- De historische grondwaterkwaliteit wordt als afzonderlijke signalering
  opgenomen in de lozingscheck. Alleen expliciet gekoppelde parameters,
  vergelijkbare eenheden en hoedanigheden worden indicatief vergeleken
  met tabel 3.1/3.2 bij bevestigde lozing op oppervlaktewater binnen HHNK.
  Bij ontwatering is dit uitsluitend een **saneringsreferentie voor
  zorgplichtsignalering**, niet een toepasselijke wettelijke emissiegrenswaarde.
  Rapportagegrenzen worden onderscheiden van exacte meetwaarden; geen
  fictieve somparameters. Historische grondwateranalyses bewijzen niet de
  kwaliteit van het feitelijk te lozen water. De viewer beoordeelt niet
  automatisch de representativiteit, actuele kwaliteit of filterdiepte van
  de voorgenomen onttrekking. Geen gevonden data geeft geen groen licht.
- Oppervlaktewater en Grondwater hebben een gezamenlijke selectievakje
  schakelaar per groep, inclusief gedeeltelijk geselecteerde status.
  Bestaande individuele kaartlaagschakelaars blijven werkzaam.

## Versie 0.5 – geïntegreerde lozingscheck, referentiewaarden en PDF

- Eén lozingscheck met activiteit, route, debiet, duur, lozingspunt en
  onderzoeksgebied. Zonder onderzoeksgebied blijft de locatie-/regelcheck
  beschikbaar; voor SAD-analyseresultaten selecteer je een gebied en voer
  je de lozingscheck uit. Historische resultaten blijven afzonderlijk van
  de werkelijke effluentkwaliteit.
- De aangeleverde tabel `data/toetswaarden.json` bevat de 129 stoffen en
  alle 203 ingevulde waarden uit tabblad stoffen_concentraties_grondwate
  van vergelijking(5).xlsx. Bodem, riool, HHNK (Excel) en algemene,
  ondiepe en diepe streefwaarden blijven afzonderlijke kolommen. Lege
  velden zijn niet opgevuld. De kolommen zijn gebruikersreferenties,
  geen zelfstandige juridische normselectie. De bestaande, apart
  getoonde HHNK-watercategorie-specifieke regels blijven van toepassing
  binnen hun wettelijke toepassingsbereik. Voor ontwatering zijn
  saneringsreferenties uitsluitend indicatief (zorgplicht).
- 118 stoffen met minstens één ingevulde waarde zijn eenduidig gekoppeld
  aan BRO SAD-parametercodes. Acht stoffen met waarden zonder voldoende
  zekere koppeling blijven ongetoetst (onder meer ongedefinieerde
  somparameters, totaal-fosfaat, totaal-cyaniden en verschillende
  PAK-sommen). Geen automatische optelling van ontbrekende componenten.
  Er is geen impliciete omrekening tussen ion- en elementbasis of
  verschillende hoedanigheden. Niet-vergelijkbare metingen blijven
  zichtbaar. Rapporteringsgrenzen en 0,7-sommen worden als zodanig
  beoordeeld. De selectie ondiep/diep bepaalt welke van die
  streefwaarden voor de signalering meetellen; filterdiepte wordt niet
  automatisch geclassificeerd. Overige waarden blijven ter vergelijking.
- Download PDF: de browser genereert lokaal een A4-rapport met datum,
  optioneel zaaknummer, locatie/uitgangspunten, schematische ligging
  (geen achtergrondkaart), beoordeling, geraadpleegde onderzoeken en
  bijlage met alle opgehaalde meetwaarden en vergelijkingen. Geen
  serveropslag van de ingevulde gegevens. CSV bevat ook de Excel-vergelijkingen.
- Nieuwe groep **Riolering (PDOK / Stichting RIONED)**, open bron
  Stedelijk Water (Riolering) GWSW, OGC API Features
  https://api.pdok.nl/rioned/beheer-stedelijk-watersystemen-gwsw/ogc/v1 .
  Selecteer HWA, DWA/druk, gemengd, overig of lozingsobjecten/overstorten.
  Pas vanaf zoomniveau 16 worden de zichtbare objecten opgevraagd
  (maximaal drie pagina's van 1000 per collectie; melding bij onvolledigheid).
  Stelseltypering uit de bron, overige/onbekende stelsels afzonderlijk.
  De bron heeft verschillende dekkingen per gemeente. Geregistreerde
  lozingsobjecten zijn niet noodzakelijk het exacte fysieke uitmondingspunt.
  Geen automatische leidingtracering, aansluitingsbevestiging of
  stromingsrichtinganalyse; controleer de daadwerkelijke situatie bij
  de gemeentelijke beheerder. Bronvermelding: PDOK / Stichting RIONED
  en betrokken bronhouders.

## Versie 0.6 – OD NHN-huisstijl, grondwaterkaart en HWA-tracé

- Viewer en downloadbare PDF gebruiken het openbare OD NHN-logo en de logokleuren
  (#8abf36 en #82368c; donkere varianten voor contrast). Bron logo:
  https://www.odnhn.nl/app/themes/sage/resources/images/logo.svg
- Overschrijdingen worden per peilbuis, stof, meetwaarde, toetswaarde, referentie
  en monsterdatum weergegeven. Onzekere vergelijkingen staan afzonderlijk.
  Een meting kan verschillende referenties overschrijden. De waarden en
  toetslogica van versie 0.5 zijn behouden.
- De PDF haalt een BRT-grijs achtergrondkaart op, tekent onderzoeksgebied,
  lozingspunt en alle gevonden SAD-peilbuizen uit geraadpleegde onderzoeken.
  GMW-monitoringputten binnen het gebied worden aanvullend opgevraagd, zonder
  automatische GAR-kwaliteitstoets. Codes in kaart en peilbuizentabel komen
  overeen. Bij grote dichtheid worden labels beperkt; de tabel blijft volledig.
  Als kaarttegels niet laden worden geometrieën toch weergegeven.
- HWA-tracé: selecteer een hemelwaterleiding (zoom >= 16). Binnen een
  zoekuitsnede van 250/500/1000 m worden PDOK GWSW-leidingen, uitlaatconstructies
  en overstorten opgehaald; verbindingen uitsluitend op exacte aansluit-ID's
  binnen dezelfde dataset. BOB-verhang is indicatief, geen bewezen afvoerrichting.
  De bron kan onvolledig zijn; nabijheid van een object of oppervlaktewater is
  geen bewijs van een verbinding of feitelijke uitmonding. Er wordt geen
  lozingspunt automatisch gekozen en de juridische toetsing verandert niet.

## Versie 0.7 – expliciete rapportagegrenzen en verbeterde HWA-selectie

- Een `<`-resultaat met rapportagegrens op of onder de referentie wordt als
  niet aangetoond, zonder aangetoonde overschrijding, weergegeven. Ligt de
  rapportagegrens boven de referentie, dan wordt het afzonderlijk gemeld als
  niet aangetoond – rapportagegrens boven toetswaarde (blauw). Dit betekent
  noch een aangetoonde overschrijding, noch bewezen voldoen aan de toetswaarde.
  Andere onzekere vergelijkingen blijven oranje. Kaart, samenvatting,
  historische resultaten, PDF en CSV hanteren dezelfde signalering.
- De HWA-selectie schakelt de hemelwaterlaag in, zoomt zo nodig in en
  selecteert nabij een klik met een tolerantie van 16 kaartpixels, onafhankelijk
  van overlappende kaartlagen. Een kleine uitsnede wordt direct opgevraagd
  als er geen zichtbare HWA-leiding nabij de klik is. Bij meerdere bijna
  even nabije leidingen kiest de gebruiker. Deze klikselectie staat los van
  de netwerktoetsing op exacte aansluit-ID's.

## Versie 0.8 – automatische onderzoeksselectie en aanvullende rioolselectie

- Na de lozingscheck worden alle gevonden SAD-kandidaatonderzoeken automatisch
  opgevraagd, met maximaal drie gelijktijdige verzoeken. Alleen onderzoeken
  met ten minste één peilbuis binnen het geselecteerde gebied worden standaard
  meegenomen. De gebruiker kan ze daarna uitvinken en opnieuw aanvinken,
  zonder een nieuw BRO-verzoek. Puntgeometrieën en meetwaarden van uitgesloten
  onderzoeken vallen buiten de beoordeling, toetskaart, PDF en CSV.
- De voortgang toont ook ongebruikte, onbekende, mislukte en nog niet geladen
  onderzoeken. De opvraging kan worden gestopt en hervat. Rapportage vermeldt
  de onderzoeksselectie en eventuele ontbrekende broninformatie. De limieten
  van BRO-zoekresultaat, onderzoeksgebied en afzonderlijke XML-bestanden
  blijven van toepassing.
- Bij schoonwaterriool kan een zichtbare HWA-leiding rechtstreeks worden
  aangeklikt wanneer geen andere selectiemodus actief is. Een onafhankelijke
  lijst met HWA-leidingen rond het lozingspunt (of kaartcentrum) kan worden
  opgevraagd met een straal van 50–500 m. De geselecteerde leiding wordt direct
  gemarkeerd; netwerkberekening blijft gebaseerd op exacte aansluit-ID's.
- De status van PDOK toont aantallen herkenbare HWA-, vuilwater-, gemengde
  en waterschapsleidingen in de opgevraagde uitsnede. Een ontbrekend
  gemeentelijk stelsel in de bron is geen bewijs dat geen riool aanwezig is.
  Bij ontbrekende dekking moeten de gegevens bij de gemeente worden opgevraagd.

## Versie 0.9 – GWSW Geo, onderzoeksperiode en overzichtelijke rapportage

- De oppervlaktewaterlagen staan standaard uit, maar hun geometrieën worden
  geladen en blijven beschikbaar voor de lozingscheck.
- SAD-kandidaten worden geselecteerd op rapportdatum (standaard de laatste
  tien jaar, Amsterdamse kalenderdatum). De begindatum is aanpasbaar of te
  wissen. Als minder dan drie relevante onderzoeken met laboratoriummetingen
  gevonden zijn, worden oudere, vervolgens onbekend gedateerde kandidaten
  aanvullend bekeken, in aflopende rapportdatum. Deze automatische uitbreiding
  kan worden uitgezet. Selectie en aantallen worden in het rapport vermeld.
  Het aantal onderzoeken is geen garantie voor representativiteit.
- De PDF toont een tabelvormige samenvatting en drie afzonderlijke
  overschrijdingstabellen: streefwaarden, routegebonden emissiereferenties en
  HHNK-advies (Excel, relevant voor schoonwaterriool en oppervlaktewater).
  Rapportagegrenzen boven een referentie zijn geen aangetoonde overschrijding;
  signalen blijven in de bijlage en op de kaart zichtbaar.
- De incidentele rioolzoeker bepaalt de dichtstbijzijnde geregistreerde HWA-,
  DWA- en gemengde leiding binnen de ingestelde afstand van het lozingspunt
  of het midden van het onderzoeksgebied. Bronnen: PDOK en GWSW Geo van
  Stichting RIONED, gemeentegebieden via PDOK. De GWSW-server heeft momenteel
  CORS-beperkingen voor GitHub Pages; de viewer biedt daarom ook een download
  van een begrensde GeoJSON-uitsnede en lokale import aan. Gegevens worden
  uitsluitend in het browsergeheugen verwerkt; geen gemeentelijke bestanden
  in deze repository. De zoekresultaten zijn indicatief en bepalen niet de
  lozingsroute of het feitelijke lozingspunt. Verbeterd hemelwaterstelsel en
  expliciet hemelwaterriool in een generiek Rioolstelsel worden herkend.

## Versie 1.0 – begeleide lozingsassistent

- Drie stappen: locatie, lozingsgegevens en beoordeling. De kaart blijft
  zichtbaar; kaartlagen en vrije kaartweergave zijn afzonderlijk beschikbaar.
- Het lozingspunt is optioneel en kan uitsluitend via de expliciete
  lozingspuntselectie worden vastgelegd. Een adreszoekresultaat of het
  midden van het onderzoeksgebied is alleen een indicatieve zoeklocatie,
  nooit een vastgesteld lozingspunt. Zonder punt is de watercategorie
  onbekend; historische grondwatervergelijkingen kunnen wel doorgaan.
- De lozingsroute staat standaard op onbekend. Routeafhankelijke functies
  (drainagetype, rioolzoeker, HWA-tracé) verschijnen waar relevant.
- Bronvoortgang, samenvatting, toetsingscategorieën, onderzoeken en
  rioolresultaten zijn logisch gegroepeerd. De toetsing gebruikt de bestaande
  referentietabel en officiële vergelijking; peilbuislinks tonen de
  betreffende locatie op de kaart. Filters veranderen de rapportselectie niet.
- Het rapport kan vooraf als PDF worden bekeken of direct gedownload.
  Een nieuwe check wist de onderzoeksgegevens, selectie, velden en
  eventuele lokale GWSW-import (na bevestiging). De kaartlagen blijven
  beschikbaar. Een grondwaterbeschermingsgebied kan via de bronkaart worden
  gecontroleerd; er is geen geautomatiseerde overlaptoets voor deze WMS-laag.


### Versie 1.1
- Rapport: kaart binnen de rioolzoekafstand van alle geraadpleegde actieve
  leidingsegmenten (HWA/DWA/gemengd/overig), dichtstbijzijnde per type,
  zoeklocatie, onderzoeksgebied en HHNK-watergeometrieën. Geen volledige
  gemeentelijke dekking gegarandeerd.
- Automatische indicatieve HWA-verkenning bij een schoonwaterroute of
  onbekende route. Zoekt vanaf dichtstbijzijnde HWA via exacte dataset- en
  knooppunt-ID's naar geregistreerde uitlaten/overstorten in de PDOK-uitsnede
  (minimaal 500 m) of reeds geladen lokale GWSW-uitsnede. Geometrische overlap
  met officiële watercategorieën en nabijheid binnen 25 m worden onderscheiden;
  geen aannames over daadwerkelijke aansluiting, stromingsrichting of normen.
- BRO WDM GHG, GLG, GVG: PDOK WMS v2.0, modelmediaan in cm onder maaiveld.
  GLD-meetseries blijven beschikbaar. Voor horizontale stroming: link naar
  TNO Grondwaterstanden-in-Beeld en lokale import van isohypsen (lijn-GeoJSON
  WGS84; pakket/jaar verplicht). Geen automatische stromingsrichting uit
  WDM of afzonderlijke metingen; geen automatische rapporttoetsing.
- Losse sessiekaartlaag voor geraadpleegde GAR-chloridemetingen verwijderd; chloridewaarden blijven zichtbaar in de GAR-onderzoeken.


### Versie 1.2 – automatische geohydrologische situatie

- Vervangt de handmatige import van isohypsen door drie regionale LHM-kaartlagen,
  afgeleid van de openbare TNO-GDN Grondwaterstanden-in-Beeld export (19 december
  2026), langjarig referentievlak 2011–2018, 250 m raster. Isohypsen om de 0,5 m
  en pijlen volgens negatieve stijghoogtegradiënt; modelcellen met een pakketdikte
  kleiner dan 0,25 m zijn gemaskeerd. WVP1 is daarom op veel locaties afwezig.
  Bron: TNO–Geologische Dienst Nederland / NHI-LHM, www.grondwatertools.nl.
- Automatisch bij de check op het midden van het onderzoeksgebied, anders
  de zoeklocatie en alleen bij ontbreken daarvan het lozingspunt. BRO WDM
  GHG, GLG, GVG en bronwaarde kwel/wegzijging worden opgevraagd.
- Lokale indicatie uit maximaal 24 beoordeelde GLD-reeksen binnen 2 km
  en de laatste 365 dagen, strikt per LHM-modelpakket en met filters
  geheel binnen de pakketgrenzen. Minimaal vijf ruimtelijk verschillende
  peilbuizen, drie gelijke meetdagen over minimaal zeven dagen (maximaal
  90 dagen), locatie binnen meetpuntenvlak. Vlakpassing, leave-one-out
  stabiliteit en foutcontrole; onvoldoende dekking geeft geen richting.
- PDF bevat de modelwaarden, lokale indicatie, grondwaterstand, kwel
  en een kaart met regionale isohypsen, pijlen en (indien beschikbaar)
  gebruikte BRO-peilbuizen. Geen bewijs voor werkelijke stroombanen,
  contaminanttransport of invloed van tijdelijke bemaling.


### Versie 1.3
- Isohypsen worden op het kaartvenster afgesneden, ook als beide eindpunten
  van een lijnsegment buiten beeld liggen. Boven raster- en waterlagen
  met duidelijkere lijnstijl; status vermeldt ontbrekende lokale dekking.
- Kleinere, zoomafhankelijke pijlen op de kaart en in het rapport. De
  stromingskaart in het PDF-rapport zoomt in op de onderzoekslocatie,
  met behoud van onderzoeksgebied en gebruikte BRO-meetpunten.
- Rapport: 'Beschikbare bodemonderzoeken' en bronstatistieken onder de tabel.


### Versie 1.4
- Rapportstructuur: emissiegrenswaarde, HHNK-advies, streefwaarde, kaart
  grondwaterkwaliteit, riolering, geohydrologische situatie, grondwaterstand
  en kwel, BRO GLD, stromingskaart, resultaten/aandachtspunten. De beschikbare
  bodemonderzoeken, het peilbuizenoverzicht en de analyseresultaten zijn
  respectievelijk bijlagen 1, 2 en 3. De bronstatistieken blijven onder de
  onderzoekstabel; de inleiding en samenvatting blijven behouden.


### Versie 1.5
- Eén knop Kaartlagen in de bovenbalk; de weergave van de volledige kaart
  is beschikbaar vanuit het kaartlagenpaneel. Lozingscheck blijft bereikbaar
  vanuit de bovenbalk.
- Grondwaterlagen hebben een vaste selectievakjeskolom en afbreekbare
  laagnamen, ook bij een smal zijpaneel.

## Versie 1.8 — aanvullende beoordeling

- Zoekbuffer 0, 50, 100 of 250 meter rondom onderzoeksgebied. Historische SAD-peilbuizen buiten het gebied zijn herkenbaar in de onderzoekslijst, overschrijdingstabellen, kaartpop-up en rapport. Zoekrechthoek is verruimd; de werkelijke afstand tot het gebied bepaalt selectie.
- Automatische locatiesignalering: provinciale grondwaterbeschermingskaart (oi_dataservice_alg/MapServer/20), geregistreerde bodemspoedlocaties met verspreidingsrisico (oi_op/oi_bodemvisie/MapServer/44, maximaal 250 m), en officiële HHNK-GIO kwetsbaar gebied. Een fout of ontbrekende bron wordt niet als geen overlap behandeld. Registratiepunten zijn geen pluimgrenzen. Per LHM-modelpakket wordt uitsluitend indicatieve relatieve ligging getoond; geen bewijs van verspreiding.
- Tabel representativiteit (datum, aanwezigheid filtergrenzen, afstand, aantal parameters); deskundige beoordeling en actueel lozingsmonster blijven nodig.
- Werkelijke lozingswatermetingen afzonderlijk invoeren of Excel-compatibele CSV met puntkomma importeren. Referentietoets via bestaande gevalideerde stofcodes, hoedanigheid en eenheid; geen automatische omzetting van opgeloste fracties of onbekende matrix. Vracht per meting op basis van constant debiet en duur. Geen optelling over meerdere monsters.
- Kaartlagen zoeken.
- PDF/Word-export (.docx, inclusief beschikbare kaarten en tabellen).
- Lokaal dossier (JSON) bevat uitsluitend invoer, gebied, periode, uitsluitingen en ingevoerde monsters; bronresultaten worden opnieuw geraadpleegd. Geen serveropslag. De gedeelde JavaScript-toegangscode blijft alleen een eenvoudige schermdrempel, geen beveiliging.
- GeoTOP/REGIS verticale profielintegratie nog niet toegevoegd: eerst een betrouwbare openbare bronservice en interpretatie per filterdiepte valideren.

## Versie 1.8.1 — vereenvoudiging

- Kaartprofielen en conceptadvies/opmerkingen verwijderd uit het scherm, de rapportage en nieuwe dossierbestanden. Oudere dossierbestanden blijven inleesbaar; de oude advies- en opmerkingenvelden worden genegeerd.

## Versie 1.8.2 — reset

- De knop Nieuwe check in de bovenbalk is vervangen door Reset bij de beoordelingsresultaten, direct boven de rapportdownload. Reset wist na bevestiging de huidige check en keert terug naar de locatiekeuze.

## Versie 1.8.3 — rapportlegenda

- Rioleringskaart met afzonderlijke legenda voor stelsels, zoeklocatie, zoekafstand, dichtstbijzijnde leiding, onderzoeksgebied en HHNK-watercategorieën (PDF en Word). De grondwaterkwaliteitskaart groepeert overige onzekere vergelijkingen op de kaart onder Geen eenduidige beoordeling; de oorspronkelijke signalering blijft in de toetsing en tabellen staan.

## Versie 1.8.4 — lozingsduur

- Lozingsduur kan in uren of dagen worden ingevoerd. Voor volume, duurafhankelijke signalen en stoffenvracht geldt 1 dag = 24 uur (continu lozen). Het rapport bewaart de gekozen eenheid en toont bij dagen ook het equivalente aantal uren. Nieuwe dossierbestanden bewaren de eenheid; oudere dossiers zonder eenheid worden als uren geïnterpreteerd.

## Versie 1.8.5 — indicatieve grondwaterstromingssnelheid en verspreidingssignalering
- Automatische locatiegerichte TNO-GDN OPeNDAP-opvragen van REGIS II (doorlatendheid, laaggrenzen, spreiding K) en GeoTOP (meest waarschijnlijke lithoklasse); geen handmatige bestanden. Regionale modellen, geen lokale metingen.
- Natuurlijke poriewatersnelheid K × verhang / effectieve porositeit. Instelbare porositeit (standaard rekenaanname 20–35%); K-band bij beschikbare standaardafwijking, geen statistisch betrouwbaarheidsinterval. LHM-verhang of bruikbare lokale BRO GLD-indicatie bij referentiepunt.
- Per meegewogen SAD-filter met aangetoonde overschrijding: regionale stroomrichting, stoffen, indicatieve reistijd tot gebiedscontour uitsluitend indien bronfilter én opgegeven onttrekkingsfilter eenduidig in hetzelfde LHM-pakket en dezelfde REGIS-zandlaag passen. Filterhoogten t.o.v. maaiveld worden indicatief met REGIS-modelmaaiveld omgerekend. Geen reistijd bij ontbrekende/ambigue gegevens; geen feitelijke hydraulische continuïteit afgeleid. Maximaal 60 overschrijdende filters per opvraging, overige zichtbaar als niet doorgerekend.
- Geavanceerde instellingen: onttrekkingsfilter in m NAP, effectieve porositeit, bevestiging werkelijk onttrekkingsdebiet en duur, effectieve verzadigde dikte; zoekbuffers uitgebreid met 500 en 1000 m. Volumescenario R = sqrt(Q × duur / (pi × dikte × porositeit)), geen invangzone/verlagingscontour. Geen uitsluiting van risico buiten scenario.
- Nieuwe resultaten en kaart in viewer, PDF en Word. Geen simulatie van verontreinigingspluimen, stoftransport, sorptie of afbraak. Bronfouten en ontbrekende gegevens worden als zodanig gemeld.

## Versie 1.8.6 — beknopte en technische rapportage
- De gebruiker kiest in de beoordelingsstap een beknopt of technisch rapport (PDF, preview en Word). Dezelfde historische toetsvergelijkingen en signalen worden gebruikt. De korte versie is standaard; de openbaarheid van de GitHub-repository en de bestaande toegangscode zijn niet gewijzigd.
- Samenvatting met unieke stoffen en peilbuizen, expliciete signalen (verhoogde aandacht / aandachtspunt / onvoldoende informatie / geen signalen aangetroffen binnen beoordeelde gegevens). Het signaal is geen besluit of lozingstoestemming; bij onvolledige gegevens volgt geen positief oordeel.
- Historische en ingevoerde lozingswateranalyses blijven gescheiden. Drie toetsingstabellen en kaart grondwaterkwaliteit/verspreiding; de kaart toont alle beschikbare peilbuizen, werkelijk getekende richtingindicaties en een dynamische legenda. Geen lege afzonderlijke verspreidingskaart of gefingeerde pluim.
- Per historisch overschrijdend filter leesbare afstand tot gebied, diepte, datum, stoffen, richting/pakket, reden van niet-bepaalbaarheid en interpretatie. Natuurlijke verplaatsingsafstand in de lozingsduur per scenario (technisch); alleen bij eenduidig gekoppeld onttrekkingspakket een specifieke rekenafstand in de korte versie. Geen berekening van werkelijke verspreiding door bemaling.
- Technisch rapport: aanvullend REGIS/GeoTOP/LHM/BRO GLD, waterstands-/kwelgegevens, riooltracé, pakketgebonden rekenbandbreedte, studies en peilbuizenoverzicht. Volledige analysebijlage optioneel.
- Afzonderlijke echte XLSX-export met werkbladen Metingen, Toetsingen, Onderzoeken en Verantwoording (meegenomen onderzoeken, originele grenssymbolen en waarden, relevante en vergelijkende normen, filters, coördinaten en bron-ID's). Export geheel lokaal; geen aanvraag- of analyseresultaten gepubliceerd.
- Tests: `node tests/transport.test.cjs` en `node tests/report.test.cjs`. De rapportlengte hangt af van hoeveelheid gegevens en kaartbeschikbaarheid.

## Versie 1.8.7 — stoffenvracht en inklapbare lozingscheck
- Hoofdstuk Totale stoffenvracht in beide rapporttypen en bij de beoordeling. Rekenvolume = ingevuld debiet × duur in uren. Massa per afzonderlijke stof, hoedanigheid en elementbasis; concentratie wordt eenheidcorrect naar kg/m³ omgerekend. Bij meerdere ingevoerde lozingswatermonsters is de bandbreedte een reeks scenario's over het volledige volume, geen statistische grens of optelling van monsternames. LT/GT blijven herkenbaar.
- Los historisch vrachtindicatiescenario: hoogste gerapporteerde waarde met aangetoonde overschrijding per stof/hoedanigheid, niet de feitelijk geloosde massa. Geen historische rapportagegrens als aangetoonde stofconcentratie. Geen sommering van overlappende somparameters of verschillende fracties. Extra Excel-werkblad Stoffenvracht (waarden, scenario's, bron en methode).
- Lozingscheck-knop naast Kaartlagen opent/sluit het rechterpaneel onafhankelijk van het kaartlagenpaneel; invoer en resultaten blijven behouden. De extra succesvinkjes rechts bij oppervlaktewaterlagen zijn verwijderd; laadfouten blijven zichtbaar.
- Test: `node tests/mass-load.test.cjs`, `node tests/panels.test.cjs` en bestaande rapport/stromingstests.

## Versie 1.8.8 — leesbare stroming en indicatieve verlagingscontour
- Beide rapporten tonen een begrijpelijke tabel met natuurlijke watersnelheid, afstand voor de lozingsduur, diepte en scenario-bandbreedte. Bij onbekende onttrekkingsdiepte betreft dit uitsluitend regionale modellagen; geen afgeleide snelheid voor het ondiepe grondwater. Technische pakketgegevens zijn verplaatst naar de technische bijlage. GeoTOP-lithologie en REGIS horizontale doorlatendheid worden onderscheiden; bij klei/organisch materiaal zonder zand in een REGIS-zandlaag is lokale verificatie nodig, geen eenduidige natuurlijke filterkoppeling.
- Per historisch overschrijdend filter: afstand tot werkgebied en indicatieve referentielocatie, filterdiepte/pakket, aangetoonde hogere stoffen, boven-/dwars-/benedenstroomse ligging, natuurlijke reistijd tot gebiedsgrens indien bepaalbaar, en afzonderlijk signaal bij een berekende verlagingscontour. Afstand tot een contour is geen invangbeoordeling.
- Optioneel Theis-verlagingsscenario: werk-/referentielocatie, werkelijk constant onttrekkingsdebiet en duur, filterhoogtes, verzadigde pakketdikte, gewenste verlaging, drempel voor de contour (instelbare rekenwaarde 0,05 m, geen wettelijke grens), bergingscoëfficiënt S (afgesloten pakket) of lokaal onderbouwde Sy (freatische linearisatie alleen bij maximaal 10% gewenste verlaging t.o.v. pakketdikte), REGIS K bij eenduidige passende laag of lokaal onderbouwde K. Geen automatische standaardberging; gebruiker bevestigt modelaannames. De gelijkwaardige puntonttrekking is gebaseerd op het werkgebied/zoeklocatie, niet op het lozingspunt.
- Theis: s = Q/(4*pi*T)*E1(r²*S/(4*T*t)), T = K*b; numerieke oplossing voor de gekozen drempel. Bronnen: https://pubs.usgs.gov/sir/2017/5017/sir20175017.pdf en https://pubs.usgs.gov/wri/wrir89-4201/pdf/wrir_89-4201_a.pdf. Geen feitelijke invangzone, verlaging bij bouwput, stoftransport of juridisch invloedsgebied; vereenvoudigd homogeen radiaal model zonder randinvloeden. Voor freatische linearisatie is de werkelijke kleine verlaging niet geverifieerd. Volume-equivalente afstand blijft alleen als afzonderlijke achtergrondinformatie.
- Contour op viewerkaart en aparte rapportkaart indien straal 0,01–5000 m; grotere/kleinere afstanden blijven als rekenresultaat zichtbaar maar zijn niet op kaart weergegeven. De grondwaterkwaliteitskaart blijft apart leesbaar. Controleer bron- en zoekbufferdekking; geen automatische uitbreiding of veiligheidsconclusie.
- Tests: node tests/pumping.test.cjs, node tests/transport.test.cjs, node tests/report.test.cjs.

## Versie 1.8.9 — Help & uitleg
- Knop naast Kaartlagen en Lozingscheck, met een scrollbare handleiding in de eigen huisstijl.
- Beschrijft het toepassingsgebied, de drie stappen van de lozingscheck, toetsuitkomsten en bronbeperkingen, grondwaterstroming, stoffenvracht, rapportage en lokaal opslaan/openen. Geen wijziging van toetscriteria of berekeningen.
- De handleiding staat los van de werkstappen; openen/sluiten (ook via Escape) behoudt de invoer en kaartselecties.

## Versie 1.9.0 — automatische zoekbuffer
- Standaard **Automatisch**, daarnaast Handmatig (1–1.000 m) en Geen buffer. De afstand is gemeten vanaf de grens van het geselecteerde plangebied.
- Automatisch: minimaal 100 m; bovenkant van het natuurlijke afstandsscenario alleen bij eenduidig gekoppelde onttrekkingslaag, berekende verlagingscontour (straal plus eventuele afstand van de referentie buiten het gebied) en geregistreerde verspreidingsrisicolocaties binnen 250 m worden meegewogen. Afronding naar boven op hele meters. Geen afleiding uit niet-representatieve diepere modelwaarden.
- Eerst stromings-/bemalings- en locatiesignalering (onafhankelijk van SAD); daarna SAD-kandidaten. Bij minder dan drie relevante onderzoeken met laboratoriummetingen na de ingestelde periode en eventuele oudere fallback wordt bij voldoende brondekking uitgebreid naar eerst 250, vervolgens 500 m. Bewuste uitsluitingen blijven behouden; reeds geladen SAD-objecten worden bij uitbreiding opnieuw ruimtelijk gefilterd zonder nieuw verzoek. Een bronfout of afgebroken raadpleging wordt niet gelijkgesteld aan weinig beschikbare onderzoeken.
- Operationele bovengrens 1.000 m voor incidentele browseropvraging. Als het scenario meer vereist, blijven adviesafstand én beperking zichtbaar in viewer en rapport; dit is geen volledige dekking. De screeningsafstand is geen wettelijke grens of invangzone.
- Modus, handmatige afstand, bemalingsparameters en bronselectie worden opgeslagen in lokaal JSON; oude bestanden met numerieke buffer worden behouden als handmatig of geen buffer. Wijzigingen in lozings-/bemalingsinvoer vragen nieuwe automatische toetsing. Rapporten en Excel vermelden gehanteerde buffer en onderbouwing.

## Versie 1.9.1 — locatiekaart op eerste rapportpagina

Het beknopte en technische rapport tonen een compacte BRT-locatiekaart met de begrenzing van het geselecteerde onderzoeksgebied, direct boven de samenvatting. Dezelfde kaart wordt opgenomen in Word. Zoekbuffer, meetpunten en lozingspunt bepalen de uitsnede niet. Bij uitval van de achtergrondkaart blijft de begrenzing zichtbaar.


## Versie 1.9.2 — grondwaterstreefwaarden en meetfractie

- BRO SAD-hoedanigheid 9 (opgeloste fractie) wordt voor eenduidig gekoppelde metalen geaccepteerd bij de vergelijking met grondwaterstreefwaarden. Geen gelijkstelling of omrekening naar totaal voor emissiereferenties (bodem/riool/oppervlaktewater) of HHNK-advies; de bestaande voorwaarden blijven gelden.
- Historische ondiepe/diepe streefwaarde: geldige filterstelling in m t.o.v. maaiveld is leidend (volledig t/m 10 m-mv: ondiep; volledig vanaf 10 m-mv: diep). Bij ontbrekende/afwijkende referentie of een filter over 10 m-mv worden beide beschikbare diepten als scenario beschouwd. Een bevestigde overschrijding vergt dan overschrijding van beide referenties; bij slechts één beschikbare referentie of uiteenlopende signalen geen bevestigde dieptespecifieke overschrijding. Rapportagegrenzen blijven onderscheiden. Algemene streefwaarden blijven van toepassing. De dieptekeuze in de interface geldt voor manueel ingevoerde analyses.
- Rapportages onderscheiden niet-vergelijkbare toetsingen, laboratoriummetingen zonder toepasselijke referentie en onzekere/rapportagegrensvergelijkingen. Geen aanvullende toetswaarden ingevuld.
- Casus SAD000000071198: peilbuis 13 (1,50–2,50 m-mv) 60 µg/l Ba, streefwaarde ondiep 50 µg/l; peilbuis 1 (zelfde diepte) 66 µg/l Ba, beide opgelost. Alleen peilbuis 13 ligt binnen het gekozen perceel Andijk K 3558 zonder zoekbuffer.

## Versie 1.9.3 — Nazca-onderzoeklinks

Onderzoeken in de lozingscheck kunnen lokaal aan het numerieke onderzoekID van OD NHN Nazca worden gekoppeld. Bij **Onderzoeken** kies je **Koppel Nazca-ID** (numeriek ID of volledige OD NHN-link), of importeer je een CSV met kolommen `BRO-ID;GUID;OnderzoekId` (BRO-ID of SIKB-GUID volstaat). Een koppeling is in de browser opgeslagen, zonder netwerkverzoeken of een openbare koppeltabel. Conflicterende koppelingen worden niet automatisch overschreven; de gebruiker kan deze per onderzoek herstellen. Download desgewenst de lokale tabel als sjabloon/backup of wis alle koppelingen. Browseropslag is niet gedeeld tussen gebruikers. De openbare BRO-gegevens bevatten géén intern numeriek Nazca-ID. De Nazca-accountrechten blijven ongewijzigd.

De tabel Beschikbare bodemonderzoeken bevat in het beknopte en technische PDF- en Word-rapport een klikbare **Open Nazca**-link waar een ID bekend is. Zonder koppeling staat er **Niet gekoppeld**. Er wordt nooit een andere omgevingsdienst of een onbekend ID gegokt.
