/* Location overview: wide crop around selected polygons only; no live services required. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
global.window={};
eval(fs.readFileSync(path.join(__dirname,"..","report-map.js"),"utf8"));
const M=window.ReportMaps,drawn=[],tiles=[];
global.fetch=async url=>{tiles.push(url);throw Error("Offline test");};
global.document={createElement(tag){assert.equal(tag,"canvas");return {getContext(){return new Proxy({},{
 get(o,k){return o[k]||((...a)=>drawn.push([k,...a]));},
 set(o,k,v){o[k]=v;return true;}
 });},toDataURL(){return "data:image/jpeg;base64,/9j/2Q==";}};}};
(async()=>{
 const geometry={type:"MultiPolygon",coordinates:[
 [[[4.75,52.65],[4.751,52.65],[4.751,52.6505],[4.75,52.6505],[4.75,52.65]]],
 [[[4.751,52.651],[4.752,52.651],[4.752,52.6515],[4.751,52.6515],[4.751,52.651]]]
 ]};
 const area={geometry,searchBuffer:250,points:[{xy:[5.5,53]}]};
 const image=await M.locationMap(area);
 assert.equal(image.width,1440);assert.equal(image.height,440);
 assert.match(image.source,/Groene contour: onderzoeksgebied/);
 assert.match(image.source,/Achtergrondkaart niet beschikbaar/);
 assert.ok(tiles.length>0&&tiles.every(url=>url.includes("brt-achtergrondkaart")));
 assert.deepEqual(drawn[0],["fillRect",0,0,1440,440]);
 const pts=geometry.coordinates.flat(2),e=M.extent(pts,300,150,1440,440);
 for(const p of pts){const [x,y]=e.project(p);assert.ok(x>=150&&x<=1290&&y>=75&&y<=365);}
 assert.equal(drawn.filter(d=>d[0]==="fill"&&d[1]==="evenodd").length,2);
 assert.equal(drawn.filter(d=>d[0]==="arc").length,0,"geen peilbuizen of lozingspunt");
 assert.equal(await M.locationMap(null),null);
 const standard=M.extent(pts);assert.equal(standard.width,1440);assert.equal(standard.height,900);
 console.log("Location map dimensions, polygon boundaries, offline fallback and normal map extent passed");
})().catch(err=>{console.error(err);process.exitCode=1;});
