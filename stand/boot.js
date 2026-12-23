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
  // The normal HTTP cache can evict a large model while the second
  // aircraft loads. Keep only this exhibit's immutable parts in CacheStorage.
  // File downloads, private browsing and full storage still work without it.
  let cache
  if(expected){
    try{cache=await caches.open('skypass-hangar:'+location.pathname)}catch{}
  }
  const active=new Set(cache?parts.map(p=>new URL(p.dataset.url,location.href).href):[])
  const pending=[]
  async function download({url,length}){
    if(cache){
      try{
        const hit=await cache.match(url)
        if(hit){
          const data=new Uint8Array(await hit.arrayBuffer())
          if(data.length===Number(length))return data
        }
      }catch{}
    }
    const response=await fetch(url,{cache:'force-cache'})
    if(!response.ok)throw Error(url+' HTTP '+response.status)
    const data=new Uint8Array(await response.arrayBuffer())
    if(data.length!==Number(length))throw Error('Incomplete '+url)
    if(cache){
      try{await cache.put(url,new Response(data))}catch{}
    }
    return data
  }
  function refill(){
    while(pending.length<3 && pending.length<parts.length){
      const part=parts[pending.length]
      pending.push(download(part.dataset).catch(error=>({error})))
    }
  }
  if(expected)refill()
  while(parts.length){
   const {archive,size}=parts[0].dataset
   const bytes=new Uint8Array(Number(size))
   let offset=0
   const source=new ReadableStream({async pull(controller){
     if(!parts.length||parts[0].dataset.archive!==archive){controller.close();return}
     const part=parts.shift()
     part.remove()
     if(expected){
       const data=await pending.shift()
       if(data.error)throw data.error
       refill()
       count+=data.byteLength
       update(count/expected)
       controller.enqueue(data)
     }else{
       const s=part.textContent
       if(Uint8Array.fromBase64)controller.enqueue(Uint8Array.fromBase64(s))
       else{
         const raw=atob(s),data=new Uint8Array(raw.length)
         for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i)
         controller.enqueue(data)
       }
       update(++count/total)
     }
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
  if(cache){
    try{
      const old=(await cache.keys()).filter(req=>!active.has(req.url))
      await Promise.all(old.map(req=>cache.delete(req)))
    }catch{}
  }
  report('prepare')
  note.textContent='正在准备材质与机构…'
  await new Promise(requestAnimationFrame)
  await init(assets)
  requestAnimationFrame(()=>requestAnimationFrame(()=>report('ready')))
 }catch(e){standError(e)}
}
