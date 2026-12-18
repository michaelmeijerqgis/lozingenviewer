/* BRO SAD: rechtstreeks gefilterde PDOK WMS, geen bulkdownload in de viewer. */
(() => {
"use strict";
const WMS="https://service.pdok.nl/tno/bro-milieuhygienisch-bodemonderzoek/wms/v1_0";
const SOURCE="https://www.pdok.nl/ogc-webservices/-/article/bro-milieuhygi%C3%ABnisch-bodemonderzoek-sad-";
const ATOM="https://service.pdok.nl/tno/bro-milieuhygienisch-bodemonderzoek/atom/index.xml";
const FILTER='<Filter xmlns="http://www.opengis.net/ogc"><PropertyIsEqualTo><PropertyName>type</PropertyName><Literal>peilbuis</Literal></PropertyIsEqualTo></Filter>';
const LAYER="sad_measurement_point", MIN_ZOOM=14, PIXELS=25, RADIUS=12;
let map,checkbox,status,layer,popup,controller,seq=0,querying=false;
const txt=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const unknown=v=>v==null||v===""?"Onbekend":String(v);
const e=(tag,cls="",text="")=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
const kv=(k,v)=>'<div class="gw-kv"><span>'+txt(k)+'</span><strong>'+txt(unknown(v))+'</strong></div>';
const link=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+txt(url)+'">'+txt(title)+'</a>';
function setHint(){
 if(!checkbox.checked)return;
 if(map.getZoom()<MIN_ZOOM)status.textContent="Zoom verder in (vanaf niveau "+MIN_ZOOM+").";
 else status.textContent="Klik op een rode peilbuis voor de meetpuntgegevens.";
}
function cancelQuery(){seq++;controller?.abort();controller=null;querying=false;}
function closePopup(){if(popup){map.closePopup(popup);popup=null;}}
function initSad(m){
 map=m;
 map.createPane("sadPoints");map.getPane("sadPoints").style.zIndex=440;
 layer=L.tileLayer.wms(WMS,{
  layers:LAYER,styles:"",format:"image/png",transparent:true,version:"1.1.1",uppercase:true,
  FILTER, minZoom:MIN_ZOOM,maxZoom:21,pane:"sadPoints",opacity:.95,
  attribution:"© PDOK / BRO SAD",noWrap:true
 });
 const outer=e("div","gw-layer");
 const label=e("label","layer-row");
 checkbox=e("input");checkbox.type="checkbox";
 const swatch=e("span","swatch");swatch.style.color="#a80000";swatch.style.background="#ff0000";
 label.append(checkbox,swatch,e("span","layer-text","Peilbuizen uit bodemonderzoek (BRO SAD)"));
 const detail=e("div","gw-layer-detail");detail.hidden=true;
 status=e("div","gw-layer-state");status.setAttribute("role","status");
 const caption=e("div","caption","Alleen als peilbuis geregistreerde SAD-meetpunten. Historische peilbuizen zijn niet noodzakelijk nog aanwezig. De laag wordt rechtstreeks door PDOK bijgewerkt.");
 const source=e("div","caption");source.innerHTML=link(SOURCE,"Bron / metadata")+" · "+link(ATOM,"Volledige dataset (ATOM)");
 detail.append(status,caption,source);outer.append(label,detail);
 const box=document.getElementById("gwLayers");
 // Plaats direct na de reguliere GMW-peilbuizen.
 const gmw=Array.from(box.querySelectorAll(".gw-layer")).find(n=>n.querySelector(".layer-text")?.textContent==="Peilbuizen (BRO GMW)");
 if(gmw)gmw.after(outer);else box.append(outer);
 checkbox.onchange=()=>{
  detail.hidden=!checkbox.checked;cancelQuery();closePopup();
  if(checkbox.checked){layer.addTo(map);setHint();}else map.removeLayer(layer);
 };
 layer.on("loading",()=>{if(checkbox.checked&&!querying&&map.getZoom()>=MIN_ZOOM)status.textContent="SAD-kaart laden…";});
 layer.on("tileerror",()=>{if(checkbox.checked&&!querying)status.textContent="Een of meer SAD-kaarttegels zijn niet beschikbaar.";});
 layer.on("load",()=>{if(!querying&&status.textContent==="SAD-kaart laden…")setHint();});
 map.on("zoomend",()=>{cancelQuery();closePopup();setHint();});
 // Stop een lopende query als de gebruiker het kaartbeeld verplaatst.
 map.on("dragstart",()=>{cancelQuery();closePopup();setHint();});
}
function infoUrl(center){
 const p=map.latLngToContainerPoint(center),h=PIXELS/2;
 const sw=L.CRS.EPSG3857.project(map.containerPointToLatLng(L.point(p.x-h,p.y+h)));
 const ne=L.CRS.EPSG3857.project(map.containerPointToLatLng(L.point(p.x+h,p.y-h)));
 return WMS+"?"+new URLSearchParams({
  SERVICE:"WMS",REQUEST:"GetFeatureInfo",VERSION:"1.1.1",LAYERS:LAYER,QUERY_LAYERS:LAYER,STYLES:"",
  FORMAT:"image/png",TRANSPARENT:"true",SRS:"EPSG:3857",BBOX:[sw.x,sw.y,ne.x,ne.y].join(","),
  WIDTH:String(PIXELS),HEIGHT:String(PIXELS),X:String(RADIUS),Y:String(RADIUS),INFO_FORMAT:"application/json",
  FEATURE_COUNT:"100",FILTER
 });
}
function pointsFromResponse(data,clicked){
 if(data.type!=="FeatureCollection"||!Array.isArray(data.features))throw Error("Geen geldige SAD-meetpunten");
 const crs=String(data.crs?.properties?.name||"");
 const mercator=crs.includes("3857");
 const geographic=/CRS84|4326|4258/.test(crs)||!crs;
 if(!mercator&&!geographic)throw Error("Onbekend coördinatenstelsel");
 const p=map.latLngToContainerPoint(clicked),seen=new Set(),out=[];
 for(const f of data.features){
  const v=f.properties||{};if(v.type!=="peilbuis"||f.geometry?.type!=="Point")continue;
  const [x,y]=f.geometry.coordinates||[];if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  const ll=mercator?L.CRS.EPSG3857.unproject(L.point(x,y)):L.latLng(y,x);
  const c=map.latLngToContainerPoint(ll),distance=Math.hypot(c.x-p.x,c.y-p.y);
  if(distance>RADIUS)continue;
  const id=f.id||v.identification||ll.toString()+v.name+v.date;
  if(seen.has(id))continue;seen.add(id);out.push({v,ll,distance});
 }
 return out.sort((a,b)=>a.distance-b.distance||String(b.v.date||"").localeCompare(String(a.v.date||"")));
}
function popupContent(items,limited){
 const content=e("div","gw-popup");
 content.append(e("h3","","Peilbuizen – BRO SAD"));
 const intro=e("p","caption",items.length+" peilbuisregistratie(s) nabij het aangeklikte punt."+(limited?" De bron bereikt de resultaatlimiet; zoom verder in.":""));
 content.append(intro);
 const picker=e("select","gw-picker");picker.setAttribute("aria-label","Kies een SAD-peilbuis");
 items.forEach((item,i)=>{const label=[item.v.name||"Naam onbekend",item.v.date||"datum onbekend",item.v.finalDepth?item.v.finalDepth+" m":""].filter(Boolean).join(" · ");const opt=e("option","",label);opt.value=String(i);picker.append(opt);});
 if(items.length>1)content.append(picker);
 const body=e("div","gw-popup-body");content.append(body);
 function show(){
  const item=items[Number(picker.value)||0],v=item.v;
  body.innerHTML=kv("Peilbuis / meetpunt",v.name)+kv("Datum meetpunt",v.date)+kv("Type",v.type)
   +kv("Einddiepte",v.finalDepth==null||v.finalDepth===""?"Onbekend":v.finalDepth+" m (bronreferentie)")
   +kv("Meetpuntidentificatie",v.identification)+kv("Coördinaten",item.ll.lat.toFixed(7)+", "+item.ll.lng.toFixed(7))
   +'<p class="caption">De einddiepte is geen filterdiepte. Deze WMS toont basiskenmerken, niet de gekoppelde grondwatermonsters en analyses. Een historisch meetpunt is niet noodzakelijk nog aanwezig.</p>'
   +'<p class="caption">'+link(SOURCE,"PDOK SAD")+" · "+link(ATOM,"Volledige gegevens (ATOM)")+'</p>';
 }
 picker.onchange=show;show();return content;
}
// Geeft true terug indien de kaartklik voor peilbuisinspectie gebruikt wordt.
// Bij geen peilbuis in de buurt blijft de normale lozingslocatiecheck beschikbaar.
async function inspectSadPoint(ev){
 if(!checkbox?.checked||map.getZoom()<MIN_ZOOM)return false;
 cancelQuery();const id=seq;
 closePopup();
 const aborter=controller=new AbortController();
 querying=true;status.textContent="Peilbuisgegevens ophalen…";
 const timeout=setTimeout(()=>aborter.abort(),8000);
 try{
  const res=await fetch(infoUrl(ev.latlng),{signal:aborter.signal});if(!res.ok)throw Error("HTTP "+res.status);
  const data=await res.json();
  if(id!==seq||!checkbox.checked)return true;
  const items=pointsFromResponse(data,ev.latlng);
  if(!items.length){status.textContent="Geen SAD-peilbuis nabij dit punt. Klik op een rood meetpunt.";return false;}
  popup=L.popup({maxWidth:420,minWidth:250,maxHeight:390}).setLatLng(items[0].ll).setContent(popupContent(items,data.features.length>=100)).openOn(map);
  status.textContent=items.length+" SAD-peilbuisregistratie(s) gevonden.";
  return true;
 }catch(err){
  if(id!==seq||!checkbox.checked)return true;
  status.textContent="SAD-gegevens niet opgehaald. Probeer opnieuw.";
  console.warn("BRO SAD",err);
  return true;
 }finally{clearTimeout(timeout);if(id===seq){querying=false;controller=null;}}
}
window.initSad=initSad;
window.inspectSadPoint=inspectSadPoint;
})();
