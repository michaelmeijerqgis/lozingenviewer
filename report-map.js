/* PDF-kaarten: PDOK-BRT WMTS, WGS84-projectie in Web Mercator en lokale overlay.
 * Alle geometrieën en meetgegevens blijven in de browser. */
(function(){
"use strict";
const W=1440,H=900,TILE=256,BASE="https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/";
const GMW="https://api.pdok.nl/tno/bro-grondwatermonitoring-in-samenhang-karakteristieken/ogc/v1/collections/gm_gmw/items";
const valid=q=>Array.isArray(q)&&Number.isFinite(q[0])&&Number.isFinite(q[1]);
const polygons=g=>g?.type==="Polygon"?[g.coordinates]:g?.type==="MultiPolygon"?g.coordinates:[];
function contains(g,q){function ring(r){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}return polygons(g).some(p=>ring(p[0])&&!p.slice(1).some(ring));}
const bounds=pts=>pts.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]);
function world(p){const r=Math.PI/180;return[(p[0]+180)/360,(1-Math.asinh(Math.tan(Math.max(-85,Math.min(85,p[1]))*r))/Math.PI)/2];}
function extent(points,padX=280,padY=220,w=W,h=H){const a=points.filter(valid).map(world);if(!a.length)return null;const b=bounds(a),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,dx=Math.max(b[2]-b[0],.000003),dy=Math.max(b[3]-b[1],.000003);
 const z=Math.max(6,Math.min(19,Math.floor(Math.log2(Math.min((w-padX)/(dx*TILE),(h-padY)/(dy*TILE))))));const scale=TILE*2**z;const x0=cx*scale-w/2,y0=cy*scale-h/2;
 return {z,scale,x0,y0,width:w,height:h,project:p=>{const [x,y]=world(p);return [x*scale-x0,y*scale-y0];}};
}
async function timedFetch(url,ms){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error("HTTP "+r.status);return r;}finally{clearTimeout(t)}}
async function background(ctx,e){
 const W=e.width,H=e.height;
 ctx.fillStyle="#eef2ef";ctx.fillRect(0,0,W,H);
 const jobs=[];for(let x=Math.floor(e.x0/TILE);x<=Math.floor((e.x0+W)/TILE);x++)for(let y=Math.floor(e.y0/TILE);y<=Math.floor((e.y0+H)/TILE);y++)jobs.push({x,y});
 const result=await Promise.allSettled(jobs.map(async ({x,y})=>{const res=await timedFetch(BASE+e.z+"/"+x+"/"+y+".png",9000),img=await createImageBitmap(await res.blob());ctx.drawImage(img,x*TILE-e.x0,y*TILE-e.y0,TILE,TILE);img.close?.();}));
 const n=result.filter(r=>r.status==="fulfilled").length;return n===jobs.length?"BRT (grijs), PDOK / Kadaster":n?"BRT gedeeltelijk beschikbaar, PDOK / Kadaster":"Achtergrondkaart niet beschikbaar; geometrieën wel weergegeven";
}
function drawPath(ctx,coords,project,color,width,dash=[]){if(coords.length<2)return;ctx.beginPath();for(let i=0;i<coords.length;i++){const [x,y]=project(coords[i]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineJoin="round";ctx.lineCap="round";ctx.stroke();ctx.setLineDash([]);}
function polygon(ctx,poly,project){ctx.beginPath();for(const r of poly){r.forEach((q,i)=>{const [x,y]=project(q);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath()}ctx.fillStyle="#178a7a22";ctx.fill("evenodd");ctx.strokeStyle="#097a6c";ctx.lineWidth=4;ctx.stroke();}
function dot(ctx,x,y,color,r=10,shape="circle"){ctx.beginPath();if(shape==="diamond"){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();}else ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.stroke();}
function drawInfo(ctx,e,points,source){
 const W=e.width,H=e.height;
 ctx.font="20px Arial";ctx.fillStyle="#ffffffeb";ctx.fillRect(18,H-52,W-36,34);ctx.fillStyle="#20392e";ctx.fillText(source,30,H-28);
 const lat=points.filter(valid)[0]?.[1]||52.6,metersPerPixel=40075016.7*Math.cos(lat*Math.PI/180)/e.scale,approx=metersPerPixel*170,pow=10**Math.floor(Math.log10(approx)),meters=[1,2,5].map(x=>x*pow).filter(n=>n<=approx).at(-1)||pow,len=meters/metersPerPixel;
 ctx.fillStyle="#ffffffea";ctx.fillRect(18,18,Math.max(180,len+30),63);ctx.fillStyle="#26392c";ctx.font="bold 22px Arial";ctx.fillText(meters>=1000?meters/1000+" km":meters+" m",28,43);ctx.fillRect(28,57,len,5);ctx.fillRect(28,51,3,15);ctx.fillRect(28+len-3,51,3,15);
 ctx.fillStyle="#ffffffea";ctx.fillRect(W-75,18,57,79);ctx.fillStyle="#26392c";ctx.font="bold 24px Arial";ctx.fillText("N",W-55,44);ctx.beginPath();ctx.moveTo(W-47,48);ctx.lineTo(W-62,77);ctx.lineTo(W-47,68);ctx.lineTo(W-32,77);ctx.closePath();ctx.fill();
}
function drawWells(ctx,e,wells){
 const markers=wells.filter(w=>valid(w.xy)).map(w=>({w,xy:e.project(w.xy)}));
 const colorFor=state=>window.WellReport.COLORS[state==="uncertain"?"none":state];
 const order={above:0,limit_high:1,below:2,uncertain:3,none:4};markers.sort((a,b)=>order[a.w.state]-order[b.w.state]);
 const groups=[];for(const m of markers){let g=groups.find(g=>Math.hypot(g.xy[0]-m.xy[0],g.xy[1]-m.xy[1])<17);if(!g){g={xy:m.xy,list:[]};groups.push(g)}g.list.push(m);}
 const occupied=[{x:0,y:0,w:210,h:90},{x:W-90,y:0,w:90,h:110},{x:0,y:H-65,w:W,h:65}];let omitted=0;
 // Eerst alle werkelijke locaties tekenen, dan de labels waar ruimte is.
 for(const m of markers.slice().reverse())dot(ctx,m.xy[0],m.xy[1],colorFor(m.w.state),m.w.state==="above"?11:9,m.w.source==="GMW"?"diamond":"circle");
 for(const g of groups){const [x,y]=g.xy,items=g.list.map(m=>m.w),max=items[0],codes=items.slice(0,3).map(w=>w.code).join(", ")+(items.length>3?" +"+(items.length-3):"");
  let substances=[...new Set(items.flatMap(w=>w.substances))],label=codes;
  if(substances.length){let s=substances.slice(0,2).join(", ");if(s.length>34)s=s.slice(0,31)+"…";label+=": "+s+(substances.length>2?" +"+(substances.length-2):"");}
  ctx.font="bold 22px Arial";let width=Math.ceil(ctx.measureText(label).width+18),h=32;
  function place(){for(const [dx,dy] of [[15,-38],[15,9],[-width-15,-38],[-width-15,9],[-width/2,-55],[-width/2,24],[35,-60],[35,42],[-width-35,-60],[-width-35,42]]){const b={x:x+dx,y:y+dy,w:width,h};if(b.x<8||b.y<8||b.x+b.w>W-8||b.y+b.h>H-62||occupied.some(o=>b.x<o.x+o.w+4&&b.x+b.w+4>o.x&&b.y<o.y+o.h+4&&b.y+b.h+4>o.y))continue;return b;}return null;}
  let box=place();if(!box&&label!==codes){label=codes;width=Math.ceil(ctx.measureText(label).width+18);box=place();}
  if(!box){omitted+=items.length;continue;}occupied.push(box);ctx.strokeStyle="#344e42";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(Math.max(box.x,Math.min(x,box.x+box.w)),Math.max(box.y,Math.min(y,box.y+box.h)));ctx.stroke();ctx.fillStyle="#fffffff2";ctx.fillRect(box.x,box.y,box.w,box.h);ctx.strokeStyle=colorFor(max.state);ctx.strokeRect(box.x,box.y,box.w,box.h);ctx.fillStyle="#20372e";ctx.fillText(label,box.x+9,box.y+23);
 }
 return omitted;
}
function jpeg(canvas){const b64=canvas.toDataURL("image/jpeg",.88).split(",")[1];return Array.from(atob(b64),c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("");}
function drawTransport(ctx,e,t){
 let linked=false,local=false,pump=false;
 if(t&&!t.pending){

  for(const w of t.wells||[]){if(!valid(w.xy)||!valid(w.end)||!Number.isFinite(w.angle))continue;
   const color=w.linked?"#82368c":"#667b83",a=e.project(w.xy),b=e.project(w.end),v=Math.atan2(b[1]-a[1],b[0]-a[0]);if(Math.hypot(b[0]-a[0],b[1]-a[1])<8)continue;
   drawPath(ctx,[w.xy,w.end],e.project,color,5,[12,7]);ctx.beginPath();ctx.moveTo(b[0]-17*Math.cos(v-.48),b[1]-17*Math.sin(v-.48));ctx.lineTo(...b);ctx.lineTo(b[0]-17*Math.cos(v+.48),b[1]-17*Math.sin(v+.48));ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();
   if(w.linked)linked=true;else local=true;
  }
 }
 return {linked,local,pump};
}
/* Compacte locatiekaart voor de eerste rapportpagina. Uitsluitend het geselecteerde gebied,
 * zonder zoekbuffer, meetpunten of lozingspunt; ook bij uitval van BRT blijft de contour zichtbaar. */
async function locationMap(area){
 const polys=polygons(area?.geometry),pts=polys.flat(2).filter(valid);
 if(!pts.length)return null;
 const w=1440,h=440,e=extent(pts,300,150,w,h),canvas=document.createElement("canvas");
 canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");
 const source=await background(ctx,e);
 for(const poly of polys)polygon(ctx,poly,e.project);
 drawInfo(ctx,e,pts,source);
 return {width:w,height:h,hex:jpeg(canvas),source:"Groene contour: onderzoeksgebied. | "+source};
}
async function makeMap({area,wells=[],coord,trace,kind,transport}){
 const polys=polygons(area?.geometry),areaPts=polys.flat(2).filter(valid),wellPts=wells.map(w=>w.xy).filter(valid);let pts=kind==="trace"?[...(trace.path||[]).flat(),...(trace.startLines||[]).flat(),trace.origin,trace.outlet].filter(valid):[...areaPts,...wellPts];let outletIncluded=true;
 if(kind!=="trace"&&valid(coord)){if(!pts.length)pts.push(coord);else{const b=bounds(pts),dx=Math.max((b[2]-b[0])*.25,.00025),dy=Math.max((b[3]-b[1])*.25,.00015);if(coord[0]>=b[0]-dx&&coord[0]<=b[2]+dx&&coord[1]>=b[1]-dy&&coord[1]<=b[3]+dy)pts.push(coord);else outletIncluded=false;}}
 if(kind==="pump"){const d=transport?.drawdown?.result;if(!d||!valid(d.point)||d.radius<.01||d.radius>5000)return null;pts.push(...circlePoints(d.point,d.radius),d.point);}
 else if(kind!=="trace"&&transport&&!transport.pending)pts.push(...(transport.wells||[]).filter(w=>Number.isFinite(w.angle)&&valid(w.xy)&&valid(w.end)).flatMap(w=>[w.xy,w.end]));
 if(!pts.length)return null;const e=extent(pts),canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;const ctx=canvas.getContext("2d");const source=await background(ctx,e);
 let omitted=0,transportLegend={};
 if(kind==="trace"){for(const line of trace.startLines||[])drawPath(ctx,line,e.project,"#214c56",9);for(const line of trace.path||[])drawPath(ctx,line,e.project,"#009e8f",6);if(valid(trace.origin)){const q=e.project(trace.origin);dot(ctx,...q,"#334a55",12);}if(valid(trace.outlet)){const q=e.project(trace.outlet);dot(ctx,...q,"#ce7226",13,"diamond");}}
 else{for(const poly of polys)polygon(ctx,poly,e.project);if(kind==="pump"){const d=transport.drawdown.result;drawPath(ctx,circlePoints(d.point,d.radius),e.project,"#ad731a",4,[10,7]);dot(ctx,...e.project(d.point),"#ad731a",12,"diamond");transportLegend.pump=true;}else transportLegend=drawTransport(ctx,e,transport);if(outletIncluded&&valid(coord))dot(ctx,...e.project(coord),"#343e51",12,"diamond");omitted=drawWells(ctx,e,wells);}
 drawInfo(ctx,e,pts,source);
 return {width:W,height:H,hex:jpeg(canvas),source,outletIncluded,omitted,legend:{...transportLegend,states:[...new Set(wells.filter(w=>valid(w.xy)).map(w=>w.state==="uncertain"?"none":w.state))],gmw:wells.some(w=>w.source==="GMW"&&valid(w.xy)),sad:wells.some(w=>w.source!=="GMW"&&valid(w.xy)),area:polys.length>0,outlet:outletIncluded&&valid(coord)}};
}
const sewerColors={hem:"#1786c0",vuil:"#946024",gemengd:"#8547ab",overig:"#747d82"};
function circlePoints(q,r){const dx=r/(111195*Math.cos(q[1]*Math.PI/180)),dy=r/111195;return Array.from({length:73},(_,i)=>[q[0]+dx*Math.cos(i*Math.PI/36),q[1]+dy*Math.sin(i*Math.PI/36)]);}
function waterOverlay(ctx,e,pts){
 const b=bounds(pts),dx=(b[2]-b[0])*.4+.0001,dy=(b[3]-b[1])*.4+.0001,water=window.getReportWaterGeometries?.()||{},drawn=new Set();
 for(const [k,col] of [["aangewezen","#5b9dd9"],["niet_aangewezen","#4dcac6"]])for(const g of water[k]||[])for(const poly of polygons(g)){
  const bb=bounds(poly.flat().filter(valid));if(bb[0]>b[2]+dx||bb[2]<b[0]-dx||bb[1]>b[3]+dy||bb[3]<b[1]-dy)continue;
  ctx.beginPath();for(const ring of poly){ring.forEach((q,i)=>{const [x,y]=e.project(q);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath()}ctx.fillStyle=col+"76";ctx.fill("evenodd");ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();drawn.add(k);
 }
 return [...drawn];
}
async function sewerMap(n,area,automatic=false){
 const search=valid(n.point)?circlePoints(n.point,n.radius):[],a=n.autoTrace,lines=automatic?(a?.candidates||[]).flatMap(c=>c.path||[]):(n.lines||[]).flatMap(x=>x.lines),locations=automatic?(a?.candidates||[]).map(c=>c.pt):(n.rows||[]).map(c=>c.point);
 const pts=(automatic?[a?.origin,...(a?.startLines||[]).flat(),...lines.flat(),...locations]:[...search,...lines.flat(),...locations,n.point]).filter(valid);if(!pts.length)return null;
 const e=extent(pts,100,100),canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;const ctx=canvas.getContext("2d"),source=await background(ctx,e);
 const waters=waterOverlay(ctx,e,pts);
 if(automatic){
  for(const l of a.startLines||[])drawPath(ctx,l,e.project,"#214c56",11);
  for(const l of lines)drawPath(ctx,l,e.project,"#007f87",6);
  for(const [i,q] of locations.entries())if(valid(q)){const [x,y]=e.project(q);dot(ctx,x,y,"#ce7226",15,"diamond");ctx.font="bold 23px Arial";ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.strokeText(String(i+1),x+14,y-12);ctx.fillStyle="#442d1e";ctx.fillText(String(i+1),x+14,y-12);}
  if(valid(a.origin))dot(ctx,...e.project(a.origin),"#343e51",12);
 }else{
  for(const poly of polygons(area?.geometry))polygon(ctx,poly,e.project);
  if(search.length)drawPath(ctx,search,e.project,"#52675b",3,[10,7]);
  for(const x of n.lines||[])if(x.nearest)for(const l of x.lines)drawPath(ctx,l,e.project,"#303a3e",11);
  for(const x of n.lines||[])for(const l of x.lines)drawPath(ctx,l,e.project,sewerColors[x.kind]||sewerColors.overig,x.nearest?7:4);
  for(const r of n.rows||[])if(valid(r.point))dot(ctx,...e.project(r.point),sewerColors[r.type.startsWith("Schoon")?"hem":r.type.startsWith("Vuil")?"vuil":"gemengd"],10);
  if(valid(n.point))dot(ctx,...e.project(n.point),"#343e51",13,"diamond");
 }
 drawInfo(ctx,e,pts,source);
 return {width:W,height:H,hex:jpeg(canvas),source:source+" | PDOK / RIONED, GWSW (indien geladen) | HHNK GIO",legend:{waters,kinds:[...new Set((n.lines||[]).filter(x=>x.lines?.length).map(x=>x.kind||"overig"))],nearest:(n.lines||[]).some(x=>x.nearest&&x.lines?.length),point:valid(n.point),search:search.length>0,area:polygons(area?.geometry).length>0}};
}
function viewportBounds(e){const inverse=(x,y)=>[x/e.scale*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/e.scale)))*180/Math.PI];const a=inverse(e.x0,e.y0+H),b=inverse(e.x0+W,e.y0);return [a[0],a[1],b[0],b[1]];}
async function flowMap(s,area,wells=[]){
 const F=window.FlowModel;if(!F||!valid(s.point))return null;
 const layer=[2,3,1].find(k=>s.model?.some(m=>m.layer===k&&m.head!=null));if(!layer)return null;
 const d=await F.load(layer),local=s.local?.results?.find(x=>x.layer===layer),pts=[...circlePoints(s.point,850),s.point,...polygons(area?.geometry).flat(2),...(local?.rows||[]).map(r=>r.xy)].filter(valid),e=extent(pts,100,100),canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext("2d"),source=await background(ctx,e),bb=viewportBounds(e),col=F.COLORS[layer],labelled=[],metersPerPixel=40075016.7*Math.cos(s.point[1]*Math.PI/180)/e.scale;
 for(const l of F.contours(d,bb)){
  drawPath(ctx,l.coords,e.project,"#ffffff",5);drawPath(ctx,l.coords,e.project,col,3,[11,6]);
  const pp=l.coords.map(e.project),candidates=pp.flatMap((p,i)=>i?[[ (p[0]+pp[i-1][0])/2,(p[1]+pp[i-1][1])/2 ],p]:[p]);const xy=candidates.find(([x,y])=>x>200&&x<W-110&&y>95&&y<H-100&&!labelled.some(p=>Math.hypot(p[0]-x,p[1]-y)<125));
  if(xy){labelled.push(xy);ctx.font="bold 21px Arial";ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.strokeText(l.head+" m",xy[0],xy[1]);ctx.fillStyle=col;ctx.fillText(l.head+" m",xy[0],xy[1]);}
 }
 for(const a of F.arrows(d,bb,2))for(const l of F.arrowLines(a.xy,a.angle,Math.min(145,32*metersPerPixel)))drawPath(ctx,l,e.project,col,3);
 drawPath(ctx,circlePoints(s.point,2000),e.project,"#55635b",2,[8,9]);
 for(const poly of polygons(area?.geometry))polygon(ctx,poly,e.project);
 for(const w of wells)if(valid(w.xy)&&Math.hypot(...F.toRD(w.xy).map((v,i)=>v-F.toRD(s.point)[i]))<=2000&&w.source!=="GMW")dot(ctx,...e.project(w.xy),window.WellReport?.COLORS[w.state]||"#65706a",8);
 for(const r of local?.rows||[])dot(ctx,...e.project(r.xy),"#9c347e",11,"diamond");
 if(local?.angle!=null)for(const l of F.arrowLines(s.point,local.angle,Math.min(360,50*metersPerPixel))){drawPath(ctx,l,e.project,"#fff",9);drawPath(ctx,l,e.project,"#9c347e",5);}
 dot(ctx,...e.project(s.point),"#343e51",10,"diamond");
 drawInfo(ctx,e,pts,source);
 return {width:W,height:H,hex:jpeg(canvas),source:source+" | TNO-GDN / NHI-LHM, BRO GLD (indien bruikbaar)",layer,label:F.LABELS[layer],zoom:e.z};
}
async function gmw(area){
 const pts=polygons(area?.geometry).flat(2).filter(valid);if(!pts.length)return {points:[],status:"Geen onderzoeksgebied geselecteerd; GMW niet opgevraagd."};
 const b=bounds(pts),points=[],seen=new Set();let url=GMW+"?"+new URLSearchParams({bbox:b.join(","),limit:1000,f:"json"}),partial=false;
 try{for(let i=0;i<3&&url;i++){const r=await timedFetch(url,12000),d=await r.json();if(!Array.isArray(d.features))throw Error("Ongeldige GMW-respons");
  for(const f of d.features){const q=f.geometry?.coordinates,p=f.properties||{},id=p.bro_id||f.id;if(f.geometry?.type!=="Point"||!valid(q)||!contains(area.geometry,q)||!id||seen.has(id))continue;seen.add(id);points.push({source:"GMW",broId:id,well:id,wellId:id,xy:q.slice(0,2)});}
  const next=d.links?.find(l=>l.rel==="next")?.href;const candidate=next?new URL(next,url):null;url=candidate&&candidate.origin==="https://api.pdok.nl"&&candidate.pathname.includes("/collections/gm_gmw/items")?candidate.href:null;if(i===2&&url)partial=true;}
 return {points,status:points.length+" GMW-monitoringputten binnen gebied (geen kwaliteitstoetsing via SAD)."+(partial?" Bronlimiet bereikt.":"")};}
 catch(e){return {points,status:"GMW-raadpleging onvolledig of niet beschikbaar; "+points.length+" monitoringputten opgehaald."};}
}
async function logo(){try{const r=await timedFetch("vendor/odnhn-logo.jpg",5000),bytes=new Uint8Array(await r.arrayBuffer()),img=await createImageBitmap(new Blob([bytes],{type:"image/jpeg"}));const result={width:img.width,height:img.height,hex:Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")};img.close?.();return result}catch(e){return null}}
async function prepare(data){const logoTask=logo();const extra=await gmw(data.area);data.gmwStatus=extra.status;data.wells=window.WellReport.build([...(data.area?.points||[]),...extra.points],data.area?.rows||[],data.context||{});const tasks={locationMap:locationMap(data.area),wellMap:makeMap({area:data.area,wells:data.wells,coord:data.coord,kind:"wells",transport:data.transport})};if(data.transport?.drawdown?.result)tasks.pumpMap=makeMap({area:data.area,wells:data.wells,kind:"pump",transport:data.transport});if(data.reportType==="technical"&&data.trace?.origin&&data.trace?.path?.length)tasks.traceMap=makeMap({trace:data.trace,kind:"trace"});if(data.sewerNearby?.point)tasks.sewerMap=sewerMap(data.sewerNearby,data.area);if(data.reportType==="technical"&&data.sewerNearby?.autoTrace?.candidates?.length)tasks.autoTraceMap=sewerMap(data.sewerNearby,data.area,true);if(data.reportType==="technical"&&data.flowSituation?.point&&!data.flowSituation.busy)tasks.flowMap=flowMap(data.flowSituation,data.area,data.wells);const keys=Object.keys(tasks),results=await Promise.allSettled(Object.values(tasks));keys.forEach((k,i)=>data[k]=results[i]?.status==="fulfilled"?results[i].value:null);data.logo=await logoTask;return data;}
window.ReportMaps={prepare,extent,contains,world,sewerMap,flowMap,locationMap};
})();
