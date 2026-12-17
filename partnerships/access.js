// Only the first half of the derived material ever leaves the browser.
export async function requestAccess(input,preview=false){
 const salt=Uint8Array.from(document.querySelector('meta[name=edition]').content.match(/../g),h=>parseInt(h,16));
 const pass=new TextEncoder().encode(input.value.trim());
 input.value='';
 const key=await crypto.subtle.importKey('raw',pass,'PBKDF2',false,['deriveBits']);
 pass.fill(0);
 const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,512));
 try{
   const aes=preview?null:await crypto.subtle.importKey('raw',bits.subarray(32),'AES-GCM',false,['decrypt']);
   const headers={'Content-Type':'application/octet-stream',[preview?'X-Workspace-Demo':'X-Report-Ideas']:'1'};
   if(!preview)headers['X-Report-Updates']='1';
   const response=await fetch('/api/partnerships/open',{method:'POST',credentials:'omit',cache:'no-store',
     redirect:'error',headers,body:bits.slice(0,32)});
   let learning;
   if(response.ok&&!preview){
     learning=fetch('/api/partnerships/open',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
       headers:{'Content-Type':'application/octet-stream','X-Report-Learning':'1'},body:bits.slice(0,32),
       signal:AbortSignal.timeout?.(12000)}).then(r=>r.ok?r.json():null).catch(()=>null);
   }
   return {aes,response,learning};
 }finally{bits.fill(0)}
}
