/* Regional groundwater model, TNO-GDN public LHM export. 250 m grid, cm NAP.
   Negative head gradient is an indication, not a local hydraulic simulation. */
(function(){
"use strict";
const LABELS={1:"LHM WVP1 – bovenste modellaag",2:"LHM WVP2 – eerste regionale pakket",3:"LHM WVP3 – tweede regionale pakket"};
const COLORS={1:"#9063b9",2:"#245d9c",3:"#a25b22"},SOURCE="TNO-GDN / NHI-LHM, Grondwaterstanden-in-Beeld (export 19-12-2026)",PERIOD="2011–2018 (langjarig LHM-referentievlak volgens NHI)";
const cache=new Map();
const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
// Kadaster RD polynomial approximation, meter-scale accuracy sufficient for 250 m cells.
function rd([lon,lat]){let p=.36*(lat-52.15517440),q=.36*(lon-5.38720621);return [155000+190094.945*q-11832.228*p*q-114.221*p*p*q-32.391*q*q*q-.705*p-.001*p*p*p*q-2.34*p*q*q*q-.608*p*p*p*q+148.345*p*p+59.788*p*p*p+.56*q*q*q*q,463000+309056.544*p+3638.893*q*q+73.077*p*p-157.984*p*q*q+59.788*p*p*p+.433*q-6.439*p*p*q*q-.032*p*q+.092*q*q*q*q-.054*p*p*p*q*q];}
// Standard RD inverse polynomial (degrees).
function wgs([x,y]){let p=(x-155000)*1e-5,q=(y-463000)*1e-5;return [5.38720621+(5260.52916*p+105.94684*p*q+2.45656*p*q*q-.81885*p*p*p+.05594*p*q*q*q-.05607*p*p*p*q+.01199*q-.00256*p*p*p*q*q+.00128*p*q*q*q*q+.00022*q*q-.00022*p*p+.00026*p*p*p*p*p)/3600,52.15517440+(3235.65389*q-32.58297*p*p-.2475*q*q-.84978*p*p*q-.06550*q*q*q-.01709*p*p*q*q-.00738*p+.00530*p*p*p*p-.00039*p*p*q*q*q+.00033*p*p*p*p*q-.00012*p*q)/3600];}
// Forward used only for indexing, use Newton refinement against accurate inverse.
function toRD(p){let a=rd(p);for(let i=0;i<3;i++){let b=wgs(a),dx=(p[0]-b[0])*111195*Math.cos(p[1]*Math.PI/180),dy=(p[1]-b[1])*111195;a=[a[0]+dx,a[1]+dy];}return a;}
function unpack(s,n){const v=atob(s);if(v.length!==n*2)throw Error("Ongeldig raster");const out=new Int16Array(n);for(let i=0;i<n;i++)out[i]=(v.charCodeAt(2*i)|v.charCodeAt(2*i+1)<<8)<<16>>16;return out;}
async function load(k){if(!LABELS[k])throw Error("Onbekende modellaag");if(!cache.has(k))cache.set(k,(async()=>{const r=await fetch("data/lhm-wvp"+k+".json.gz");if(!r.ok)throw Error("HTTP "+r.status);const buf=await r.arrayBuffer(),bytes=new Uint8Array(buf);const d=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).json():JSON.parse(new TextDecoder().decode(buf));if(d.layer!==+k||d.step!==250||d.cols!==240||d.rows!==400)throw Error("Onbekend rasterformaat");const n=d.cols*d.rows;for(const prop of ["head","top","bottom"])d[prop]=unpack(d[prop],n);return d;})().catch(e=>{cache.delete(k);throw e;}));return cache.get(k);}
function cell(d,p){const i=Math.floor((p[0]-d.xmin)/d.step),j=Math.floor((d.ymax-p[1])/d.step);return [i,j];}
function center(d,i,j){return [d.xmin+(i+.5)*d.step,d.ymax-(j+.5)*d.step];}
function value(d,i,j,key="head"){if(i<0||j<0||i>=d.cols||j>=d.rows)return null;const n=d[key][j*d.cols+i];return n===d.nodata?null:n/100;}
function compass(b){return ["N","NO","O","ZO","Z","ZW","W","NW"][Math.round(b/45)%8];}
function sample(d,xy){const [i,j]=cell(d,toRD(xy)),h=value(d,i,j),top=value(d,i,j,"top"),bottom=value(d,i,j,"bottom");if(h===null)return null;const e=value(d,i+1,j),w=value(d,i-1,j),n=value(d,i,j-1),s=value(d,i,j+1);let angle=null,grad=null;
 if([e,w,n,s].every(v=>v!==null)){const dx=(e-w)/(2*d.step),dy=(n-s)/(2*d.step);grad=Math.hypot(dx,dy);if(grad>=.0001){const p=center(d,i,j),end=wgs([p[0]-dx/grad*1000,p[1]-dy/grad*1000]),start=wgs(p);const lon=(end[0]-start[0])*Math.cos(start[1]*Math.PI/180),lat=end[1]-start[1];angle=(Math.atan2(lon,lat)*180/Math.PI+360)%360;}} 
 return {layer:d.layer,head:h,top,bottom,angle,gradient:grad===null?null:grad*1000,compass:angle===null?null:compass(angle)};}
function assign(ds,xy,top,bot){if(!Number.isFinite(top)||!Number.isFinite(bot)||top<bot)return null;const matches=ds.map(d=>sample(d,xy)).filter(s=>s&&s.top-s.bottom>=.25&&top<=s.top-.05&&bot>=s.bottom+.05);return matches.length===1?matches[0].layer:null;}
function arrow(d,i,j){const p=wgs(center(d,i,j)),s=sample(d,p);return s&&s.angle!==null?{...s,xy:p}:null;}
function arrows(d,bbox,spacing=4){const a=toRD([bbox[0],bbox[1]]),b=toRD([bbox[2],bbox[3]]),[i0,j1]=cell(d,a),[i1,j0]=cell(d,b);const st=Math.max(1,Math.ceil(spacing));const out=[];for(let j=Math.max(1,Math.floor(j0/st)*st);j<=Math.min(d.rows-2,j1+st);j+=st)for(let i=Math.max(1,Math.floor(i0/st)*st);i<=Math.min(d.cols-2,i1+st);i+=st){const x=arrow(d,i,j);if(x&&x.xy[0]>=bbox[0]&&x.xy[0]<=bbox[2]&&x.xy[1]>=bbox[1]&&x.xy[1]<=bbox[3])out.push(x);}return out;}
function contours(d,bbox){return d.contours.map(([head,ls])=>({head,coords:ls.map(wgs)})).filter(l=>!bbox||l.coords.some(p=>p[0]>=bbox[0]-.01&&p[0]<=bbox[2]+.01&&p[1]>=bbox[1]-.01&&p[1]<=bbox[3]+.01));}
function endpoint(p,angle,m){let a=angle*Math.PI/180;return [p[0]+m*Math.sin(a)/(111195*Math.cos(p[1]*Math.PI/180)),p[1]+m*Math.cos(a)/111195];}
function arrowLines(p,angle,m){const q=endpoint(p,angle,m),b=endpoint(q,angle+150,m*.35),c=endpoint(q,angle-150,m*.35);return [[p,q],[b,q,c]];}
let map,active=new Map();
function makeLayer(k){const group=L.layerGroup();let token=0,cached=null;const draw=()=>{if(!cached)return;group.clearLayers();const b=map.getBounds(),bb=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],zoom=map.getZoom(),spacing=Math.max(1,Math.ceil(2**(14-zoom))),meters=spacing*250*.65;
 for(const l of contours(cached,bb)){const line=L.polyline(l.coords.map(p=>[p[1],p[0]]),{pane:"gwFlow",color:COLORS[k],opacity:.58,weight:1.6,dashArray:"4 3"});line.bindTooltip(String(l.head)+" m NAP · "+LABELS[k]);line.addTo(group);}
 for(const a of arrows(cached,bb,spacing*2))for(const l of arrowLines(a.xy,a.angle,meters)){const path=L.polyline(l.map(p=>[p[1],p[0]]),{pane:"gwFlow",color:COLORS[k],weight:2.4,opacity:.9});path.bindTooltip(LABELS[k]+" · "+a.compass+" ("+Math.round(a.angle)+"°) · "+a.gradient.toFixed(2)+" m/km");path.addTo(group);}
 };group.on("add",()=>{const v=++token;load(k).then(d=>{if(v!==token)return;cached=d;draw();active.set(k,draw);group.fire("modelload");}).catch(e=>{if(v===token)group.fire("modelerror");});});group.on("remove",()=>{token++;active.delete(k);group.clearLayers();});return group;}
function init(m){map=m;map.createPane("gwFlow");map.getPane("gwFlow").style.zIndex=425;map.on("moveend zoomend",()=>{for(const draw of active.values())draw();});}
window.FlowModel={LABELS,COLORS,SOURCE,PERIOD,load,sample,assign,arrows,contours,compass,toRD,wgs,arrowLines,endpoint,init,makeLayer};
})();
