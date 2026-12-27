const assert=require("node:assert/strict");global.window={};require("../pumping.js");require("../search-buffer.js");require("../transport.js");
const node={addEventListener(){}};global.document={getElementById:()=>node};global.L={layerGroup:()=>({addTo(){return this;}})};
const T=window.TransportCheck;let material="grof zand";
window.FlowModel={LABELS:{2:"WVP2"}};
window.Subsurface={profile:async()=>({regis:{layers:[{name:"ABz1",top:-31,bottom:-40,k:34.8,sd:5}]},geo:{},errors:[]}),material:()=>material};
const f={point:[5,52],origin:"midden onderzoeksgebied (indicatief)",busy:false,model:[{layer:2,top:-31,bottom:-40,gradient:.616,angle:210}],local:{results:[]}};
T.init({}, {flow:()=>f});
const options={top:-32,bottom:-33,lo:.2,hi:.35,h:840,pump:false};
(async()=>{
 const a=await T.bufferContext(options);assert.ok(Math.abs(a.naturalUpper-39.8*.000616/.2*35)<1e-8);assert.ok(Math.abs(a.naturalCentral-34.8*.000616/.275*35)<1e-8);assert.equal(window.SearchBuffer.plan({hydraulics:a}).applied,100);
 const b=await T.bufferContext({...options,h:24000});assert.ok(b.naturalUpper>100);assert.equal(window.SearchBuffer.plan({hydraulics:b}).applied,Math.ceil(b.naturalUpper));
 const unknown=await T.bufferContext({...options,top:-1,bottom:-2});assert.equal(unknown.naturalUpper,null);assert.equal(window.SearchBuffer.plan({hydraulics:unknown}).applied,100);
 material="klei";const discordant=await T.bufferContext(options);assert.equal(discordant.naturalUpper,null);
 material="grof zand";const pump=await T.bufferContext({...options,pump:true,mode:"unconfined",modelConfirmed:true,b:5,q:3,storage:.2,lowering:.5,threshold:.05,localK:15});assert.ok(pump.contourRadius>150&&pump.contourRadius<151);
 console.log("Matched and unmatched depth, incompatible lithology, duration scaling, Theis context passed");
})().catch(err=>{console.error(err);process.exitCode=1;});
