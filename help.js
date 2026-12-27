/* Native modal: independent of the map and all workflow state. */
(()=>{
"use strict";
const button=document.getElementById("helpOpen"),dialog=document.getElementById("helpDialog"),close=document.getElementById("helpClose"),content=document.getElementById("helpContent");
if(!button||!dialog||!close||!content)return;
button.addEventListener("click",()=>{
 if(dialog.open)return;
 dialog.showModal();
 content.scrollTop=0;
 close.focus();
});
close.addEventListener("click",()=>dialog.close());
dialog.addEventListener("close",()=>button.focus());
// Native dialog handles Escape and keeps keyboard focus inside the modal.
})();
