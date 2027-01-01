/* Run with node; optional REPORT_TEST_DIR writes mock exports for rendering. No external calls. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
global.window={};for(const f of ["well-report.js","report-insights.js","mass-load.js","pumping.js","search-buffer.js","transport.js","report.js","word-report.js","analysis-export.js"])eval(fs.readFileSync(path.join(__dirname,"..",f),"utf8"));
const I=window.ReportInsights,W=window.WellReport;
window.ReferenceCheck={display:v=>String(v),states:{above:"Hoger",below:"Niet hoger",censored:"Niet aangetoond",limit_high:"Niet aangetoond; rapportagegrens boven toetswaarde",none:"Niet vergelijkbaar"},evaluate:r=>({tests:r.mockTests||[],reason:"Geen referentie"})};
const mk=(substance,value,well,extra={})=>({broId:"SAD000000000001",well,wellId:well,filter:"1",filterId:"1",upper:"1.50",lower:"2.50",reference:"maaiveld",filterUnit:"m",date:"2025-05-01",sample:"MON-1",sampleId:"MON-1",substance,value,unit:"ug/l",type:"Laboratorium",parameter:substance,xy:well==="01"?[5.1236,52.1236]:[5.1238,52.1236],insideArea:false,distanceM:2,review:"nee",...extra});
const test=(key,state,v,label)=>({key,state,value:v,unit:"µg/l",label,relevant:true});
const rows=[mk("naftaleen","0.32","01",{mockTests:[test("riool","above",.2,"Riool"),test("hhnk","above",.2,"HHNK"),test("algemeen","above",.01,"Streefwaarde algemeen")]}),mk("benzeen","0.41","01",{mockTests:[test("algemeen","above",.2,"Streefwaarde algemeen")]}),mk("som xyleen-isomeren","3.1","01",{mockTests:[test("algemeen","above",.2,"Streefwaarde algemeen")]}),mk("tetrachlooretheen","0.2","02",{limit:"LT",mockTests:[test("algemeen","limit_high",.01,"Streefwaarde algemeen")]})];
for(let i=0;i<74;i++)rows.push(mk("stof "+i,"0.1",i%2?"01":"02",{mockTests:[test("algemeen","below",.2,"Streefwaarde algemeen")]}));
const transport={pending:false,status:"Indicatieve screening afgerond.",targetKnown:false,targetText:"Onttrekkingsfilter onbekend of niet eenduidig; geen reistijd.",o:{lo:.2,hi:.35},wells:[{filterKey:I.filterKey(rows[0]),reason:"Filter niet eenduidig in REGIS-zandlaag en LHM-pakket",xy:rows[0].xy}],scenarios:Array.from({length:9},(_,i)=>({label:"LHM WVP2 – eerste regionale pakket",layer:2,unit:"NUKRz"+(i+1),top:-3-i*2,bottom:-5-i*2,k:24,gradient:.255,gradientSource:"LHM 2011–2018",v:{low:.0077,mid:.0222,high:.0477,hasSd:true},material:"grof zand, fijn zand, klei"}))};
const data={date:"26-12-2026, 16:29",project:"TEST",activity:"Ontwatering / bronbemaling",route:"Schoonwaterriool",drainage:"Reguliere bronbemaling",depth:"Ondiep en diep",flow:"3",hours:840,durationValue:35,durationUnit:"days",coord:null,context:{route:"hem",act:"ont"},area:{geometry:{type:"Polygon",coordinates:[[[5.1235,52.1234],[5.1238,52.1234],[5.1238,52.1236],[5.1235,52.1236],[5.1235,52.1234]]]},label:"Voorbeeldperceel",size:1500,searchBuffer:50,rows,points:[],studyStats:{found:2,loaded:2,included:2,excluded:0,irrelevant:0,unknown:0,failed:0,pending:0},studies:[{id:"SAD000000000001",date:"2025-05-07",name:"Verkennend bodemonderzoek",state:"Meegenomen · 78 meetwaarden",relevant:true}],searchState:"ready",complete:true},transport,plus:{version:"1.9.3",signals:[["Grondwaterbeschermingsgebieden","Geen overlap met provinciale kaart"],["Historische verspreidingsrisico's","Geen geregistreerde risicolocaties"],["Kwetsbaar oppervlaktewater HHNK","Ontvangend water niet vastgesteld"]],representation:[["Monsterdatum","2025-05-01"],["Met bekende datum binnen 10 jaar","78 van 78"],["Binnen werkgebied / buffer","0 / 2 peilbuizen"]],sites:[],actual:[]},flowSituation:{origin:"Midden onderzoeksgebied",point:[5.1236,52.1236],model:[{layer:1},{layer:2,angle:218,compass:"ZW",head:-2.3,gradient:.25},{layer:3,angle:232,compass:"ZW",head:-2.2,gradient:.28}],local:{loaded:1,selected:2,from:"2025-12-26",to:"2026-12-26",results:[1,2,3].map(layer=>({layer,reason:"Geen gezamenlijke meetperiode"}))}},sewerNearby:{origin:"midden onderzoeksgebied",radius:250,point:[5.1236,52.1236],status:"PDOK: 100 leidingobjecten.",rows:[{type:"Schoonwaterriool",name:"1000-1",distance:20,source:"PDOK"},{type:"Vuilwaterriool",name:"1000-2",distance:30,source:"PDOK"}],autoTrace:{status:"5 topologisch verbonden kandidaat-lozingsobjecten; afvoer niet vastgesteld.",candidates:Array.from({length:5},(_,i)=>({name:"Uitlaat "+i,length:480+i,water:"Geometrische overlap niet-aangewezen oppervlaktewater",direction:"Niet bevestigd"}))}},result:[{title:"Schoonwaterriool",text:"Controleer het gemeentelijke omgevingsplan, voorwaarden en de feitelijke aansluiting."}]};
data.area.bufferInfo=window.SearchBuffer.plan({hydraulics:{naturalUpper:5.75}});window.SearchBuffer.extend(data.area.bufferInfo,1,true);data.area.bufferInfo.stages=[{buffer:100,qualifying:1,complete:true},{buffer:250,qualifying:4,complete:true}];window.SearchBuffer.extend(data.area.bufferInfo,4,true);data.area.searchBuffer=250;
data.plus.loads=window.MassLoad.calculate({flow:data.flow,hours:data.hours,area:data.area,context:data.context,actual:[{parameter:"999",name:"Teststof lozingswater",condition:"8",value:"1",unit:"mg/l"}],checks:(r,c)=>W.checks(r,c)});
const summary=I.summarize(data);
assert.equal(summary.status,"Verhoogde aandacht");
assert.equal(summary.uniqueSubstances.length,3);assert.equal(summary.higherWells,1);assert.equal(summary.details.length,1);assert.equal(summary.details[0].distance,"2 m buiten gebied");assert.equal(summary.details[0].linked,false);assert.equal(summary.details[0].angle,undefined);assert.ok(summary.details[0].interpretation.includes("niet uitgesloten"));
assert.equal(I.summarize({...data,area:{...data.area,rows:[],complete:false}}).status,"Onvoldoende informatie");
assert.ok(Math.abs(I.travel({low:.0077,mid:.0222,high:.0477},840).mid-.777)<.00001);
assert.equal(I.travel({low:1,mid:2,high:3},""),null);
const outdir=process.env.REPORT_TEST_DIR; if(outdir){fs.mkdirSync(outdir,{recursive:true});for(const name of ["wellMap","sewerMap","flowMap","autoTraceMap","logo","locationMap"]){const f=path.join(outdir,name+".json");if(fs.existsSync(f))data[name]=JSON.parse(fs.readFileSync(f,"utf8"))}}
data.locationMap ||= {width:1440,height:440,hex:"ffd8ffd9",source:"Groene contour: onderzoeksgebied. | BRT (grijs), PDOK / Kadaster"};
const short={...data,reportType:"short",includeAnalyses:true},technical={...data,reportType:"technical"},full={...technical,includeAnalyses:true};
const blocks=d=>window.getLozingReportBlocks(d),heads=d=>blocks(d).filter(x=>x.type==="heading"||x.type==="subheading").map(x=>x.text);
for(const d of [short,technical]){
 const b=blocks(d),summaryIndex=b.findIndex(x=>x.type==="heading"&&x.text==="Samenvatting en aandachtspunten");
 const mapIndex=b.findIndex(x=>x.type==="image"&&x.image===data.locationMap);
 assert.ok(mapIndex>=0&&mapIndex===summaryIndex-2,"Locatiekaart en bronregel direct boven samenvatting");
 assert.ok(b[mapIndex+1].text.includes("Groene contour: onderzoeksgebied"));
}
assert.ok(!blocks({...short,area:{...short.area,geometry:null},locationMap:null}).some(b=>b.type==="image"&&b.image===data.locationMap));
assert.ok(blocks({...short,locationMap:null}).some(b=>b.type==="para"&&b.text.startsWith("Locatiekaart niet beschikbaar")));
assert.ok(heads(short).includes("Totale stoffenvracht"));assert.ok(heads(technical).includes("Totale stoffenvracht"));assert.ok(blocks(short).some(b=>b.type==="table"&&b.rows.some(r=>r.join(" ").includes("2,52 kg"))));assert.ok(!heads(short).includes("Geohydrologische situatie"));assert.ok(heads(technical).includes("Geohydrologische situatie"));assert.ok(!heads(technical).some(x=>x.includes("Bijlage 3")));assert.ok(heads(full).some(x=>x.includes("Bijlage 3")));assert.ok(!heads(short).some(x=>x.includes("Bijlage 3")));
assert.ok(blocks(short).some(b=>b.type==="para"&&b.text.includes("Geen verspreidingspijlen")));
assert.ok(heads(short).includes("Grondwaterstroming en mogelijke invloed van verontreinigingen"));
assert.ok(heads(short).includes("Gehanteerde zoekbuffer voor bodemonderzoeken"));
assert.ok(blocks(short).some(b=>b.type==="table"&&b.rows.some(r=>r.join(" ").includes("Automatisch · 250 m"))));
assert.ok(blocks(short).some(b=>b.type==="table"&&b.rows.some(r=>r.join(" ").includes("100 → 250 m"))));
assert.ok(!heads(short).some(x=>x.startsWith("Technische bijlage")));
assert.ok(heads(technical).some(x=>x.startsWith("Technische bijlage")));
assert.ok(!blocks(short).some(b=>b.type==="table"&&b.headers.includes("Afstand in lozingsduur")));
const example={...transport,scenarios:[{unit:"NUKRz2",top:-31.1,bottom:-31.5,v:{low:10.4/365,mid:28.4/365,high:60/365},material:"klei"},{unit:"NUEEz2",top:-36.1,bottom:-39.6,v:{low:4.27/365,mid:11.5/365,high:24.1/365},material:"grof zand"}]};
const simple=I.flowOverview(example,840).rows;
assert.ok(simple.some(r=>r[0]==="Natuurlijke afstand in lozingsduur"&&r[1].includes("1,1–2,72 m")));
assert.ok(simple.some(r=>r[0]==="Ondiep / freatisch grondwater"&&r[1].includes("Niet afzonderlijk")));
assert.ok(simple.some(r=>r[0]==="Controle bodemopbouw"));
const d=window.PumpingScreen.scenario({pump:true,mode:"unconfined",modelConfirmed:true,top:-1,bottom:-2,q:3,h:840,b:5,storage:.2,lowering:.5,threshold:.05,localK:15},{point:[5,52],origin:"midden onderzoeksgebied (indicatief)"}).result;
const assessed={...data,reportType:"short",transport:{...transport,drawdown:{result:d},wells:[{...transport.wells[0],linked:true,refDistance:20,contourRelation:"Binnen berekende contour (kaartafstand)",drawdown:.1,position:"Bovenstrooms (indicatief)",angle:215,compass:"ZW",modelLayer:2,unit:"NUKRz1",time:{mid:257,min:100,max:500}}]}};
assert.ok(blocks(assessed).some(b=>b.type==="table"&&b.rows.some(r=>r.join(" ").includes("150 m vanaf"))));
assert.ok(blocks(assessed).some(b=>b.type==="table"&&b.rows.some(r=>r.join(" ").includes("Binnen berekende contour"))));
assert.ok(blocks(assessed).some(b=>b.type==="table"&&b.rows.some(r=>r.join(" ").includes("257 dagen centraal"))));
assert.ok(blocks(technical).some(b=>b.type==="table"&&b.headers.includes("Afstand in lozingsduur")));
for(const [name,d] of [["short",short],["technical",technical],["full",full],["assessed",assessed]]) {const bytes=window.makeLozingPdf(d);assert.ok(Buffer.from(bytes).toString().startsWith("%PDF"));if(outdir){fs.writeFileSync(path.join(outdir,name+".pdf"),bytes);fs.writeFileSync(path.join(outdir,name+".docx"),window.makeLozingWord(d));}}
const excel=window.makeLozingExcel(data);assert.equal(Buffer.from(excel).subarray(0,2).toString(),"PK");if(outdir)fs.writeFileSync(path.join(outdir,"analysis.xlsx"),excel);
console.log("Report, interpretation, optional annex and XLSX tests passed");

