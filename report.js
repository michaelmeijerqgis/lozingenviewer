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
 const pages=[],images=[],pageAnnotations=new Map();let p=[],y=0;
 const text=(x,t,s,size=10,bold=false,color=C.ink)=>p.push("BT /"+(bold?"F2":"F1")+" "+size+" Tf "+rgb(color)+" rg 1 0 0 1 "+num(x)+" "+num(H-t)+" Tm <"+hex(s)+"> Tj ET");
 const rect=(x,t,w,h,fill,stroke)=>p.push((fill?rgb(fill)+" rg ":"")+(stroke?rgb(stroke)+" RG .7 w ":"")+[x,H-t-h,w,h].map(num).join(" ")+" re "+(fill&&stroke?"B":fill?"f":"S"));
 const line=(x,t,x2,t2,color=C.line)=>p.push(rgb(color)+" RG .6 w "+num(x)+" "+num(H-t)+" m "+num(x2)+" "+num(H-t2)+" l S");
 const circle=(x,t,r,color)=>{const a=r*.5522847498,Z=H-t;p.push(rgb(color)+" rg "+num(x+r)+" "+num(Z)+" m "+[x+r,Z+a,x+a,Z+r,x,Z+r].map(num).join(" ")+" c "+[x-a,Z+r,x-r,Z+a,x-r,Z].map(num).join(" ")+" c "+[x-r,Z-a,x-a,Z-r,x,Z-r].map(num).join(" ")+" c "+[x+a,Z-r,x+r,Z-a,x+r,Z].map(num).join(" ")+" c f")};
 const drawImage=(im,x,t,w,h)=>{if(!im?.hex||!im.width||!im.height)return;let n=images.indexOf(im);if(n<0){n=images.length;images.push(im);}p.push("q "+[w,0,0,h,x,H-t-h].map(num).join(" ")+" cm /Im"+(n+1)+" Do Q");};
 function newPage(){if(p.length)pages.push(p);p=[];rect(0,0,W,77,C.white);rect(0,72,W,5,C.green);if(data.logo)drawImage(data.logo,M,17,118,118*data.logo.height/data.logo.width);else{text(M,27,"Omgevingsdienst",11,true,C.teal);text(M,42,"Noord-Holland Noord",10,false,C.teal);}line(176,17,176,58,C.line);text(190,36,"Lozingscheck",19,true,C.teal);text(190,52,"Ondersteunende beoordeling",9,false,C.muted);y=103;}
 function need(h){if(y+h>H-53)newPage()}
 function heading(s){capture("heading",{text:s});const ls=wrap(s,13,R-M);need(55+(ls.length-1)*15);y+=5;for(const l of ls){text(M,y,l,13,true,C.teal);y+=15;}line(M,y-4,R,y-4);y+=11;}
 function subheading(s){capture("subheading",{text:s});const ls=wrap(s,11,R-M);need(42+(ls.length-1)*13);y+=4;for(const l of ls){text(M,y,l,11,true,C.teal);y+=13;}y+=4;}
 function para(s,{size=10,bold=false,color=C.ink,x=M,max=R-M,leading=14,after=7}={}){capture("para",{text:s,bold});const lines=wrap(s,size,max);if(lines.length*leading+after<=H-160)need(lines.length*leading+after);for(const t of lines){need(leading);text(x,y,t,size,bold,color);y+=leading;}y+=after;}
 function kv(k,v){capture("kv",{key:k,value:v||"Onbekend"});const l=wrap(v||"Onbekend",10,R-M-137);need(Math.max(19,l.length*13+6));text(M,y,k,9,true,C.muted);for(let i=0;i<l.length;i++)text(M+137,y+i*13,l[i],10,false);y+=Math.max(19,l.length*13+6);}
 function banner(s){capture("para",{text:s,bold:true});const lines=wrap(s,10,R-M-24);need(lines.length*14+25);rect(M,y-13,R-M,lines.length*14+15,C.soft,C.line);lines.forEach((v,i)=>text(M+12,y+i*14,v,10,true,C.teal));y+=lines.length*14+14;}
 function table(headers,widths,items,{color=C.teal,size=8.5,links=[]}={}){
  if(!items.length)return;
  capture("table",{headers,rows:items,widths,links});
  const hLines=headers.map((h,i)=>wrap(h,8.5,widths[i]-12)),hH=Math.max(...hLines.map(a=>a.length))*11+12;
  function th(first=25){need(hH+first);let x=M;rect(M,y-9,R-M,hH,color);hLines.forEach((ls,i)=>{ls.forEach((l,j)=>text(x+6,y+3+j*11,l,8.5,true,C.white));x+=widths[i];});y+=hH;}
  const rowHeight=row=>Math.max(1,...row.map((v,j)=>wrap(v??"",size,widths[j]-12).length))*11+12;th(Math.min(rowHeight(items[0]),H-150-hH));items.forEach((row,i)=>{const cells=row.map((v,j)=>wrap(v??"",size,widths[j]-12)),height=Math.max(1,...cells.map(l=>l.length))*11+12;
   if(y+height>H-55){newPage();th();}
   // Lange velden blijven volledig zichtbaar; waar nodig voortzetting op nieuwe pagina.
   let offset=0,max=Math.max(...cells.map(l=>l.length));
   while(offset<max){let available=Math.floor((H-55-y-12)/11);if(available<1){newPage();th();available=Math.floor((H-55-y-12)/11);}
    let n=Math.min(available,max-offset),rh=n*11+12;rect(M,y-9,R-M,rh,i%2?C.soft:C.white,C.line);let x=M;
    cells.forEach((ls,j)=>{
     const href=links[i]?.[j],linked=!!href&&window.NazcaLinks?.isUrl(href);
     ls.slice(offset,offset+n).forEach((l,k)=>{const t=y+3+k*11,ink=linked?[.12,.32,.54]:j===0?color:C.ink;text(x+6,t,l,size,j===0,ink);if(linked)line(x+6,t+1.6,x+6+Math.min(width(l,size),widths[j]-12),t+1.6,ink);});
     if(linked&&ls.slice(offset,offset+n).length){if(!pageAnnotations.has(p))pageAnnotations.set(p,[]);pageAnnotations.get(p).push({href,rect:[x+3,H-(y+rh-9),x+widths[j]-3,H-(y-9)]});}
     x+=widths[j];
    });y+=rh;offset+=n;if(offset<max){newPage();th();}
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
  if(!items.length)return;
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
 function mapBlock(im,reserve=0,maxHeight=278){capture("image",{image:im});const h=Math.min(maxHeight,(R-M)*im.height/im.width),w=h*im.width/im.height;need(h+35+reserve);drawImage(im,M+(R-M-w)/2,y-8,w,h);y+=h+10;para(im.source||"",{size:8,leading:10,color:C.muted,after:5});}
 function fallbackMap(){capture("para",{text:"Kaartafbeelding niet beschikbaar; raadpleeg de viewer of de volledige Excel-export voor de coördinaten."});const polys=area.geometry?.type==="Polygon"?[area.geometry.coordinates]:area.geometry?.type==="MultiPolygon"?area.geometry.coordinates:[];const pts=[...polys.flat(2),...wells.map(w=>w.xy)].filter(q=>Array.isArray(q)&&q.length>=2&&q.slice(0,2).every(Number.isFinite));if(!pts.length&&data.coord)pts.push(data.coord);if(!pts.length)return;
  need(245);const top=y-8,ww=R-M,hh=218;rect(M,top,ww,hh,C.soft,C.line);const mean=pts.reduce((a,q)=>a+q[1],0)/pts.length,cos=Math.cos(mean*Math.PI/180),xs=pts.map(q=>q[0]*cos),ys=pts.map(q=>q[1]),minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys);
  const scale=Math.min((ww-65)/Math.max(maxx-minx,.00006),(hh-48)/Math.max(maxy-miny,.00006)),project=q=>[M+ww/2+(q[0]*cos-(minx+maxx)/2)*scale,top+hh/2+((miny+maxy)/2-q[1])*scale];
  for(const poly of polys){let parts=[];for(const ring of poly){if(!ring.length)continue;parts.push(ring.map(project).map((q,i)=>num(q[0])+" "+num(H-q[1])+(i?" l":" m")).join(" ")+" h");}p.push(rgb([.86,.94,.76])+" rg "+rgb([.30,.53,.15])+" RG 1.1 w "+parts.join(" ")+" B*");}
  if(data.coord){const q=project(data.coord);if(q[0]>M+10&&q[0]<R-10&&q[1]>top+10&&q[1]<top+hh-10)circle(q[0],q[1],4,C.teal);}
  const used=[];for(const w of wells.slice().sort((a,b)=>a.state==="above"?-1:b.state==="above"?1:0)){if(!w.xy)continue;const q=project(w.xy);circle(q[0],q[1],4,colors[w.state]);if(!used.some(v=>Math.hypot(v[0]-q[0],v[1]-q[1])<24)&&q[0]+28<R&&q[1]>top+14){text(q[0]+5,q[1]-4,w.code,7,true,colors[w.state]);used.push(q);}}
  text(R-23,top+16,"N",9,true,C.teal);line(R-21,top+30,R-21,top+18,C.teal);y=top+hh+13;para("Schematische kaart zonder achtergrond (bron niet beschikbaar); alle locaties met coördinaten zijn opgenomen. Bij dicht bij elkaar gelegen punten kan een code overlappen of ontbreken. Zie het peilbuizenoverzicht of Excel.",{size:8,color:C.muted,leading:11,after:5});
 }

 const technical=data.reportType==="technical",I=window.ReportInsights,T=window.TransportCheck,summary=I.summarize(data,wells),fmt=I.fmt;
 const h=data.hours,validDuration=h!==""&&h!=null&&Number.isFinite(+h)&&+h>=0;
 const entered=data.durationValue,days=data.durationUnit==="days"&&entered!==""&&entered!=null&&Number.isFinite(+entered)&&+entered>=0;
 const nf=v=>Number(v).toLocaleString("nl-NL",{maximumFractionDigits:2});
 const duration=validDuration?(days?nf(entered)+(+entered===1?" dag":" dagen")+" ("+nf(h)+" uur)":nf(h)+" uur"):"Onbekend";
 const flow=data.flow!==""&&data.flow!=null&&Number.isFinite(+data.flow)&&+data.flow>=0,volume=flow&&validDuration?nf(+data.flow*+h)+" m³":"Onbekend";
 const groupText=g=>{
  if(!g.applicable)return "Niet van toepassing";
  const partial=g.notComparable||g.noReference;
  const result=g.higher.length?g.substances.length+" stof(fen) · "+g.wellCount+" peilbuis/peilbuizen":g.comparable?"Geen hogere waarde aangetoond":g.uncertain?"Onzeker; geen hogere waarde aangetoond":"Niet beoordeelbaar";
  return result+(g.uncertain&&g.comparable?"; deels onzeker":"")+(partial&&(g.comparable||g.uncertain)?"; deels niet toetsbaar":"");
 };
 newPage();
 heading(technical?"Technische lozingscheck":"Beknopte lozingscheck");
 if(data.project)kv("Zaaknummer / project",data.project);
 kv("Onderzoeksgebied",area.label||"Niet geselecteerd");if(data.workLocation)kv("Zoeklocatie (indicatief)",data.workLocation);
 kv("Activiteit / lozingsroute",[data.activity,data.route].filter(Boolean).join(" / "));if(ctx.act==="ont")kv("Type drainage",data.drainage);
 kv("Debiet / duur / volume",(flow?nf(data.flow)+" m³/u":"Onbekend")+" / "+duration+" / "+volume);
 kv("Lozingspunt",data.coord?data.coord[1].toFixed(6)+", "+data.coord[0].toFixed(6)+" (WGS84)":"Niet opgegeven / niet vastgesteld");
 if(area.size!=null||area.searchBuffer)kv("Gebied / zoekbuffer",(area.size!=null?nf(area.size)+" m²":"-")+" / "+(area.searchBuffer||0)+" m");
 if(data.locationMap?.hex){mapBlock(data.locationMap,75,156);}
 else if(area.geometry)para("Locatiekaart niet beschikbaar; raadpleeg het geselecteerde onderzoeksgebied in de viewer.",{size:8.5,color:C.muted,after:5});
 heading("Samenvatting en aandachtspunten");
 banner(summary.status+" — indicatieve beoordeling, geen besluit");
 for(const a of summary.actions)para("• "+a,{size:9,leading:12,after:3});
 table(["Grondwaterkwaliteit","Resultaat"],[180,329.28],[
  ["Historische meetwaarden / peilbuizen",rows.length+" / "+wells.filter(w=>w.count>0).length],
  ...(area.bufferInfo&&window.SearchBuffer?[["Zoekbuffer",window.SearchBuffer.text(area.bufferInfo)]]:[]),
  ["Unieke stoffen hoger dan referentie",summary.uniqueSubstances.length+" stof(fen) · "+summary.higherWells+" peilbuis/peilbuizen"],
  ...summary.groups.map(g=>[g.label,groupText(g)]),
  ["Bronraadpleging SAD",summary.coverage],
  ["Gemeten lozingswater",summary.actual.length?summary.actual.length+" ingevoerde meting(en), afzonderlijk beoordeeld":"Niet ingevoerd"]
 ],{size:9});
 para("Historische analyses zijn geen monsters van het te lozen water. Streefwaarden en advieswaarden zijn geen emissiegrenswaarden. Geen aangetoonde hogere waarde betekent niet dat grondwater schoon is.",{size:9,color:C.muted,leading:12});

 if(technical){subheading("Aanvullende uitgangspunten");kv("Streefwaarden ingevoerde analyses",data.depth);for(const [k,v] of data.locations||[])kv(k,v);}
 for(const g of summary.groups){
  const group=g.higher,has=g.comparable;
  need(group.length?145:90);heading(g.title);para(g.note,{size:9,color:C.muted,leading:11,after:4});
  if(group.length){
   // Identieke toetsen blijven herleidbaar, zonder de herhaling van dezelfde BRO-informatie in iedere kolom.
   const headers=["Peilbuis / stof","Meetwaarde","Referentie / waarde","Datum / filter"];
   table(headers,[158,73,137,141.28],group.map(v=>[v.well+" · "+v.substance,v.value,v.reference+" · "+v.threshold+(v.reason?" ("+v.reason+")":""),[v.date,v.sample,v.filter].filter(Boolean).join(" / ")]),{color:C.orange,size:9});
  }else para(!g.applicable?"Niet van toepassing op deze lozingsroute.":has?"Geen hogere waarde aangetoond binnen de vergelijkbare metingen.":g.uncertain?"Geen aangetoonde overschrijding; vergelijking onzeker (bijv. rapportagegrens of filterdiepte).":"Niet beoordeelbaar / geen vergelijkbare waarden.",{size:9});
  if(g.applicable&&(g.notComparable||g.noReference)){
   const notes=[];
   if(g.notComparable)notes.push(g.notComparable+" niet-vergelijkbare toetsing(en)");
   if(g.noReference)notes.push(g.noReference+" laboratoriummeting(en) zonder toepasselijke referentiewaarde voor dit onderdeel");
   para(notes.join(" · ")+". Hieruit kan geen conclusie over overschrijding worden getrokken.",{size:8.5,color:C.muted});
  }
 }
 if(summary.uncertain)para("Bij "+summary.uncertain+" toetsvergelijking(en) is de rapportagegrens of vergelijking onzeker. Dit is geen aangetoonde overschrijding. Zie Excel voor de volledige resultaten.",{size:9,color:C.muted});
 const loads=data.plus?.loads||window.MassLoad?.calculate({flow:data.flow,hours:data.hours,area,context:ctx,checks:(r,c)=>wr.checks(r,c)});
 if(loads){
  need(120);heading("Totale stoffenvracht");
  para(loads.volume==null?"Geen totaalvracht berekend zolang debiet en lozingsduur niet bekend zijn.":"Rekenvolume: "+window.MassLoad.nf(loads.volume)+" m³. Vracht = concentratie × lozingsvolume (bij constante concentratie en debiet).",{size:9});
  if(loads.actual.length){
   subheading("Op basis van ingevoerde lozingswateranalyses");
   table(["Stof / hoedanigheid","Concentratie","Totale vracht","Basis"],[148,103,101,157.28],loads.actual.map(x=>[x.name+" · "+x.condition,x.concentration,x.mass,x.count+" monster(s). "+x.method]),{size:9});
   para("Dit is een berekende totale vracht over de opgegeven duur, geen gemeten cumulatieve vracht. Bij verschillende concentraties wordt een scenario-bandbreedte weergegeven; monsters worden niet opgeteld.",{size:9,color:C.muted});
  }else para("Geen lozingswateranalyses ingevoerd. Feitelijke stoffenvracht niet vastgesteld.",{size:9,bold:true});
  if(loads.historical.length){
   subheading("Indicatieve vracht uit historisch grondwater");
   para("Uitsluitend een scenario op basis van de hoogste gerapporteerde historische concentratie met aangetoonde referentieoverschrijding per stof en hoedanigheid. Niet gelijk aan de werkelijk geloosde vracht.",{size:9,color:C.muted});
   table(["Stof / hoedanigheid","Hoogste hogere waarde","Indicatieve totale vracht","Historisch monster / bron"],[139,105,106,159.28],loads.historical.map(x=>[x.name+" · "+x.condition,x.concentration,x.mass,x.source+(x.method.includes("Ondergrens(en)")?" | Ondergrens(en); maximum onbekend":"")]),{size:9});
   if(!loads.sourceComplete)para("Historische bronraadpleging beperkt of niet afgerond; scenario kan onvolledig zijn.",{size:9,color:C.amber});
  }else para("Geen geschikte historische meetwaarden met aangetoonde referentieoverschrijding voor een vrachtindicatie.",{size:9,color:C.muted});
  if(loads.skippedActual||loads.skippedHistorical)para("Niet berekenbare meetwaarden: "+loads.skippedActual+" lozingswater / "+loads.skippedHistorical+" historisch wegens ontbrekende of ongeschikte eenheid, stofcode of grenssymbool.",{size:9,color:C.muted});
  para("Rapportagegrenzen (< of >) blijven behouden; stoffen, verschillende fracties en somparameters worden niet bij elkaar opgeteld.",{size:9,color:C.muted});
 }
 const wm=data.wellMap,ml=wm?.legend;
 if(area.geometry||data.coord||wells.length){
  need(wm?390:290);heading("Kaart grondwaterkwaliteit en verspreiding");
  if(wm){
   mapBlock(wm);
   const states=ml?.states||[...new Set(wells.filter(w=>w.xy).map(w=>w.state==="uncertain"?"none":w.state))];
   const leg=wellLegend.filter((v,i)=>states.includes(["above","limit_high","below","none"][i]));
   if(ml?.gmw)leg.push({label:"BRO GMW-monitoringput (geen SAD-toetsing)",color:"829295",shape:"diamond"});
   if(ml?.area)leg.push({label:"Onderzoeksgebied",color:"097A6C",shape:"line"});
   if(ml?.outlet)leg.push({label:"Lozingspunt",color:"343E51",shape:"diamond"});
   if(ml?.linked)leg.push({label:"Natuurlijke richting, gelijk modelpakket",color:"82368C",shape:"dash"});
   if(ml?.local)leg.push({label:"Richting op filterdiepte; onttrekking niet gekoppeld",color:"667B83",shape:"dash"});

   if(leg.length)drawMapLegend(leg,2);
   if(wm.outletIncluded===false)para("Lozingspunt buiten het kaartvenster om peilbuizen leesbaar te houden.",{size:9,color:C.muted});
   if(wm.omitted)para(wm.omitted+" label(s) niet geplaatst wegens overlap; zie peilbuizenoverzicht of Excel.",{size:9,color:C.muted});
  }else{fallbackMap();drawMapLegend(wellLegend.filter((v,i)=>wells.some(w=>w.xy&&(w.state==="uncertain"?"none":w.state)===["above","limit_high","below","none"][i])),2);}
  if(summary.details.length&&!ml?.linked&&!ml?.local)para("Geen verspreidingspijlen getekend: stroming op de relevante filterdiepte is niet eenduidig vastgesteld, peilbuis ligt al binnen het werkgebied, of kaartbron niet beschikbaar. Invloed op de bemaling is hiermee niet uitgesloten.",{size:9,bold:true,color:C.amber});
  if(ml?.linked||ml?.local)para("Pijlen zijn richtingindicaties, geen pluimen. Een lokale richtingpijl zonder gekoppeld onttrekkingspakket is een symbool van 100 m, geen berekende verplaatsing.",{size:9,color:C.muted});
 }else{heading("Kaart grondwaterkwaliteit en verspreiding");para("Geen kaart beschikbaar; geen locatie geselecteerd.",{size:9});}
 if(data.gmwStatus&&technical)para(data.gmwStatus,{size:9,color:C.muted});
 const s=data.flowSituation,t=data.transport;
 need(265);heading("Grondwaterstroming en mogelijke invloed van verontreinigingen");
 const overview=I.flowOverview(t,h);
 table(["Onderdeel","Resultaat"],[180,329.28],overview.rows,{size:9});
 if(area.bufferInfo&&window.SearchBuffer){
  const b=area.bufferInfo,B=window.SearchBuffer;need(95);subheading("Gehanteerde zoekbuffer voor bodemonderzoeken");
  table(["Onderdeel","Resultaat"],[180,329.28],[
   ["Zoekafstand",B.text(b)],["Onderbouwing en uitbreiding",B.reasons(b)],
   ["Bronverkenning",b.stages?.length?b.stages.map(x=>x.buffer+" m: "+x.qualifying+" relevante onderzoeken met laboratoriumgegevens"+(x.complete?"":" (bron beperkt)")).join(" | "):"Nog niet afgerond"]
  ],{size:9});
  para("De zoekbuffer is een praktische signaleringsafstand rond het plangebied, geen afbakening van een verontreiniging of invanggebied. Ook buiten de buffer kunnen relevante bronnen liggen.",{size:9,color:C.muted});
 }
 para("De natuurlijke afstand is de verplaatsing van water zonder nieuwe onttrekking, niet de afstand waarover een verontreiniging of bemaling invloed heeft.",{size:9,bold:true});
 if(s?.model?.some(m=>Number.isFinite(m.angle)))para("Regionale LHM-richting: "+s.model.filter(m=>Number.isFinite(m.angle)).map(m=>"WVP"+m.layer+" "+(m.compass||"")+" ("+Math.round(m.angle)+"°)").join(" · ")+". De richting in ondiep grondwater kan afwijken.",{size:9});
 else para("Regionale stromingsrichting niet beschikbaar.",{size:9});
 need(t?.drawdown?.result?175:75);subheading("Indicatieve invloed van bemaling");
 const dd=t?.drawdown?.result;
 if(dd){
  table(["Onderdeel","Resultaat"],[180,329.28],[
   ["Verlagingsscenario",I.drawdownText(dd)],
   ["Referentielocatie",dd.origin+"; equivalente puntonttrekking"],
   ["Invoer",fmt(dd.Q/24)+" m³/u · "+fmt(dd.t)+" dagen · gewenste verlaging "+fmt(dd.lowering)+" m · pakketdikte "+fmt(dd.b)+" m · K "+fmt(dd.k)+" m/d ("+dd.source+") · "+(dd.mode==="unconfined"?"Sy":"S")+" "+fmt(dd.storage)]
  ],{size:9});
  para("Rekencontour voor een gekozen verlaging, geen begrenzing van het feitelijke invloedsgebied. Geen berekening van invang, stoftransport of effecten van waterlopen, lekkage, wanden en andere onttrekkingen. Bij een afgesloten pakket betreft dit stijghoogteverlaging, niet rechtstreeks de freatische grondwaterstand. De gewenste verlaging zelf is niet geverifieerd.",{size:9,color:C.muted});
  if(data.pumpMap){need(330);subheading("Kaart indicatieve verlagingscontour");mapBlock(data.pumpMap);drawMapLegend([{label:"Verlagingscontour (scenario, geen invanggebied)",color:"AD731A",shape:"dash"},{label:"Equivalente onttrekkingslocatie",color:"AD731A",shape:"diamond"},{label:"Onderzoeksgebied",color:"097A6C",shape:"line"},...wellLegend.filter((v,i)=>wells.some(w=>w.xy&&w.source!=="GMW"&&(w.state==="uncertain"?"none":w.state)===["above","limit_high","below","none"][i])),...(wells.some(w=>w.xy&&w.source==="GMW")?[{label:"BRO GMW-monitoringput",color:"829295",shape:"diamond"}]:[])],2);}
  else if(dd.radius>5000||dd.radius<.01)para("Contour niet op schaal in kaart gebracht (buiten kaartbereik).",{size:9});else para("Kaart van het verlagingsscenario niet beschikbaar.",{size:9,color:C.muted});
 }else para("Niet berekend: "+(t?.drawdown?.reason||"Onvoldoende gegevens over de onttrekking en hydraulische eigenschappen.")+" Invloed van bemaling is hiermee niet uitgesloten.",{size:9,bold:true});
 if(t?.status&&t.status!=="Indicatieve screening afgerond.")para(t.status,{size:8.5,color:C.muted});
 need(summary.details.length?160:65);subheading("Historische peilbuizen met aangetoonde hogere waarden");
 if(summary.details.length){
  table(["Peilbuis / ligging / datum","Filter / stoffen hoger","Natuurlijke stroming / reistijd","Bemaling / aandachtspunt"],[116,108,125,160.28],summary.details.map(w=>[
   w.code+" · "+w.well+" / "+w.filter+" | "+I.locationText(w)+" | "+w.dates,
   w.depth+" | "+w.substances.join(", "),
   I.naturalText(w),
   I.wellAdvice(w)
  ]),{size:8.5});
  para("Afstand buiten werkgebied is tot de gebiedsgrens; afstand vanaf referentie is tot het indicatieve middelpunt. Reistijd betreft water langs een vereenvoudigde natuurlijke stroomlijn. Controleer de actuele grondwaterkwaliteit en onttrekkingsdiepte. Buiten een contour of in een andere modellaag betekent niet veilig.",{size:9,color:C.muted});
 }else para("Geen filters met aangetoonde overschrijding in de meegenomen historische meetgegevens. Dit sluit verontreiniging niet uit.",{size:9});
 
 // Lozingsroute: de korte variant toont de dichtstbijzijnde leidingen en
 // kandidaat-watercategorieën; technische variant ook volledig netwerktracé.
 if(data.sewerNearby){
  const n=data.sewerNearby,sl=data.sewerMap?.legend;
  need(data.sewerMap?385:100);heading("Dichtstbijzijnde riolering");
  para("Zoeklocatie: "+(n.origin||"Onbekend")+" · "+n.radius+" m. "+(n.status||""),{size:9});
  if(data.sewerMap){mapBlock(data.sewerMap);
   const keys=["hem","vuil","gemengd","overig"],leg=sl?sewerLegend.filter((v,i)=>i<4?sl.kinds.includes(keys[i]):i===4?sl.nearest:i===5?sl.point:i===6?sl.search:i===7?sl.area:i===8?sl.waters.includes("aangewezen"):sl.waters.includes("niet_aangewezen")):sewerLegend;
   if(leg.length)drawMapLegend(leg,2);
  }else if(n.point)para("Rioolkaart niet beschikbaar; raadpleeg de viewer.",{size:9});
  if(n.rows?.length)table(["Stelsel","Leiding","Afstand","Bron"],[118,145,65,181.28],n.rows.map(x=>[x.type,x.name,x.distance+" m",x.source]));else para("Geen herkenbare leiding gevonden in geraadpleegde bronnen.");
  if(n.autoTrace){const a=n.autoTrace;need(70);subheading("Ontvangend oppervlaktewater (indicatief)");para(a.busy?"Netwerkverkenning loopt nog.":a.status||"Niet vastgesteld.",{size:9});
   if(a.candidates?.length){if(technical){table(["Lozingsobject","Traject","Watercategorie / omgeving","Afvoerrichting"],[126,65,194,124.28],a.candidates.map((c,i)=>[(i+1)+". "+c.name,Math.round(c.length)+" m",c.water,c.direction]));if(data.autoTraceMap){mapBlock(data.autoTraceMap);para("Turquoise: verbonden kandidaat-traject; oranje ruit: geregistreerd lozingsobject.",{size:9,color:C.muted});}}
    else {const vals=[...new Set(a.candidates.map(c=>c.water).filter(Boolean))];para(a.candidates.length+" kandidaat-lozingsobject(en). "+vals.join(" | "),{size:9});}}
  }
  para("Hemelsbrede nabijheid en topologische verbinding bevestigen geen feitelijke aansluiting, afvoerrichting of uitmonding. Controleer bij beheerder; geen automatische wijziging van toetswaarden.",{size:9,color:C.muted});
 }else if(!["bod","opp"].includes(ctx.route)){heading("Dichtstbijzijnde riolering");para("Geen rioolzoekresultaat beschikbaar.",{size:9});}
 if(data.trace){
  subheading("Geselecteerd HWA-tracé");kv("Geselecteerde leiding",data.trace.start);para((data.trace.status||"Geen uitslag.")+(data.trace.reason?" "+data.trace.reason:""),{size:9});
  if(technical&&data.traceMap){mapBlock(data.traceMap);para("Donkere lijn: geselecteerde HWA-leiding; turquoise: verbonden traject; oranje ruit: kandidaat-uitlaat.",{size:9,color:C.muted});}
  if(data.trace.candidates?.length){const list=technical?data.trace.candidates:data.trace.candidates.filter(c=>c.selected);if(list.length)table(["Lozingsobject","Traject","Water / richting"],[165,65,279.28],list.map(c=>[c.name,Math.round(c.length)+" m",c.water+" · "+c.direction]));else para("Geen uitmonding geselecteerd.",{size:9});}
  else if(data.trace.nearby?.length&&technical)table(["Lozingsobject zonder verbinding","Afstand","Water / omgeving"],[150,75,284.28],data.trace.nearby.map(c=>[c.name,Math.round(c.straight)+" m",c.water]));
  para("Geen bewezen afvoerrichting; verifieer de feitelijke aansluiting.",{size:9,color:C.muted});
 }
 if(technical){
  heading("Geohydrologische situatie");
  if(s&&!s.busy){
   kv("Referentielocatie",s.origin);if(s.point)kv("Coördinaten",s.point.map(n=>n.toFixed(6)).join(", ")+" (WGS84 lon, lat)");
   para("Regionaal model: langjarig stijghoogtebeeld 2011–2018, celgrootte 250 m. WVP1 ontbreekt op sommige locaties; een modelpakket is niet altijd het lokale freatische systeem.",{size:9});
   const label=k=>window.FlowModel?.LABELS[k]||"LHM WVP"+k;
   table(["Modellaag","Stijghoogte (m NAP)","Richting","Verhang (m/km)"],[225,102,92,90.28],(s.model||[]).map(m=>[label(m.layer),fmt(m.head),Number.isFinite(m.angle)?m.compass+" ("+Math.round(m.angle)+"°)":"Niet bepaald",fmt(m.gradient)]));
   subheading("Grondwaterstand en kwel");
   table(["Kenmerk","Bronwaarde"],[260,249.28],[...["GHG","GLG","GVG"].map(k=>[k+" (BRO WDM, modelmediaan)",s.wdm?.[k]==null?"Onbekend":s.wdm[k]+" cm-mv"]),["Kwel / wegzijging (kaartwaarde)",s.kwel==null?"Onbekend":fmt(s.kwel)+" mm/dag (zie bronlegenda)"]]);
   subheading("Lokale indicatie uit BRO GLD");
   if(s.local?.error)para(s.local.error,{size:9});
   else if(s.local){para("Binnen 2 km: "+s.local.loaded+" bruikbare reeksen uit "+s.local.selected+" geselecteerde reeksen; zoekperiode "+s.local.from+" tot "+s.local.to+(s.local.partial?". Gedeeltelijke raadpleging.":"."),{size:9});
    table(["Modellaag","Lokale richting / toelichting","Gradiënt","Meetperiode"],[155,205,65,84.28],(s.local.results||[]).map(a=>[label(a.layer),a.angle==null?a.reason:a.compass+" ("+Math.round(a.angle)+"°), "+(a.rows||[]).length+" peilbuizen",a.angle==null?"–":fmt(a.gradient)+" m/km",a.from?a.from+" / "+a.to:"–"]));
    for(const a of s.local.results||[])if(a.angle!=null){para(label(a.layer)+": "+a.dates+" gezamenlijke meetdagen; kruisvalidatiefout "+fmt(a.cv)+" m; grootste richtingsafwijking "+Math.round(a.angleSpread)+"°.",{size:9});if(a.rows?.length)table(["GMW / filter","GLD-reeks","Mediaan (m NAP)"],[200,180,129.28],a.rows.map(r=>[r.well+" / "+r.filter,r.id,fmt(r.head)]),{size:9});}
   }else para("Geen lokale analyse beschikbaar.",{size:9});
   if(data.flowMap){need(365);subheading("Kaart grondwaterstroming");para(data.flowMap.label+" – regionaal model",{size:9,bold:true});mapBlock(data.flowMap);para("Isohypsen (m NAP) en pijlen volgen afname van stijghoogte; paarse ruiten/pijl indien gebruikte lokale BRO-metingen/indicatie. Donkere ruit: referentielocatie; groene contour: onderzoeksgebied. Gekleurde cirkels: SAD-peilbuizen (niet noodzakelijk hetzelfde pakket).",{size:9,color:C.muted});}
  }else para(s?.busy?"Stromingsanalyse nog in uitvoering.":"Geen stromingsanalyse beschikbaar.",{size:9});

 }
 heading("Resultaten en aandachtspunten");
 const rules=(data.result||[]).filter(r=>!/^Historische (grondwaterkwaliteit|meetwaarden)|^Totaal lozingsvolume|^Lozingspunt niet opgegeven/.test(r.title));
 for(const r of rules){para(r.title,{bold:true,size:9,after:2});para(r.text,{size:9,leading:12});}
 if(technical&&(data.ruleTable||[]).length){subheading("Grenswaarden volgens gekozen HHNK-watercategorie");for(const [a,b] of data.ruleTable)kv(a,b);}
 if(data.plus){const q=data.plus;
  subheading("Automatische locatiesignalering");table(["Onderwerp","Signaal"],[180,329.28],q.signals||[],{size:9});
  if(q.sites?.length)table(["Risicolocatie","Afstand","Aard / beheer"],[190,65,254.28],q.sites.map(x=>[x.name,x.distance+" m",x.substances+" / "+x.managed]));
  if(technical&&q.spread?.length)table(["Risicolocatie","Indicatieve ligging t.o.v. richting"],[200,309.28],q.spread);
  if(q.sites?.length||technical)para("Registratiepunten zijn geen bewezen verontreinigingspluimen. Controleer beschermingszones in de officiële bron.",{size:9,color:C.muted});
  if(technical||q.representation?.length){subheading("Representativiteit historische meetwaarden");const reps=technical?q.representation:(q.representation||[]).filter(([k])=>["Monsterdatum","Met bekende datum binnen 10 jaar","Binnen werkgebied / buffer"].includes(k));table(["Kenmerk","Waarneming"],[245,264.28],reps||[]);}
  if(q.actual?.length){subheading("Gemeten lozingswater (afzonderlijk)");table(["Stof / monster","Concentratie","Signaal"],[180,150,179.28],q.actual.map(x=>[x.name+" / "+x.sample+" / "+x.date,x.value+" ("+x.condition+")",x.state]));
   if(technical)for(const x of q.actual){para(x.name+" · "+x.sample+" · "+x.value,{bold:true,after:2,size:9});if(x.checks?.length)table(["Referentie","Waarde","Signaal"],[150,95,264.28],x.checks.map(v=>[v[0],v[1],v[2]+(v[3]?" – "+v[3]:"")]));}
   para("De totale vracht per stof staat in het hoofdstuk Totale stoffenvracht.",{size:9,color:C.muted});}
 }
 heading(technical?"Bijlage 1 – Beschikbare bodemonderzoeken":"Beschikbare bodemonderzoeken");
 const relevant=(area.studies||[]).filter(st=>st.relevant||st.unresolved||st.excluded);
 if(area.periodStart!==undefined)kv("Rapportdatum vanaf",area.periodStart||"Alle datums");
 if(relevant.length){
  const urls=relevant.map(st=>window.NazcaLinks?.url(st.nazcaId)||"");
  table(["BRO-ID / rapportdatum","Onderzoek","Status","Nazca"],[120,157,150,82.28],relevant.map((st,i)=>[st.id+" / "+(st.date||"datum onbekend"),st.name||"",st.state,urls[i]?"Open Nazca":"Niet gekoppeld"]),{size:9,links:urls.map(u=>u?{3:u}:{})});
  para("Nazca-links zijn alleen beschikbaar bij een bekende koppeling met het interne onderzoekID. Toegang tot Nazca vereist de gebruikelijke rechten.",{size:8.5,color:C.muted});
 }
 else para("Geen relevante of onopgeloste bodemonderzoeken voor deze selectie.",{size:9});
 if(area.studyStats){const st=area.studyStats;if(st.olderExtra)para(st.olderExtra+" oudere/onbekend gedateerde kandidaatonderzoeken aanvullend geraadpleegd wegens beperkte recente informatie.",{size:9});if(st.olderSkipped)para(st.olderSkipped+" kandidaatonderzoeken buiten gekozen periode niet opgevraagd.",{size:9});para(technical?st.found+" kandidaatonderzoeken | "+st.loaded+" geraadpleegd | "+st.included+" meegenomen | "+st.excluded+" uitgesloten | "+st.irrelevant+" zonder peilbuis binnen zoekgebied | "+st.unknown+" locatie onbekend | "+st.failed+" mislukt | "+st.pending+" nog niet geraadpleegd.":st.included+" relevante onderzoeken meegenomen; "+st.excluded+" uitgesloten. "+summary.coverage+".",{size:9});}
 if(technical){
  heading("Bijlage 2 – Peilbuizenoverzicht");
  if(wells.length)table(["Code","Peilbuis / BRO-ID","Signaal","Stoffen","WGS84 (lon, lat)"],[42,130,100,148,89.28],wells.map(w=>[w.code,[w.well,w.broId].filter(Boolean).join(" / ")+" · "+I.distanceLabel(w),wr.LABELS[w.state],w.substances.join(", ")||"–",w.xy?w.xy.map(n=>n.toFixed(6)).join(", "):"Onbekend"]),{size:8.5});else para("Geen peilbuizen beschikbaar.",{size:9});
 }
 if(technical&&data.includeAnalyses){
  heading("Bijlage 3 – Analyseresultaten");para("Alle meegenomen historische grondwatermetingen. De aparte Excel-export bevat dezelfde gegevens inclusief de toetsreferenties en bronkenmerken.",{size:9});
  // Compact per meetwaarde, met relevante toetsvergelijkingen. Lange regels breken over pagina's.
  table(["Peilbuis / datum / monster","Stof / meetwaarde","Toetsvergelijkingen"],[150,138,221.28],rows.map(r=>[
   (wells.find(w=>w.key===wr.key(r))?.code||"–")+" · "+r.well+" / "+(r.date||"Onbekend")+" / "+(r.sample||"–")+" | "+I.depthLabel(r),
   r.substance+" · "+wr.measure(r),
   (wr.checks(r,ctx).map(t=>t.reference+": "+t.value+" · "+(ref?.states?.[t.state]||t.state)+(t.reason?" ("+t.reason+")":"")).join(" | ")||"Geen vergelijkbare referentie")
  ]),{size:8.5});
  if(!rows.length)para("Geen historische meetgegevens beschikbaar.",{size:9});
 }else para("Volledige historische analyseresultaten: afzonderlijk downloadbaar als Excel. "+(technical?"Selecteer eventueel de analysebijlage bij de export.":""),{size:9,color:C.muted});
 if(technical){
  heading("Technische bijlage – Berekeningen grondwaterstroming en bemaling");
  subheading("Stromingssnelheid en natuurlijke verplaatsing");
  if(t&&!t.pending){
   para("REGIS II v2.2 (100 m raster), GeoTOP (100 × 100 × 0,5 m), LHM 2011–2018 / lokale BRO GLD-gradiënt. Effectieve porositeit: "+fmt(t.o.lo*100)+"–"+fmt(t.o.hi*100)+"% (aanname). Poriewatersnelheid = K × verhang / porositeit. Bandbreedte K ± standaardafwijking indien beschikbaar; geen betrouwbaarheidsinterval.",{size:9});
   table(["Model / REGIS / diepte m NAP","GeoTOP / REGIS K (m/d)","Verhang m/km","m/jaar (band)","Afstand in lozingsduur"],[134,125,75,86,89.28],(t.scenarios||[]).map(v=>[v.label+" / "+v.unit+" / "+fmt(v.top)+"–"+fmt(v.bottom),v.material+(v.materialFlag?" (controle lokale lithologie)":"")+" · REGIS K "+fmt(v.k),fmt(v.gradient)+" · "+v.gradientSource,T.vel(v.v)+(v.v&&!v.v.hasSd?" (K vast)":""),I.distanceText(v.v,h)]),{size:8.5});
   if(summary.details.some(w=>w.velocity))table(["Peilbuis / filter","Snelheid m/jaar (band)","Natuurlijke afstand lozingsduur","Scenario / reistijd"],[125,110,120,154.28],summary.details.filter(w=>w.velocity).map(w=>[w.code+" / "+w.filter,T.vel(w.velocity),I.distanceText(w.velocity,h),w.reason+" · "+T.times(w.m||{})+(w.pump?" · "+w.pump:"")]));
   para("Afstand gedurende opgegeven lozingsduur ("+duration+") is uitsluitend natuurlijke waterverplaatsing in een modelpakket. Geen voorspelling van stoftransport, concentratie, afbraak, sorptie, hydraulische continuïteit of invloed van bemaling. Filterdiepten t.o.v. maaiveld zijn indicatief omgerekend met REGIS-modelmaaiveld.",{size:9,color:C.muted});
   if(t.pump)para("Volume-equivalente scenarioafstand: "+fmt(t.pump.low)+"–"+fmt(t.pump.high)+" m ("+fmt(t.pump.volume)+" m³; effectieve dikte "+fmt(t.pump.b)+" m). Dit is de straal van een denkbeeldige cilinder met hetzelfde poriewatervolume; geen invangzone.",{size:9});
   if(dd)para("Verlagingsmodel: s = Q / (4 × pi × T) × E1(u), u = r²S/(4Tt), T = K × b. T = "+fmt(dd.T)+" m²/dag; constante onttrekking "+fmt(dd.Q)+" m³/dag. "+(dd.mode==="unconfined"?"Freatische linearisatie met Sy; gekozen verlaging maximaal 10% van verzadigde dikte. Werkelijke kleine verlaging niet geverifieerd.":"Afgesloten pakket, volkomen equivalente puntonttrekking.")+" Bron: USGS SIR 2017-5017; WRIR 89-4201.",{size:9});
  }else para(t?.status||"Stromingsscreening niet beschikbaar.",{size:9});
 }
 subheading("Bronnen en verantwoording");
 para("Lozingenviewer OD NHN · versie "+(data.plus?.version||"1.9.3")+" · "+(data.date||"")+" | BRO SAD, PDOK / Kadaster, HHNK GIO; grondwater: TNO-GDN (REGIS II, GeoTOP, NHI-LHM), BRO WDM/GLD, Klimaateffectatlas. Provinciale signalen: grondwaterbeschermingskaart en bodemvisie.",{size:8.5,leading:11});
 para("Toetswaarden: aangeleverde toetswaardetabel, alleen eenduidig gekoppelde parameters, passende eenheden en hoedanigheden. Controleer geldende regels en toepasselijkheid: "+(data.law||"https://lokaleregelgeving.overheid.nl/CVDR702775")+".",{size:8.5,leading:11});
 para("Ondersteunende beoordeling, geen besluit, vergunning of waterkwaliteitsverklaring. Controleer representativiteit, actuele kwaliteit en de feitelijke lozingsroute.",{size:9,bold:true,color:C.teal});
 if(p.length)pages.push(p);
 const objects=[null,"<< /Type /Catalog /Pages 2 0 R >>",null,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const imageIds=images.map(im=>{const id=objects.length,stream=im.hex+">";objects.push("<< /Type /XObject /Subtype /Image /Width "+im.width+" /Height "+im.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");return id;});
 const xobjects=imageIds.map((id,i)=>"/Im"+(i+1)+" "+id+" 0 R").join(" ");
 const ids=[];
 pages.forEach((page,i)=>{p=page;line(M,H-42,R,H-42);text(M,H-25,"Lozingenviewer OD NHN  |  "+String(data.date||""),8,false,C.muted);text(R-66,H-25,"Pagina "+(i+1)+" / "+pages.length,8,false,C.muted);const stream=p.join("\n")+"\n";const annotations=(pageAnnotations.get(page)||[]).map(a=>{const id=objects.length;objects.push("<< /Type /Annot /Subtype /Link /Rect ["+a.rect.map(num).join(" ")+"] /Border [0 0 0] /A << /S /URI /URI <"+hex(a.href)+"> >> >>");return id+" 0 R";});const id=objects.length;ids.push(id);objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << "+xobjects+" >> >> /Contents "+(id+1)+" 0 R"+(annotations.length?" /Annots ["+annotations.join(" ")+"]":"")+" >>");objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");});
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
 try{if(window.ReportMaps)try{await window.ReportMaps.prepare(data);}catch(e){console.warn("Kaartvoorbereiding onvolledig",e);}if(closed)return;url=URL.createObjectURL(new Blob([createPdf(data)],{type:"application/pdf"}));frame.src=url;frame.hidden=false;link.href=url;link.download="Lozingscheck_ODNHN_"+(data.reportType==="technical"?"technisch":"beknopt")+"_"+new Date().toISOString().slice(0,10)+(data.project?"_"+data.project.replace(/[^\w-]/g,"_").slice(0,60):"")+".pdf";link.hidden=false;status.textContent="Rapport op basis van de huidige geselecteerde gegevens.";
 }catch(e){if(!closed)status.textContent="Rapportvoorbeeld kon niet worden gemaakt. Probeer het opnieuw of download de PDF.";console.error(e);}
};
window.DownloadLozingReport=async function(data){const status=document.getElementById("reportStatus"),button=document.getElementById("reportDownload");if(button)button.disabled=true;if(status)status.textContent="Rapport en kaart opbouwen…";try{if(window.ReportMaps)try{await window.ReportMaps.prepare(data);}catch(e){console.warn("Kaartvoorbereiding onvolledig",e);}const bytes=createPdf(data),blob=new Blob([bytes],{type:"application/pdf"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Lozingscheck_ODNHN_"+(data.reportType==="technical"?"technisch":"beknopt")+"_"+new Date().toISOString().slice(0,10)+(data.project?"_"+data.project.replace(/[^\w-]/g,"_").slice(0,60):"")+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);if(status)status.textContent=data.area?.complete?"Rapport gegenereerd.":"Rapport gegenereerd; controleer de onvolledige bronraadpleging.";}catch(err){console.error(err);if(status)status.textContent="Rapport kon niet worden gemaakt. Gebruik de afdrukweergave.";}finally{if(button)button.disabled=false;}};
})();

