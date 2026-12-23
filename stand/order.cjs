// Lossless preprocessing for gzip. Only reorder tightly packed views.
// Both the build and the browser call this function, in opposite directions.
module.exports=function order(bytes,decode){
 const jsonSize=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true)
 const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonSize)))
 const done=new Set(),sizes={5121:1,5123:2,5125:4,5126:4},dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
 let work=new Uint8Array(0)
 for(const a of doc.accessors){
   const v=doc.bufferViews[a.bufferView],s=sizes[a.componentType]*dims[a.type]
   if(!v||done.has(v)||v.byteStride||a.byteOffset||v.byteLength!==s*a.count)continue
   done.add(v)
   const offset=jsonSize+28+(v.byteOffset||0),n=v.byteLength
   if(work.length<n)work=new Uint8Array(n)
   work.set(bytes.subarray(offset,offset+n))
   const diff=a.componentType===5123||a.componentType===5125
   if(decode){
     let i=0
     for(let j=0;j<s;j++){
       let last=0
       for(let k=j;k<n;k+=s){
         const x=work[i++]+last
         bytes[offset+k]=x
         if(diff)last=x&255
       }
     }
   }else{
     let i=offset
     for(let j=0;j<s;j++){
       let last=0
       for(let k=j;k<n;k+=s){
         bytes[i++]=work[k]-last
         if(diff)last=work[k]
       }
     }
   }
 }
 return bytes
}
