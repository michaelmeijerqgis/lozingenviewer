/* Location queries: official TNO-GDN OPeNDAP datasets, RD New. No local uploads. */
(function(){
"use strict";
const BASE="https://www.dinodata.nl/opendap/",cache=new Map();
const sane=n=>Number.isFinite(n)&&n>-9990;
function line(t,p){const s=t.split(/\r?\n/).find(x=>x.startsWith(p));if(!s)throw Error("Ontbrekend modelveld: "+p);return s.slice(p.length).split(",").map(x=>x.trim());}
function parseRegis(t,xy){
 const names=line(t,"layer,").map(s=>s.replace(/^"|"$/g,"")),x=line(t,"x_bounds[0],").map(Number),y=line(t,"y_bounds[0],").map(Number);
 if(names.length!==132||x.length!==2||y.length!==2||x[1]-x[0]!==100||y[1]-y[0]!==100||!(xy[0]>=x[0]&&xy[0]<x[1]&&xy[1]>=y[0]&&xy[1]<y[1]))throw Error("REGIS-rasterlocatie of schema wijkt af");
 const fields={};for(const k of ["top","bottom","kh","sdh"]){const a=Array(132).fill(null),re=new RegExp("^"+k+"\\."+k+"\\[(\\d+)\\]\\[0\\],\\s*([^\\r\\n]+)","gm");let m,count=0;while((m=re.exec(t))){const i=Number(m[1]),n=Number(m[2]);if(i>=132||!Number.isFinite(n))throw Error("Ongeldige REGIS-waarde");a[i]=sane(n)?n:null;count++;}if(count!==132)throw Error("Onvolledige REGIS-kolom");fields[k]=a;}
 return {surface:fields.top[0],layers:names.map((name,i)=>({name,top:fields.top[i],bottom:fields.bottom[i],k:fields.kh[i],sd:fields.sdh[i]})).filter((v,i)=>i>0&&v.top!=null&&v.bottom!=null&&v.top>v.bottom)};
}
function parseGeo(t){const z=line(t,"z,").map(Number),lith=line(t,"lithok.lithok[0][0],").map(Number);if(z.length!==313||lith.length!==313||z.some((v,i)=>v!==-50+i*.5)||lith.some(v=>!Number.isInteger(v)))throw Error("GeoTOP-kolom wijkt af");return {z,lith};}
const classes={0:"antropogeen",1:"organisch materiaal",2:"klei",3:"kleiig zand / leem",5:"fijn zand",6:"matig grof zand",7:"grof zand",8:"grind"};
function material(g,top,bottom){if(!g||!Number.isFinite(top)||!Number.isFinite(bottom))return "Niet beschikbaar";const codes=[...new Set(g.lith.filter((c,i)=>c>=0&&g.z[i]-.25<top&&g.z[i]+.25>bottom))];return codes.length?codes.map(c=>classes[c]||"klasse "+c).join(", "):"Geen modeldata op diepte";}
async function query(path,q){const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);try{const r=await fetch(BASE+path+"?"+encodeURIComponent(q),{signal:c.signal});if(!r.ok)throw Error("HTTP "+r.status);return await r.text();}finally{clearTimeout(timer);}}
async function profile(xy){const rd=window.FlowModel.toRD(xy),i=Math.floor(rd[0]/100),j=Math.floor((rd[1]-300000)/100),gx=Math.round((rd[0]-13600)/100),gy=Math.round((rd[1]-338500)/100),key=[i,j,gx,gy].join(":");if(cache.has(key))return cache.get(key);
 const task=(async()=>{const r=await Promise.allSettled([query("REGIS/REGIS.nc.ascii",["layer[0:131]",...["top","bottom","kh","sdh"].map(k=>k+"."+k+"[0:131]["+j+"]["+i+"]"),"x_bounds["+i+"][0:1]","y_bounds["+j+"][0:1]"].join(",")).then(t=>parseRegis(t,rd)),query("GeoTOP/geotop.nc.ascii","z[0:312],lithok.lithok["+gx+"]["+gy+"][0:312]").then(parseGeo)]);return {regis:r[0].status==="fulfilled"?r[0].value:null,geo:r[1].status==="fulfilled"?r[1].value:null,errors:r.map((v,i)=>v.status==="rejected"?["REGIS II","GeoTOP"][i]+": bron niet beschikbaar of ongeldige respons":null).filter(Boolean)};})();cache.set(key,task);if(cache.size>120)cache.delete(cache.keys().next().value);return task;}
window.Subsurface={profile,parseRegis,parseGeo,material,clear:()=>cache.clear()};
})();
