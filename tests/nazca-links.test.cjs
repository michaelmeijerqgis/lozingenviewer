/* All IDs are fictional test values; never publish an internal Nazca mapping. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),root=path.join(__dirname,"..");
const load=f=>eval(fs.readFileSync(path.join(root,f),"utf8"));
let saved={};global.localStorage={getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=String(v)};global.window={};
load("nazca-links.js");let N=window.NazcaLinks;
const bro="SAD000000000001",gid="11111111-2222-4333-8444-555555555555",st={id:bro,guid:gid},id="1234567",href="https://odnhn.nazca4u.nl/bodem/DetailsPanel/Onderzoek/Default2.aspx?memos=0&OnderzoekId=1234567&.nazca#";
assert.equal(N.url(id),href);assert.ok(N.isUrl(href));
assert.equal(N.idFromInput(href.replace("#","&utm_source=chatgpt.com#")),id);
assert.equal(N.idFromInput("https://odijmond.nazca4u.nl/bodem/DetailsPanel/Onderzoek/Default2.aspx?OnderzoekId="+id),"");
assert.equal(N.idFromInput("https://odnhn.nazca4u.nl.evil.example/bodem/DetailsPanel/Onderzoek/Default2.aspx?OnderzoekId="+id),"");
assert.equal(N.idFromInput("javascript:alert(1)"),"");assert.equal(N.url("0"),"");assert.equal(N.url("1<script>"),"");
assert.equal(N.isUrl(href+"other"),false);assert.equal(N.resolve(st).id,"");
N.set(st,href);assert.equal(N.resolve({id:bro}).id,id);assert.equal(N.resolve({guid:gid}).id,id);assert.equal(N.count,2);
load("nazca-links.js");N=window.NazcaLinks;assert.equal(N.resolve(st).id,id,"Persisteert lokaal over herladen");
assert.throws(()=>N.importCSV("BRO-ID;OnderzoekId\n"+bro+";600"),/Conflicterend/);
assert.equal(N.resolve(st).id,id);
N.importCSV('\uFEFFBRO-ID;GUID;OnderzoekId\r\nSAD000000000002;;7654321\r\n;aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee;777\r\n');
assert.equal(N.resolve({id:"SAD000000000002"}).id,"7654321");assert.equal(N.resolve({guid:"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"}).id,"777");
const before=N.csv();assert.throws(()=>N.importCSV("BRO-ID,OnderzoekId\nSAD000000000003,6\nINVALID,10"),/Ongeldige/);assert.equal(N.csv(),before,"Import atomair");
assert.throws(()=>N.importCSV("BRO-ID;OnderzoekId\nSAD000000000003;https://evil.example"),/Ongeldige/);
N.clear();assert.equal(N.count,0);N.importCSV(before);assert.equal(N.resolve(st).id,id);
N.importCSV("BRO-ID;OnderzoekId\nSAD000000000004;444");assert.equal(N.resolve({id:"SAD000000000004",guid:gid}).conflict,true);
N.set({id:"SAD000000000004",guid:gid},"444");assert.equal(N.resolve({id:"SAD000000000004",guid:gid}).id,"444");
N.set(st,id);N.set(st,"");assert.equal(N.resolve(st).id,"");
N.set(st,id);
for(const f of ["well-report.js","report-insights.js","mass-load.js","report.js","word-report.js"])load(f);
const studies=Array.from({length:42},(_,i)=>({id:"SAD"+String(i+1).padStart(12,"0"),date:"2025-01-01",name:"Bodemonderzoek "+(i+1),state:"Meegenomen · 35 meetwaarden",relevant:true,nazcaId:i%3===0?String(1234567+i):""}));
const data={date:"01-01-2027",activity:"Ontwatering",route:"Nog onbekend",context:{route:"unknown"},area:{label:"Testgebied",rows:[],points:[],studies,complete:true,searchState:"ready"},result:[]};
for(const reportType of ["short","technical"]){
 const d={...data,reportType};
 const b=window.getLozingReportBlocks(d).find(b=>b.type==="table"&&b.headers.includes("Nazca"));
 assert.equal(b.rows[0][3],"Open Nazca");assert.equal(b.links[0][3],href);assert.equal(b.rows[1][3],"Niet gekoppeld");assert.equal(b.links[1][3],undefined);
 const pdf=window.makeLozingPdf(d),word=window.makeLozingWord(d);
 const text=Buffer.from(pdf).toString();assert.equal((text.match(/\/Subtype \/Link/g)||[]).length,14);
 assert.equal((text.match(/\/Annots \[/g)||[]).length>1,true);
 assert.match(text,new RegExp(Buffer.from(href).toString("hex")));
 const ws=Buffer.from(word).toString();assert.equal((ws.match(/TargetMode="External"/g)||[]).length,14);
 assert.match(ws,/OnderzoekId=1234567&amp;.nazca#/);
 if(process.env.REPORT_TEST_DIR){const dir=process.env.REPORT_TEST_DIR;fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,reportType+".pdf"),pdf);fs.writeFileSync(path.join(dir,reportType+".docx"),word);}
}
console.log("Nazca ID/URL validation, local storage, CSV import/backup/conflicts, real PDF links (multi-page) and Word relationships passed");
