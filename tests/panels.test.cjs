const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
class Node{
 constructor(id=""){this.id=id;this.hidden=false;this.disabled=false;this.value="";this.textContent="";this.children=[];this.dataset={};this.style={};this.attrs={};this.options=[];this.selectedOptions=[{textContent:"Onbekend"}];const set=new Set();this.classList={toggle:(k,v)=>{if(v===undefined)v=!set.has(k);v?set.add(k):set.delete(k);return v;},contains:k=>set.has(k)};}
 append(...nodes){this.children.push(...nodes);} replaceChildren(...nodes){this.children=nodes;} setAttribute(k,v){this.attrs[k]=String(v);} removeAttribute(k){delete this.attrs[k];} getAttribute(k){return this.attrs[k];} addEventListener(){} click(){this.onclick?.();}
}
const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Node(id));return ids.get(id);};
$("layerPanel").hidden=true;$("checkPanel").hidden=false;$("viewerMain").classList.toggle("layers-closed",true);$("route").value="unknown";$("areaClear").disabled=true;
global.document={getElementById:$,createElement:n=>new Node(n),querySelectorAll:()=>[]};global.window={};global.requestAnimationFrame=f=>f();global.setTimeout=f=>{f();return 1;};
eval(fs.readFileSync(path.join(__dirname,"..","workflow.js"),"utf8"));
let resized=0;window.Workflow.init({map:{invalidateSize(){resized++;}},context:()=>({route:"unknown"}),location:()=>({sources:4,outlet:null,work:null}),clearOutlet(){},reset(){throw Error("Panel toggling should never reset the entry");}});
$("projectRef").value="Test";
$("modeCheck").click();assert.equal($("checkPanel").hidden,true);assert.equal($("layerPanel").hidden,true);assert.ok($("viewerMain").classList.contains("map-only"));assert.equal($("modeCheck").getAttribute("aria-expanded"),"false");
$("layersToggle").click();assert.equal($("layerPanel").hidden,false);assert.equal($("checkPanel").hidden,true);
$("modeCheck").click();assert.equal($("checkPanel").hidden,false);assert.equal($("layerPanel").hidden,false);assert.equal($("projectRef").value,"Test");assert.equal($("modeCheck").getAttribute("aria-expanded"),"true");
$("layersToggle").click();assert.equal($("layerPanel").hidden,true);assert.equal($("checkPanel").hidden,false);
$("nextLocation").click();$("flow").value="7";$("modeCheck").click();$("modeCheck").click();assert.equal($("step2").hidden,false);assert.equal($("flow").value,"7");assert.ok(resized>=4);
console.log("Panel clicks, independent visibility, step/entry preservation and map resize passed (DOM mock)");
