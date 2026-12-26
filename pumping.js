/* Indicative radial drawdown scenario; not an actual capture zone. Theis,
 * USGS SIR 2017-5017, WRIR 89-4201 (linearized unconfined approximation). */
(()=>{
"use strict";
const finite=Number.isFinite, positive=x=>finite(x)&&x>0;
// E1(u) = integral from u to infinity of exp(-x)/x.
// Convergent series for u<=1; continued fraction for u>1.
function wellFunction(u){
 if(!positive(u))return null;
 if(u<=1){let term=1,sum=0;for(let k=1;k<=100;k++){term*=-u/k;const add=term/k;sum+=add;if(Math.abs(add)<1e-16)break;}return -.5772156649015329-Math.log(u)-sum;}
 if(u>745)return 0;
 let b=u+1,c=1e300,d=1/b,h=d;for(let i=1;i<=200;i++){const a=-i*i;b+=2;d=1/(a*d+b);c=b+a/c;const delta=c*d;h*=delta;if(Math.abs(delta-1)<1e-14)break;}return h*Math.exp(-u);
}
function contour({q,h,k,b,storage,threshold}){
 if(![q,h,k,b,storage,threshold].every(positive)||storage>=1)return null;
 const T=k*b,t=h/24,Q=q*24,goal=4*Math.PI*T*threshold/Q,scale=4*T*t/storage;
 if(!positive(goal)||!positive(scale))return null;
 // Solve E1(u) = goal by bisection in log(u); report sub-centimetre values as non-resolvable.
 if(goal>wellFunction(Math.exp(-700)))return null;
 let lo=-700,hi=7;
 for(let i=0;i<110;i++){const mid=(lo+hi)/2;if(wellFunction(Math.exp(mid))>goal)lo=mid;else hi=mid;}
 const radius=Math.exp((Math.log(scale)+(lo+hi)/2)/2);
 if(!positive(radius))return null;
 return {radius,T,t,Q,storage,threshold,k,b};
}
function drawdown(s,r){
 if(!s||!positive(r))return null;
 const u=r*r*s.storage/(4*s.T*s.t),w=wellFunction(u);
 return w==null?null:s.Q/(4*Math.PI*s.T)*w;
}
function scenario(o,{point,origin,target,material}={}){
 const fail=reason=>({result:null,reason});
 if(!o.pump)return fail("Bevestig eerst dat debiet en duur gelijk zijn aan de werkelijke, constante onttrekking.");
 if(!point||/lozingspunt/i.test(origin||""))return fail("Werkgebied of onttrekkingslocatie niet bekend.");
 if(!o.mode)return fail("Kies een toepasselijk pakkettype voor het rekenmodel.");
 if(!finite(o.top)||!finite(o.bottom)||o.top<=o.bottom)return fail("Vul de werkelijke boven- en onderkant van het onttrekkingsfilter in m NAP in.");
 if(!positive(o.q)||!positive(o.h)||!positive(o.b))return fail("Positief onttrekkingsdebiet, duur en verzadigde pakketdikte zijn nodig.");
 if(!positive(o.storage)||o.storage>=1)return fail("Vul de lokale bergingscoëfficiënt S (of specifieke opbrengst Sy) als fractie tussen 0 en 1 in.");
 if(!positive(o.lowering)||!positive(o.threshold)||o.threshold>=o.lowering)return fail("Vul de gewenste verlaging en een kleinere positieve contourgrens in.");
 if(o.mode==="unconfined"&&(o.lowering/o.b>.1||o.storage>.6))return fail("Freatische benadering alleen bij kleine verlaging (max. 10% van verzadigde dikte) en een passende Sy.");
 if(!["confined","unconfined"].includes(o.mode))return fail("Pakkettype onbekend.");
 if(!o.modelConfirmed)return fail("Bevestig dat de aannames bij de bemalingssituatie passen.");
 if(o.localK!=null&&!positive(o.localK))return fail("Lokale K moet positief zijn.");
 const local=positive(o.localK),k=local?o.localK:target?.u?.k;
 if(!local&&(!target||material==="discordant"||!positive(k)))return fail("Geen passende REGIS-doorlatendheid voor het filter. Vul een lokaal onderbouwde K in; gebruik geen waarde uit een diepere laag.");
 const result=contour({...o,k});if(!result)return fail("Contour niet numeriek bepaalbaar.");
 return {result:{...result,mode:o.mode,lowering:o.lowering,source:local?"Lokaal ingevoerde K":"REGIS II horizontale model-K",origin,point},reason:null};
}
window.PumpingScreen={wellFunction,contour,drawdown,scenario};
})();
