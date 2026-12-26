/* Standalone PDF-export, geheel lokaal in de browser. A4, ingebouwde Helvetica-fonts. */
(function(){
"use strict";
const W=595.28,H=841.89,M=43,R=W-M;
const C={ink:[.16,.22,.17],teal:[.44,.22,.49],green:[.54,.75,.21],soft:[.95,.97,.92],line:[.84,.88,.81],muted:[.35,.40,.34],orange:[.67,.17,.13],amber:[.60,.36,.07],white:[1,1,1],pale:[.99,.95,.93]};
const clean=s=>String(s??"").replace(/μ/g,"µ").replace(/₀/g,"0").replace(/₁/g,"1").replace(/₂/g,"2").replace(/₃/g,"3").replace(/₄/g,"4").replace(/⁺/g,"+").replace(/⁻/g,"-").replace(/α/g,"alfa").replace(/β/g,"beta").replace(/γ/g,"gamma").replace(/→/g,"->").replace(/≤/g,"<=").replace(/≥/g,">=").replace(/≈/g,"ca.").replace(/[\r\n\t]/g," ");
const ext={"€":128,"‚":130,"ƒ":131,"„":132,"…":133,"†":134,"‡":135,"ˆ":136,"‰":137,"Š":138,"‹":139,"Œ":140,"Ž":142,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"™":153,"š":154,"›":155,"œ":156,"ž":158,"Ÿ":159};
const hex=s=>Array.from(clean(s),c=>{let n=c.charCodeAt(0);return (n<128||n>=160&&n<=255?n:ext[c]??63).toString(16).padStart(2,"0")}).join("");
const width=(s,size)=>Array.from(clean(s)).reduce((sum,c)=>sum+(/[ilI1.,:; !'|]/.test(c)?.30:/[MW@%]/.test(c)?.87:/[mw]/.test(c)?.76:/[A-Z]/.test(c)?.66:.54),0)*size;
function wrap(s,size,max){const words=clean(s).split(/\s+/),lines=[];let line="";for(let word of words){if(!word)continue;if(width(word,size)>max){if(line){lines.push(line);line=""}while(width(word,size)>max){let cut=1;while(cut<word.length&&width(word.slice(0,cut+1),size)<=max)cut++;lines.push(word.slice(0,cut));word=word.slice(cut);}line=word;}else if(!line)line=word;else if(width(line+" "+word,size)<=max)line+=" "+word;else{lines.push(line);line=word;}}if(line)lines.push(line);return lines.length?lines:[""];}
const rgb=a=>a.join(" "),num=n=>Number(n).toFixed(2);
function createPdf(data,blocks=null){
 const capture=(type,value)=>{if(blocks)blocks.push({type,...value});};
 const pages=[],images=[];let p=[],y=0;
 const text=(x,t,s,size=10,bold=false,color=C.ink)=>p.push("BT /"+(bold?"F2":"F1")+" "+size+" Tf "+rgb(color)+" rg 1 0 0 1 "+num(x)+" "+num(H-t)+" Tm <"+hex(s)+"> Tj ET");
 const rect=(x,t,w,h,fill,stroke)=>p.push((fill?rgb(fill)+" rg ":"")+(stroke?rgb(stroke)+" RG .7 w ":"")+[x,H-t-h,w,h].map(num).join(" ")+" re "+(fill&&stroke?"B":fill?"f":"S"));
 const line=(x,t,x2,t2,color=C.line)=>p.push(rgb(color)+" RG .6 w "+num(x)+" "+num(H-t)+" m "+num(x2)+" "+num(H-t2)+" l S");
 const circle=(x,t,r,color)=>{const a=r*.5522847498,Z=H-t;p.push(rgb(color)+" rg "+num(x+r)+" "+num(Z)+" m "+[x+r,Z+a,x+a,Z+r,x,Z+r].map(num).join(" ")+" c "+[x-a,Z+r,x-r,Z+a,x-r,Z].map(num).join(" ")+" c "+[x-r,Z-a,x-a,Z-r,x,Z-r].map(num).join(" ")+" c "+[x+a,Z-r,x+r,Z-a,x+r,Z].map(num).join(" ")+" c f")};
 const drawImage=(im,x,t,w,h)=>{if(!im?.hex||!im.width||!im.height)return;let n=images.indexOf(im);if(n<0){n=images.length;images.push(im);}p.push("q "+[w,0,0,h,x,H-t-h].map(num).join(" ")+" cm /Im"+(n+1)+" Do Q");};
 function newPage(){if(p.length)pages.push(p);p=[];rect(0,0,W,77,C.white);rect(0,72,W,5,C.green);if(data.logo)drawImage(data.logo,M,17,118,118*data.logo.height/data.logo.width);else{text(M,27,"Omgevingsdienst",11,true,C.teal);text(M,42,"Noord-Holland Noord",10,false,C.teal);}line(176,17,176,58,C.line);text(190,36,"Lozingscheck",19,true,C.teal);text(190,52,"Interne raadpleeghulp",9,false,C.muted);y=103;}
 function need(h){if(y+h>H-53)newPage()}
 function heading(s){capture("heading",{text:s});need(35);y+=5;text(M,y,s,13,true,C.teal);y+=11;line(M,y,R,y);y+=15;}
 function subheading(s){capture("subheading",{text:s});need(29);y+=4;text(M,y,s,11,true,C.teal);y+=17;}
 function para(s,{size=10,bold=false,color=C.ink,x=M,max=R-M,leading=14,after=7}={}){capture("para",{text:s,bold});const lines=wrap(s,size,max);if(lines.length*leading+after<=H-160)need(lines.length*leading+after);for(const t of lines){need(leading);text(x,y,t,size,bold,color);y+=leading;}y+=after;}
 function kv(k,v){capture("kv",{key:k,value:v||"Onbekend"});const l=wrap(v||"Onbekend",10,R-M-137);need(Math.max(19,l.length*13+6));text(M,y,k,9,true,C.muted);for(let i=0;i<l.length;i++)text(M+137,y+i*13,l[i],10,false);y+=Math.max(19,l.length*13+6);}
 function banner(s){capture("para",{text:s,bold:true});const lines=wrap(s,10,R-M-24);need(lines.length*14+25);rect(M,y-13,R-M,lines.length*14+15,C.soft,C.line);lines.forEach((v,i)=>text(M+12,y+i*14,v,10,true,C.teal));y+=lines.length*14+14;}
 function table(headers,widths,items,{color=C.teal,size=8.5}={}){
  if(!items.length)return;
  capture("table",{headers,rows:items,widths});
  const hLines=headers.map((h,i)=>wrap(h,8.5,widths[i]-12)),hH=Math.max(...hLines.map(a=>a.length))*11+12;
  function th(first=25){need(hH+first);let x=M;rect(M,y-9,R-M,hH,color);hLines.forEach((ls,i)=>{ls.forEach((l,j)=>text(x+6,y+3+j*11,l,8.5,true,C.white));x+=widths[i];});y+=hH;}
  const rowHeight=row=>Math.max(1,...row.map((v,j)=>wrap(v??"",size,widths[j]-12).length))*11+12;th(Math.min(rowHeight(items[0]),H-150-hH));items.forEach((row,i)=>{const cells=row.map((v,j)=>wrap(v??"",size,widths[j]-12)),height=Math.max(1,...cells.map(l=>l.length))*11+12;
   if(y+height>H-55){newPage();th();}
   // Lange velden blijven volledig zichtbaar; waar nodig voortzetting op nieuwe pagina.
   let offset=0,max=Math.max(...cells.map(l=>l.length));
   while(offset<max){let available=Math.floor((H-55-y-12)/11);if(available<1){newPage();th();available=Math.floor((H-55-y-12)/11);}
    let n=Math.min(available,max-offset),rh=n*11+12;rect(M,y-9,R-M,rh,i%2?C.soft:C.white,C.line);let x=M;
    cells.forEach((ls,j)=>{ls.slice(offset,offset+n).forEach((l,k)=>text(x+6,y+3+k*11,l,size,j===0,j===0?color:C.ink));x+=widths[j];});y+=rh;offset+=n;if(offset<max){newPage();th();}
   }
  });y+=13;
 }
 const ref=window.ReferenceCheck,ctx=data.context||{},area=data.area||{rows:[]};const rows=area.rows||[];
 const wr=window.WellReport,wells=data.wells||wr?.build(area.points||[],rows,ctx)||[],over=wr?.table(wells,"above")||[],uncertain=wr?.table(wells,"uncertain")||[],limitHigh=wr?.table(wells,"limit_high")||[];
 // Legendakleuren zijn gelijk aan de kleuren in report-map.js.
 const colorHex=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
 const wellColors={above:"BA392F",limit_high:"557B9B",below:"157D78",none:"829295"};
 const colors=Object.fromEntries(Object.entries(wellColors).map(([k,v])=>[k,colorHex(v)]));colors.uncertain=colors.none;
 const wellLegend=[
  {label:"Hoger dan referentie",color:wellColors.above,shape:"circle"},
  {label:"Niet aangetoond; rapportagegrens boven toetswaarde",color:wellColors.limit_high,shape:"circle"},
  {label:"Geen hogere waarde aangetroffen",color:wellColors.below,shape:"circle"},
  {label:"Geen eenduidige beoordeling",color:wellColors.none,shape:"circle"}
 ];
 const sewerLegend=[
  {label:"Schoonwaterriool (HWA)",color:"1786C0",shape:"line"},
  {label:"Vuilwaterriool (DWA)",color:"946024",shape:"line"},
  {label:"Gemengd riool",color:"8547AB",shape:"line"},
  {label:"Onbekend / overig riool",color:"747D82",shape:"line"},
  {label:"Dichtstbijzijnde leiding / punt",color:"303A3E",shape:"nearest"},
  {label:"Zoeklocatie",color:"343E51",shape:"diamond"},
  {label:"Zoekafstand",color:"52675B",shape:"dash"},
  {label:"Onderzoeksgebied",color:"097A6C",shape:"line"},
  {label:"Aangewezen oppervlaktewater",color:"5B9DD9",shape:"fill"},
  {label:"Niet-aangewezen oppervlaktewater",color:"4DCAC6",shape:"fill"}
 ];
 function drawMapLegend(items,cols=1){
  const cellW=(R-M)/cols,rows=[];for(let i=0;i<items.length;i+=cols)rows.push(items.slice(i,i+cols));
  const heights=rows.map(row=>Math.max(15,...row.map(item=>wrap(item.label,9,cellW-31).length*12+3)));
  need(18+heights.reduce((n,h)=>n+h,0)+5);
  capture("legend",{items,columns:cols});
  text(M,y,"Legenda",10,true,C.teal);y+=17;
  rows.forEach((row,i)=>{row.forEach((item,j)=>{const x=M+j*cellW,c=colorHex(item.color),t=y-3;
   if(item.shape==="circle")circle(x+10,t,4,c);
   else if(item.shape==="diamond")p.push(rgb(c)+" rg "+[x+10,H-t+5].map(num).join(" ")+" m "+[x+15,H-t].map(num).join(" ")+" l "+[x+10,H-t-5].map(num).join(" ")+" l "+[x+5,H-t].map(num).join(" ")+" l h f");
   else if(item.shape==="fill")rect(x+2,t-4,17,8,c,c);
   else if(item.shape==="dash")p.push(rgb(c)+" RG 1.2 w [3 2] 0 d "+[x+2,H-t].map(num).join(" ")+" m "+[x+19,H-t].map(num).join(" ")+" l S [] 0 d");
   else if(item.shape==="nearest"){p.push(rgb(c)+" RG 4 w "+[x+2,H-t].map(num).join(" ")+" m "+[x+19,H-t].map(num).join(" ")+" l S");p.push("1 1 1 RG 1.3 w "+[x+2,H-t].map(num).join(" ")+" m "+[x+19,H-t].map(num).join(" ")+" l S");circle(x+10,t,2.4,c);}
   else p.push(rgb(c)+" RG 2.4 w "+[x+2,H-t].map(num).join(" ")+" m "+[x+19,H-t].map(num).join(" ")+" l S");
   wrap(item.label,9,cellW-31).forEach((l,k)=>text(x+25,y+k*12,l,9,false,C.ink));
  });y+=heights[i];});y+=5;
 }
 function drawLegend(){drawMapLegend(wellLegend);para("Cirkel: SAD-peilbuis | G-code / ruit: BRO GMW-monitoringput | groene lijn: onderzoeksgebied | donkere ruit: lozingspunt",{size:8.5,color:C.muted,leading:11,after:5});}
 function mapBlock(im,reserve=0){capture("image",{image:im});const h=(R-M)*im.height/im.width;need(h+35+reserve);drawImage(im,M,y-8,R-M,h);y+=h+10;para(im.source||"",{size:8,leading:10,color:C.muted,after:5});}
 function fallbackMap(){capture("para",{text:"Kaartafbeelding niet beschikbaar; raadpleeg de coördinaten in Bijlage 2 of de PDF voor de schematische kaart."});const polys=area.geometry?.type==="Polygon"?[area.geometry.coordinates]:area.geometry?.type==="MultiPolygon"?area.geometry.coordinates:[];const pts=[...polys.flat(2),...wells.map(w=>w.xy)].filter(q=>Array.isArray(q)&&q.length>=2&&q.slice(0,2).every(Number.isFinite));if(!pts.length&&data.coord)pts.push(data.coord);if(!pts.length)return;
  need(245);const top=y-8,ww=R-M,hh=218;rect(M,top,ww,hh,C.soft,C.line);const mean=pts.reduce((a,q)=>a+q[1],0)/pts.length,cos=Math.cos(mean*Math.PI/180),xs=pts.map(q=>q[0]*cos),ys=pts.map(q=>q[1]),minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys);
  const scale=Math.min((ww-65)/Math.max(maxx-minx,.00006),(hh-48)/Math.max(maxy-miny,.00006)),project=q=>[M+ww/2+(q[0]*cos-(minx+maxx)/2)*scale,top+hh/2+((miny+maxy)/2-q[1])*scale];
  for(const poly of polys){let parts=[];for(const ring of poly){if(!ring.length)continue;parts.push(ring.map(project).map((q,i)=>num(q[0])+" "+num(H-q[1])+(i?" l":" m")).join(" ")+" h");}p.push(rgb([.86,.94,.76])+" rg "+rgb([.30,.53,.15])+" RG 1.1 w "+parts.join(" ")+" B*");}
  if(data.coord){const q=project(data.coord);if(q[0]>M+10&&q[0]<R-10&&q[1]>top+10&&q[1]<top+hh-10)circle(q[0],q[1],4,C.teal);}
  const used=[];for(const w of wells.slice().sort((a,b)=>a.state==="above"?-1:b.state==="above"?1:0)){if(!w.xy)continue;const q=project(w.xy);circle(q[0],q[1],4,colors[w.state]);if(!used.some(v=>Math.hypot(v[0]-q[0],v[1]-q[1])<24)&&q[0]+28<R&&q[1]>top+14){text(q[0]+5,q[1]-4,w.code,7,true,colors[w.state]);used.push(q);}}
  text(R-23,top+16,"N",9,true,C.teal);line(R-21,top+30,R-21,top+18,C.teal);y=top+hh+13;para("Schematische kaart zonder achtergrond (bron niet beschikbaar); alle locaties met coördinaten zijn opgenomen. Bij dicht bij elkaar gelegen punten kan een code overlappen of ontbreken. Zie Bijlage 2 – Peilbuizenoverzicht.",{size:8,color:C.muted,leading:11,after:5});
 }

 newPage();capture("heading",{text:"Rapport locatie en grondwaterkwaliteit"});text(M,y,"Rapport locatie en grondwaterkwaliteit",15,true,C.ink);y+=23;kv("Datum / tijd",data.date);if(data.project)kv("Zaaknummer / project",data.project);
 subheading("Uitgangspunten");
 kv("Activiteit",data.activity);kv("Lozingsroute",data.route);if(ctx.act==="ont")kv("Type drainage",data.drainage);
 kv("Debiet",data.flow!==""?data.flow+" m³/u":"Onbekend");
 const fmtDuration=v=>new Intl.NumberFormat("nl-NL",{maximumFractionDigits:6}).format(+v);
 const h=data.hours,validDuration=h!==""&&h!=null&&Number.isFinite(+h)&&+h>=0;
 const entered=data.durationValue,days=data.durationUnit==="days"&&entered!==""&&entered!=null&&Number.isFinite(+entered)&&+entered>=0;
 kv("Duur",validDuration?(days?fmtDuration(entered)+(+entered===1?" dag":" dagen")+" ("+fmtDuration(h)+" uur)":fmtDuration(h)+" uur"):"Onbekend");
 if(data.flow!==""&&data.flow!=null&&validDuration&&Number.isFinite(+data.flow*+h)&&+data.flow>=0)kv("Totaal volume",new Intl.NumberFormat("nl-NL",{maximumFractionDigits:2}).format(+data.flow*+h)+" m³");
 kv("Streefwaarden",data.depth);
 subheading("Locatie en onderzoeksgebied");
 if(data.workLocation)kv("Zoeklocatie (indicatief)",data.workLocation);
 kv("Lozingspunt",data.coord?data.coord[1].toFixed(6)+", "+data.coord[0].toFixed(6)+" (WGS84)":"Niet opgegeven in de aanvraag / niet vastgesteld");
 for(const [k,v] of data.locations||[])kv(k,v);
 kv("Onderzoeksgebied",area.label);if(area.searchBuffer)kv("Zoekbuffer",area.searchBuffer+" m; peilbuizen buiten werkgebied indicatief");if(area.size!=null)kv("Oppervlakte",Math.round(area.size).toLocaleString("nl-NL")+" m² (indicatief)");
 subheading("Samenvatting grondwaterkwaliteit");
 const categories=[
  {label:"Emissiegrenswaarde",title:"Overschrijding van emissiegrenswaarde",keys:["bodem","riool","official"],note:"Routegebonden waarden uit de toetswaardentabel en, bij oppervlaktewater, de toepasselijke HHNK-tabel. Controleer juridische toepasselijkheid."},
  {label:"HHNK-advies",title:"Overschrijding van HHNK-advies",keys:["hhnk"],note:ctx.route==="hem"?"HHNK-advieswaarden voor schoonwaterriool (Excel).":ctx.route==="opp"?"HHNK-advieswaarden ter vergelijking bij oppervlaktewater.":ctx.route==="unknown"?"Indicatief; lozingsroute nog niet vastgesteld.":"Niet geselecteerd voor deze lozingsroute."},
  {label:"Streefwaarde",title:"Overschrijding van streefwaarde",keys:["ondiep","diep","algemeen"],note:"Gekozen algemene, ondiepe en/of diepe streefwaarden."}
 ];
 const groupRows=cats=>over.filter(v=>cats.keys.includes(v.key));
 const assessed=rows.flatMap(r=>wr?.checks(r,ctx)||[]);
 table(["Onderdeel","Aantal","Toelichting"],[188,72,249.28],[
  ["Historische meetwaarden",String(rows.length),"Uit meegenomen onderzoeken"],
  ["Peilbuizen met meetgegevens",String(wells.filter(w=>w.count>0).length),"SAD"],
  ...categories.map(g=>{const v=groupRows(g),tests=assessed.filter(t=>g.keys.includes(t.key)),comparable=tests.filter(t=>["above","below","censored","uncertain","limit_high"].includes(t.state)).length;return [g.label,comparable?String(v.length):"–",comparable?new Set(v.map(x=>x.well)).size+" peilbuizen met overschrijding · "+new Set(v.map(x=>x.substance)).size+" stoffen":"Geen vergelijkbare waarden voor deze selectie"];})
 ],{size:9});
 if(area.studyStats?.excluded)para(area.studyStats.excluded+" relevant(e) onderzoek(en) door gebruiker uitgesloten; zie Bijlage 1.",{size:9,color:C.muted});
 para("Aantallen betreffen vergelijkingen, niet unieke metingen. Historische grondwateranalyses zijn geen toetsingsmonsters van het te lozen water. Streefwaarden en advieswaarden zijn geen emissiegrenswaarden.",{size:9,color:C.muted});
 if(wr){
  const widths=[91,81,66,74,108,89.28],headers=["Peilbuis / code","Stof","Meetwaarde","Toetswaarde","Referentie","Datum / monster"];
  const cells=v=>[v.well,v.substance,v.value,v.threshold,v.reference+(v.reason?" ("+v.reason+")":""),[v.date,v.sample,v.filter].filter(Boolean).join(" / ")];
  for(const g of categories){
   need(145);heading(g.title);para(g.note,{size:9,color:C.muted});
   const group=groupRows(g),has=assessed.some(t=>g.keys.includes(t.key)&&["above","below","censored","uncertain","limit_high"].includes(t.state));
   table(headers,widths,group.length?group.map(cells):[[has?"Geen aangetoonde overschrijding":"Niet beoordeelbaar / niet van toepassing","–","–","–","–","–"]],{color:group.length?C.orange:C.teal});
  }
 }
 if(area.geometry||data.coord||wells.length){
  newPage();heading("Kaart grondwaterkwaliteit");
  para("Ligging van opgehaalde peilbuizen en onderzoeksgebied. Codes verwijzen naar de toetsingstabel en Bijlage 2 – Peilbuizenoverzicht.",{size:10});
  if(data.wellMap){mapBlock(data.wellMap,105);if(data.wellMap.outletIncluded===false)para("Het lozingspunt ligt buiten het kaartvenster om peilbuizen leesbaar te houden.",{size:9,color:C.muted});if(data.wellMap.omitted)para("Bij "+data.wellMap.omitted+" dicht bij elkaar gelegen punten is het label weggelaten; de locaties en volledige stoffenlijst staan in de tabel.",{size:9,color:C.muted});}
  else fallbackMap();
  drawLegend();if(data.gmwStatus)para(data.gmwStatus,{size:9,color:C.muted});para("SAD: uitsluitend peilbuizen uit daadwerkelijk geraadpleegde onderzoeken. GMW: monitoringputten binnen het gebied, geen automatische GAR-kwaliteitstoets. Geen hogere waarde betekent niet dat grondwater schoon is.",{size:9,color:C.muted});

 }
 else {heading("Kaart grondwaterkwaliteit");para("Geen kaart beschikbaar: er is geen locatie of peilbuis met coördinaten geselecteerd.",{size:9,color:C.muted});}
 if(data.sewerNearby){
  const n=data.sewerNearby;if(data.sewerMap)newPage();heading("Dichtstbijzijnde riolering");kv("Zoeklocatie",n.origin);kv("Zoekafstand",n.radius+" m");para(n.status||"");
  para("Afstand hemelsbreed tot de geregistreerde leiding. Dit bevestigt geen aansluiting, afvoerrichting of uitmonding.",{size:9,color:C.muted});
  if(data.sewerMap){mapBlock(data.sewerMap,110);drawMapLegend(sewerLegend,2);}
  else if(n.point)para("Rioolkaart niet beschikbaar; raadpleeg de viewer.",{size:9,color:C.muted});
  if(n.rows?.length)table(["Stelsel","Leiding","Afstand","Bron / dataset"],[118,145,65,181.28],n.rows.map(x=>[x.type,x.name,x.distance+" m",x.source]));else para("Geen herkenbare leiding gevonden in de geraadpleegde bronnen.");
  if(n.autoTrace){const a=n.autoTrace;if(data.autoTraceMap)newPage();else need(100);subheading("Ontvangend oppervlaktewater (indicatief)");kv("Dichtstbijzijnde HWA",a.start);para(a.busy?"Netwerkverkenning loopt nog; maak na afronding een nieuw rapport.":a.status||"Niet vastgesteld.");if(a.candidates?.length){table(["Nr. / lozingsobject","Traject","Watercategorie / omgeving","Afvoerrichting"],[126,65,194,124.28],a.candidates.map((c,i)=>[(i+1)+". "+c.name,Math.round(c.length)+" m",c.water,c.direction]),{size:8.5});if(data.autoTraceMap){mapBlock(data.autoTraceMap);para("Turquoise lijnen: topologisch verbonden kandidaat-trajecten. Oranje genummerde ruiten: geregistreerde lozingsobjecten. Watercategorieën volgens de officiële HHNK-geometrieën.",{size:9,color:C.muted});}}para("Verbinding met de dichtstbijzijnde leiding is niet aangetoond voor deze aanvraag. Een geregistreerde uitlaat, geometrische overlap of nabijheid bewijst geen feitelijke afvoer. Geen automatische wijziging van de toepasselijke toetswaarden.",{size:9,color:C.muted});}

 }
 else {heading("Dichtstbijzijnde riolering");para(["bod","opp"].includes(ctx.route)?"Niet van toepassing bij de gekozen lozingsroute.":"Geen rioolzoekresultaat beschikbaar.",{size:9,color:C.muted});}
 if(data.trace){
  subheading("Riooltracé schoonwater (HWA)");kv("Geselecteerde leiding",data.trace.start);kv("Zoekafstand",data.trace.radius+" m");para(data.trace.status||"Geen uitslag.");if(data.trace.reason)para(data.trace.reason,{size:9,color:C.muted});para("Geregistreerde aansluit-ID's tonen een topologische verbinding, geen bewezen afvoerrichting. Hoogteligging is indicatief. Controleer feitelijke uitmonding en gemeentelijke netwerkgegevens.",{color:C.teal,bold:true});
  if(data.traceMap){mapBlock(data.traceMap);para("Donkere lijn: geselecteerde HWA-leiding; turquoise lijn: geregistreerd verbonden traject; oranje ruit: kandidaat-uitlaat.",{size:9,color:C.muted});}
  if(data.trace.candidates?.length){table(["Lozingsobject","Traject","Ontvangend water / omgeving","Richting"],[126,65,194,124.28],data.trace.candidates.map(c=>[(c.selected?"Geselecteerd: ":"")+c.name+" / "+c.dataset,Math.round(c.length)+" m",c.water,c.direction]),{size:8.5});}
  else if(data.trace.nearby?.length){para("Nabije objecten, zonder aangetoonde netwerkverbinding:",{bold:true,color:C.amber});table(["Lozingsobject","Afstand","Water / omgeving"],[150,75,284.28],data.trace.nearby.map(c=>[c.name,Math.round(c.straight)+" m",c.water]));}
 }
 if(data.flowSituation){
  const s=data.flowSituation,F=window.FlowModel,fmt=n=>n==null?"Onbekend":Number(n).toFixed(2),label=k=>F?.LABELS[k]||"LHM WVP"+k;
  newPage();heading("Geohydrologische situatie");
  kv("Referentielocatie",s.origin);if(s.point)kv("Coördinaten",s.point.map(n=>n.toFixed(6)).join(", ")+" (WGS84 lon, lat)");
  if(s.busy){para("Stromingsanalyse nog in uitvoering; maak na afronding een nieuw rapport.",{color:C.amber,bold:true});for(const title of ["Grondwaterstand en kwel","Lokale indicatie uit BRO GLD","Kaart grondwaterstroming"]){heading(title);para("Nog in uitvoering.",{size:9,color:C.muted});}}
  else{
   para("Regionaal model: langjarig stijghoogtebeeld (2011–2018), celgrootte 250 m. Pijlen volgen de lokale afname van de gemodelleerde stijghoogte.",{size:9});
   table(["Modellaag","Stijghoogte (m NAP)","Richting","Gradiënt (m/km)"],[225,102,92,90.28],(s.model||[]).map(m=>[label(m.layer),fmt(m.head),m.angle==null?"Niet bepaald":m.compass+" ("+Math.round(m.angle)+"°)",fmt(m.gradient)]));
   para("WVP1 ontbreekt op veel locaties door de opbouw van de regionale modellagen. Een modelpakket is niet altijd gelijk aan het lokale freatische systeem.",{size:9,color:C.muted});
   heading("Grondwaterstand en kwel");
   table(["Kenmerk","Bronwaarde"],[260,249.28],[...["GHG","GLG","GVG"].map(k=>[k+" (BRO WDM, modelmediaan)",s.wdm?.[k]==null?"Onbekend":s.wdm[k]+" cm-mv"]),["Kwel / wegzijging (kaartwaarde)",s.kwel==null?"Onbekend":fmt(s.kwel)+" mm/dag (zie bronlegenda)"]]);
   heading("Lokale indicatie uit BRO GLD");
   if(s.local?.error)para(s.local.error,{size:9,color:C.muted});
   else if(s.local){
    para("Binnen 2 km: "+s.local.loaded+" bruikbare reeksen uit "+s.local.selected+" geselecteerde reeksen. Zoekperiode "+s.local.from+" tot "+s.local.to+"."+(s.local.partial?" De raadpleging is begrensd of gedeeltelijk.":""),{size:9});
    table(["Modellaag","Lokale richting / toelichting","Gradiënt","Meetperiode"],[155,205,65,84.28],(s.local.results||[]).map(a=>[label(a.layer),a.angle==null?a.reason:a.compass+" ("+Math.round(a.angle)+"°), "+a.rows.length+" peilbuizen",a.angle==null?"–":fmt(a.gradient)+" m/km",a.from?a.from+" / "+a.to:"–"]));
    for(const a of s.local.results||[])if(a.angle!=null)para(label(a.layer)+": "+a.dates+" gezamenlijke meetdagen; kruisvalidatiefout "+fmt(a.cv)+" m; grootste richtingsafwijking bij weglaten van één peilbuis "+Math.round(a.angleSpread)+"°.",{size:9});
   }else para("Geen lokale analyse beschikbaar.",{size:9});
   for(const a of s.local?.results||[])if(a.rows?.length){subheading("Gebruikte BRO-peilbuizen – WVP"+a.layer);table(["GMW / filter","GLD-reeks","Mediaan (m NAP)"],[200,180,129.28],a.rows.map(r=>[r.well+" / "+r.filter,r.id,fmt(r.head)]),{size:9});}
   if(data.flowMap){newPage();heading("Kaart grondwaterstroming");para(data.flowMap.label+" – regionaal model", {bold:true});mapBlock(data.flowMap);para("Gestreepte modellijnen: isohypsen (m NAP); pijlen: richting afnemende stijghoogte. Paarse ruiten: gebruikte BRO-peilbuizen van dit modelpakket; dikke paarse pijl: lokale BRO-indicatie indien voldoende betrouwbaar. Donkere ruit: referentielocatie; grijze stippellijn (indien zichtbaar): zoekafstand 2 km; groene contour: onderzoeksgebied. Gekleurde cirkels: SAD-peilbuizen volgens grondwaterkwaliteitskaart (filterdiepte niet per definitie gelijk).",{size:9,color:C.muted});}else{heading("Kaart grondwaterstroming");para("Geen stromingskaart beschikbaar voor de geselecteerde locatie.",{size:9,color:C.muted});}
   para("Bron: TNO-GDN Grondwaterstanden-in-Beeld / NHI-LHM (export 19-12-2026), PDOK BRO WDM en GLD, Klimaateffectatlas kwel/wegzijging. Alleen indicatief: geen lokale grondwatermodellering, stroombaan, verspreidingssnelheid of bewijs van verontreinigingstransport. Ontwatering, drainage en pompen kunnen de richting wijzigen.",{size:9,color:C.muted});

  }
 } else {
  heading("Geohydrologische situatie");para("Geen stromingsanalyse uitgevoerd.",{size:9,color:C.muted});
  for(const title of ["Grondwaterstand en kwel","Lokale indicatie uit BRO GLD","Kaart grondwaterstroming"]){heading(title);para("Geen gegevens beschikbaar.",{size:9,color:C.muted});}
 }
 {
  const t=data.transport,T=window.TransportCheck,f=x=>Number.isFinite(x)?x.toLocaleString("nl-NL",{maximumSignificantDigits:3}):"–";
  subheading("Stromingssnelheid en verspreidingssignalering");
  if(!t||t.pending){para(t?.status||"Geen stromingsscreening beschikbaar.",{size:9,color:C.muted});}
  else{
   para(t.status,{size:9});para("REGIS II v2.2 (100 m raster); GeoTOP (100 x 100 x 0,5 m). LHM 2011–2018 en waar beschikbaar lokale BRO GLD-gradiënt. Effectieve porositeit "+f(t.o.lo*100)+"–"+f(t.o.hi*100)+"% (rekenaanname). Poriewatersnelheid = K x verhang / effectieve porositeit. Bandbreedte op basis van porositeit en, waar beschikbaar, REGIS K ± standaardafwijking; geen betrouwbaarheidsinterval.",{size:9});
   table(["Model / REGIS","K (m/d)","Verhang (m/km)","m/jaar (band)","GeoTOP lithologie"],[112,55,80,100,162],t.scenarios.map(s=>[s.label+" / "+s.unit,f(s.k),f(s.gradient)+" · "+s.gradientSource,T.vel(s.v)+(s.v&&!s.v.hasSd?" (K vast)":"") ,s.material]));
   para(t.targetText,{size:9,bold:true});
   if(t.pump)para("Volume-equivalente scenarioafstand: "+f(t.pump.low)+"–"+f(t.pump.high)+" m bij "+f(t.pump.volume)+" m³ onttrekking en "+f(t.pump.b)+" m effectieve dikte. Niet gelijk aan een verlagingscontour of invanggebied.",{size:9});else para(t.pumpText,{size:9});
   table(["Peilbuis / filter","Stoffen met overschrijding","m/jaar (band)","Richting / pakket","Reistijd"],[115,112,80,132,70],t.wells.map(w=>[w.label,w.substances.join(", "),T.vel(w.velocity),w.reason+(w.pump?" · "+w.pump:""),T.times(w)]));
   if(!t.wells.length)para("Geen filters met aangetoonde overschrijding gevonden binnen de meegenomen onderzoeken.",{size:9});
   if(!t.complete)para("SAD-raadpleging is onvolledig; signalering kan onvolledig zijn.",{size:9,color:C.amber});
   para("Filterdieptes ten opzichte van maaiveld zijn indicatief omgerekend met het REGIS-modelmaaiveld. Reistijden gelden alleen voor natuurlijke, rechte stroomlijnen die het onderzoeksgebied kruisen, bij overeenkomstig modelpakket. Geen bewijs voor hydraulische continuïteit of werkelijke verontreinigingsverspreiding; sorptie, afbraak, heterogeniteit en invloed van bemaling zijn niet gemodelleerd.",{size:9,color:C.muted});
   if(data.transportMap){need(100);subheading("Kaart indicatieve verspreidingssignalering");mapBlock(data.transportMap);para("Legenda: rode cirkel = peilbuis met aangetoonde overschrijding; paarse streeplijn = gelijk modelpakket (indicatief); grijsblauwe streeplijn = lokale richting, geen koppeling; groene contour = onderzoeksgebied; donkere ruit = referentiepunt; okergele stippelcirkel (indien aanwezig) = volume-equivalente scenarioafstand, geen invanggebied.",{size:9,color:C.muted});}
  }
 }
 need(245);heading("Resultaten en aandachtspunten");
 for(const r of (data.result||[]).filter(r=>!/^Historische (grondwaterkwaliteit|meetwaarden)/.test(r.title))){para(r.title,{bold:true,size:10,after:2});para(r.text);}
 if((data.ruleTable||[]).length){subheading("Grenswaarden volgens gekozen HHNK-watercategorie");for(const [a,b] of data.ruleTable)kv(a,b);}
 if(data.plus){const q=data.plus;
  subheading("Automatische locatiesignalering");table(["Onderwerp","Signaal"],[180,329.28],q.signals||[]);
  if(q.sites?.length)table(["Risicolocatie","Afstand","Aard / beheer"],[190,65,254.28],q.sites.map(x=>[x.name,x.distance+" m",x.substances+" / "+x.managed]));
  if(q.spread?.length)table(["Risicolocatie","Indicatieve ligging t.o.v. richting"],[200,309.28],q.spread);
  para("Provinciale risicolocaties zijn registratiepunten, geen bewezen verontreinigingspluimen. Geen overlap betreft uitsluitend de geraadpleegde kaartbron. Controleer toepasselijke beschermingszones in de officiële bron.",{size:9,color:C.muted});
  subheading("Representativiteit historische meetwaarden");table(["Kenmerk","Waarneming"],[245,264.28],q.representation||[]);para("Beoordeel ligging, ouderdom, filterdiepte en stoffenpakket ten opzichte van de onttrekking. Ook recente historische meetwaarden zijn geen meting van de lozing.",{size:9,color:C.muted});
  subheading("Gemeten lozingswater (afzonderlijk)");if(q.actual?.length){table(["Stof / monster","Concentratie","Signaal","Vracht"],[155,115,145,94.28],q.actual.map(x=>[x.name+" / "+x.sample+" / "+x.date,x.value+" ("+x.condition+")",x.state,x.mass]));for(const x of q.actual){para(x.name+" · "+x.sample+" · "+x.value,{bold:true,after:2});if(x.checks.length)table(["Referentie","Waarde","Signaal"],[150,95,264.28],x.checks.map(v=>[v[0],v[1],v[2]+(v[3]?" – "+v[3]:"")]));else para("Geen vergelijkbare referentie.");}para("Vracht per meting bij opgegeven constant debiet, duur en representatieve concentratie; geen optelling over monsters. Grenssymbolen behouden.",{size:9,color:C.muted});}else para("Geen afzonderlijke lozingswatermetingen ingevoerd.");
  kv("Viewerversie",q.version);if(q.signalDate)kv("Signaalbronnen geraadpleegd",new Date(q.signalDate).toLocaleString("nl-NL",{timeZone:"Europe/Amsterdam"}));
  para("Signaalbronnen: provincie Noord-Holland, grondwaterbeschermingskaart (oi_dataservice_alg/MapServer/20) en bodemvisie (oi_bodemvisie/MapServer/44); HHNK GIO kwetsbaar gebied.",{size:9,color:C.muted});
 }
 subheading("Bronnen en verantwoording");
 para("Toetswaarden: aangeleverd Excel-bestand, tabblad stoffen_concentraties_grondwate. Alleen eenduidig gekoppelde parameters, passende eenheden en hoedanigheden zijn numeriek vergeleken. Geen automatische berekening van ongedefinieerde somparameters.");
 para("BRO SAD: https://publiek.broservices.nl/sq/sad/v1/  |  Kadastrale kaart: PDOK / Kadaster  |  HHNK: "+(data.law||"https://lokaleregelgeving.overheid.nl/CVDR702775"));
 para("Dit rapport is een ondersteunende interne raadpleeghulp, geen definitief besluit of waterkwaliteitsverklaring. Controleer geldende regels, maatwerk, representativiteit en actuele kwaliteit.",{bold:true,color:C.teal});
 newPage();heading("Bijlage 1 – Beschikbare bodemonderzoeken");
 if(area.studyStats||area.studies?.length){
  const relevant=area.studyStats?(area.studies||[]).filter(st=>st.relevant||st.unresolved):(area.studies||[]);
  const notes=[];
  if(area.studyStats?.olderSkipped)notes.push([area.studyStats.olderSkipped+" kandidaatonderzoeken buiten gekozen periode niet opgevraagd.",C.muted]);
  if(area.studyStats?.olderExtra)notes.push([area.studyStats.olderExtra+" oudere/onbekend gedateerde kandidaatonderzoeken aanvullend geraadpleegd wegens beperkte recente informatie.",C.muted]);
  if(area.studyStats){const st=area.studyStats;notes.push([st.found+" kandidaatonderzoeken | "+st.loaded+" geraadpleegd | "+st.included+" relevant en meegenomen | "+st.excluded+" uitgesloten | "+st.irrelevant+" zonder peilbuis binnen zoekgebied | "+st.unknown+" locatie onbekend | "+st.failed+" mislukt | "+st.pending+" nog niet geraadpleegd.",C.ink]);}
  if(area.studyStats?.irrelevant)notes.push(["Onderzoeken zonder peilbuis binnen het zoekgebied zijn automatisch buiten de toetsing gehouden.",C.muted]);
  const notesHeight=notes.reduce((n,[v])=>n+wrap(v,9,R-M).length*14+7,0);
  if(area.periodStart!==undefined)kv("Rapportdatum vanaf",area.periodStart||"Alle datums");
  if(area.searchState&&area.searchState!=="ready")kv("Bronraadpleging",area.searchState==="not-started"?"Niet uitgevoerd":area.searchState==="searching"?"In uitvoering":"Niet beschikbaar");
  if(relevant.length)table(["BRO-ID / rapportdatum","Onderzoek","Status"],[120,220,169.28],relevant.map(st=>[st.id+" / "+(st.date||"datum onbekend"),st.name||"",st.state]),{size:8.5});
  if(!relevant.length)para("Geen relevante of onopgeloste bodemonderzoeken voor deze selectie.",{size:9,color:C.muted});
  if(notes.length)need(notesHeight);
  for(const [v,color] of notes)para(v,{size:9,color});
 }
 else para("Geen bodemonderzoeken geraadpleegd of beschikbaar.",{size:9,color:C.muted});
 if(wells.length)newPage();heading("Bijlage 2 – Peilbuizenoverzicht");
 if(wells.length){table(["Code","Peilbuis / BRO-ID","Signaal","Stoffen / signalen","WGS84 (lon, lat)"],[42,130,100,148,89.28],wells.map(w=>[w.code,[w.well+(w.insideArea===false?" (buffer: "+w.distanceM+" m)":""),w.broId].filter((v,i,a)=>v&&a.indexOf(v)===i).join(" / "),wr.LABELS[w.state],(w.substances.length?"Hoger: "+w.substances.join(", "):"")+(w.uncertainSubstances.length?(w.substances.length?" | ":"")+"Onzeker: "+w.uncertainSubstances.join(", "):"")+(w.limitHighSubstances?.length?((w.substances.length||w.uncertainSubstances.length)?" | ":"")+"Niet aangetoond, RG te hoog: "+w.limitHighSubstances.join(", "):"")||"–",w.xy?w.xy.map(n=>n.toFixed(6)).join(", "):"Onbekend"]),{size:8.5});}
 else para("Geen peilbuizen beschikbaar voor deze selectie.",{size:9,color:C.muted});
 if(rows.length)newPage();heading("Bijlage 3 – Analyseresultaten");
 if(rows.length){
  para("Alle opgehaalde grondwatermetingen, ongeacht het zoekfilter in de viewer. Kolommen gemarkeerd met * horen bij de gekozen route of streefwaarde-instelling. Overige waarden zijn uitsluitend ter vergelijking.",{size:9,color:C.muted});
  const sorted=rows.slice().sort((a,b)=>{const rank=r=>ref?.severity(ref.evaluate(r,ctx))==="above"?0:ref?.severity(ref.evaluate(r,ctx))==="uncertain"?1:ref?.severity(ref.evaluate(r,ctx))==="limit_high"?2:3;return rank(a)-rank(b)||String(b.date).localeCompare(String(a.date))||String(a.substance).localeCompare(String(b.substance))});
  for(const r of sorted){
   const e=ref?.evaluate(r,ctx),signal=e&&ref.severity(e),val=(r.limit==="LT"?"< ":r.limit==="GT"?"> ":r.limit?r.limit+" ":"")+(r.value||"Geen waarde")+" "+(r.unit||"");
   const title=r.substance+"  |  "+val;
   const source=[r.broId,r.date||"Datum onbekend","Peilbuis "+(r.well||"?")+(r.insideArea===false?" (buffer: "+r.distanceM+" m)":""),"Filter "+(r.upper||"?")+" - "+(r.lower||"?")+" "+(r.filterUnit||"m")+" "+(r.reference||""),"Monster "+(r.sample||"?"),r.conditionLabel,r.type].filter(Boolean).join(" · ");
   const tlines=wrap(title,10,R-M-18),slines=wrap(source,8,R-M-18);
   const tests=e?.tests||[],lines=tests.flatMap(t=>wrap((t.relevant?"* ":"  ")+t.label+": "+ref.display(t.value)+" "+t.unit+"  |  "+ref.states[t.state]+(t.reason?" ("+t.reason+")":""),8.5,R-M-20).map(l=>({l,t})));
   if(r.officialComparison){const o=r.officialComparison;const lbl=o.state==="above"?"Hoger":o.state==="uncertain"?"Onzekere vergelijking":o.state==="limit_high"?"Niet aangetoond; rapportagegrens boven toetswaarde":o.state==="censored"?"Niet aangetoond; rapportagegrens op of onder toetswaarde":"Niet hoger";for(const l of wrap("HHNK tabel 3.1/3.2 (historische referentie): "+o.reference+" | "+lbl+(o.indicative?" (saneringsreferentie voor ontwatering)":""),8.5,R-M-20))lines.push({l,t:{state:o.state,relevant:true}});}
   capture("para",{text:title,bold:true});capture("para",{text:source});for(const {l} of lines)capture("para",{text:l});if(!lines.length)capture("para",{text:e?.reason||"Geen toetsing beschikbaar"});
   const blockH=15+tlines.length*13+slines.length*11+Math.max(1,lines.length)*12+9;
   need(Math.min(blockH, H-150));const start=y-11;rect(M,start,R-M,Math.min(blockH, H-53-start),signal==="above"?C.pale:C.soft,C.line);
   for(const l of tlines){text(M+9,y,l,10,true,signal==="above"?C.orange:C.ink);y+=13;}
   for(const l of slines){text(M+9,y,l,8,false,C.muted);y+=11;}
   if(lines.length){for(const {l,t} of lines){text(M+9,y,l,8.5,t.state==="above"&&t.relevant,t.state==="above"?C.orange:t.state==="uncertain"?C.amber:t.state==="limit_high"?colors.limit_high:C.ink);y+=12;}}
   else{text(M+9,y,e?.reason||"Geen toetsing beschikbaar",8.5,false,C.muted);y+=12;}
   y+=13;
  }
 }
 else para("Geen historische analyseresultaten beschikbaar voor deze selectie.",{size:9,color:C.muted});
 if(p.length)pages.push(p);
 const objects=[null,"<< /Type /Catalog /Pages 2 0 R >>",null,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const imageIds=images.map(im=>{const id=objects.length,stream=im.hex+">";objects.push("<< /Type /XObject /Subtype /Image /Width "+im.width+" /Height "+im.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");return id;});
 const xobjects=imageIds.map((id,i)=>"/Im"+(i+1)+" "+id+" 0 R").join(" ");
 const ids=[];
 pages.forEach((page,i)=>{p=page;line(M,H-42,R,H-42);text(M,H-25,"Lozingenviewer OD NHN  |  "+String(data.date||""),8,false,C.muted);text(R-66,H-25,"Pagina "+(i+1)+" / "+pages.length,8,false,C.muted);const stream=p.join("\n")+"\n";const id=objects.length;ids.push(id);objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << "+xobjects+" >> >> /Contents "+(id+1)+" 0 R >>");objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");});
 objects[2]="<< /Type /Pages /Count "+ids.length+" /Kids ["+ids.map(i=>i+" 0 R").join(" ")+"] >>";
 let output="%PDF-1.4\n",offsets=[0];for(let i=1;i<objects.length;i++){offsets[i]=output.length;output+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}
 const start=output.length;output+="xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n";
 return new TextEncoder().encode(output);
}
window.makeLozingPdf=createPdf;window.getLozingReportBlocks=data=>{const blocks=[];createPdf(data,blocks);return blocks;};
window.PreviewLozingReport=async function(data){
 const dlg=document.getElementById("previewDialog"),frame=document.getElementById("previewFrame"),status=document.getElementById("previewStatus"),link=document.getElementById("previewDownload"),close=document.getElementById("previewClose");let url=null,closed=false;
 const cleanup=()=>{closed=true;if(url)URL.revokeObjectURL(url);frame.removeAttribute("src");frame.hidden=true;link.hidden=true;};
 dlg.addEventListener("close",cleanup,{once:true});close.onclick=()=>dlg.close();status.textContent="Rapport en kaart opbouwen…";frame.hidden=true;link.hidden=true;dlg.showModal();
 try{if(window.ReportMaps)try{await window.ReportMaps.prepare(data);}catch(e){console.warn("Kaartvoorbereiding onvolledig",e);}if(closed)return;url=URL.createObjectURL(new Blob([createPdf(data)],{type:"application/pdf"}));frame.src=url;frame.hidden=false;link.href=url;link.download="Lozingscheck_ODNHN_"+new Date().toISOString().slice(0,10)+(data.project?"_"+data.project.replace(/[^\w-]/g,"_").slice(0,60):"")+".pdf";link.hidden=false;status.textContent="Rapport op basis van de huidige geselecteerde gegevens.";
 }catch(e){if(!closed)status.textContent="Rapportvoorbeeld kon niet worden gemaakt. Probeer het opnieuw of download de PDF.";console.error(e);}
};
window.DownloadLozingReport=async function(data){const status=document.getElementById("reportStatus"),button=document.getElementById("reportDownload");if(button)button.disabled=true;if(status)status.textContent="Rapport en kaart opbouwen…";try{if(window.ReportMaps)try{await window.ReportMaps.prepare(data);}catch(e){console.warn("Kaartvoorbereiding onvolledig",e);}const bytes=createPdf(data),blob=new Blob([bytes],{type:"application/pdf"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Lozingscheck_ODNHN_"+new Date().toISOString().slice(0,10)+(data.project?"_"+data.project.replace(/[^\w-]/g,"_").slice(0,60):"")+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);if(status)status.textContent=data.area?.complete?"Rapport gegenereerd.":"Rapport gegenereerd; controleer de onvolledige bronraadpleging.";}catch(err){console.error(err);if(status)status.textContent="Rapport kon niet worden gemaakt. Gebruik de afdrukweergave.";}finally{if(button)button.disabled=false;}};
})();
