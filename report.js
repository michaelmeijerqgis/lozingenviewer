/* Standalone PDF-export, geheel lokaal in de browser. A4, ingebouwde Helvetica-fonts. */
(function(){
"use strict";
const W=595.28,H=841.89,M=43,R=W-M;
const C={ink:[.10,.23,.26],teal:[.07,.32,.38],soft:[.93,.97,.97],line:[.80,.87,.87],muted:[.34,.43,.45],orange:[.65,.25,.12],amber:[.57,.36,.10],white:[1,1,1],pale:[.98,.96,.91]};
const clean=s=>String(s??"").replace(/μ/g,"µ").replace(/₀/g,"0").replace(/₁/g,"1").replace(/₂/g,"2").replace(/₃/g,"3").replace(/₄/g,"4").replace(/⁺/g,"+").replace(/⁻/g,"-").replace(/α/g,"alfa").replace(/β/g,"beta").replace(/γ/g,"gamma").replace(/→/g,"->").replace(/≤/g,"<=").replace(/≥/g,">=").replace(/≈/g,"ca.").replace(/[\r\n\t]/g," ");
const ext={"€":128,"‚":130,"ƒ":131,"„":132,"…":133,"†":134,"‡":135,"ˆ":136,"‰":137,"Š":138,"‹":139,"Œ":140,"Ž":142,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"™":153,"š":154,"›":155,"œ":156,"ž":158,"Ÿ":159};
const hex=s=>Array.from(clean(s),c=>{let n=c.charCodeAt(0);return (n<128||n>=160&&n<=255?n:ext[c]??63).toString(16).padStart(2,"0")}).join("");
const width=(s,size)=>Array.from(clean(s)).reduce((sum,c)=>sum+(/[ilI1.,:; !'|]/.test(c)?.30:/[MW@%]/.test(c)?.87:/[mw]/.test(c)?.76:/[A-Z]/.test(c)?.66:.54),0)*size;
function wrap(s,size,max){const words=clean(s).split(/\s+/),lines=[];let line="";for(let word of words){if(!word)continue;if(width(word,size)>max){if(line){lines.push(line);line=""}while(width(word,size)>max){let cut=1;while(cut<word.length&&width(word.slice(0,cut+1),size)<=max)cut++;lines.push(word.slice(0,cut));word=word.slice(cut);}line=word;}else if(!line)line=word;else if(width(line+" "+word,size)<=max)line+=" "+word;else{lines.push(line);line=word;}}if(line)lines.push(line);return lines.length?lines:[""];}
const rgb=a=>a.join(" "),num=n=>Number(n).toFixed(2);
function createPdf(data){
 const pages=[];let p=[],y=0;
 const text=(x,t,s,size=10,bold=false,color=C.ink)=>p.push("BT /"+(bold?"F2":"F1")+" "+size+" Tf "+rgb(color)+" rg 1 0 0 1 "+num(x)+" "+num(H-t)+" Tm <"+hex(s)+"> Tj ET");
 const rect=(x,t,w,h,fill,stroke)=>p.push((fill?rgb(fill)+" rg ":"")+(stroke?rgb(stroke)+" RG .7 w ":"")+[x,H-t-h,w,h].map(num).join(" ")+" re "+(fill&&stroke?"B":fill?"f":"S"));
 const line=(x,t,x2,t2,color=C.line)=>p.push(rgb(color)+" RG .6 w "+num(x)+" "+num(H-t)+" m "+num(x2)+" "+num(H-t2)+" l S");
 const circle=(x,t,r,color)=>{const a=r*.5522847498,Z=H-t;p.push(rgb(color)+" rg "+num(x+r)+" "+num(Z)+" m "+[x+r,Z+a,x+a,Z+r,x,Z+r].map(num).join(" ")+" c "+[x-a,Z+r,x-r,Z+a,x-r,Z].map(num).join(" ")+" c "+[x-r,Z-a,x-a,Z-r,x,Z-r].map(num).join(" ")+" c "+[x+a,Z-r,x+r,Z-a,x+r,Z].map(num).join(" ")+" c f")};
 function newPage(){if(p.length)pages.push(p);p=[];rect(0,0,W,74,C.teal);text(M,31,"Omgevingsdienst Noord-Holland Noord",11,false,C.white);text(M,53,"Lozingscheck",20,true,C.white);text(R-132,28,"INTERNE RAADPLEEGHULP",8,true,C.white);y=98;}
 function need(h){if(y+h>H-53)newPage()}
 function heading(s){need(35);y+=5;text(M,y,s,13,true,C.teal);y+=11;line(M,y,R,y);y+=15;}
 function para(s,{size=10,bold=false,color=C.ink,x=M,max=R-M,leading=14,after=7}={}){for(const t of wrap(s,size,max)){need(leading);text(x,y,t,size,bold,color);y+=leading;}y+=after;}
 function kv(k,v){const l=wrap(v||"Onbekend",10,R-M-137);need(Math.max(19,l.length*13+6));text(M,y,k,9,true,C.muted);for(let i=0;i<l.length;i++)text(M+137,y+i*13,l[i],10,false);y+=Math.max(19,l.length*13+6);}
 function banner(s){const lines=wrap(s,10,R-M-24);need(lines.length*14+25);rect(M,y-13,R-M,lines.length*14+15,C.soft,C.line);lines.forEach((v,i)=>text(M+12,y+i*14,v,10,true,C.teal));y+=lines.length*14+14;}
 const ref=window.ReferenceCheck,ctx=data.context||{},area=data.area||{rows:[]};const rows=area.rows||[];
 newPage();text(M,y,"Rapport locatie en grondwaterkwaliteit",15,true,C.ink);y+=23;kv("Datum / tijd",data.date);if(data.project)kv("Zaaknummer / project",data.project);
 heading("Uitgangspunten");
 kv("Activiteit",data.activity);kv("Lozingsroute",data.route);if(ctx.act==="ont")kv("Type drainage",data.drainage);
 kv("Debiet",data.flow!==""?data.flow+" m³/u":"Onbekend");kv("Duur",data.hours!==""?data.hours+" uur":"Onbekend");if(data.flow!==""&&data.hours!==""&&Number.isFinite(+data.flow*+data.hours)&&+data.flow>=0&&+data.hours>=0)kv("Totaal volume",new Intl.NumberFormat("nl-NL",{maximumFractionDigits:2}).format(+data.flow*+data.hours)+" m³");
 kv("Streefwaarden",data.depth);
 heading("Locatie en onderzoeksgebied");
 kv("Lozingspunt",data.coord?data.coord[1].toFixed(6)+", "+data.coord[0].toFixed(6)+" (WGS84)":"Niet geselecteerd");
 for(const [k,v] of data.locations||[])kv(k,v);
 kv("Onderzoeksgebied",area.label);if(area.size!=null)kv("Oppervlakte",Math.round(area.size).toLocaleString("nl-NL")+" m² (indicatief)");
 // Schematische ligging: geen claims over niet-opgenomen basemap of leidingnet.
 const polys=area.geometry?.type==="Polygon"?[area.geometry.coordinates]:area.geometry?.type==="MultiPolygon"?area.geometry.coordinates:[];
 const points=[...polys.flat(2),...(data.coord?[data.coord]:[])].filter(q=>Array.isArray(q)&&q.length>=2&&q.every(Number.isFinite));
 if(points.length){
  need(167);const top=y-6,ww=R-M,hh=137;rect(M,top,ww,hh,C.soft,C.line);
  const mean=points.reduce((s,q)=>s+q[1],0)/points.length,cos=Math.cos(mean*Math.PI/180),xs=points.map(q=>q[0]*cos),ys=points.map(q=>q[1]);const minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys);
  const scale=Math.min((ww-64)/Math.max(maxx-minx,0.00006),(hh-42)/Math.max(maxy-miny,0.00006));
  const project=q=>[M+ww/2+(q[0]*cos-(minx+maxx)/2)*scale,top+hh/2+((miny+maxy)/2-q[1])*scale];
  for(const poly of polys){let parts=[];for(const ring of poly){if(!ring.length)continue;const coords=ring.map(project);parts.push(coords.map((q,i)=>num(q[0])+" "+num(H-q[1])+(i?" l":" m")).join(" ")+" h");}p.push(rgb([.70,.87,.85])+" rg "+rgb(C.teal)+" RG 1.1 w "+parts.join(" ")+" B*");}
  if(data.coord){const q=project(data.coord);circle(q[0],q[1],4,C.orange);}
  text(R-23,top+15,"N",9,true,C.teal);line(R-21,top+29,R-21,top+17,C.teal);text(M+9,top+hh-9,"Onderzoeksgebied (groen)     Lozingspunt (oranje)",8,false,C.muted);
  y=top+hh+13;para("Schematische ligging zonder achtergrondkaart; niet bedoeld als maatvaste grensbepaling.",{size:8,color:C.muted,leading:11,after:5});
 }
 heading("Samenvatting grondwaterkwaliteit");
 para(area.status||"Geen brongegevens opgehaald.");
 if(!area.complete)para("De raadpleging is niet volledig of niet uitgevoerd. Dit is geen bewijs voor schone grondwaterkwaliteit.",{color:C.orange,bold:true});
 if(ref?.data&&rows.length){const a=ref.summarize(rows,ctx);banner(a.above+" hoger dan referentie  |  "+a.uncertain+" onzeker  |  "+a.below+" niet hoger / onder rapportagegrens  |  "+a.not_comparable+" niet vergelijkbaar");if(a.anomalous.length)para("Aandachtspunten: "+a.anomalous.join(", "));}
 else para("Er zijn geen toetsbare historische analyseresultaten beschikbaar of de toetswaardentabel is niet geladen.",{color:C.muted});
 para("De aangeleverde Excel-waarden worden als afzonderlijke beoordelingsreferenties gebruikt. Streefwaarden zijn geen emissiegrenswaarden. Historische meetwaarden zijn geen analyse van het werkelijk te lozen water.");
 heading("Resultaten en aandachtspunten");
 for(const r of data.result||[]){para(r.title,{bold:true,size:10,after:2});para(r.text);}
 if((data.ruleTable||[]).length){heading("Grenswaarden volgens gekozen HHNK-watercategorie");for(const [a,b] of data.ruleTable)kv(a,b);}
 if(area.studies?.length){heading("Geraadpleegde SAD-onderzoeken");
  for(const st of area.studies)para(st.id+"  |  "+(st.date||"datum onbekend")+"  |  "+st.state+"  |  "+(st.name||""),{size:9,leading:12,after:2});
 }
 if(rows.length){
  newPage();heading("Bijlage – historische analyseresultaten");para("Alle opgehaalde grondwatermetingen, ongeacht het zoekfilter in de viewer. Kolommen gemarkeerd met * horen bij de gekozen route of streefwaarde-instelling. Overige waarden zijn uitsluitend ter vergelijking.",{size:9,color:C.muted});
  const sorted=rows.slice().sort((a,b)=>{const rank=r=>ref?.severity(ref.evaluate(r,ctx))==="above"?0:ref?.severity(ref.evaluate(r,ctx))==="uncertain"?1:2;return rank(a)-rank(b)||String(b.date).localeCompare(String(a.date))||String(a.substance).localeCompare(String(b.substance))});
  for(const r of sorted){
   const e=ref?.evaluate(r,ctx),signal=e&&ref.severity(e),val=(r.limit==="LT"?"< ":r.limit==="GT"?"> ":r.limit?r.limit+" ":"")+(r.value||"Geen waarde")+" "+(r.unit||"");
   const title=r.substance+"  |  "+val;
   const source=[r.broId,r.date||"Datum onbekend","Peilbuis "+(r.well||"?"),"Filter "+(r.upper||"?")+" - "+(r.lower||"?")+" "+(r.filterUnit||"m")+" "+(r.reference||""),"Monster "+(r.sample||"?"),r.conditionLabel,r.type].filter(Boolean).join(" · ");
   const tlines=wrap(title,10,R-M-18),slines=wrap(source,8,R-M-18);
   const tests=e?.tests||[],lines=tests.flatMap(t=>wrap((t.relevant?"* ":"  ")+t.label+": "+ref.display(t.value)+" "+t.unit+"  |  "+ref.states[t.state]+(t.reason?" ("+t.reason+")":""),8.5,R-M-20).map(l=>({l,t})));
   if(r.officialComparison){const o=r.officialComparison;const lbl=o.state==="above"?"Hoger":o.state==="uncertain"?"Onzeker":o.state==="censored"?"Onder rapportagegrens":"Niet hoger";for(const l of wrap("HHNK tabel 3.1/3.2 (historische referentie): "+o.reference+" | "+lbl+(o.indicative?" (saneringsreferentie voor ontwatering)":""),8.5,R-M-20))lines.push({l,t:{state:o.state,relevant:true}});}
   const blockH=15+tlines.length*13+slines.length*11+Math.max(1,lines.length)*12+9;
   need(Math.min(blockH, H-150));const start=y-11;rect(M,start,R-M,Math.min(blockH, H-53-start),signal==="above"?C.pale:C.soft,C.line);
   for(const l of tlines){text(M+9,y,l,10,true,signal==="above"?C.orange:C.ink);y+=13;}
   for(const l of slines){text(M+9,y,l,8,false,C.muted);y+=11;}
   if(lines.length){for(const {l,t} of lines){text(M+9,y,l,8.5,t.state==="above"&&t.relevant,t.state==="above"?C.orange:t.state==="uncertain"?C.amber:C.ink);y+=12;}}
   else{text(M+9,y,e?.reason||"Geen toetsing beschikbaar",8.5,false,C.muted);y+=12;}
   y+=13;
  }
 }
 heading("Bronnen en verantwoording");
 para("Toetswaarden: aangeleverd Excel-bestand, tabblad stoffen_concentraties_grondwate. Alleen eenduidig gekoppelde parameters, passende eenheden en hoedanigheden zijn numeriek vergeleken. Geen automatische berekening van ongedefinieerde somparameters.");
 para("BRO SAD: https://publiek.broservices.nl/sq/sad/v1/  |  Kadastrale kaart: PDOK / Kadaster  |  HHNK: "+(data.law||"https://lokaleregelgeving.overheid.nl/CVDR702775"));
 para("Dit rapport is een ondersteunende interne raadpleeghulp, geen definitief besluit of waterkwaliteitsverklaring. Controleer geldende regels, maatwerk, representativiteit en actuele kwaliteit.",{bold:true,color:C.teal});
 if(p.length)pages.push(p);
 const objects=[null,"<< /Type /Catalog /Pages 2 0 R >>",null,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const ids=[];
 pages.forEach((page,i)=>{p=page;line(M,H-42,R,H-42);text(M,H-25,"Lozingenviewer OD NHN  |  "+String(data.date||""),8,false,C.muted);text(R-66,H-25,"Pagina "+(i+1)+" / "+pages.length,8,false,C.muted);const stream=p.join("\n")+"\n";const id=objects.length;ids.push(id);objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(id+1)+" 0 R >>");objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");});
 objects[2]="<< /Type /Pages /Count "+ids.length+" /Kids ["+ids.map(i=>i+" 0 R").join(" ")+"] >>";
 let output="%PDF-1.4\n",offsets=[0];for(let i=1;i<objects.length;i++){offsets[i]=output.length;output+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}
 const start=output.length;output+="xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n";
 return new TextEncoder().encode(output);
}
window.makeLozingPdf=createPdf;
window.DownloadLozingReport=function(data){const status=document.getElementById("reportStatus");try{const bytes=createPdf(data),blob=new Blob([bytes],{type:"application/pdf"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Lozingscheck_ODNHN_"+new Date().toISOString().slice(0,10)+(data.project?"_"+data.project.replace(/[^\w-]/g,"_").slice(0,60):"")+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);status.textContent=data.area?.complete?"Rapport gegenereerd.":"Rapport gegenereerd; controleer de onvolledige bronraadpleging.";}catch(err){console.error(err);status.textContent="Rapport kon niet worden gemaakt. Gebruik de afdrukweergave.";}};
})();
