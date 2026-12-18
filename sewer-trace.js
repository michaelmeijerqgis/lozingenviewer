/* GWSW-topologie: uitsluitend exacte dataset- en knooppunt-ID's, nooit
 * een verbinding aannemen op basis van onderlinge afstand. */
(function(){
"use strict";
const end=s=>String(s||"").split("/").pop();
const prop=f=>f?.properties||{};
const dataset=f=>String(prop(f).dataset||"").trim();
const node=(f,id)=>dataset(f)&&String(id||"").trim()?dataset(f)+"|"+String(id).trim():null;
const featureKey=f=>node(f,prop(f).uri)|| (dataset(f)&&f.id?dataset(f)+"|feature:"+f.id:null);
const coord=q=>Array.isArray(q)&&q.length>=2&&Number.isFinite(q[0])&&Number.isFinite(q[1]);
const lines=f=>{const g=f?.geometry;if(g?.type==="LineString")return [g.coordinates.filter(coord)];if(g?.type==="MultiLineString")return g.coordinates.map(r=>r.filter(coord));return []};
const points=f=>{const g=f?.geometry;if(g?.type==="Point"&&coord(g.coordinates))return [g.coordinates];if(g?.type==="MultiPoint")return g.coordinates.filter(coord);return []};
const hwa=f=>{const p=prop(f),s=end(p.stelseltype),t=end(p.type);return !p.einddatum&&(["Hemelwaterstelsel","VerbeterdHemelwaterstelsel"].includes(s)||(["","Rioolstelsel"].includes(s)&&t==="Hemelwaterriool"))&&!["Mantelbuis","LozeLeiding","Kabel","Vuilwaterriool","GemengdRiool","GemengdRioolstelsel"].includes(t);};
const outKind=f=>{const p=prop(f),t=end(p.type),s=end(p.stelseltype);if(p.einddatum||!["","Rioolstelsel","Hemelwaterstelsel","VerbeterdHemelwaterstelsel"].includes(s))return null;return ["Uitlaatconstructie","Uitlaat","UitlaatPunt","Uitlaatpunt","Lozingspunt"].includes(t)?"uitlaat":t==="Overstortput"||t==="Overstort"||t==="ExterneOverstortput"?"overstort":null};
function distance(a,b){if(!coord(a)||!coord(b))return Infinity;let rad=Math.PI/180;return Math.hypot((a[0]-b[0])*111195*Math.cos((a[1]+b[1])/2*rad),(a[1]-b[1])*111195);}
function length(f){let n=Number(prop(f).lengte_leiding);if(n>0&&Number.isFinite(n))return n;return Math.max(0.01,lines(f).reduce((s,l)=>s+l.slice(1).reduce((t,q,i)=>t+distance(l[i],q),0),0));}
function link(f){const p=prop(f),a=node(f,p.uri_b),b=node(f,p.uri_e);return a&&b&&a!==b?{a,b,f,l:length(f),key:featureKey(f)}:null;}
function flattenPath(es){return es.flatMap(e=>lines(e.f).map(l=>l.map(q=>q.slice(0,2))));}
function trace(start,all,objects,{limit=20,origin}={}){
 const p=prop(start),startEdge=link(start),scope=dataset(start),valid=hwa(start);
 const uniq=new Map();for(const f of [start,...all]){const k=featureKey(f);if(k&&!uniq.has(k)&&hwa(f)&&dataset(f)===scope)uniq.set(k,f)}
 const adj=new Map(),edges=[],missing=[];const add=(n,e)=>{if(!adj.has(n))adj.set(n,[]);adj.get(n).push(e);};
 for(const f of uniq.values()){const e=link(f);if(!e){missing.push(f);continue;}edges.push(e);add(e.a,e);add(e.b,e);}
 const found=[],seen=new Set(),near=[];const anchor=origin||lines(start)[0]?.[0];
 for(const f of objects){const kind=outKind(f),key=featureKey(f),pts=points(f);if(!kind||!key||seen.has(key)||dataset(f)!==scope||!pts.length)continue;seen.add(key);const pt=pts.slice().sort((a,b)=>distance(a,anchor)-distance(b,anchor))[0];found.push({f,kind,key,pt:pt.slice(0,2),node:node(f,prop(f).uri),pointCount:pts.length,straight:distance(pt,anchor),typed:["Hemelwaterstelsel","VerbeterdHemelwaterstelsel"].includes(end(prop(f).stelseltype))});}
 const base={missing:missing.length,edges:edges.length,connected:0,totalMatches:0,results:[],nearby:[],reason:"",start:prop(start),startLines:lines(start).map(l=>l.map(q=>q.slice(0,2)))};
 if(!valid||!startEdge||!scope){base.reason="De geselecteerde leiding mist bruikbare aansluit-ID's of een eenduidig HWA-stelsel.";base.nearby=found.sort((a,b)=>a.straight-b.straight).slice(0,3).map(x=>({...x,connected:false}));return base;}
 // Dijkstra met beide uiteinden als start. Gaat om bereikbare topologie,
 // niet om een hydraulische stroomrichting; de hele gekozen leiding telt mee.
 const dist=new Map([[startEdge.a,0],[startEdge.b,0]]),prev=new Map(),closed=new Set(),queue=[[0,startEdge.a],[0,startEdge.b]];
 while(queue.length){queue.sort((a,b)=>b[0]-a[0]);const [d,u]=queue.pop();if(closed.has(u))continue;closed.add(u);
  for(const e of adj.get(u)||[]){if(e.key===startEdge.key)continue;const v=e.a===u?e.b:e.a,nd=d+e.l;if(nd<(dist.get(v)??Infinity)){dist.set(v,nd);prev.set(v,{u,e});queue.push([nd,v]);}}
 }
 base.connected=edges.filter(e=>closed.has(e.a)&&closed.has(e.b)).length;
 for(const f of found){
  if(!dist.has(f.node)){near.push({...f,connected:false});continue;}
  let cur=f.node,steps=[],direction={toward:0,against:0,unknown:0};
  while(prev.has(cur)){const {u,e}=prev.get(cur);steps.unshift({e,from:u,to:cur});cur=u;}
  // BOB-verhang uitsluitend als aanvullende indicatie; begin/eind is niet stroomrichting.
  const startFrom=cur===startEdge.a?startEdge.b:startEdge.a;
  for(const s of [{e:startEdge,from:startFrom,to:cur},...steps]){
   const pr=prop(s.e.f),b=pr.bob_beginpunt_leiding,e=pr.bob_eindpunt_leiding,t=end(pr.type);
   if(t!=="Hemelwaterriool"||b==null||e==null||b===""||e===""||!Number.isFinite(Number(b))||!Number.isFinite(Number(e))){direction.unknown++;continue;}
   const drop=(Number(b)-Number(e))*(s.from===s.e.a?1:-1);
   if(drop>0.02)direction.toward++;else if(drop< -0.02)direction.against++;else direction.unknown++;
  }
  const routeEdges=[startEdge,...steps.map(s=>s.e)],last=routeEdges.at(-1),endpoints=lines(last.f).flatMap(l=>l.length?[l[0],l.at(-1)]:[]);
  const gap=Math.min(...endpoints.map(q=>distance(q,f.pt)));
  base.results.push({...f,connected:true,length:startEdge.l+dist.get(f.node),lineCount:routeEdges.length,geometry:flattenPath(routeEdges),direction,gap});
 }
 base.results.sort((a,b)=>(a.kind==="uitlaat"?0:1)-(b.kind==="uitlaat"?0:1)||a.length-b.length);
 base.totalMatches=base.results.length;base.results=base.results.slice(0,limit);base.nearby=near.sort((a,b)=>a.straight-b.straight).slice(0,3);
 if(!base.results.length)base.reason="Geen geregistreerde uitlaat of overstort via exacte HWA-knooppunt-ID's bereikbaar in de opgehaalde gegevens.";
 return base;
}
// Geometrische klikselectie op schermcoördinaten. Niet gebruikt om netwerkverbindingen af te leiden.
function nearClick(features,click,project,tolerance=16,predicate=hwa){
 const found=new Map();for(const f of features){if(!predicate(f))continue;const key=featureKey(f)||String(f.id||prop(f).naam||JSON.stringify(f.geometry));let best=null;
  for(const l of lines(f))for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],p=project(a),q=project(b),dx=q[0]-p[0],dy=q[1]-p[1],t=Math.max(0,Math.min(1,((click[0]-p[0])*dx+(click[1]-p[1])*dy)/(dx*dx+dy*dy||1))),px=p[0]+t*dx,py=p[1]+t*dy,dist=Math.hypot(click[0]-px,click[1]-py);if(dist<=tolerance&&(!best||dist<best.distance))best={f,distance:dist,xy:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]};}
  if(best&&(!found.has(key)||found.get(key).distance>best.distance))found.set(key,best);
 }
 return [...found.values()].sort((a,b)=>a.distance-b.distance);
}
window.SewerTraceLogic={trace,hwa,outKind,distance,prop,lines,points,featureKey,nearClick};
})();
