/* Automatic local groundwater exploration. No upload or bulk BRO downloads.
   Regional model and same-layer measured heads are reported separately. */
(function(){
"use strict";
const API="https://api.pdok.nl/tno/bro-grondwatermonitoring-in-samenhang-karakteristieken/ogc/v1/collections/",MAX=24,RADIUS=2000;
const F=()=>window.FlowModel,$=id=>document.getElementById(id);
let opts,map,layer,state=null,ctl=null,seq=0;
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length%2?b[(b.length-1)/2]:(b[b.length/2-1]+b[b.length/2])/2;};
const finite=v=>v!==null&&v!==""&&v!==undefined&&Number.isFinite(Number(v));
const coord=f=>f.geometry?.type==="Point"&&f.geometry.coordinates.every(Number.isFinite)?f.geometry.coordinates.slice(0,2):null;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const angleDiff=(a,b)=>Math.abs((a-b+540)%360-180);
function cross(o,a,b){return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);}
function hull(points){const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let lower=[],upper=[];for(const x of p){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),x)<=0)lower.pop();lower.push(x);}for(const x of p.slice().reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),x)<=0)upper.pop();upper.push(x);}return lower.slice(0,-1).concat(upper.slice(0,-1));}
function contains(poly,p){return poly.length>=3&&poly.every((x,i)=>cross(x,poly[(i+1)%poly.length],p)>=-1);}
function plane(rows){if(rows.length<3)return null;const n=rows.length,x=rows.reduce((s,p)=>s+p.rd[0],0)/n,y=rows.reduce((s,p)=>s+p.rd[1],0)/n,z=rows.reduce((s,p)=>s+p.head,0)/n;
 let xx=0,yy=0,xy=0,xz=0,yz=0;for(const p of rows){let a=(p.rd[0]-x)/1000,b=(p.rd[1]-y)/1000,c=p.head-z;xx+=a*a;yy+=b*b;xy+=a*b;xz+=a*c;yz+=b*c;}
 const det=xx*yy-xy*xy;if(det<=.05||det/((xx+yy)**2)<.015)return null;
 const dx=(xz*yy-yz*xy)/det,dy=(yz*xx-xz*xy)/det,gradient=Math.hypot(dx,dy),predict=p=>z+dx*(p[0]-x)/1000+dy*(p[1]-y)/1000,rmse=Math.sqrt(rows.reduce((s,p)=>s+(p.head-predict(p.rd))**2,0)/n);
 const start=F().wgs([x,y]),end=F().wgs([x-dx*100,y-dy*100]),angle=(Math.atan2((end[0]-start[0])*Math.cos(start[1]*Math.PI/180),end[1]-start[1])*180/Math.PI+360)%360;
 return {dx,dy,gradient,predict,rmse,angle};
}
function assess(rows,origin){if(rows.length<5)return {reason:"Minder dan vijf ruimtelijk verschillende, vergelijkbare peilbuizen."};const h=hull(rows.map(r=>r.rd));if(!contains(h,origin))return {reason:"Onderzoekslocatie ligt buiten het meetpuntenvlak."};const p=plane(rows);if(!p)return {reason:"Meetpunten liggen te veel op één lijn."};let loo=[],errors=[];for(let i=0;i<rows.length;i++){const a=plane(rows.filter((_,j)=>i!==j));if(!a)return {reason:"Gradiënt te gevoelig voor één peilbuis."};loo.push(angleDiff(a.angle,p.angle));errors.push(rows[i].head-a.predict(rows[i].rd));}
 const cv=Math.sqrt(errors.reduce((s,v)=>s+v*v,0)/errors.length),spread=Math.max(...rows.map(r=>dist(r.rd,origin)))/1000;
 if(p.gradient<.1||Math.max(...loo)>45||p.gradient*spread<2*cv)return {reason:"Stijghoogteverschil klein of richting onvoldoende stabiel.",rmse:p.rmse,cv,angleSpread:Math.max(...loo)};
 return {angle:p.angle,compass:F().compass(p.angle),gradient:p.gradient,head:p.predict(origin),rmse:p.rmse,cv,angleSpread:Math.max(...loo)};
}
function csvDays(csv,cutoff,end){const dates=new Map();for(const line of csv.split(/\r?\n/)){const a=(line.match(/"(?:[^"]|"")*"|[^,]+|(?<=,)(?=,)/g)||[]).map(x=>x.replace(/^"|"$/g,""));if(!/^\d{4}-\d{2}-\d{2}T/.test(a[0]||"")||!finite(a[1])||a[2]!=="goedgekeurd"||a[3]||a[4])continue;const d=a[0].slice(0,10),v=+a[1];if(d<cutoff||d>end||v< -100||v>100)continue;if(!dates.has(d))dates.set(d,[]);dates.get(d).push(v);}return new Map([...dates].map(([d,v])=>[d,median(v)]));}
function commonCohort(items,origin){
 const days=[...new Set(items.flatMap(x=>[...x.days.keys()]))].sort().reverse();
 for(const day of days){let cohort=items.filter(x=>x.days.has(day)).sort((a,b)=>dist(a.rd,origin)-dist(b.rd,origin)).slice(0,8);if(cohort.length<5)continue;
  // Try the fixed cohort first. Remove only the well with least shared date coverage,
  // never select by measured head or direction.
  while(cohort.length>=5){
   const min=new Date(Date.parse(day)-90*86400000).toISOString().slice(0,10);
   const common=[...cohort[0].days.keys()].filter(d=>d>=min&&d<=day&&cohort.every(x=>x.days.has(d))).sort();
   if(common.length>=3&&Date.parse(common.at(-1))-Date.parse(common[0])>=7*86400000){
    const rows=cohort.map(x=>({...x,days:undefined,head:median(common.map(d=>x.days.get(d)))}));
    const a=assess(rows,origin);return {...a,rows,dates:common.length,from:common[0],to:common.at(-1)};
   }
   cohort=cohort.slice().sort((a,b)=>[...a.days.keys()].filter(d=>d>=min&&d<=day).length-[...b.days.keys()].filter(d=>d>=min&&d<=day).length).slice(1);
  }
 }
 return {reason:"Geen gezamenlijke meetperiode: minimaal 3 gelijke meetdagen, verdeeld over minimaal 7 dagen, bij 5 peilbuizen."};
}
async function fetchJSON(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error("HTTP "+r.status);return r.json();}
async function features(k,b,signal){let u=API+k+"/items?"+new URLSearchParams({bbox:b.join(","),limit:1000,f:"json"}),out=[];for(let p=0;p<3&&u;p++){const j=await fetchJSON(u,signal);if(!Array.isArray(j.features))throw Error("Bronrespons ongeldig");out.push(...j.features);const next=j.links?.find(l=>l.rel==="next")?.href;u=next&&new URL(next,u).href.startsWith(API)?new URL(next,u).href:null;}return {features:out,partial:!!u};}
async function readCSV(url,signal){const u=new URL(url);if(u.origin!=="https://publiek.broservices.nl"||!/\/gm\/gld\/v1\/objectsAsCsv\/GLD\d+$/.test(u.pathname)||u.searchParams.get("observatietype")!=="regulier_beoordeeld")throw Error("Bronlink ongeldig");const r=await fetch(u,{signal});if(!r.ok)throw Error("HTTP "+r.status);let str="",size=0;const rd=r.body.getReader(),dec=new TextDecoder();try{while(true){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>6*1024*1024){await rd.cancel();throw Error("Reeks te groot");}str+=dec.decode(value,{stream:true});}return str+dec.decode();}finally{rd.releaseLock();}}
async function local(ds,p,signal){
 const q=F().toRD(p),dx=RADIUS/(111195*Math.cos(p[1]*Math.PI/180)),dy=RADIUS/111195,b=[p[0]-dx,p[1]-dy,p[0]+dx,p[1]+dy],now=new Date(),end=now.toISOString().slice(0,10),cutoff=new Date(now.getTime()-365*86400000).toISOString().slice(0,10);
 const [gl,tb,gw]=await Promise.all(["gm_gld","gm_gmw_monitoringtube","gm_gmw"].map(k=>features(k,b,signal)));
 const tubes=new Map(tb.features.map(x=>[String(x.properties?.gm_gmw_monitoringtube_pk),x.properties])),wells=new Map(gw.features.map(x=>[x.properties?.bro_id,x.properties]));
 const candidate=[];for(const f of gl.features){const a=f.properties||{},xy=coord(f);if(!xy||!a.research_last_date||a.research_last_date<cutoff||!a.series_fully_assessed_csv_url||a.under_review_time||+a.number_of_observations<3)continue;
  const rd=F().toRD(xy);if(dist(q,rd)>RADIUS)continue;const t=tubes.get(String(a.gm_gmw_monitoringtube_fk)),w=wells.get(t?.gmw_bro_id);if(!t||!w||w.local_vertical_reference_point!=="NAP"||w.under_review_time||w.well_removal_date||w.deregistration_time||String(t.tube_status||"").toLowerCase().includes("nietgebruik")||!finite(t.screen_top_position)||!finite(t.screen_bottom_position))continue;
  const top=+t.screen_top_position,bot=+t.screen_bottom_position,k=F().assign(ds,xy,top,bot);if(!k)continue;candidate.push({layer:k,xy,rd,well:w.bro_id,filter:t.tube_number,id:a.bro_id,top,bottom:bot,link:a.series_fully_assessed_csv_url,last:a.research_last_date});
 }
 candidate.sort((a,b)=>dist(a.rd,q)-dist(b.rd,q)||b.last.localeCompare(a.last));const unique=new Map();for(const c of candidate){const key=c.layer+"|"+c.well;if(!unique.has(key)&&![...unique.values()].some(v=>v.layer===c.layer&&dist(v.rd,c.rd)<2))unique.set(key,c);}
 const selected=[1,2,3].flatMap(k=>[...unique.values()].filter(c=>c.layer===k).slice(0,MAX/3));let failed=0;const loaded=[];
 for(let i=0;i<selected.length&&!signal.aborted;i+=4){await Promise.all(selected.slice(i,i+4).map(async c=>{try{const days=csvDays(await readCSV(c.link,signal),cutoff,end);if(days.size>=3)loaded.push({...c,days});}catch{failed++;}}));}
 const results=[1,2,3].map(k=>({...commonCohort(loaded.filter(c=>c.layer===k),q),layer:k}));
 return {radius:RADIUS,from:cutoff,to:end,selected:selected.length,loaded:loaded.length,failed,partial:gl.partial||tb.partial||gw.partial||unique.size>selected.length||signal.aborted||failed>0,results};
}
async function kwel(p,signal){const [x,y]=F().toRD(p),url="https://image.arcgisonline.nl/arcgis/rest/services/KEA/Kwel_en_infiltratie_huidig/ImageServer/identify?"+new URLSearchParams({geometry:JSON.stringify({x,y,spatialReference:{wkid:28992}}),geometryType:"esriGeometryPoint",returnGeometry:"false",returnCatalogItems:"false",f:"json"});try{const j=await fetchJSON(url,signal);return finite(j.value)?Number(j.value):null;}catch{return null;}}
async function wdm(p,signal){
 const [x,y]=F().toRD(p),bb=[x-50,y-50,x+50,y+50].join(","),base="https://service.pdok.nl/bzk/bro-grondwaterspiegeldiepte/wms/v2_0";
 return Object.fromEntries(await Promise.all(["GHG","GLG","GVG"].map(async k=>{try{
 const l="bro-grondwaterspiegeldieptemetingen-"+k,url=base+"?"+new URLSearchParams({SERVICE:"WMS",VERSION:"1.1.1",REQUEST:"GetFeatureInfo",LAYERS:l,QUERY_LAYERS:l,STYLES:"mediaan",SRS:"EPSG:28992",BBOX:bb,WIDTH:101,HEIGHT:101,X:50,Y:50,INFO_FORMAT:"application/json",FEATURE_COUNT:10});
 const j=await fetchJSON(url,signal),a=(j.features||[]).filter(f=>f.geometry?.type==="Point"&&finite(f.properties?.value_list)&&Math.abs(f.geometry.coordinates[0]-x)<=25.01&&Math.abs(f.geometry.coordinates[1]-y)<=25.01);
 const unique=[...new Set(a.map(f=>+f.properties.value_list))];return [k,unique.length===1&&Math.abs(unique[0])<10000?unique[0]:null];
 }catch{return [k,null];}})));
}
function clear(){seq++;ctl?.abort();ctl=null;state=null;layer?.clearLayers();render();opts?.changed?.();}
function render(){
 const box=$("flowResults"),status=$("flowStatus");if(!box||!status)return;box.replaceChildren();if(!state){status.textContent="Nog geen stromingsanalyse uitgevoerd.";return;}status.textContent=state.busy?"Geohydrologische situatie ophalen…":state.status;status.textContent+=" · "+state.origin;
 const node=(t,s)=>{let e=document.createElement(t);e.textContent=s;return e;};
 for(const m of state.model||[]){const c=node("div","");c.className="trace-card";c.append(node("strong",F().LABELS[m.layer]),node("p",m.head==null?"Geen modelwaarde (laag ontbreekt / buiten dekking).":m.head.toFixed(2)+" m NAP · "+(m.angle==null?"Richting niet bepaald":m.compass+" ("+Math.round(m.angle)+"°), "+m.gradient.toFixed(2)+" m/km")));box.append(c);}
 for(const a of state.local?.results||[]){const c=node("div","");c.className="trace-card";c.append(node("strong","BRO – "+F().LABELS[a.layer]),node("p",a.angle==null?a.reason:a.compass+" ("+Math.round(a.angle)+"°) · "+a.gradient.toFixed(2)+" m/km · "+a.rows.length+" peilbuizen · "+a.from+" t/m "+a.to));box.append(c);}
 if(state.local&&!state.busy)box.append(node("p","BRO: "+state.local.loaded+" bruikbare reeksen binnen 2 km (zoekperiode maximaal 365 dagen)."));if(state.wdm)box.append(node("p",["GHG","GLG","GVG"].map(k=>k+": "+(state.wdm[k]==null?"onbekend":state.wdm[k]+" cm-mv")).join(" · ")));if(state.kwel!=null)box.append(node("p","Kwel/wegzijging modelwaarde: "+state.kwel.toFixed(2)+" mm/dag (bronwaarde; zie kaartlegenda)."));
}
function draw(){if(!layer||!state)return;layer.clearLayers();for(const a of state.local?.results||[]){for(const r of a.rows||[])L.circleMarker([r.xy[1],r.xy[0]],{pane:"gwFlow",radius:5,color:F().COLORS[a.layer],weight:2,fillOpacity:.65}).bindTooltip(r.well+" / filter "+r.filter+" · "+r.head.toFixed(2)+" m NAP").addTo(layer);if(a.angle!=null)for(const l of F().arrowLines(state.point,a.angle,Math.min(350,F().mapArrowMeters(state.point[1],map.getZoom(),24))))L.polyline(l.map(q=>[q[1],q[0]]),{pane:"gwFlow",color:F().COLORS[a.layer],weight:3,opacity:.95}).bindTooltip("BRO indicatief: "+a.compass+" · "+F().LABELS[a.layer]).addTo(layer);}}
async function run(){const p=opts?.reference?.();if(!p){clear();return;}const point=[p.lng,p.lat],id=++seq;ctl?.abort();const controller=ctl=new AbortController(),time=setTimeout(()=>controller.abort(),45000);state={point,origin:p.origin,busy:true,model:[],kwel:null,wdm:null,local:null};layer?.clearLayers();render();opts.changed?.();try{
 const models=await Promise.allSettled([1,2,3].map(F().load));if(id!==seq)return;const ds=models.filter(r=>r.status==="fulfilled").map(r=>r.value);state.model=[1,2,3].map(k=>({layer:k,...(ds.find(d=>d.layer===k)?F().sample(ds.find(d=>d.layer===k),point):null)}));render();
 const [br,kw,wd]=await Promise.allSettled([ds.length===3?local(ds,point,controller.signal):Promise.reject(Error("Niet alle modelgrenzen geladen")),kwel(point,controller.signal),wdm(point,controller.signal)]);if(id!==seq)return;
 state.local=br.status==="fulfilled"?br.value:{results:[],partial:true,error:"BRO-analyse niet volledig beschikbaar."};state.kwel=kw.status==="fulfilled"?kw.value:null;state.wdm=wd.status==="fulfilled"?wd.value:null;
 state.status="Regionale modelwaarden en BRO-metingen zijn indicatief."+(state.local.partial?" Bronraadpleging beperkt of onvolledig.":"")+(state.local.error?" "+state.local.error:"");
 }catch(e){if(id===seq)state.status="Stromingsanalyse onvolledig; probeer opnieuw.";}finally{clearTimeout(time);if(id===seq){state.busy=false;ctl=null;render();draw();opts.changed?.();}}}
function init(m,o){map=m;opts=o;layer=L.layerGroup().addTo(map);map.on("zoomend",draw);if($("flowSearch"))$("flowSearch").onclick=run;render();}
window.FlowCheck={init,run,clear,report:()=>state,assess,plane,commonCohort,csvDays,local};
})();
