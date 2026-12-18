"""Converteer de authentieke HHNK GIO's (RD New) zonder vereenvoudiging naar WGS84 GeoJSON.
Gebruik Python met GDAL/OSGeo (bijvoorbeeld de QGIS Python-omgeving).
"""
from pathlib import Path
import xml.etree.ElementTree as ET
import json
from osgeo import ogr, osr
root=Path(__file__).resolve().parents[1]
src=osr.SpatialReference(); src.ImportFromEPSG(28992); src.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
dst=osr.SpatialReference(); dst.ImportFromEPSG(4326); dst.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
ct=osr.CoordinateTransformation(src,dst)
ns={'gml':'http://www.opengis.net/gml/3.2','geo':'https://standaarden.overheid.nl/stop/imop/geo/'}
ids={'aangewezen':21438,'niet_aangewezen':21420,'kwetsbaar':21418,'beheergebied':21404}
manifest=[]
for key,id in ids.items():
    doc=ET.parse(root/'data/source'/f'{key}.gml')
    crs={e.attrib['srsName'] for e in doc.iter() if 'srsName' in e.attrib}
    assert crs=={'urn:ogc:def:crs:EPSG::28992'},(key,crs)
    name=doc.find('.//geo:naam',ns).text
    expr=doc.find('.//geo:FRBRExpression',ns).text
    feats=[]; n=0; invalid=0
    for i,element in enumerate(doc.findall('.//gml:Polygon',ns)):
        poly=ogr.Geometry(ogr.wkbPolygon)
        for ring in [element.find('gml:exterior/gml:LinearRing',ns),*element.findall('gml:interior/gml:LinearRing',ns)]:
            v=list(map(float,ring.find('gml:posList',ns).text.split()))
            assert len(v)%2==0
            ogrring=ogr.Geometry(ogr.wkbLinearRing)
            for x,y in zip(v[::2],v[1::2]): ogrring.AddPoint_2D(x,y)
            assert v[:2]==v[-2:]
            n+=len(v)//2
            poly.AddGeometry(ogrring)
        if not poly.IsValid(): invalid+=1
        assert poly.Transform(ct)==0
        g=json.loads(poly.ExportToJson(options=['COORDINATE_PRECISION=8']))
        feats.append({'type':'Feature','properties':{'categorie':name,'deel':i+1},'geometry':g})
    out={'type':'FeatureCollection','features':feats}
    (root/'data'/f'{key}.geojson').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
    manifest.append(dict(key=key,name=name,polygons=len(feats),vertices=n,invalid_source=invalid,expression=expr,publication=f'https://zoek.officielebekendmakingen.nl/dc-2025-{id}/1/html',gml=f'https://repository.officiele-overheidspublicaties.nl/Datacollecties/2025/dc-2025-{id}/1/gml/dc-2025-{id}.gml'))
    print(key,len(feats),n,'invalid polygonen bron:',invalid)
(root/'data/manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
