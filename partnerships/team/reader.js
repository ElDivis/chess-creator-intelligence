import {inspectExport} from './sideqik.js'
self.onmessage=async({data:{file,index,today}})=>{
 try{self.postMessage({result:await inspectExport(file,index,today)})}
 catch(error){self.postMessage({error:typeof error.code==='string'?error.code:'xlsx'})}
}
