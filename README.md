# Lozingenviewer OD NHN – eerste versie (2026)

Een zelfstandige statische Leaflet-viewer met uitsluitend openbare brongegevens. 
De bestaande grondverzetviewer wordt niet gewijzigd.

## Lokaal testen

Pak de ZIP uit. Open een terminal in de map met index.html en start bijvoorbeeld
`python -m http.server 8000`. Open http://localhost:8000. Het rechtstreeks openen
van index.html via file:// ondersteunt niet altijd het ophalen van GeoJSON.

**Voorlopig toegangswachtwoord:** Lozingen2026. Wijzig dit in config.js (password).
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
