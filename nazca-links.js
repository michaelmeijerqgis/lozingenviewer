/* Lokale koppeling van openbare BRO/SIKB-identificaties aan interne Nazca-onderzoekID's.
 * Geen netwerkverzoeken, geen wachtwoorden, geen koppeltabel in de repository. */
(()=>{
"use strict";
const KEY="odnhn-lozingenviewer:nazca-links:v1",BASE="https://odnhn.nazca4u.nl/bodem/DetailsPanel/Onderzoek/Default2.aspx",MAX=100000;
const trim=v=>String(v??"").trim(),bro=v=>/^SAD\d{12}$/.test(trim(v).toUpperCase())?trim(v).toUpperCase():"",guid=v=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(trim(v).replace(/^_/,""))?trim(v).replace(/^_/,"").toLowerCase():"";
const number=v=>/^[1-9]\d{0,14}$/.test(trim(v))?trim(v):"";
const url=v=>number(v)?BASE+"?memos=0&OnderzoekId="+number(v)+"&.nazca#":"";
function idFromInput(v){
 const n=number(v);if(n)return n;
 try{const u=new URL(trim(v));if(u.origin!==new URL(BASE).origin||u.pathname.toLowerCase()!==new URL(BASE).pathname.toLowerCase()||u.username||u.password||u.searchParams.getAll("OnderzoekId").length!==1)return "";return number(u.searchParams.get("OnderzoekId"));}catch{return "";}
}
function isUrl(v){const id=idFromInput(v);return !!id&&v===url(id);}
const keys=s=>[bro(s?.id||s?.broId),guid(s?.guid)].filter(Boolean);
let items=new Map(),storageOK=true;
try{
 const raw=localStorage.getItem(KEY);
 if(raw){const parsed=JSON.parse(raw);if(!Array.isArray(parsed)||parsed.length>MAX)throw Error("Ongeldige opgeslagen koppeltabel");for(const [k,v] of parsed){if(!(bro(k)||guid(k))||!number(v))throw Error("Ongeldige opgeslagen koppeling");items.set(bro(k)||guid(k),number(v));}}
}catch{items=new Map();storageOK=false;}
function persist(next){
 if(next.size>MAX)throw Error("Te veel koppelsleutels");
 items=next;try{localStorage.setItem(KEY,JSON.stringify([...items]));storageOK=true;}catch{storageOK=false;}
 return storageOK;
}
function resolve(st){const ids=[...new Set(keys(st).map(k=>items.get(k)).filter(Boolean))];return {id:ids.length===1?ids[0]:"",conflict:ids.length>1};}
function set(st,input){
 const ks=keys(st);if(!ks.length)throw Error("Geen geldige BRO-ID of SIKB-GUID.");
 const value=trim(input),id=idFromInput(value);if(value&&!id)throw Error("Ongeldig onderzoekID. Gebruik een positief numeriek ID of een link naar OD NHN Nazca.");
 const next=new Map(items);for(const k of ks)id?next.set(k,id):next.delete(k);return persist(next);
}
function clear(){return persist(new Map());}
function parseRows(input){
 let s=String(input??"").replace(/^\uFEFF/,"");s=s.replace(/^sep=[;,\t]\r?\n/i,"");
 if(s.length>8*1024*1024)throw Error("CSV is groter dan 8 MB.");
 const header=s.split(/\r?\n/,1)[0],sep=header.includes(";")?";":header.includes("\t")?"\t":",";
 const out=[];let row=[],cell="",quoted=false,closed=false;
 const endCell=()=>{row.push(cell);cell="";closed=false;};
 const endRow=()=>{endCell();if(row.some(v=>trim(v)))out.push(row);row=[];if(out.length>MAX+1)throw Error("Te veel CSV-regels.");};
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===sep){endCell();continue;}
  if(c==="\r"||c==="\n"){if(c==="\r"&&s[i+1]==="\n")i++;endRow();continue;}
  if(closed){if(c===" ")continue;throw Error("Ongeldige CSV-aanhalingstekens.");}
  if(c==='"'){if(cell.trim())throw Error("Ongeldige CSV-aanhalingstekens.");cell="";quoted=true;}else cell+=c;
 }
 if(quoted)throw Error("Onafgesloten CSV-veld.");if(cell.length||row.length||closed)endRow();return out;
}
const normalize=v=>trim(v).toLowerCase().replace(/[^a-z0-9]/g,"");
function importCSV(s){
 const rows=parseRows(s);if(!rows.length)throw Error("CSV is leeg.");
 const h=rows.shift().map(normalize),find=(...names)=>h.findIndex(v=>names.includes(v));
 const bi=find("broid","broidentificatie"),gi=find("guid","sikbid","sikbguid","sikb0101identificatie"),ni=find("nazcaid","onderzoekid","nazcaonderzoekid","onderzoekidnazca");
 if(ni<0||(bi<0&&gi<0))throw Error("Verwachte kolommen: BRO-ID en/of GUID, en OnderzoekId.");
 const next=new Map(items);let added=0;
 for(const [i,row] of rows.entries()){
  const b=bi>=0?trim(row[bi]):"",g=gi>=0?trim(row[gi]):"",n=number(row[ni]);
  if(!n||(!b&&!g)||(b&&!bro(b))||(g&&!guid(g)))throw Error("Ongeldige koppeling op gegevensregel "+(i+2)+".");
  for(const k of [bro(b),guid(g)].filter(Boolean)){if(next.has(k)&&next.get(k)!==n)throw Error("Conflicterend Nazca-ID op gegevensregel "+(i+2)+". Pas de bestaande koppeling eerst aan.");if(!next.has(k)){next.set(k,n);added++;}}
 }
 return {added,stored:persist(next),count:next.size};
}
function csv(){return "\uFEFFBRO-ID;GUID;OnderzoekId\r\n"+[...items].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[bro(k),guid(k),v].join(";")).join("\r\n")+"\r\n";}
window.NazcaLinks={bro,guid,url,idFromInput,isUrl,resolve,set,clear,importCSV,csv,get count(){return items.size},get stored(){return storageOK}};
})();
