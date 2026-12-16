// Keys used by the browser and the offline owner provisioning command.
const enc=new TextEncoder();
const hash=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
const b64=b=>btoa(String.fromCharCode(...b));
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const header=x=>JSON.parse(new TextDecoder().decode(bytes(x)));
const root='/api/partnerships/';
async function credential(code){
 const [,id]=code.match(/^CCI1-([a-f0-9]{16})-[\w-]{43}$/)||[];
 if(!id)throw Error('Invalid personal key');
 const proof=await hash(enc.encode('cci/1/proof/'+code));
 const key=await crypto.subtle.importKey('raw',await hash(enc.encode('cci/1/wrap/'+code)),'AES-GCM',false,['encrypt','decrypt']);
 return {id,proof,key};
}
const aad=(id,edition)=>enc.encode('cci/1/'+id+'/'+edition);
export async function provision(raw,edition,name,role,scope){
 const id=hex(crypto.getRandomValues(new Uint8Array(8)));
 const secret=b64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('/','_').replaceAll('+','-').replace(/=/g,'');
 const code='CCI1-'+id+'-'+secret;
 const {key,proof}=await credential(code);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id,edition)},key,raw);
 return {code,seat:{id,name,role,scope,edition,verifier:hex(await hash(proof)),wrapped:b64(new Uint8Array([...iv,...new Uint8Array(cipher)]))}};
}
export async function personal(code,salt,fetcher=fetch){
 const {id,proof,key}=await credential(code);
 const response=await fetcher(root+'open',{method:'POST',headers:{'X-Partner':id,'Content-Type':'application/octet-stream'},cache:'no-store',credentials:'omit',redirect:'error',body:proof});
 if(response.status===401)return null;
 if(!response.ok)throw Error('Unavailable');
 const actor=header(response.headers.get('X-Seat'));
 const payload=bytes(actor.wrapped);
 const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.slice(0,12),additionalData:aad(id,salt)},key,payload.slice(12)));
 const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
 const request=async(route,info={})=>{
   const r=await fetcher(root+route,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
     headers:{'X-Partner':id,'X-Partner-Proof':hex(proof),'Content-Type':'application/json'},body:JSON.stringify(info)});
   if(!r.ok)throw Error('HTTP '+r.status);
   return r.json();
 };
 async function issue(name,role,scope){
   if(actor.role!=='owner')throw Error('Owner only');
   const {code,seat}=await provision(raw,salt,name,role,scope);
   await request('members',{create:seat});
   return code;
 }
 async function list(){
   const out=[];let cursor;
   do{
    const page=await request('activity',{cursor});out.push(...page.items);cursor=page.cursor;
   }while(cursor);
   return out;
 }
 return {response,aes,access:{actor,request,issue,list}};
}
