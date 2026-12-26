import{c as i}from"./createLucideIcon-yh8OVbCU.js";/**
 * @license lucide-react v1.73.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d={name:"eraser",size:24,node:[["path",{d:"M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21",key:"g5wo59"}],["path",{d:"m5.082 11.09 8.828 8.828",key:"1wx5vj"}]]};d.node;const S=i(d);/**
 * @license lucide-react v1.73.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const l={name:"paintbrush",size:24,node:[["path",{d:"m14.622 17.897-10.68-2.913",key:"vj2p1u"}],["path",{d:"M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z",key:"18tc5c"}],["path",{d:"M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15",key:"ytzfxy"}]]};l.node;const f=i(l);/**
 * @license lucide-react v1.73.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p={name:"undo-2",size:24,node:[["path",{d:"M9 14 4 9l5-5",key:"102s5s"}],["path",{d:"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11",key:"f3b9sd"}]]};p.node;const g=i(p),y="FrameFusionStudioDB",D=1,a="studio_cutout",s="active_cutout";function m(){return new Promise((o,t)=>{if(!window.indexedDB){t(new Error("IndexedDB not supported"));return}const e=window.indexedDB.open(y,D);e.onupgradeneeded=()=>{const n=e.result;n.objectStoreNames.contains(a)||n.createObjectStore(a)},e.onsuccess=()=>o(e.result),e.onerror=()=>t(e.error)})}async function _(o){const t={cutoutDataUrl:o.cutoutDataUrl,originalDataUrl:o.originalDataUrl,timestamp:Date.now()};try{const e=await m();await new Promise((n,u)=>{const c=e.transaction(a,"readwrite").objectStore(a).put(t,s);c.onsuccess=()=>n(),c.onerror=()=>u(c.error)})}catch{try{sessionStorage.setItem(s,JSON.stringify(t))}catch{}}}async function b(){try{const o=await m(),t=await new Promise((e,n)=>{const r=o.transaction(a,"readonly").objectStore(a).get(s);r.onsuccess=()=>e(r.result||null),r.onerror=()=>n(r.error)});if(t&&Date.now()-t.timestamp<1e3*60*60*2)return t}catch{try{const o=sessionStorage.getItem(s);if(o){const t=JSON.parse(o);if(Date.now()-t.timestamp<1e3*60*60*2)return t}}catch{return null}}return null}export{S as E,f as P,g as U,b as g,_ as s};
