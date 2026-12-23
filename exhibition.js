// An exhibit owns its own WebGL context and controls. Keep only the active
// document mounted and leave the player's flight / menu state untouched.
export function exhibition({enter,leave}){
 const el=id=>document.getElementById(id)
 const panel=el('stand'),space=el('exhibitSpace'),overlay=el('standProgress')
 const launch=el('standFly'),retry=el('standRetry'),full=el('standFull')
 const status=overlay.querySelector('span'),bar=overlay.querySelector('progress')
 const files=['Kestrel','Manta'],tabs=[el('stand0'),el('stand1')]
 let ship,frame,timer
 const stop=()=>{
   clearTimeout(timer)
   frame?.remove();frame=null
 }
 function fail(missing){
   stop();overlay.hidden=false;bar.hidden=true;retry.hidden=false
   status.textContent=missing&&location.protocol==='file:'?'请将 Hangar14 文件夹和游戏放在同一目录，解压后再打开。':'展台载入失败，请检查网络和 WebGL 2 支持后重试。'
 }
 function load(i){
   stop()
   ship=i
   const label=tabs[i].textContent
   tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   launch.title='驾驶'+label+'进入所选任务'
   overlay.hidden=bar.hidden=false;retry.hidden=true
   el('standMark').replaceChildren(tabs[i].querySelector('svg').cloneNode(true))
   overlay.querySelector('strong').textContent=files[i].toUpperCase()
   status.textContent='正在载入'+label+'展台'
   bar.removeAttribute('value')
   const f=frame=document.createElement('iframe')
   f.title=label+'独立展台'
   f.allowFullscreen=true
   f.src=panel.dataset.dir+files[i]+'.html'
   f.onerror=()=>{if(f===frame)fail(true)}
   timer=setTimeout(()=>fail(true),location.protocol==='file:'?9000:45000)
   space.prepend(f)
 }
 function exit(fly){
   if(panel.hidden)return
   stop();panel.hidden=true
   leave(fly?ship:undefined)
 }
 function fullscreenLabel(){
   full.title=document.fullscreenElement?'退出全屏':'全屏展台'
   full.setAttribute('aria-label',full.title)
 }
 for(const [i,b] of tabs.entries()){
   const symbol=el('switch'+i).querySelector('svg').cloneNode(true)
   symbol.setAttribute('aria-hidden','true');b.prepend(symbol)
   b.onclick=()=>{if(ship!==i||!frame)load(i);else frame.focus()}
 }
 el('exhibit').onclick=()=>{
   const i=enter()
   if(i===undefined)return
   panel.hidden=false;fullscreenLabel()
   el('standBack').focus({preventScroll:true});load(i)
 }
 retry.onclick=()=>load(ship)
 el('standBack').onclick=()=>exit(false)
 launch.onclick=()=>exit(true)
 full.append(el('full').querySelector('svg').cloneNode(true))
 full.hidden=!document.fullscreenEnabled
 full.onclick=() =>el('full').click()
 document.addEventListener('fullscreenchange',fullscreenLabel)
 addEventListener('keydown',e=>{
   if(!panel.hidden&&e.key==='Escape'){e.preventDefault();exit(false)}
 })
 addEventListener('message',e=>{
   // file: documents have opaque origins. Reject stale frames after a
   // quick switch, including late ready/error events during decompression.
   if(!frame||e.source!==frame.contentWindow)return
   switch(e.data?.stand14){
    case 'open':
      clearTimeout(timer);timer=setTimeout(()=>fail(false),60000)
      break
    case 'data':
      clearTimeout(timer);timer=setTimeout(()=>fail(false),60000)
      status.textContent='正在载入模型　'+Math.round(e.data.progress*100)+'%'
      bar.value=.82*e.data.progress
      break
    case 'prepare':
      status.textContent='正在准备材质与机构';bar.value=.91
      break
    case 'ready':
      clearTimeout(timer);bar.value=1;overlay.hidden=true
      frame.focus()
      break
    case 'exit':exit(false);break
    case 'fail':fail(false);break
   }
 })
}
