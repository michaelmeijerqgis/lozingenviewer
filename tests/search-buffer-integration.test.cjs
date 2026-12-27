/* Integration of the real area-check orchestration with simulated source responses. */
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.join(__dirname,".."),ids=new Map();
const $=id=>{if(!ids.has(id))ids.set(id,{value:"",textContent:"",hidden:false,disabled:false});return ids.get(id)};
$("studyBufferDistance").value="100";
let params={h:840},risk=[],calls=[],stages=[],gate=null,flowFinished=false,signalFinished=false,sourceFailure=false;
const win={TransportCheck:{bufferInputs:()=>params,bufferContext:async()=>{assert.equal(flowFinished,true);assert.equal(signalFinished,true);return {naturalUpper:5.75,naturalCentral:2.73};}},AssistPlus:{riskLocations:()=>risk}};
const context={window:win,document:{getElementById:$},console:{warn:()=>{},log:console.log},AbortController,DOMException,setTimeout,clearTimeout,fetch:async()=>({ok:true,json:async()=>({parameter:{},condition:{}})})};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root,"search-buffer.js"),"utf8"),context);
const geom={type:"Polygon",coordinates:[[[5,52],[5.001,52],[5.001,52.001],[5,52.001],[5,52]]]};
const idsFor=[1,2,3,4].map(n=>"SAD"+String(n).padStart(12,"0"));
const definition=idsFor.map((id,i)=>({id,date:"2025-01-01",name:"Onderzoek "+i}));const distances=[30,150,180,200];
context.mock={geom,definition,distances,calls,stages,checkFlow:async()=>{if(gate)await gate;flowFinished=true;},checkSignals:async()=>{signalFinished=true;},failure:()=>sourceFailure};
// Replace only the external source transport and DOM presentation, leaving real searchStudies, loadStage and selection functions.
let script=fs.readFileSync(path.join(root,"area-check.js"),"utf8");
script=script.replace(/\}\)\(\);\s*$/,`
 callbacks={changed(){},context:()=>({}),checkFlow:mock.checkFlow,checkSignals:mock.checkSignals};
 area={geometry:mock.geom,label:"Testgebied"};periodStart="";renderStudies=()=>{};renderResults=()=>{};
 request=async(url,opt)=>{
  if(url.includes("characteristics")){
   const body=JSON.parse(opt.body),b=body.area.boundingBox;
   // Infer the actual query extent from the exact latitude padding.
   const distance=Math.max(0,Math.round((52-b.lowerCorner.lat-.000015)*111132));mock.stages.push(distance);
   if(mock.failure())throw Error("bronfout");
   return distance<150?mock.definition.slice(0,2):mock.definition;
  }
  const id=url.split("/").pop();mock.calls.push(id);return id;
 };
 parseCharacteristics=items=>({items,limited:false});
 parseStudy=(id,st,g,codes,limit)=>{
  const d=mock.distances[mock.definition.findIndex(x=>x.id===id)],p={broId:id,well:"1",distanceM:d,distanceExact:d,insideArea:false,count:1,xy:[5,52]};
  return {locations:d<=limit?[p]:[],rows:d<=limit?[{...p,type:"Laboratorium",value:"1",review:"nee"}]:[],inside:0,nearby:d<=limit?1:0,noAnalyses:0,missing:0,outside:d<=limit?0:1};
 };
 window.__test={run:searchStudies,stop:stopStudies,exclude:id=>excludedStudies.add(id),mode:v=>{bufferMode=v;},clear:()=>{fullStudies.clear();pendingExclusions=[];resetData();}};
})();`);
vm.runInContext(script,context);
(async()=>{
 const t=win.__test;t.exclude(idsFor[0]);await t.run();
 let a=win.getAreaReport();assert.deepEqual(stages,[100,250]);assert.equal(a.searchBuffer,250);assert.equal(a.bufferInfo.qualifying,4);assert.equal(a.studyStats.included,3);assert.equal(a.studyStats.excluded,1);assert.equal(a.complete,true);assert.deepEqual(calls.slice().sort(),idsFor);assert.ok(a.studies.find(x=>x.id===idsFor[0]).excluded);
 params={h:1680};assert.equal(win.getAreaReport().bufferInfo.stale,true);assert.equal(win.getAreaReport().complete,false);
 // Recalculation with same geometry reuses parsed objects, preserves explicit exclusion.
 calls.length=0;stages.length=0;await t.run();assert.deepEqual(stages,[100,250]);assert.equal(calls.length,0);assert.equal(win.getAreaReport().studyStats.excluded,1);
 t.mode("manual");$("studyBufferDistance").value="180";stages.length=0;await t.run();a=win.getAreaReport();assert.deepEqual(stages,[180]);assert.equal(a.searchBuffer,180);assert.equal(a.studyStats.relevant,3);
 t.mode("none");stages.length=0;await t.run();assert.deepEqual(stages,[0]);assert.equal(win.getAreaReport().points.length,0);
 t.mode("auto");t.clear();sourceFailure=true;stages.length=0;await t.run();assert.deepEqual(stages,[100]);assert.equal(win.getAreaReport().complete,false);sourceFailure=false;
 // Cancellation during preflight must not start a later SAD query.
 t.clear();stages.length=0;gate=new Promise(()=>{});const pending=t.run();await new Promise(r=>setTimeout(r,5));t.stop();await pending;assert.deepEqual(stages,[]);assert.equal(win.getAreaReport().complete,false);assert.equal(win.getAreaReport().bufferInfo.interrupted,true);
 console.log("Integrated automatic query expansion, cache reuse, exclusions, stale inputs, manual/no buffer, failure and cancellation passed");
})().catch(err=>{console.error(err);process.exitCode=1;});
