// Loopback-only collector. Never included in the deployed client.
import {analyze} from './video.js';
import {descriptors} from './learning.js';
const controller=new AbortController();
const v=document.createElement('video');
v.muted=true;v.playsInline=true;v.preload='auto';
document.body.append(v);
const result=await (async()=>{
 const file=await (await fetch('clip')).blob();
 const url=URL.createObjectURL(file);
 try{
  const c=await analyze(file,url,v,controller.signal,()=>{});
  return descriptors('',c).slice(1);
 }finally{controller.abort();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
})().catch(()=>null);
await fetch('done',{method:'POST',body:JSON.stringify(result)});
