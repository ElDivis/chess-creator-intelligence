// Trusted local machine only. Store both inputs outside the checkout.
// provision.mjs <report-key-file> <owner-key-file> [old-owner-file-for-rotation]
import {readFileSync as read, writeFileSync, existsSync, chmodSync} from 'node:fs'
import {resolve,relative} from 'node:path'
import {createHash,randomBytes,pbkdf2Sync,createCipheriv,createDecipheriv,timingSafeEqual} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const digest=b=>createHash('sha256').update(b).digest()
export const accessKey=code=>digest('CCI/personal/proof/1/'+code)
const clientKey=code=>digest('CCI/personal/book/1/'+code)
function box(raw,key,tag){
 const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.from(tag))
 return Buffer.concat([iv,cipher.update(raw),cipher.final(),cipher.getAuthTag()]).toString('base64')
}
export function generate(code,edition,contentKey,previous,old=code){
 let vault=randomBytes(32)
 if(previous){
  const proof=accessKey(old)
  if(digest(proof).toString('hex')!==previous.verifier)throw Error('Incorrect existing personal code')
  const buf=Buffer.from(previous.vault,'base64')
  const cipher=createDecipheriv('aes-256-gcm',proof,buf.subarray(0,12))
  cipher.setAAD(Buffer.from('CCI/personal/vault/1'))
  cipher.setAuthTag(buf.subarray(-16))
  vault=Buffer.concat([cipher.update(buf.subarray(12,-16)),cipher.final()])
 }
 const proof=accessKey(code)
 return {version:1,verifier:digest(proof).toString('hex'),edition,
  vault:box(vault,proof,'CCI/personal/vault/1'),book:box(contentKey,clientKey(code),'CCI/personal/edition/1/'+edition)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [report,output,old]=process.argv.slice(2)
 if(!report||!output||[report,output,old].filter(Boolean).some(path=>!relative(process.cwd(),resolve(path)).startsWith('..')))
  throw Error('Use private paths outside the repository')
 const file='sealed/personal.json', previous=existsSync(file)?JSON.parse(read(file)):null
 if(previous&&!existsSync(output)&&!old)throw Error('Re-use the current key file, or supply the previous key to rotate')
 const meta=JSON.parse(read('sealed/manifest.json'))
 const bits=pbkdf2Sync(read(report,'utf8').trim(),Buffer.from(meta.salt,'hex'),600000,64,'sha256')
 if(!timingSafeEqual(digest(bits.subarray(0,32)),Buffer.from(meta.verifier,'hex')))throw Error('Different report edition')
 const code=existsSync(output)?read(output,'utf8').trim():'CCI2-'+randomBytes(32).toString('base64url')
 if(!/^CCI2-[\w-]{43}$/.test(code))throw Error('Unexpected key format')
 const config=generate(code,meta.sha256,bits.subarray(32),previous,old?read(old,'utf8').trim():code)
 if(!existsSync(output))writeFileSync(output,code+'\n',{flag:'wx',mode:0o600})
 chmodSync(output,0o600)
 writeFileSync(file,JSON.stringify(config)+'\n')
 console.log('Personal verifier and encrypted key envelopes prepared locally')
}
