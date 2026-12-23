import {figures,sections} from './figures'
const {sin,cos,min,max,round}=Math
// Build a projected plot from exactly the same velocity integral as the preflight check.
function diagram({path,l}){
 const xyz=path.map(([x,y,z,b,p])=>[sin(l.yaw)*x-cos(l.yaw)*z,y,cos(l.yaw)*x+sin(l.yaw)*z,b,p])
 const plot=xyz.map(([x,y,z])=>[x*.87-z*.50,-y*.94+(z*.87+x*.5)*.342])
 const bounds=k=>{const set=plot.map(a=>a[k]);return [min(...set),max(...set)]}
 const [a,b]=bounds(0),[c,d]=bounds(1)
 const scale=min(350/max(b-a,1),154/max(d-c,1))
 const points=plot.map(([x,y])=>[210+(x-(a+b)*.5)*scale,110+(y-(c+d)*.5)*scale])
 const pt=j=>points[j].map(n=>n.toFixed(1)).join(',')
 const route=points.map((_,i)=>pt(i)).join(' ')
 let symbols=''
 for(const j of [16,48,80,112,136]){
   const [x,y]=points[j],dx=points[j+1][0]-points[j-1][0],dy=points[j+1][1]-points[j-1][1]
   const ang=Math.atan2(dy,dx),bank=xyz[j][3],pitch=xyz[j][4]
   const span=(cos(bank)*cos(pitch)*.5+sin(bank)) * 10
   symbols+=`<g transform="translate(${x} ${y}) rotate(${ang*57.296})"><path stroke="#0c2a3d" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke" fill="#eeffff" d="M9 0L-6 ${-span}L-3 0L-6 ${span}Z"/></g>`
 }
 return `<svg viewBox="0 0 420 220" aria-label="预计飞行轨迹"><defs><pattern id="grid" width="21" height="22" patternUnits="userSpaceOnUse"><path d="M0 22V0H21" fill="none" stroke="#a8b5ba" opacity=".14"/></pattern></defs>
 <rect width="420" height="220" fill="url(#grid)"/>
 <polyline fill="none" points="${route}" stroke="#eeeedd" stroke-width="6" opacity=".09"/>
 <polyline fill="none" points="${route}" stroke="#f4e6d4" stroke-width="1.6"/>
 ${symbols}<circle transform="translate(${pt(0)})" r="6" fill="#191b1f" stroke="#fdf2dc" stroke-width="2"/>
 <circle transform="translate(${pt(144)})" r="4" fill="#ff7942"/></svg>`
}
export function selector(inspect,run,close){
 let active=figures[8],sign=1
 const book=document.getElementById('book')
 const $=id=>document.getElementById(id)
 book.innerHTML=`<section id="manual" role="dialog" aria-modal="true" aria-label="机动库">
 <header><strong>机动库</strong><small>${figures.length} 项</small><button id="leave" aria-label="关闭机动库">返回　×</button></header>
 <nav>${sections.map((s,i)=>`<button data-group="${i}">${s}</button>`).join('')}</nav>
 <div class="plan"><div id="choices"></div><div id="chart"></div></div></section>`
 $('leave').onclick=close
 book.onclick=e=>{if(e.target===book)close()}
 function choose(index){active=figures[index];show()}
 for(const btn of book.querySelectorAll('nav button'))btn.onclick=()=>choose(figures.findIndex(v=>v.group==+btn.dataset.group))
 function show(){
  book.hidden=false
  const i=figures.indexOf(active),info=inspect(active.key,sign)
  const {message,l,bottom,top}=info
  for(const b of book.querySelectorAll('nav button'))b.ariaPressed=String(b.dataset.group==active.group)
  const rows=figures.map((f,j)=>f.group!==active.group?'':`<button data-index="${j}" aria-pressed="${j===i}"><small>${String(j+1).padStart(2,'0')}</small>${f.name}${f.hot?`<kbd>${f.hot}</kbd>`:''}</button>`)
  $('choices').innerHTML=rows.join('')
  for(const btn of $('choices').children)btn.onclick=()=>choose(+btn.dataset.index)
  $('chart').innerHTML=`<div class="plot">${diagram(info)}<small>轨迹预览　/　${round(l.speed*3.6)} KM/H</small><span>○ 进入　　 <b>●</b> 改出</span></div>
  <div id="metrics"><strong>${active.name}</strong><span>${+l.duration.toFixed(2)} s　↑ ${max(0,round(top))} m　↓ ${max(0,round(-bottom))} m</span></div>
  <p>${active.info}</p><div id="gate" class="${message?'blocked':''}">${message||'航路净空通过　·　执行时按 R 提前改出'}</div>
  <footer><button id="leftSide" aria-pressed="${sign<0}">左向</button><button id="rightSide" aria-pressed="${sign>0}">右向</button>
  <button id="execute" ${message?'disabled':''}>执行机动　↵</button></footer>`
  $('leftSide').onclick=()=>{sign=-1;show()}
  $('rightSide').onclick=()=>{sign=1;show()}
  $('execute').onclick=()=>run(active.key,sign)
 }
 return k=>{
   if(!k)show()
   if(k==='Enter')$('execute').click()
   if(k==='KeyA'||k==='KeyD')$(k==='KeyA'?'leftSide':'rightSide').click()
   if(k==='KeyW'||k==='KeyS'){
     choose((figures.indexOf(active)+(k==='KeyW'?-1:1)+figures.length)%figures.length)
     book.querySelector('#choices button[aria-pressed=true]').scrollIntoView({block:'nearest'})
   }
 }
}
