// Loaded inside one standalone exhibit, before its binary data.
const inside=window!==parent,report=(event,progress)=>{if(inside)parent.postMessage({stand14:event,progress},'*')}
const note=document.getElementById('notice')||document.getElementById('status')
const standCanvas=document.querySelector('canvas')
if(inside)document.body.classList.add('inGame')
report('open')
addEventListener('keydown',e=>{
 if(inside&&e.key==='Escape'&&!document.fullscreenElement){
   e.preventDefault();report('exit')
 }
})
addEventListener('pagehide',e=>{
 if(inside&&!e.persisted)standCanvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
})
function standError(error){
 note.textContent='展台载入失败，请确认支持 WebGL 2 并重新打开。'
 report('fail')
 console.error(error)
}
standCanvas.addEventListener('webglcontextlost',()=>report('fail'))
async function loadStand(init){
 try{
  const assets=[],parts=Array.from(document.querySelectorAll('script[data-archive]'))
  let count=0,total=parts.length
  const expected=parts.reduce((sum,p)=>sum+Number(p.dataset.length||0),0)
  function update(progress){
    report('data',progress)
    note.textContent='正在载入模型　'+Math.round(progress*100)+'%'
  }
  // Decode a block at a time. Avoid a giant ASCII string and duplicate GLB.
  while(parts.length){
   const {archive,size}=parts[0].dataset
   const bytes=new Uint8Array(Number(size))
   let offset=0
   let source
   if(parts[0].dataset.url){
     const part=parts.shift()
     const response=await fetch(part.dataset.url)
     if(!response.ok)throw Error(archive+' HTTP '+response.status)
     source=response.body.pipeThrough(new TransformStream({transform(chunk,controller){
       count+=chunk.byteLength
       update(count/expected)
       controller.enqueue(chunk)
     }}))
   }else source=new ReadableStream({pull(controller){
    if(!parts.length||parts[0].dataset.archive!==archive){controller.close();return}
    const part=parts.shift(),s=part.textContent;part.remove()
    let data
    if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(s)
    else{
      const raw=atob(s)
      data=new Uint8Array(raw.length)
      for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i)
    }
    controller.enqueue(data)
    update(++count/total)
   }})
   const reader=source.pipeThrough(new DecompressionStream('gzip')).getReader()
   while(true){
    const {value,done}=await reader.read()
    if(done)break
    bytes.set(value,offset);offset+=value.length
   }
   if(offset!==bytes.length)throw Error('Incomplete '+archive)
   assets.push(assets.length?bytes:order(bytes,true))
  }
  report('prepare')
  note.textContent='正在准备材质与机构…'
  await new Promise(requestAnimationFrame)
  await init(assets)
  requestAnimationFrame(()=>requestAnimationFrame(()=>report('ready')))
 }catch(e){standError(e)}
}
