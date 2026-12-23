import {inletChart} from './estuary'
import * as T from 'three'
import {optics} from './optics'
import {beginSweep,sampleSweep,sweepShot,cockpitDissolve} from './sweep'
const lensPass=optics(),dissolve=cockpitDissolve(),pilotCamera=new T.PerspectiveCamera()
import {controls,neutral} from './pose'
import {systems,engineCycle,aerodynamicStep} from './aero'
import {rainAt} from './weather'
import {resetStructures,blocksSight,hitStructure,contact,carrierZ,carrier,deckY} from './habitat'
import {landscape,terrain,clamp,rand,islands} from './world'
import {bytes,loadPlane,glow} from './jet'
const $=id=>document.getElementById(id),V=(...a)=>new T.Vector3(...a)
const {abs,sin,cos,atan2,asin,exp,PI,min,max,hypot,sqrt,round}=Math
const rad=PI/180,deg=180/PI,turn=(x)=>atan2(sin(x),cos(x)),soft=(a,b,k,t)=>a+(b-a)*(1-exp(-k*t))
const specs=[
 {name:'KESTREL',zh:'红隼',type:'多用途战斗机',ceiling:15000,speed:540,cruise:260,combatLimit:389,formation:164,bank:134,hp:120},
 {name:'MANTA',zh:'蝠鲼',type:'高速截击机',ceiling:18000,speed:675,cruise:320,combatLimit:501,formation:209,bank:106,hp:90}]
const airspaceRadius=60000
const modes=['海峡穿环','空中拦截','自由飞行']
const briefs=['穿过 14 道航门，挑战最快航线。','击落 6 架无人机，避开来袭火力。','自由探索群岛，练习低空飞行。']
const touch=matchMedia('(pointer:coarse)').matches
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,5.5,28000)
const ctx=$('hud').getContext('2d')
let width,height,pixel,renderer,land,planes,craft,frame=0,timeDebt=0,phase='loading',id=0,mode=0,t=0,dt=0,view=0,orbit=0,orbitY=0,drag,keys={},avg=16,stick=[0,0],muted=false
import {stories,valley,chapterList,saveScore,ally} from './operations'
import {arrestor} from './flightdeck'
import {recorder} from './replay'
import {exhibition} from './exhibition'
let episode,friend,route,primary,canyonRings,headDrag,logbook,beforeTape
const canyonStart=V(-4812,105,-2250)
let fullRun=false
let stretch=0,rateLimit=0,quality=1,recoveryTime=0
let pos=V(),dir=V(0,0,-1),pilot
function resize(){
 width=innerWidth;height=innerHeight;pixel=Math.min(devicePixelRatio,2)
 $('hud').width=width*pixel;$('hud').height=height*pixel;ctx.setTransform(pixel,0,0,pixel,0,0)
 renderer.setPixelRatio(min(devicePixelRatio,1.6,sqrt(2450000/(width*height))))
 renderer.setSize(width,height,false)
 camera.aspect=width/height;camera.updateProjectionMatrix()
}
function select(index){
 id=(index+2)%2
 for(let i=0;i<2;i++){
  planes[i].root.visible=i===id
  $('switch'+i).setAttribute('aria-pressed',String(i===id))
 }
 craft=planes[id];craft.scars.value=0;paintName()
 craft.root.visible=true
 orbit=orbitY=0
 const a=specs[id]
 $('serial').textContent=id?'M-11':'K-17'
 $('idLabel').textContent=a.name
 $('name').textContent=a.zh
 $('role').textContent=a.type
 showPerformance()
}
function showPerformance(){
 const a=specs[id]
 $('figures').innerHTML=[['极速',round((mode===1?a.combatLimit:a.speed)*3.6),'km/h'],['滚转速率',a.bank,'°/s'],['结构强度',a.hp,'HP']].map(([k,v,u])=>'<div><span>'+k+'</span><b>'+v+'<small>'+u+'</small></b></div>').join('')
}
function paintName(){
 $('paint').dataset.type=id+'-'+craft.livery.value
 $('paint').querySelector('span').textContent=['原厂涂装','潮汐蓝','夜航橙'][craft.livery.value]
}
function mission(i){
 episode=null;route=mainRoute
 mode=(i+3)%3
 $('mode').children[0].textContent='0'+(mode+1)+' / 03'
 $('mode').children[1].textContent=modes[mode]
 $('description').textContent=['依次穿过 14 道航门','击落 6 架无人机','探索群岛，练习起降'][mode]
 showPerformance()
}
function home(){
 phase='menu';keys={};select(id);mission(mode)
 $('menu').hidden=false;$('topGame').hidden=$('touch').hidden=$('shade').hidden=true
 ctx.clearRect(0,0,width,height)
}
function preview(){
 let port=width<=620&&height>520,ar=camera.aspect
 const narrow=width<906&&!port
 const dist=max(25,(port?28.8:narrow?49:43.8)/ar)*(id?1.42:1.015)
 pos.set(-135,475+4*sin(t*.37),-3230-440*sin(t*.052))
 const yaw=(-120+4*sin(.33*t))*rad+orbit
 craft.root.rotation.set(-rad*(1.4+1.8*cos(t*.41)),PI-yaw,(-10+2*sin(.48*t))*rad+orbitY,'YXZ')
 craft.root.position.copy(pos)
 craft.animate(t,.08*cos(t*.48),.03,0,.37)
 dir.set(sin(yaw),0,-cos(yaw))
 camera.up.set(0,1,0);camera.near=5.5;camera.fov=43
 camera.position.copy(pos).add(V(0,dist*.246,dist))
 camera.lookAt(pos)
 camera.rotateY(port?-(id?.066:.026)*ar:min(.196,(narrow?.088:id?.051:.061)*ar))
 camera.rotateX(port?-.045:-.048)
 camera.rotateZ(-.065+.012*sin(t*.26))
 camera.updateProjectionMatrix()
}
function ui(){
 exhibition({
  enter(){
    if(phase!=='menu')return
    phase='exhibition';clearKeys();$('menu').hidden=true
    return id
  },
  leave(ship){
    clearKeys();frame=performance.now();timeDebt=0
    phase='menu';$('menu').hidden=false
    if(ship!==undefined){select(ship);start(false)}
  }
 })
 $('paint').onclick=()=>{craft.livery.value=(craft.livery.value+1)%3;paintName();try{localStorage.setItem('skypass.paint.'+id,craft.livery.value)}catch{}}
 $('campaign').onclick=openCampaign
 $('closeSheet').onclick=()=>{$('campaignSheet').hidden=true;phase='menu'}
 $('advance').onclick=()=>{const op=stories[episode.i+1];mission(op.mode);episode=op;start(false)}
 for(let j=0;j<2;j++)try{planes[j].livery.value=[0,1,2][Number(localStorage.getItem('skypass.paint.'+j))]||0}catch{}
 for(let i=0;i<2;i++)$('switch'+i).onclick=()=>select(i)
 $('prev').onclick=()=>mission(mode-1)
 $('next').onclick=$('mode').onclick=()=>mission(mode+1)
 $('menu').onpointerdown=e=>{
  if(e.target.closest('button'))return
  drag=[e.clientX,e.clientY,orbit,orbitY]
  $('menu').setPointerCapture(e.pointerId)
 }
 $('menu').onpointermove=e=>{if(drag){orbit=drag[2]+(e.clientX-drag[0])*.009;orbitY=clamp(drag[3]+(e.clientY-drag[1])*.007,-1.46,1.71)}}
 $('menu').onpointerup=$('menu').onpointercancel=()=>drag=null
}
function present(cam,p=null,v=0,forward=dir){
 lensPass(renderer,scene,cam,p,forward,v,quality,land,dt)
 if(cam!==camera||!p?.sweep?.seat||v===1)return
 dissolve(renderer,p.sweep.seat,()=>{
   const root=craft.root
   root.visible=false
   lensPass(renderer,scene,pilotCamera,p,dir,1,quality,land,0)
   deck(renderer,p,id,t,pilotCamera,mode,focus,pos,route)
   root.visible=true
 })
}
function loop(now){
 const ms=max(0,now-frame);frame=now;avg=avg*.94+min(ms,66)*.06
 // Carry late foreground frames into subsequent physics ticks. On pause
 // and resume the clock is reset, so background time never moves the jet.
 const elapsed=ms*.001+timeDebt
 dt=phase==='play'?min(elapsed,1/3):min(ms*.001,.1)
 timeDebt=phase==='play'?elapsed-dt:0
 if(phase==='replay')logbook.render(now)
 if(phase==='menu'||phase==='play'){
  t+=dt
  if(phase==='menu')preview()
  else {dt=fly()??dt;if(phase==='play')logbook.record(t,pilot,missile,id,dt)}
  if(!document.hidden){
   stretch=avg>27?stretch+dt:max(0,stretch-dt*2)
   rateLimit-=dt
   // Reserve the full scene target for the aircraft and cockpit. Scale
   // environmental effects first, and recover after a stable interval.
   recoveryTime=avg<19?recoveryTime+dt:0
   if(stretch>1.15&&rateLimit<0&&quality>.71){
     quality=quality>.9?.84:.70;rateLimit=4;stretch=0;recoveryTime=0
   }else if(recoveryTime>6&&rateLimit<0&&quality<1){
     quality=quality<.8?.84:1;rateLimit=8;recoveryTime=0
   }
   camera.userData.detail=quality
   camera.userData.showcase=phase==='menu'
  }
  land(t,camera,pos,dir,phase==='play'?pilot.trackSpeed??pilot.speed:0,phase==='play'?pilot:null,id,view)
  present(camera,phase==='play'?pilot:null,view)
  if(phase==='play'){
    if(view===1)deck(renderer,pilot,id,t,camera,mode,focus,pos,route)
  }
 }
 requestAnimationFrame(loop)
}
// Standalone builds contain base64. Pages streams the original binary files.
async function gameFiles(files){
 if(typeof files[0]==='string')return files
 const total=files.reduce((sum,f)=>sum+f.length,0)
 let received=0,percentage=-1
 return Promise.all(files.map(async ({url,length})=>{
  const res=await fetch(url)
  if(!res.ok)throw Error(url+' HTTP '+res.status)
  const reader=res.body.getReader(),data=new Uint8Array(length)
  let offset=0
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   data.set(value,offset);offset+=value.length
   received+=value.length
   const next=Math.floor(received*100/total)
   if(next!==percentage){
    percentage=next
    $('loadInfo').textContent=next===100?'正在准备飞行甲板':'正在载入战机与场景　'+next+'%'
   }
  }
  if(offset!==length)throw Error('资源不完整，请刷新重试')
  return data
 }))
}
async function init(){
 renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 resize();addEventListener('resize',resize)
 const [water,a,b,foil,fieldAudio]=await gameFiles(window.GAME_ASSETS)
 renderer.autoClear=false
 land=landscape(scene,renderer,bytes(water))
 const tex=land.sky
 deck=cockpit(tex,scene.environment)
 planes=await Promise.all([loadPlane(0,a,tex),loadPlane(1,b,tex,foil)])
 recordings(bytes(fieldAudio))
 window.GAME_ASSETS=null
 for(let [i,a] of planes.entries()){scene.add(a.root);a.hook=arrestor(scene,a.root,i);a.hook(null)}
 ui();control();resetScene();home()
 if(location.hash==='#qa')window.qa={point:()=>[...pos.toArray(),...dir.toArray()],height:(x,z)=>terrain(x,z), route:route.map(x=>x.toArray()),targets:()=>bots.filter(b=>b.alive).map(b=>b.pos.toArray()),stats:()=>({phase,id,mode,view,ms:round(avg),f:renderer.info.render.triangles,calls:renderer.info.render.calls,...pilot})}
 $('loading').hidden=true
 requestAnimationFrame(now=>{frame=now;loop(now)})
}
init().catch(e=>{$('loading').hidden=false;$('loadInfo').innerText='载入错误　'+e.message;console.error(e.stack)})

import {route as mainRoute,radius,portals,squad,effects} from './objects'
import {audioStart,beep,engine,sound,recordings,missileAudio,bladeRush,bladeImpact} from './sound'
let rings,bots,fx,missile=null,focus=null,brief='',noticeT=0,respawns=0
const clock=v=>{const n=round(v*10);return String(Math.floor(n/600)).padStart(2,'0')+':'+(n%600/10).toFixed(1).padStart(4,'0')}
const key=name=>keys[name]?1:0
function announce(msg,duration=2){brief=msg;noticeT=duration}
function clearKeys(){headDrag=null;armedMouse=false;keys={};stick=[0,0];$('stick').firstElementChild.style.transform='';drag=null}
function resetScene(){
 lockView(false)
 for(const a of planes)a.hook(null)
 primary(-1,0);canyonRings(-1,0);friend.root.visible=false;bots.forEach(b=>b.alive=b.g.visible=false);missile=focus=null;ord.clear()
 fx.clear();clearKeys();engine(false)
}
function restore(){
 rigcam.reset()
 let i=pilot.progress
 const from=(i?route[i-1]:pilot.operation==='canyon'?canyonStart:V(0,mainRoute[0].y,0))
 Object.assign(pilot,{pitchRate:0,rollRate:0,stall:0,slip:0,chainMove:null,home:false,stage:"air",release:null,gear:0,gearTarget:0,climb:0,exit:null,loop:null,alpha:0,drift:0,flashCut:0,look:0,axis:0,lift:0});missile=null;ord.clear();pos.copy(from)
 if(route[i])dir.copy(route[i]).sub(pos).normalize();else{dir.set(0,0,1);pilot.home=true;pilot.leg=1}
 pilot.yaw=atan2(dir.x,-dir.z);pilot.pitch=asin(dir.y)
 pilot.bank=pilot.roll=pilot.turn=pilot.boost=pilot.trim=pilot.spin=pilot.recover=0
 neutral(pilot);pilot.grazeTime=-10;pilot.wetLoad=pilot.wetWash=0;pilot.speed=pilot.trackSpeed=pilot.cruise;pilot.verticalSpeed=0;pilot.t+=4;respawns++
 fx.clear();clearKeys();announce('已回到上一航门    +4 秒',1.6);beep(212,110)
}
function openCampaign(){
 phase='campaign'
 $('campaignSheet').hidden=false
 chapterList(op=>{
  $('campaignSheet').hidden=true
  mission(op.mode);episode=op;start(false)
 })
}
function enterChapter(p,op){
 p.operation=op?.key||''
 if(!op)return
 const key=op.key
 if(key==='launch'){
  Object.assign(p,{stage:'hold',gearTarget:1,gear:1,speed:0,power:1,thrust:.22,sortie:false,slotTime:0})
  pos.set(0,deckY+(id?2.432:2.13),carrierZ+121)
  p.convoy={pos:V(42,148,carrierZ-672),vel:V(0,0,-p.cruise),hp:100}
 }else if(key==='canyon'){
  pos.copy(canyonStart);dir.copy(valley[0]).sub(pos).normalize()
  p.yaw=atan2(dir.x,-dir.z);p.pitch=asin(dir.y)
 }else if(key==='chase')pos.set(560,162,-1190)
 else if(key==='escort'){
  pos.set(0,386,-500)
  p.convoy={pos:V(75,315,-758),vel:V(0,0,-91),hp:240}
 }else if(key==='trap'){
  Object.assign(p,{speed:86,gear:1,gearTarget:1,pitch:-.059,approach:true,aided:true})
  p.trackOffset=id?-48:48
  pos.set(p.trackOffset,121,carrierZ+1770)
 }else pos.set(0,425,key==='ace'?-7080:-1560)
 announce(op.name+'   /   '+op.brief,3.2)
}
function formation(p,h){
 const a=p.convoy
 if(!a)return
 if(p.operation==='escort'){
  if(a.hp<=0){fx.explode(a.pos);finish(false,'白鲸号被击落');return}
  a.vel.x=28*cos(p.t*.21);a.vel.y=5*sin(p.t*.13)
  if(a.pos.z<-10900){finish(false,'护航窗口已过');return}
 }else{
  const gap=a.pos.z-pos.z
  a.vel.z=-clamp(p.cruise+gap*.66,50,245)
  if(p.sortie&&abs(gap)<116&&abs(pos.y-a.pos.y)<62&&abs(pos.x)<65){
    p.slotTime+=h
    if(p.slotTime>=8)completeTask()
  }else p.slotTime=max(0,p.slotTime-h*.65)
 }
 a.pos.addScaledVector(a.vel,h)
 if(a.pos.distanceTo(pos)<18)finish(false,'与友机相撞')
}
function recovery(p){
 const range=pos.z-carrierZ-96
 const glide=deckY+(id?2.432:2.13)+max(0,range)*.061
 const desired=atan2(p.trackOffset-pos.x,168)
 p.gearTarget=1
 return {axis:clamp(turn(desired-p.yaw)*2.2-p.turn*.8,-1,1),pitch:clamp((glide-pos.y)/123-.061,-.25,.23),speed:76}
}
function chaptersHUD(p,w,h){
 const a=p.convoy
 if(a){
  const goal=a.pos.clone()
  if(p.operation==='launch')goal.x-=42
  let v=screen(a.pos),q=screen(goal)
  const tag=p.operation==='launch'?'编队 '+min(8,p.slotTime).toFixed(1)+' / 8 s':'白鲸号　'+max(0,round(a.hp/2.4))+'%'
  if(v.shown){
    label(tag,v.x,clamp(v.y-32,70,h-70),13,cyan)
    if(goal.x!==a.pos.x&&q.shown)circle(q.x,q.y,26,cyan,1.6)
  }else arrow(v,cyan,tag)
 }
 if(p.operation==='trap'&&p.stage==='air'){
   const dst=V(0,deckY+1,carrierZ+96),q=screen(dst)
   const d=pos.z-dst.z,err=pos.y-deckY-2.3-max(0,d)*.061
   if(q.shown){circle(q.x,q.y,14,amber);label('甲板  '+round(max(d,0))+' m',q.x,q.y+29,14,amber)}
   else arrow(q,amber,'甲板')
   if(p.approach){
    const xx=w*.5,yy=h*.271,v=clamp(p.trackOffset*1.55,-101,101)
    line(xx-102,yy,xx+102,yy,'#16384ecc',5)
    line(xx-10,yy,xx+10,yy,cyan,5)
    circle(xx+v,yy,5,abs(v)>10?amber:white,1,true)
   }
   const x=w*.723,y=h*.51
   line(x,y-55,x,y+55,'#ffffff8c',1)
   line(x-8,y,x+8,y,cyan,2)
   circle(x,y-clamp(err*2.2,-54,54),5,abs(err)>9?amber:cyan,1,true)
   label('下滑道',x,y+72,11)
 }
}


function start(full=true){
 fullRun=full===true
 rigcam.reset()
 resetScene();logbook.reset();resetStructures();audioStart();beep(410,625,.18);beep(740,913,.16,.12,.115)
 const cruise=episode||mode===1?specs[id].formation:specs[id].cruise
 const maxSpeed=episode||mode===1?specs[id].combatLimit:specs[id].speed
 pilot={cruise,maxSpeed,t:0,yaw:0,pitch:0,bank:0,roll:0,turn:0,hp:specs[id].hp,speed:cruise,progress:0,boost:0,brake:0,trim:0,spin:0,cd:0,gun:0,lock:0,shake:0,wave:0,damage:0,hit:0,distance:0,fastest:0,skim:0,recover:0,wetSide:0,wetLoad:0,wetWash:0,grazes:0}
 Object.assign(pilot,systems(),{stage:'cold',gear:1,gearTarget:1,canopy:1,power:0,speed:0,axis:0,lift:0,travel:0,thrust:0,exit:null,loop:null,alpha:0,drift:0,flashCut:0,look:0,bladeOn:false,blade:0,slash:0,reload:0,spent:0,deploy:0,request:0,tap:0,flash:0,heatTime:0,dial:0,gLoad:1,climb:0,leg:0,sortie:false,home:false})
 phase='play';noticeT=respawns=0;view=0;armedMouse=false
 pos.set(0,wheelHeight(),2584);dir.set(0,0,-1)
 if(!fullRun){
   pos.set(0,mode===0?76:mode===1?215:38,mode===0?90:mode===1?-690:110)
   Object.assign(pilot,{stage:'air',gear:0,gearTarget:0,canopy:0,power:1,speed:cruise,thrust:.55,sortie:true})
   enterChapter(pilot,episode)
   if(mode===1)deploy()
 }
 neutral(pilot)
 pilot.showRoute=mode===0
 craft.scars.value=0
 route=pilot.operation==='canyon'?valley:mainRoute
 rings=route===valley?canyonRings:primary
 friend.reset(pilot)
 $('touch').classList.toggle('airborne',airborne())
 craft.root.visible=true
 $('touchF').textContent=id?'重炮':'导弹'
 $('touchB').hidden=!id
 $('shade').hidden=$('menu').hidden=true;$('topGame').hidden=false;$('touch').hidden=!touch
 timeDebt=0;frame=performance.now()
}
function deploy(){
 const p=pilot
 p.wave++
 scramble(p,bots,pos)
 p.trackPos=pos.clone();p.lock=0;focus=null;p.pending=0
 if(p.wave>1)announce('第 '+p.wave+' 波进入空域',1.4)
}
import {scramble,flyOpponent} from './tactics'
function kill(b,slash=false){
 if(!b.alive)return
 if(!slash)fx.explode(b.pos)
 b.alive=b.g.visible=false;pilot.progress++
 if(!slash){beep(140,32,.68,.42,0,'triangle');beep(83,38,.53,.21,.04,'sawtooth')}
 announce('击落'+b.title+'   '+pilot.progress+' / '+pilot.enemyTotal,1.35)
 if(b===focus){focus=null;pilot.lock=0}
 if(!bots.some(o=>o.alive))pilot.pending=1.4
}
function strikeTarget(b,damage,point){
 if(!b?.alive)return
 pilot.hit=.155
 b.hp=max(0,b.hp-damage);b.reaction=1.72;b.damageFlash=1
 const side=point.clone().sub(b.pos).applyQuaternion(b.g.quaternion.clone().invert()).x
 if(abs(side)>.05)b.damageSide=Math.sign(side)
 if(!b.hp){kill(b);return}
 fx.strike(point,b.vel)
}
function damagePlayer(p,b,power){
 p.hp=max(0,p.hp-power);p.shake=.24;p.damage=.58
 p.hitBearing=atan2(b.pos.x-pos.x,pos.z-b.pos.z)
 p.injuredSide=sin(p.hitBearing-p.yaw)>0?-1:1
 fx.strike(V(5.6*p.injuredSide,0,-2.8).applyEuler(bodyAngles(p)).add(pos),dir.clone().multiplyScalar(p.speed))
 beep(196,62,.3,.27,0,'triangle')
}
function visibleTarget(from,to,clearance=1.5){
 if(blocksSight(from,to,clearance))return false
 const r=from.distanceTo(to),n=Math.ceil(r/18)
 for(let j=1;j<n;j++){
   const u=j/n,x=from.x+(to.x-from.x)*u,z=from.z+(to.z-from.z)*u
   if(from.y+(to.y-from.y)*u<terrain(x,z)+clearance)return false
 }
 return true
}
function locked(p){return mode===1&&p.lock>=1&&focus?.alive&&!p.home}
function flashTo(p,b){
 if(p.dash)return
 if(!visibleTarget(pos,b.pos,17)){announce('闪斩路径受阻，先拉升',1.2);return}
 const delta=b.pos.clone().sub(pos),r=delta.length()
 const combo=p.combo&&p.t-p.lastCut<3
 const steering=key('KeyA')+key('KeyQ')-key('KeyD')-key('KeyE')-(abs(stick[0])>.32?stick[0]:0)
 const sign=Math.sign(steering)||(combo?-p.cutSign:delta.x*cos(p.yaw)+delta.z*sin(p.yaw)>0?-1:1)
 const cost=combo&&sign===-p.cutSign?.19:.30
 if(p.overheat){announce('引擎过热，降温后再闪斩',1.3);return}
 if(p.energy<cost){announce('闪斩需 '+round(cost*100)+'% 能量　松开加速回充',1.35);return}
 if(p.loop||p.exit){
   p.pitch=asin(clamp(dir.y,-1,1));p.yaw=atan2(dir.x,-dir.z)
   p.bank=turn(p.bank+p.spin);p.alpha=p.drift=p.spin=0;p.loop=p.exit=null
 }
 p.energy=clamp(p.energy-cost)
 p.climb=p.recover=p.request=p.bigTime=p.tap=p.flash=0
 const seconds=.43+min(.385,r*.00022)
 const d=p.dash={slot:b.i,sign,age:0,u:0,duration:seconds,from:pos.clone(),heading:dir.clone(),
   speed:p.speed,bank:p.bank,exit:0}
 // Reserve a single continuous shot, including the catch-up after flight
 // controls return to the pilot. Store the prior view only once per chain.
 const previous=p.sweep,origin=previous?.origin??view
 p.sweep=beginSweep(origin,d,p.t,pos)
 if(previous){
   // A chained strike continues from the current shot, even if the
   // previous return to the pilot's seat was only half complete.
   p.sweep.lead={seat:previous.seat,offset:camera.position.clone().sub(pos),
      up:camera.up.clone(),ray:camera.getWorldDirection(V()),fov:camera.fov}
   p.sweep.seat=previous.seat
 }
 if(view===1){view=0;headDrag=null;rigcam.reset()}
 noticeT=0
 lockView(true)
 p.slash=seconds+.31;p.reload=0
 bladeRush(sign,seconds)
}
function lockView(locked){
 const button=$('perspective')
 button.disabled=locked
 button.title=locked?'闪斩跟拍中，结束后恢复原视角':'切换视角 C'
}
function endDash(p,why){
 if(p.sweep&&!p.sweep.hit)p.sweep.abort=p.t
 p.dash=null;p.slash=0;p.turn=p.axis=0
 p.recover=.38
 if(p.done&&!p.home)returnFlight()
 if(why)announce(why,1.2)
}
function leaveArc(p,d){
 d.exit=.296;d.u=1
 d.departure=p.bank;d.rate=p.pitch;d.speed=p.speed
}
function advanceDash(p,h){
 const d=p.dash,b=bots[d.slot],last=p.bank
 if(d.exit){
   d.exit-=h
   const v=clamp(1-d.exit/.296)
   p.pitch=d.rate+(.168-d.rate)*blend(v)
   p.yaw=turn(p.yaw-d.sign*1.82*(1-blend(v))*h)
   p.bank=d.departure*(1-blend(v))
   p.roll=soft(p.roll,clamp((p.bank-last)/(2.5*h),-1,1),21,h)
   p.rollRate=p.pitchRate=0
   p.lift=.46*sin(PI*v)
   dir.set(sin(p.yaw)*cos(p.pitch),sin(p.pitch),-cos(p.yaw)*cos(p.pitch))
   p.speed=d.speed+(p.maxSpeed-d.speed)*blend(v)
   pos.addScaledVector(dir,p.speed*h)
   if(d.exit<=0)endDash(p)
   return
 }
 if(!b.alive){endDash(p,'目标已脱离');return}
 d.age+=h
 const u=d.u=min(1,d.age/d.duration)
 // Re-evaluate the leading point as the drone turns. A cubic Hermite
 // distance law carries nonzero velocity through the wing contact.
 const dst=b.pos.clone().addScaledVector(b.vel,d.duration*(1-u)+h)
 const chord=dst.clone().sub(d.from),r=max(1,chord.length()),forward=chord.multiplyScalar(1/r)
 const side=V(-forward.z,0,forward.x).normalize()
 const span=min(.156*r,228),rise=min(r*.051,56)
 const entry=clamp(d.speed*d.duration/r,.055,.8)
 const out=clamp((455-b.vel.dot(forward))*d.duration/r,.095,.93)
 const s=blend(u)+u*(1-u)*(entry*(1-u)-out*u)
 const rate=(6*u*(1-u)+entry*(1-u)*(1-3*u)-out*u*(2-3*u))/d.duration
 // Use the derivative of the same bowed path for attitude. The entry
 // tangent follows the pilot, then banks across the target and exits wide.
 const bow=4*span*d.sign,lead=min(.32*r,d.speed*d.duration)
 const depart=d.heading.clone().sub(forward)
 const tangent=forward.clone().multiplyScalar(r)
 tangent.addScaledVector(side,bow*(1-2*s)).addScaledVector(depart,lead*(1-s)*(1-3*s))
 tangent.y+=6.75*rise*(1-s)*(1-3*s)
 tangent.multiplyScalar(rate).addScaledVector(b.vel,blend((u-.76)/.24))
 const hand=blend(u/.32)
 dir.copy(d.heading).lerp(tangent.normalize(),hand).normalize()
 p.yaw=atan2(dir.x,-dir.z);p.pitch=asin(clamp(dir.y,-1,1))
 p.bank=d.bank*(1-hand)+d.sign*(.38*sin(PI*clamp(u/.48))-.93*blend((u-.21)/.45)+.37*blend((u-.73)/.27))
 p.roll=soft(p.roll,clamp((p.bank-last)/(2.5*h),-1,1),18,h)
 p.axis=p.roll;p.lift=.72*sin(PI*u);p.trim=0;p.turn=0
 p.thrust=1;p.boost=soft(p.boost,1,12,h);p.speed=soft(p.speed,p.maxSpeed,12,h)
 p.gLoad=1+6*sin(PI*u)
 const edge=blades[d.sign<0?0:1].at(-10).clone().applyEuler(bodyAngles(p))
 const next=d.from.clone().lerp(dst,s)
 next.addScaledVector(depart,lead*s*(1-s)**2).addScaledVector(side,bow*s*(1-s))
 next.y+=6.75*rise*s*(1-s)**2
 next.addScaledVector(V(0,0,-1.7).applyQuaternion(b.g.quaternion).sub(edge),blend(u))
 if(next.y<terrain(next.x,next.z)+14||!visibleTarget(pos,next,14)){
   endDash(p,'障碍物接近，闪斩中止');return
 }
 pos.copy(next)
 if(u===1)leaveArc(p,d)
}

function hostileFire(b,p,h,velocity){
 b.wait-=h
 // Only one new firing solution per interval. A staggered pair can cover
 // one another, but the player always gets a full warning before impact.
 if(!b.mark&&b.wait<=1.13){
   const protect=p.operation==='escort'&&p.convoy&&(b.i===0||!bots[0].alive)&&b.reaction<=0
   const target=protect?p.convoy.pos:pos
   if(p.nextShot>p.t||b.pos.distanceTo(target)>1560||!visibleTarget(b.pos,target)){
      b.wait=1.29;return
   }
   b.coverFire=!!protect
   const lead=b.role==='ace'?.94:1.12
   b.wait=lead
   b.mark=target.clone().addScaledVector(protect?p.convoy.vel:velocity,lead)
   if(b.role==='rookie')b.mark.x+=6*sin(b.seed+b.age)
   p.nextShot=p.t+(p.operation==='swarm'?1.58:1.26)
   beep(protect?403:618,protect?543:731,.11,.052)
   if(protect)announce('护航目标被瞄准',.83)
 }
 if(!b.mark)return
 const warning=clamp(1-b.wait/1.13)
 b.muzzle.visible=true;b.muzzle.material.opacity=.4+1.34*warning
 b.muzzle.scale.setScalar(8+warning*17)
 if(b.wait>0)return
 const from=b.muzzle.position.clone().applyQuaternion(b.g.quaternion).add(b.pos)
 const target=b.coverFire?p.convoy?.pos:pos
 // The beam can only hit the point predicted at the start of the warning.
 // Recheck line of sight at impact and measure the real miss distance.
 if(visibleTarget(from,b.mark)){
   const error=target?.distanceTo(b.mark)??Infinity
   const hit=error<(b.coverFire?23:b.role==='ace'?17:14)
   fx.beam(from,b.mark,2,.78,.16)
   if(hit&&b.coverFire){
     p.convoy.hp=max(0,p.convoy.hp-13);fx.strike(b.mark,p.convoy.vel)
     announce('护航目标受击   −13 HP',1.02)
   }else if(hit){
     damagePlayer(p,b,p.operation==='swarm'?round(.72*b.profile.power):b.profile.power)
   }else{
     if(!b.coverFire){p.evades=(p.evades||0)+1;p.dodgeTime=p.t}
     beep(140,332,.19,.06)
   }
 }
 b.mark=null;b.coverFire=false;b.muzzle.visible=false
 b.wait=b.profile.period+.49*b.i
}
function combat(h){
 const p=pilot
 if(p.pending>0){
  if((p.pending-=h)<=0){if(p.progress>=p.enemyTotal){completeTask();return}deploy()}
 }
 if(p.combo&&p.t-p.lastCut>=3)p.combo=0
 // Estimate actual world velocity, including adverse yaw, manoeuvres and
 // lateral drift. Avoid finite differencing across a reset or a dash.
 const velocity=pos.clone().sub(p.trackPos).multiplyScalar(1/h)
 if(!Number.isFinite(velocity.lengthSq())||velocity.lengthSq()>480**2||velocity.lengthSq()<1)
   velocity.copy(dir).multiplyScalar(p.speed)
 p.trackPos.copy(pos)
 let best=-Infinity,target=null
 const sight=boresight(p)
 for(const b of bots){
  if(!b.alive)continue
  flyOpponent(b,p,h,bots,pos,dir,focus===b&&p.lock>.38,fx)
  const range=pos.distanceTo(b.pos)
  const cut=id&&p.blade>.93&&p.speed>229&&(p.dash||!p.overheat&&p.energy>.01)&&range<34&&bladeCut(b,p)
  if(cut){
   if(p.dash?.slot===b.i){
     leaveArc(p,p.dash)
     p.sweep.hit={t:p.t,x:b.pos.clone(),v:b.vel.clone()}
   }
   p.combo=p.combo&&p.t-p.lastCut<3&&cut===-p.cutSign?p.combo+1:1
   p.bestCombo=max(p.combo,p.bestCombo||0)
   p.lastCut=p.t;p.cutSign=cut;p.cutSide=cut>0?'左':'右'
   kill(b,true);p.cuts=(p.cuts||0)+1;p.hit=.33;p.flashCut=.61
   fx.split(b,p.t,cut);noticeT=0
   p.cutHold=.135
   fx.blade.mark(p.t,p.cutPoint,p.cutOrientation,cut)
   bladeImpact(cut,p.combo)
   continue
  }else if(range<9&&p.dash?.slot!==b.i){
    damagePlayer(p,b,24);kill(b);continue
  }
  hostileFire(b,p,h,velocity)
  const aim=b.pos.clone().sub(pos).normalize().dot(sight)
  const following=focus===b&&p.lock===1&&range<1910&&aim>.826
  const clear=aim>.77&&range<1910&&visibleTarget(pos,b.pos)
  const score=aim-.000087*range+(following?.34:focus===b?.048:0)+(clear?.22:0)
  if(score>best){best=score;target=b}
 }
 if(p.dash&&!p.dash.exit&&bots[p.dash.slot].alive){
  focus=bots[p.dash.slot];p.lock=1;return
 }
 if(focus!==target)p.lock=0
 focus=target?.alive?target:null
 const prev=p.lock
 if(focus){
  const diff=focus.pos.clone().sub(pos),r=diff.length(),aim=diff.normalize().dot(sight)
  const chain=id&&p.combo>0
  const acquired=r<(prev>=1?1910:1850)&&aim>(prev>=1?.826:chain?.835:.936)&&visibleTarget(pos,focus.pos)
  p.lock=clamp(p.lock+(acquired?(chain?3.16:1.82):-2.35)*h)
  if(prev<1&&p.lock===1)beep(822,1012,.12,.09)
 }else p.lock=0
}
import {weaponFX} from './ordnance'
import {strip,runway} from './base'
import {cockpit,seatView} from './cockpit'
let ord,deck,advanced=false,armedMouse=false
const ease=q=>clamp(q)**2*(3-2*clamp(q))
const approach=(a,b,d)=>a+clamp(b-a,-d,d)
const wheelHeight=()=>runway+(id?2.432:2.13)
const airborne=()=>pilot?.stage==='air'
const ready=()=>airborne()&&!pilot.gearTarget&&pilot.gear<.02&&!pilot.home&&!pilot.done
const msgStage={
 cold:'I   接通电源，启动引擎',start:'座舱锁定中   /   飞控自检',taxi:'滑行至起飞线    ·    A D 修正方向    X 刹车',hold:'Shift   松刹车，推进至起飞推力',roll:'沿中线加速至 240 km/h',land:'X   刹车至停稳',park:'I   关闭引擎并打开舱盖',shutdown:'引擎关闭中'
}
function prompt(){
 const p=pilot
 if(p.operation==='launch'){
   if(!airborne())return p.stage==='hold'?'按住 Shift   /   弹射离舰':'保持推力   /   W 提前抬头'
   if(p.gearTarget)return 'G  收轮，向白鲸号左翼靠拢'
   return '编队保持   '+min(8,p.slotTime).toFixed(1)+' / 8 秒    高度 148 m'
 }
 if(p.operation==='trap')return !airborne()?'阻拦索接合  /  减速中':p.approach?(abs(p.trackOffset)>6?(p.trackOffset>0?'按 A 左移':'按 D 右移')+'   /   偏移 '+round(abs(p.trackOffset))+' m':abs(pos.x)>11?'捕获中线　/　松开转向':'中线已对准　/　H 手动接管'):'手动着舰   /   H 恢复辅助'
 if(p.stage==='roll'&&p.speed>66.6)return 'W   轻拉抬头，离地后收起落架'
 if(!airborne())return p.stage==='land'&&p.home?'接地   /   自动减速中':msgStage[p.stage]
 if(p.home)return ['返航   /   进入等待航线','返航   /   对正跑道 18','自动进近   /   减速下滑','拉平接地','返航   /   转入海峡下降'][p.leg]+'     H  接管'
 if(p.stall>.48)return '失速　松开拉杆　Shift 加速'
 if(!id&&p.brake>.6&&p.speed<100&&airborne())return '空速偏低　松开 X 恢复推力'
 if(p.overheat)return '推力受限　引擎降温中'
 if(p.gearTarget&&p.climb>0)return 'G   收起起落架   /   飞控辅助爬升'
 if(p.gearTarget)return '着陆   /   X 减速至 390 km/h 以下，沿跑道浅角接地'
 if(p.done)return '任务完成    H  自动返航    /    手动着陆'
 if(specs[id].ceiling-pos.y<220&&p.lift>.18)return '接近升限   '+specs[id].ceiling+' m    /    自动改平'
 if(!p.sortie)return '起落架收放中    /    武器保险锁定'
 return ''
}
function powerSwitch(){
 const p=pilot
 if(p.stage==='cold'||p.stage==='park'){
  const stop=p.stage==='park'
  p.stage=stop?'shutdown':'start';p.timer=0;beep(stop?705:178,stop?180:634,.52)
 }
}
function returnFlight(){
 const p=pilot
 if(p.operation==='trap'&&airborne()){p.approach=!p.approach;p.trackOffset=pos.x;p.aided=p.approach||pos.z-carrierZ<620;p.climb=0;return}
 if(p.operation){announce('战役中按 Esc 可退出或重试');return}
 if(!airborne()||p.loop||p.exit||p.dash)return
 p.home=!p.home;p.climb=0;p.leg=pos.y>930||hypot(pos.x,pos.z+4050)>7800?4:pos.z<-2100?1:0;p.recover=0
 if(p.home){p.gearTarget=0;p.slash=0;p.bladeOn=false;stick=[0,0];p.lock=0;focus=null;for(let b of bots)b.g.visible=false}
 else if(!p.done)for(let b of bots)b.g.visible=b.alive
 if(!p.home)announce('已交回飞行控制',1.5)
}
import {figures,byKey,sample,blend} from './figures'
import {selector} from './selector'
import {tracking,airflow} from './tracking'
let picker,rigcam
const bodyAngles=p=>new T.Euler(-p.pitch-(p.alpha||0),PI-p.yaw-(p.drift||0),p.bank+p.spin,'YXZ')
function plan(which,sign){
 const p=pilot,f=byKey[which]
 return {which,sign,u:0,duration:f.duration,yaw:p.yaw,bank:p.bank,pitch:p.pitch,speed:p.speed,
  cap:p.maxSpeed,rate:0,steer:0,pull:0,adjust:0,throttle:0,inc:p.alpha,slip:p.drift,
  cost:(id?.6:1)*[.042,.104,.078,.12,.135][f.group],released:[false,false,false,false]}
}
function evaluate(l,u){
 const m=sample(l.which,u,l.sign)
 const lead=1-blend(u*min(9,l.duration*1.6))
 m.pitch+=l.pitch*lead;m.bank+=l.bank*lead;m.yaw+=l.yaw
 // Preserve entry energy in rolling moves. Vertical manoeuvres bleed
 // excess speed over the arc instead of hitting a fixed 240 m/s ceiling.
 const cost=byKey[l.which].group===0?.16:.44
 const trim=l.speed-cost*max(l.speed-240,0)*blend(u*2)
 m.pitch+=l.pull*.28;m.yaw+=l.adjust;m.bank+=l.steer*.43
 m.alpha+=l.inc*lead;m.drift+=l.slip*lead
 m.speed=min(l.cap,max(0,trim*m.k*(1-l.cost*blend(u))*(1+.18*l.throttle)))
 m.vy=sin(m.pitch)*m.speed+trim*m.extra
 m.vx=sin(m.yaw)*cos(m.pitch)*m.speed
 m.vz=-cos(m.yaw)*cos(m.pitch)*m.speed
 return m
}
function inspectMove(which,sign){
 const p=pilot,l=plan(which,sign)
 const previous=pos.clone(),check=pos.clone()
 const N=144,h=l.duration/N,path=[[0,0,0,0,0]]
 let x=0,y=0,z=0,bottom=Infinity,top=0,need=0
 for(let j=0;j<N;j++){
  const a=evaluate(l,(j+.5)/N)
  x+=h*a.vx;y+=h*a.vy;z+=h*a.vz
  bottom=min(bottom,y);top=max(top,y)
  if(!l.obstacle&&pos.y+y<280){
    check.set(pos.x+x,pos.y+y,pos.z+z)
    previous.set(pos.x+x-a.vx*h,pos.y+y-a.vy*h,pos.z+z-a.vz*h)
    if(blocksSight(previous,check,4))l.obstacle=true
  }
  need=max(need,terrain(pos.x+x,pos.z+z)-y+21)
  if(hypot(pos.x+x,pos.z+z)>airspaceRadius-25)l.outside=true
  path.push([x,y,z,a.bank+a.spin,a.pitch+a.alpha])
 }
 let message=''
 if(!airborne())message='离地并收妥起落架后可执行'
 else if(p.home)message='按 H 接管后可执行'
 else if(p.gear>.001||p.gearTarget)message='请先收妥起落架'
 else if(p.stall>.45)message='失速，松开拉杆并加速'
 else if(p.loop||p.exit||p.dash)message='当前机动尚未结束'
 else if(p.speed<103&&byKey[which].group!==0)message='加速至 371 km/h 以上'
 else if(l.obstacle)message='航迹经过建筑或舰船，先调整航向'
 else if(l.outside)message='预计飞出空域，先调整航向'
 else if(pos.y<need)message='当前航路净空不足，爬升至 '+Math.ceil(need+15)+' 米或改变航向'
 else if(top+pos.y>specs[id].ceiling-3)message='请先下降到 '+max(0,Math.floor(specs[id].ceiling-10-top))+' 米以下'
 return {message,path,bottom,top,l}
}
function perform(which,sign=1){
 if(pilot.loop){
   pilot.chainMove={which,sign}
   announce('衔接  '+byKey[which].name,1.2);return true
 }
 const {message,l}=inspectMove(which,sign)
 if(message){announce(message,2);return false}
 const p=pilot
 p.loop=l;p.climb=p.recover=p.slash=0
 p.turn=0;p.rollRate=p.pitchRate=0
 beep(243,551,.23,.06);return true
}
function stunt(){
 const sign=key('KeyA')||key('KeyQ')||stick[0]<-.18||pLeft()?-1:1
 const combo=key('KeyQ')||key('KeyE')?'immel':
  key('KeyW')||stick[1]>.38?'loop':key('KeyS')||stick[1]<-.38?'split':
  key('KeyA')||key('KeyD')||abs(stick[0])>.26?'barrel':key('KeyX')?'cobra':
  key('ShiftLeft')||key('ShiftRight')?'kulbit':'roll'
 perform(combo,sign)
}
function pLeft(){return !key('KeyD')&&!key('KeyE')&&pilot.bank<-.2}
function cancelFigure(p){
 const q=new T.Quaternion().setFromEuler(bodyAngles(p))
 p.yaw=turn(atan2(dir.x,-dir.z));p.pitch=asin(clamp(dir.y,-1,1))
 p.bank=p.spin=p.turn=p.alpha=p.drift=p.lift=p.axis=0
 p.chainMove=null;p.loop=null;p.rollRate=p.pitchRate=0;p.exit={q:q.toArray(),u:0}
}
function advanceFigure(p,h){
 const l=p.loop,prev=p.pitch,oldRoll=p.bank+p.spin,oldYaw=p.yaw
 l.u=min(1,l.u+h/l.duration*(1+.07*l.throttle))
 if(l.piloted&&l.u<.98){
  const predicted=evaluate(l,min(1,l.u+.16/l.duration))
  if(pos.y+predicted.vy*.16<terrain(pos.x+predicted.vx*.16,pos.z+predicted.vz*.16)+17){
    cancelFigure(p);p.recover=1.7;p.pitch=max(p.pitch,.16)
    announce('净空不足   自动拉起',1.6)
    return {vx:0,vy:8,vz:0}
  }
 }
 const a=evaluate(l,l.u)
 // Input can change the arc after the initial clearance prediction.
 if(a.vy>0&&pos.y+a.vy*h>specs[id].ceiling-1){
   cancelFigure(p);p.pitch=p.pitchRate=0;p.recover=1
   dir.set(sin(p.yaw),0,-cos(p.yaw))
   announce('接近升限   自动改平',1.5)
   return {vx:dir.x*p.speed,vy:0,vz:dir.z*p.speed}
 }
 Object.assign(p,{speed:a.speed,bank:a.bank,spin:a.spin,pitch:a.pitch,yaw:a.yaw,alpha:a.alpha,drift:a.drift})
 dir.set(a.vx,a.vy,a.vz).normalize()
 const sign=cos(p.spin)<0?-1:1
 p.turn=turn(p.yaw-oldYaw)/h
 p.roll=soft(p.roll,clamp((p.bank+p.spin-oldRoll)/(2*h),-1,1),12,h)
 p.axis=p.roll
 p.lift=soft(p.lift,clamp(sign*(p.pitch-prev)/h+a.alpha*.68,-1,1),9,h)
 p.trim=clamp(a.drift*.8+p.turn*.43,-1,1)
 p.gLoad=soft(p.gLoad,clamp(sign*(cos(p.pitch)+(p.pitch-prev)*p.speed/(9.81*h))+abs(p.turn)*p.speed*.022,-5,12),6,h)
 p.thrust=soft(p.thrust,clamp(a.k*.63+sin(p.pitch)*.28,.08,1),6,h)
 if(l.u>=1){
  // Convert inverted half loops back into the equivalent upright chart.
  p.yaw=turn(atan2(dir.x,-dir.z));p.pitch=l.piloted?asin(clamp(dir.y,-1,1)):0
  p.bank=l.steer*.43;p.spin=p.turn=p.alpha=p.drift=p.lift=p.roll=p.axis=p.trim=0
  p.loop=null;p.recover=0;p.figures++
  p.slip=p.pitchRate=p.rollRate=0
  if(p.chainMove){const n=p.chainMove;p.chainMove=null;perform(n.which,n.sign)}
  if(p.done&&!p.home)returnFlight()
 }
 return a
}

function boresight(p){
 if(!p.exit)return V(0,0,1).applyEuler(bodyAngles(p))
 const q=new T.Quaternion().setFromEuler(bodyAngles(p))
 return V(0,0,1).applyQuaternion(q.slerp(new T.Quaternion().fromArray(p.exit.q),1-blend(p.exit.u)))
}
function openBook(){
 if(phase!=='play')return
 phase='book';engine(false);clearKeys()
 $('topGame').hidden=$('touch').hidden=true
 picker()
}
function closeBook(){
 $('book').hidden=true;resume()
}
function action(k){
 const p=pilot
 if(k==='KeyT'){openBook();return}
 if(/^Digit/.test(k)){
   const item=figures.find(f=>f.hot===k.slice(5))
   if(item)perform(item.key,key('KeyA')||key('KeyQ')||stick[0]<-.18||pLeft()?-1:1)
   return
 }
 if(k==='KeyI')powerSwitch()
 if(k==='KeyV'){toggleStick();return}
 if(k==='KeyZ')stunt()
 if(k==='KeyH')returnFlight()
 if(k==='KeyG'&&airborne()&&!p.home&&!p.loop&&!p.exit&&!p.dash){
  if(!p.gearTarget&&(p.release||p.deploy>.001)){announce('请先等待武器舱收妥');return}
  if(p.gearTarget||p.speed<180){p.gearTarget=1-p.gearTarget;beep(275,158,.45,.098,0,'triangle')}
  else announce('请先按 X 减速至 648 km/h 以下')
 }
 if(k==='KeyB'&&id&&ready()){
   if(p.dash)return
   if(locked(p)){flashTo(p,focus);return}
   p.bladeOn=!p.bladeOn
   announce(p.bladeOn?'前缘光刃充能   /   按 Shift 突进':'光刃解除')
 }
 if(k==='KeyF'&&ready())p.request=.55
 if(k==='Space'&&ready())p.tap=.64
 if(k==='KeyR'&&airborne()){
   if(p.dash)endDash(p)
   if(p.loop)cancelFigure(p)
   if(p.home)returnFlight()
   p.recover=1.95;p.climb=0;stick=[0,0];armedMouse=false
   announce('辅助回正',1.1)
 }
}
function toggleStick(){
 advanced=!advanced;stick=[0,0];armedMouse=false
 $('pro').querySelector('b').innerHTML=advanced?'高级<span>操控</span>':'标准<span>操控</span>'
 $('pro').title=advanced?'V 切回标准操控，辅助回正':'V 开启高级操控，使用鼠标摇杆'
 $('pro').setAttribute('aria-pressed',String(advanced))
 if(phase==='play')announce(advanced?'移动鼠标操纵    滚轮微调推力    V 退出':'标准辅助操控')
}
function runwayStep(h,p,gas,brake){
 const a=p.stage
 if(!Number.isFinite(p.timer))p.timer=0
 p.timer+=h
 if(a==='start'||a==='shutdown'){
  const start=a==='start',q=start?p.timer:3.1-p.timer
  p.canopy=1-ease(q/1.9);p.power=ease((q-.48)/2.53)
  if(p.timer>=3.1){
   if(start){p.stage='taxi';p.timer=0;beep(535,901,.14)}
   else{finish(true);return}
  }
 }
 if(a==='taxi'){
   p.speed=soft(p.speed,brake?0:min(14,Math.sqrt(12*max(0,pos.z-2520))),2.6,h)
   if(pos.z<=2520.4){p.stage='hold';p.speed=0;beep(470,620)}
 }
 if(a==='hold'&&gas&&!brake)p.stage='roll'
 if(a==='roll'){
   p.speed=approach(p.speed,brake?0:gas?126:93,(brake?23:p.operation==='launch'?39:id?17:14)*h)
   if(brake&&p.speed<.1)p.stage='hold'
   if(p.speed>=66.6&&(p.lift>.16||p.operation==='launch'&&p.speed>86)&&!brake){
    p.stage='air';$('touch').classList.add('airborne');p.climb=12;p.pitch=.059;p.gearTarget=1
    beep(375,721);announce('正上升率   /   G 收轮')
   }
 }
 if(a==='land'&&p.operation==='trap'){
  p.speed=max(0,p.speed-h*31);p.pitch=soft(p.pitch,0,5,h)
  pos.z-=p.speed*h
  if(!p.speed)completeTask()
  return
 }
 if(a==='land'){
   p.speed=max(0,p.speed-h*(brake||p.home?10:2.5))
   p.pitch=soft(p.pitch,0,4,h)
   if(!p.speed){p.stage='park';beep(610,342)}
 }
 if(p.operation==='launch'?!carrier(pos.x,pos.z):!strip(pos.x,pos.z)){finish(false,'滑出跑道');return}
 p.yaw=turn(p.yaw+clamp(p.speed/6)*h*(p.home?turn(PI-p.yaw):(.32*p.axis+.23*p.trim))/(1+p.speed*.021))
 const pitch=airborne()?p.pitch:0
 dir.set(sin(p.yaw)*cos(pitch),sin(pitch),-cos(p.yaw)*cos(pitch));pos.addScaledVector(dir,p.speed*h)
 p.thrust=soft(p.thrust,p.power*(a==='roll'&&!brake?.97:a==='taxi'?.29:.15),3,h);p.boost=soft(p.boost,a==='roll'&&!brake?.86:0,2.4,h)
}
function guide(p){
 // Two inbound fixes before the threshold. Capture a shallow final approach
 // only after crossing to the seaward side of the runway.
 // Crossing the approach from high altitude must never arm final.
 // Fly toward the holding fix and bleed off excess height in an orbit.
 if(p.leg===4){
   const r=hypot(pos.x,pos.z+4050)
   if(r<1350&&pos.y<620){
     p.leg=0
   }else{
     p.gearTarget=0
     const radial=atan2(-pos.x,pos.z+4050)
     const yaw=radial+clamp(PI*.5+(815-r)*.00114,0,2.44)
     let floor=460+clamp((r-1600)/5700)*1580
     for(let d of [275,650,1060,1630,2100])floor=max(floor,terrain(pos.x+dir.x*d,pos.z+dir.z*d)+245)
     const speed=pos.y>3300?275:r>2700?211:154
     return {axis:clamp(turn(yaw-p.yaw)*1.83-p.turn*.84,-1,1),
       pitch:clamp(atan2(floor-pos.y,1260),-.59,.57),speed}
   }
 }
 let x=0,z=-2270
 if(p.leg===0&&pos.z<-1810&&abs(pos.x)<740)p.leg=1
 if(p.leg===1){z=-680;if(pos.z>-890&&abs(pos.x)<192&&cos(p.yaw)<-.76)p.leg=2;else if(pos.z>-650)p.leg=0}
 if(p.leg>=2)z=pos.z+265
 const last=p.leg>=2
 if(last&&pos.z>625)p.leg=3
 const yaw=atan2(x-pos.x,pos.z-z)
 let alt=last?wheelHeight()+max(0,810-pos.z)*(pos.z>625?.035:.061):max(p.leg===1?clamp(105+(-pos.z-1530)*.25,105,820):370,...[215,466,744,1070].map(d=>terrain(pos.x+dir.x*d,pos.z+dir.z*d)+clamp((-pos.z-1210)*.24,0,180)))
 if(p.leg===3)alt=wheelHeight()+max(0,810-pos.z)*.035
 p.gearTarget=last||p.leg===1&&pos.z>-1600?1:0
 return {axis:clamp(turn(yaw-p.yaw)*(last?1.45:1.79)-p.turn*.74,-1,1),pitch:clamp(atan2(alt-pos.y,(last?78:334))-(last?.048:0),-.51,.52),speed:last?71:p.leg===1?104:148}
}
// Measure each physics segment in world metres, including runway travel,
// the vertical component of figures and the curved dash. Recovery warps
// are deliberately outside these samples.
function measurePath(p,x,y,z,h){
 const metres=hypot(pos.x-x,pos.y-y,pos.z-z)
 p.distance+=metres
 p.fastest=max(p.fastest,metres/h)
 return metres
}
// Only an outboard probe over open water can skim. Nose, belly, tail,
 // gear, buildings, ships and positive terrain retain hard contact.
function checkHull(p,h){
 const angles=bodyAngles(p)
 if(p.exit){
   angles.setFromQuaternion(new T.Quaternion().setFromEuler(angles).slerp(new T.Quaternion().fromArray(p.exit.q),1-blend(p.exit.u)),'YXZ')
 }
 angles.x-=.016;angles.y-=p.trim*.035
 const span=id?12.5:9.36,tipY=(id?1.33:0)+(p.servoFlex||0)
 const aft=V(0,tipY,id?-10.18:-6.74).applyEuler(angles).add(pos)
 const left=V(1,0,0).applyEuler(angles)
 const probes=[pos.clone().add(V(0,-1,0)),pos.clone().addScaledVector(dir,9.3),pos.clone().addScaledVector(dir,-8.3)]
 for(const side of [-1,1])probes.push(aft.clone().addScaledVector(left,span*side))
 let wet=0,dip=0,hit
 for(let j=0;j<probes.length;j++){
  const a=probes[j],obstruction=contact(a)
  if(obstruction)return '撞击'+obstruction.kind
  const bed=terrain(a.x,a.z)
  if(a.y>bed+.33)continue
  if(bed>0)return '撞击地面'
  if(j<3)return '机身触海'
  if(a.y>.12)continue
  if(a.y< -1.05||wet)return '机翼入水过深'
  wet=j===3?-1:1;dip=clamp(.12-a.y);hit=a
 }
 if(!wet){
  p.wetLoad=max(0,p.wetLoad-h*1.8);p.wetWash=max(0,p.wetWash-h*3.6)
  return ''
 }
 if(p.wetLoad===0)p.grazes++
 p.grazeTime=p.t
 p.wetLoad+=h*(1+2.15*dip*dip)
 if(p.wetLoad>.73)return '机翼持续入水'
 p.wetSide=-wet;p.wetWash=.56+.44*dip
 p.shake=max(p.shake,.11+.13*dip)
 p.speed*=exp(-h*(.064+.33*dip))
 if(!p.loop&&!p.dash)p.rollRate+=wet*h*(.64+3.68*dip)
 land.deposit(p,hit,dir,-wet,dip,h)
 return ''
}
function step(h){
 const p=pilot,a=specs[id],x0=pos.x,y0=pos.y,z0=pos.z
 p.rain=rainAt(pos);p.t+=h;noticeT-=h;engineCycle(p,id,h)
 for(let k of ['flashCut','damage','hit','shake','cd','gun','slash','request','tap','recover','flash','climb','reload','heatTime'])p[k]=max(0,p[k]-h*(k==='flash'?8:1))
 let axis=clamp(key('KeyD')-key('KeyA')+stick[0],-1,1),vertical=clamp(key('KeyW')-key('KeyS')+stick[1],-1,1)
 let gas=key('ShiftLeft')||key('ShiftRight'),brake=key('KeyX')
 if(p.loop){
   const l=p.loop
   const stick=[axis,vertical,Number(gas),Number(brake)]
   // Wait for combo keys to be released before accepting fresh inputs.
   for(let i=0;i<4;i++)if(!stick[i])l.released[i]=true
   for(let i=0;i<4;i++)if(!l.released[i])stick[i]=0
   l.steer=soft(l.steer,stick[0],5,h);l.pull=soft(l.pull,stick[1],5,h)
   l.throttle=soft(l.throttle,stick[2]-stick[3],4,h)
   l.adjust+=h*l.steer*.28
   if(abs(l.pull)>.3||abs(l.steer)>.3)l.piloted=true
 }
 if(p.loop||p.dash){gas=brake=axis=vertical=0}
 if(p.overheat||id&&p.energy<.04)gas=0
 const nav=p.home&&airborne()?guide(p):p.approach&&airborne()?recovery(p):null
 if(nav){
   if(p.approach){
     const x=p.trackOffset,horizontal=axis+p.trim*.44
     const next=clamp(x+horizontal*h*31,-105,105)
     if(x*next<=0&&abs(x)>.01&&!p.capture){p.capture=.68;beep(620,960,.128)}
     p.capture=max(0,(p.capture||0)-h)
     p.trackOffset=p.capture||abs(next)<6&&!horizontal?0:next
   }
   axis=nav.axis;vertical=nav.pitch;gas=0;brake=nav.speed<p.speed-4?1:0
 }
 // Blade assistance is opt-in. Assist only when the pilot has kept the
 // target in the reticle and is holding boost with the blade switch on.
 const guided=id&&p.bladeOn&&gas&&p.lock>.48&&!nav&&focus?.alive&&focus.pos.distanceTo(pos)<925&&abs(axis)<.55&&abs(vertical)<.5&&!p.exit&&!p.loop
 if(guided){
  const v=focus.pos.clone().sub(pos),r=v.length()
  p.climb=0
  if(r>14){
    v.addScaledVector(focus.vel,clamp((r+2)/(max(240,p.speed)-focus.vel.dot(dir)),0,1.22))
    v.x-=9.4*cos(p.yaw);v.z-=9.4*sin(p.yaw);v.y-=.38
    const angle=turn(atan2(v.x,-v.z)-p.yaw)
    axis=clamp(2*angle-p.turn*.6,-.44,.44)
    p.yaw=turn(p.yaw+clamp(angle*12,-1.08,1.08)*h)
    p.pitch=soft(p.pitch,atan2(v.y,hypot(v.x,v.z)),14,h)
    vertical=p.pitch/(advanced?1.12:.79)
  }else{axis=0;vertical=p.pitch}
 }
 if(p.recover>0){axis=0;vertical=pos.y<116?.22:0}
 p.axis=soft(p.axis,axis,7,h);p.lift=soft(p.lift,vertical,6,h)
 p.trim=soft(p.trim,!p.home?key('KeyE')-key('KeyQ'):0,5,h)
 p.brake=soft(p.brake,brake,6,h)
 if(!airborne()){runwayStep(h,p,gas,brake);p.travel+=measurePath(p,x0,y0,z0,h);controls(p,id,h);return}
 p.gear=approach(p.gear,p.gearTarget,h/2.04)
 if(!p.sortie&&!p.gear&&!p.home){
   p.sortie=true;if(mode===1)deploy()
 }
 if(!p.home&&p.climb>0&&pos.z<830&&p.gearTarget&&(p.operation!=='launch'||pos.y>85)){p.gearTarget=0;announce('起落架自动收起')}
 p.boost=soft(p.boost,gas&&!brake&&!p.gear?1:0,gas?4.85:3.3,h)
 if(id){
  const charge=(p.bladeOn||gas||p.slash>0)&&ready()
  p.blade=approach(p.blade,charge?1:0,h*(p.dash?8:2.45))
  if(charge&&gas&&p.blade===1&&p.speed>235&&!p.reload){
    p.slash=.97;p.reload=3.7;bladeRush(0,.56);announce('高速斩击',.95)
  }
 }
 if(p.dash){advanceDash(p,h)}else if(p.loop){
   const a=advanceFigure(p,h)
   pos.x+=a.vx*h;pos.y+=a.vy*h;pos.z+=a.vz*h
 }else{
   if(p.exit){p.exit.u+=h/.85;if(p.exit.u>=1){p.exit=null;if(p.done&&!p.home)returnFlight()}}
   aerodynamicStep(p,id,a,pos,dir,h,nav,advanced,guided)
 }
 // Predict body rotation just ahead of scripted manoeuvres. Request
 // counter-roll before the stop instead of following the aircraft late.
 let lead
 if(p.loop){
   const l=p.loop,b=evaluate(l,min(1,l.u+.155/l.duration))
   const next=turn(b.bank+b.spin-p.bank-p.spin)/.31
   lead={r:clamp(next*1.45-.64*p.roll,-1,1),p:clamp((b.pitch-p.pitch)/.155*(cos(p.spin)<0?-1:1)+b.alpha*.79,-1,1)}
 }
 controls(p,id,h,lead)
 const flown=measurePath(p,x0,y0,z0,h)
 if(pos.y<30&&!carrier(pos.x,pos.z)&&terrain(pos.x,pos.z)===0&&!contact(V(pos.x,2,pos.z)))p.skim+=flown
 if(p.convoy){formation(p,h);if(phase!=='play')return}
 if(p.operation==='trap'){
   if(pos.z<carrierZ-110){finish(false,'错过阻拦区');return}
   if(carrier(pos.x,pos.z)&&pos.y<=deckY+(id?2.432:2.13)){
     if(p.gear<.99||abs(pos.x)>15||abs(turn(p.yaw))>.16||abs(p.bank)>.2||p.speed>96||-dir.y*p.speed>8||pos.z<carrierZ+4){finish(false,'未能挂索');return}
     p.wire=[103,90,77,64].find(z=>z<=pos.z-carrierZ+10)
     if(!p.wire){finish(false,'越过最后一道阻拦索');return}
     p.stage='land';pos.y=deckY+(id?2.432:2.13);p.speed=min(91,p.speed);p.bank=p.roll=0
     beep(157,34,.51,.24,0,'triangle');return
   }
 }
 if(strip(pos.x,pos.z)&&pos.y<=wheelHeight()&&p.pitch<0){
   if(p.gear<.995||p.speed>109||abs(p.bank)>.21||abs(sin(p.yaw))>.22||-dir.y*p.speed>10){
    finish(false,p.gear<.995?'起落架未锁定':'接地超限');return
   }
   p.stage='land';$('touch').classList.remove('airborne');p.pitch=.018;p.bank=p.roll=p.spin=0;pos.y=wheelHeight();p.boost=p.blade=p.deploy=0
   p.release=null;missile=null;ord.clear();beep(86,35,.35,.2,0,'triangle');return
 }
 const impact=checkHull(p,h)
 if(impact){finish(false,impact);return}
 if(hypot(pos.x,pos.z)>airspaceRadius){finish(false,'飞离任务空域');return}
 if(mode===0&&!p.home&&!p.done&&p.sortie){
  const i=p.progress,g=route[i],last=route[i-1]||(route===valley?canyonStart:V(0,mainRoute[0].y,0))
  const gap=pos.clone().sub(g),depth=gap.dot(g.clone().sub(last).normalize())
  if(depth>=0){
   if(gap.length()<=radius){
    p.progress++;beep(575,927,.18,.135);beep(927,1210,.16,.08,.08)
    if(p.progress===route.length){completeTask();return}
    announce('通过航门   '+p.progress+' / '+route.length,1.15)
   }else restore()
  }else if(gap.length()>2290&&pos.z<1100)restore()
 }
 if(p.sortie&&mode===1&&!p.done&&!p.home)combat(h)
 if(p.sortie)weapons(h)
 if(p.hp<=0)finish(false,'机体损毁')
}
function completeTask(){
 pilot.done=true;pilot.result=pilot.t;pilot.lock=0;focus=null
 if(!fullRun){finish(true);return}
 beep(464,1031,.45);if(!pilot.home)returnFlight()
}

import edge from './build/edge.json'
const blades=[-1,1].map(s=>edge.filter((_,i)=>i%9===0).map(([x,y,z,k,l])=>V(s*x*.032,z*.032,(345-y+.82*k+l)*.032)))
function bladeCut(bot,p){
 // Sample the deployed edge in the drone's local axes. Port and starboard
 // are independent, so only the blade that actually connects can score.
 const body=new T.Quaternion().setFromEuler(bodyAngles(p))
 const inv=bot.g.quaternion.clone().invert(),relative=pos.clone().sub(bot.pos)
 const pt=V()
 for(const side of [1,-1]){
   if(p.dash?.slot===bot.i&&side!==p.dash.sign)continue
   for(const edge of blades[side<0?0:1]){
     pt.copy(edge).applyQuaternion(body).add(relative).applyQuaternion(inv)
     const x=abs(pt.x)
     const wing=x<11.28&&pt.z<6.8-x&&pt.z> -6.3&&abs(pt.y)<1.78
     const fuselage=x<3.1&&pt.z> -6.9&&pt.z<8.9&&abs(pt.y)<2.2
     if(wing||fuselage){
       p.cutPoint=edge.clone().applyQuaternion(body).add(pos)
       p.cutOrientation=body
       return side
     }
   }
 }
 return 0
}
function weapons(h){
 const p=pilot
 if(p.hp<specs[id].hp*.58&&airborne()&&p.t>=(p.nextLeak||0)){
   const damage=1-p.hp/specs[id].hp
   p.nextLeak=p.t+.122-.07*damage
   const nozzle=V((p.injuredSide||1)*(id?1.6:1.143),id?-.128:.302,id?-6.94:-9.22)
   fx.leak(nozzle.applyEuler(bodyAngles(p)).add(pos),dir.clone().multiplyScalar(p.speed),damage)
 }
 if(p.dash){p.deploy=approach(p.deploy,0,h*2.35);return}
 const fire=ready()&&(key('Space')||p.tap>0)
 if(fire)p.heatTime=.92
 const active=ready()&&(p.heatTime||p.bigTime>0||id&&p.request>0)
 p.deploy=approach(p.deploy,active?1:0,h*2.35)
 const body=new T.Quaternion().setFromEuler(bodyAngles(p))
 if(!id&&p.request&&ready()&&!p.cd&&!missile&&p.spent<6){
   if(locked(p)||mode!==1){
    p.release={i:p.spent,time:0};p.aim=focus?.i;p.aimWave=p.wave;p.request=0;p.cd=2.5
    beep(122,306,.18)
   }else if(p.request>.53)announce('将目标保持在准星内，等待锁定',.84)
 }
 if(id&&p.request&&ready()&&!p.cd){p.request=0;p.bigTime=.72;p.heatTime=1.08;beep(199,905,.4)}
 if(p.deploy>=.998&&!p.gun&&(fire||p.bigTime)){
   const big=id&&p.bigTime>0
   p.big=big;p.bigTime=0;p.flash=1;p.tap=0
   p.gun=big?.55:id?.17:.109
   if(big)p.cd=2.6
   p.tracer=null;p.impact=pos.clone().addScaledVector(boresight(p),1620)
   let hit=false
   const power=big?165:id?33:18
   if(focus&&focus.alive&&!p.home){
     const diff=focus.pos.clone().sub(pos),dist=diff.length()
     const direct=dist<1720&&diff.normalize().dot(boresight(p))>Math.cos(.072+min(.058,8/dist))
     if((locked(p)||direct)&&visibleTarget(pos,focus.pos)){
       p.impact.copy(focus.pos);p.tracer=focus.i;hit=true
       strikeTarget(focus,power,p.impact)
     }
   }
   if(!hit)hitStructure(pos,p.impact,power,fx,true)
   beep(big?510:id?920:720,128,big?.36:.13,big?.23:.092,0,'triangle')
 }
 if(p.flash>0&&p.tracer!=null&&bots[p.tracer].alive)p.impact.copy(bots[p.tracer].pos)
 if(p.release){
  const s=p.release;s.time+=h
  if(s.time>=.7&&p.spent===s.i){
    const at=V(...craft.hard.racks[s.i]);at.y+=craft.hard.drop.at(-1)
    missile={at:at.applyQuaternion(body).add(pos),b:bots[p.aim],wave:p.aimWave,v:boresight(p),i:s.i,time:0}
    p.spent++;missileAudio(-Math.sign(craft.hard.racks[s.i][0]))
  }
  if(s.time>=1.26)p.release=null
 }
 if(missile){
   const m=missile,b=m.b
   if(m.wave!==p.wave||!b?.alive||p.home)m.b=null
   m.time+=h
   const speed=p.speed+min(621,m.time*m.time*1480)
   const prev=m.at.clone()
   if(m.time<.24)m.at.y-=6*h
   if(m.b?.flareReady&&m.time>.24&&m.at.distanceTo(b.pos)<505){
     // A finite countermeasure supply. Break in one direction, send the
     // missile onto a decelerating flare on the opposite side.
     b.flareReady=false;b.decoy=1.48;b.escape=b.heading+b.side*1.54;b.escapeY=b.pos.y+172
     m.decoy=b.pos.clone()
     m.drift=V(57*b.side,-28,-55).applyQuaternion(b.g.quaternion).addScaledVector(b.vel,.29)
     m.b=null;fx.flare(b);announce('导弹受诱饵干扰，改用机炮',1.21)
   }
   if(m.decoy){m.drift.y-=31*h;m.decoy.addScaledVector(m.drift,h)}
   const dest=m.decoy||m.b?.pos
   if(dest&&m.time>.14){
     const delta=dest.clone().sub(m.at),distance=delta.length()
     if(distance<12+h*speed){
       if(!hitStructure(prev,dest,192,fx)&&visibleTarget(prev,dest,.15)){
         if(m.b){strikeTarget(m.b,192,dest);p.hit=.24}
         else fx.strike(dest,m.drift)
       }
       missile=null;return
     }
     m.v.lerp(delta.normalize(),min(1,h*max(7,2*speed/distance))).normalize()
   }
   m.at.addScaledVector(m.v,speed*h)
   if(hitStructure(prev,m.at,192,fx)||m.time>4.5||m.at.y<terrain(m.at.x,m.at.z))missile=null
 }
}
const foilRotation=new T.Quaternion()
function fly(){
 const p=pilot,prior=p.distance,y0=pos.y,life=respawns,wall=dt
 // Only a confirmed blade contact briefly stretches time. All systems,
 // including debris and the recorder, share the same simulation clock.
 let slowed=0
 for(let remain=dt;remain>1e-8&&phase==='play';remain-=1/90){
   const real=min(1/90,remain)
   let h=real
   if(p.cutHold>0){
     h*=1-.76*blend(p.cutHold/.054)
     p.cutHold=max(0,p.cutHold-real)
     slowed+=real-h
   }
   step(h)
   if(p.sweep)sampleSweep(p.sweep,p.t,pos,dir)
   if(id&&(p.blade>0||p.flashCut>0)){
     const r=bodyAngles(p)
     r.x-=.016;r.y-=p.trim*.035
     fx.blade.flight(p.t,pos,foilRotation.setFromEuler(r),p)
   }
 }
 if(slowed>0)t-=slowed
 if(phase!=='play')return
 dt=wall-slowed
 // Use the same frame interval for the HUD, V/S and both cockpit displays.
 if(dt>1e-8&&respawns===life){
   p.trackSpeed=(p.distance-prior)/dt
   p.verticalSpeed=(pos.y-y0)/dt
 }
 const q=craft.root,force=abs(sin(p.bank)),intensity=p.boost
 q.position.copy(pos)
 q.rotation.copy(bodyAngles(p))
 friend.update(p);craft.hook(p);craft.scars.value=clamp(1-p.hp/specs[id].hp)
 if(p.exit)q.quaternion.slerp(new T.Quaternion().fromArray(p.exit.q),1-blend(p.exit.u))
 q.rotation.x-=airborne()?.016:0;q.rotation.y-=p.trim*.035
 craft.animate(t,clamp(p.roll,-1,1),clamp(p.lift+.21*force,-1,1),p.trim-.19*p.roll,p.boost,p.brake,p)
 q.visible=view!==1;p.advanced=advanced;p.alt=pos.y
 if(view===3){
   const camP=V(id?-13:-11,airborne()?-4.6:-1.14,airborne()?6:13).applyQuaternion(q.quaternion)
   camera.position.copy(pos).add(camP)
   camera.position.y=max(camera.position.y,terrain(camera.position.x,camera.position.z)+.65)
   camera.up.copy(V(0,1,0).applyQuaternion(q.quaternion))
   camera.lookAt(pos.clone().addScaledVector(dir,1.2));camera.fov=66
 }else if(view!==1)rigcam.update(camera,p,pos,dir,view,id,dt)
 if(p.sweep){
   const done=sweepShot(camera,p,pos,dir,view)
   if(done){
     view=p.sweep.origin;p.sweep=null;lockView(false)
   }else if(p.sweep.seat>0){
     p.headX=soft(p.headX,0,13,dt);p.headY=soft(p.headY,0,13,dt)
     pilotCamera.copy(camera)
     seatView(pilotCamera,q,p,id,pos,dt)
     pilotCamera.updateProjectionMatrix();pilotCamera.updateMatrixWorld(true)
   }
 }
 q.visible=view!==1
 if(view===1){
   p.headX=soft(p.headX,headDrag?.x||0,13,dt)
   p.headY=soft(p.headY,headDrag?.y||0,13,dt)
   seatView(camera,q,p,id,pos,dt)
 }
 if(id)fx.blade.draw(p.t)
 p.look=soft(p.look,key('KeyL'),6,dt)
 camera.near=clamp(.59*(camera.position.y-terrain(camera.position.x,camera.position.z)),.26,5.5)
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 rings(mode===0&&p.sortie&&!p.home&&!p.done?p.progress:-1,t)
 fx.update(dt,q,id,airborne()?clamp(force*.57+intensity*.42+abs(p.roll)*.3+max(0,abs(p.gLoad)-1)*.058+clamp((p.speed-105)/355)*.32):0,camera.position,id?clamp(p.blade*(p.dash?1:p.slash>0?.84:.19)):0,p.t)
 ord.update(p,q,id,t,missile,camera,view===1)
 engine(p.power>.03,id,clamp(.18*p.thrust+.82*p.speed/360),view===1,pos.y<28&&airborne()?1:0,p.power,airborne()?0:p.speed,p,pos,dir,bots,camera)
 display()
 dt=wall
 return wall-slowed
}
function record(save=false){
 const k=(episode?'skypass.chapter.'+episode.key+'.':fullRun?'skypass.strait.v10.':'skypass.quick.v10.')+id+'.'+mode
 try{
  let v=Number(localStorage.getItem(k))
  if(save&&(!v||v>pilot.t)){localStorage.setItem(k,String(pilot.t));return '新纪录  '+clock(pilot.t)}
  return v?'最佳  '+clock(v):''
 }catch{return ''}
}
function overlay(kind,head,text){
 phase=kind;engine(false);clearKeys()
 $('topGame').hidden=$('touch').hidden=true
 $('shade').hidden=false
 $('dialog').dataset.kind=kind
 $('headline').textContent=head;$('message').textContent=text
 $('controls').hidden=kind!=='help'
 $('advance').hidden=!(kind==='win'&&episode&&episode.i+1<stories.length)
 $('review').hidden=kind==='help'||kind==='pause'&&!!pilot?.sweep||!logbook.ready()
 $('how').hidden=kind!=='pause'
 $('how').textContent='按键说明'
 $('resume').textContent=kind==='help'?'知道了':kind==='pause'?'继续飞行':'从航门继续'
 $('resume').hidden=kind==='win'||(kind==='fail'&&(mode!==0||!pilot.progress))
 $('retry').hidden=$('back').hidden=kind==='help'
 $('retry').textContent=kind==='win'||kind==='fail'?'再飞一次':'重新开始'
 $('retry').classList.toggle('launch',$('resume').hidden&&$('advance').hidden)
}
function finish(win,cause=''){
 if(phase!=='play')return
 const p=pilot
 if(win)for(let i=0;i<4;i++)beep([392,494,587,784][i],[392,494,587,784][i]*1.02,.35,.14,i*.126)
 else beep(135,33,.73,.38,0,'triangle')
 const recap=mode===0?'通过航门  '+p.progress+' / '+route.length+'　　复位  '+respawns+' 次':mode===1?'击落  '+p.progress+' / '+(p.enemyTotal||6)+'　　机体  '+max(0,p.hp)+' HP':'航程  '+(p.distance/1000).toFixed(2)+' km　　掠海  '+round(p.skim)+' m'
 const rating=saveScore(p,id,mode,respawns,win&&p.done)
 overlay(win?'win':'fail',win&&episode?episode.name+'  /  完成':win?(mode===2||!p.done?'安全返场':mode?'拦截完成':'航线完成'):cause,(rating?rating+'\n':'')+recap+'\n飞行用时  '+clock(p.t)+'　　最高速度  '+round(p.fastest*3.6)+' km/h\n'+(win?(p.done?record(true):'已停机'):'飞行中按 R 可回正机翼，低空时会自动拉升。'))
}
function help(){
 overlay('help','飞行指南','直接起飞即可开始。选择跑道时按 I 启动，按住 Shift 加速到 240 km/h，W 离地，G 收轮。H 返航，停稳后按 I 关机。\n'+(id?'F 重炮，锁定后按 B 自动闪斩，未锁定时 B 开关光刃。':'F 发射腹舱导弹，拦截模式需要先锁定目标。')+' 锁定后按住空格跟踪连射。T 打开机动库，R 中断并回正。座舱内中键拖动环视。高级模式鼠标操纵，滚轮调巡航速度。')
}
function pause(){
 if(phase==='play')overlay('pause','飞行暂停',specs[id].zh+'　/　'+(episode?.name||modes[mode])+'　　 '+clock(pilot.t)+'\n'+(episode?.brief||briefs[mode]))
 else if(phase==='pause'||phase==='help')resume()
}
function resume(){
 if(phase==='help'){home();return}
 if(phase==='fail')restore()
 phase='play';$('shade').hidden=true;$('topGame').hidden=false;$('touch').hidden=!touch
 timeDebt=0;frame=performance.now()
}
function mute(){
 sound(!muted)
 $('mute').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="'+(muted?'M16 9l6 6m0-6-6 6':'M15 8q4 4 0 8M18 5q7 7 0 14')+'"/></svg>'
 $('mute').title=muted?'打开音效 M':'关闭音效 M'
}
function control(){
 primary=portals(scene);canyonRings=portals(scene,valley,canyonStart);rings=primary;friend=ally(scene);bots=squad(scene);fx=effects(scene)
 ord=weaponFX(scene,planes);$('pro').onclick=toggleStick
 $('help').onclick=help;$('start').onclick=()=>start(false);$('cold').onclick=()=>start(true);
 $('pause').onclick=pause
 $('how').onclick=()=>{$('controls').hidden=!$('controls').hidden;$('how').textContent=$('controls').hidden?'按键说明':'收起'}
 $('resume').onclick=resume;$('back').onclick=()=>{resetScene();home()}
 $('retry').onclick=()=>start(fullRun)
 rigcam=tracking()
 logbook=recorder({present,land,scene,planes,fx,ord,bots,friend,updateRings:(step,time)=>rings(step,time),back:()=>{
   phase=beforeTape;$('hud').hidden=false;$('shade').hidden=false
   land(t,camera,pos,dir,pilot.speed,pilot,id,view);ord.update(pilot,craft.root,id,t,missile,camera,view===1)
   present(camera,phase==='play'?pilot:null,view)
   if(view===1)deck(renderer,pilot,id,t,camera,mode,focus,pos,route)
 }})
 $('review').onclick=()=>{
  if(phase==='pause'&&pilot?.sweep)return
  if(!logbook.begin(t,pilot,missile,id))return
  beforeTape=phase;phase='replay';$('hud').hidden=$('shade').hidden=true
 }
 picker=selector(inspectMove,(k,sign)=>{closeBook();perform(k,sign)},closeBook)
 $('figuresBtn').onclick=openBook
 $('perspective').onclick=()=>{if(phase!=='play'||pilot?.sweep)return;rigcam.reset();view=(view+1)%4;announce(['追尾视角','座舱   /   L 低头　中键拖动环视','远景视角','机构跟拍'][view],1)}
 mute();$('mute').onclick=()=>{muted=!muted;mute();if(!muted){audioStart();beep(440,660)}}
 $('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}
 }
 const code=e=>({ArrowLeft:'KeyA',ArrowRight:'KeyD',ArrowUp:'KeyW',ArrowDown:'KeyS'})[e.code]||e.code
 addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(phase==='exhibition')return
  let k=code(e)
  if(/^(Space|Arrow|Enter|Key|Shift|Escape)/.test(e.code))e.preventDefault()
  if(e.repeat)return
  if(k==='KeyM'){$('mute').click();return}
  if(phase==='replay'){if(k==='Escape')logbook.close();if(k==='Space')$('rollTape').click();return}
  if(phase==='campaign'){if(k==='Escape')$('closeSheet').click();if(k==='Enter'&&document.activeElement.closest('#campaignSheet'))document.activeElement.click();return}
  if(phase==='menu'){
   if(k==='KeyJ'||((k==='Space'||k==='Enter')&&e.target===$('exhibit'))){$('exhibit').click();return}
   if(k==='KeyD'||k==='KeyA')select(1-id)
   if(k==='KeyW'||k==='KeyS')mission(mode+(k==='KeyW'?-1:1))
   if(k==='Enter'||k==='Space')start(false)
   if(k==='KeyI')start(true)
   if(k==='KeyY')openCampaign();if(k==='KeyH')help();if(k==='KeyV')toggleStick()
   return
  }
  if(phase==='book'){
   if(k==='Escape'||k==='KeyT'||k==='KeyP')closeBook()
   else picker(k)
   return
  }
  if(k==='Escape'||k==='KeyP'){
    if(phase==='win'||phase==='fail')$('back').click()
    else pause()
    return
  }
  if(phase!=='play'){
   if(k==='Enter'){if(!$('advance').hidden)$('advance').click();else if($('resume').hidden)start(fullRun);else resume()}
   return
  }
  if(k==='KeyC'){if(phase==='play'&&!pilot.sweep)$('perspective').click();return}
  action(k)
  if(phase==='play')keys[k]=true
 })
 addEventListener('keyup',e=>{keys[code(e)]=false})
 addEventListener('blur',()=>{clearKeys();if(phase==='play')pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='play')pause()})
 for(const b of document.querySelectorAll('[data-key]')){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);action(b.dataset.key);keys[b.dataset.key]=true}
   b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>keys[b.dataset.key]=false
 }
 $('view').oncontextmenu=e=>e.preventDefault()
 addEventListener('wheel',e=>{if(advanced&&phase==='play'){pilot.dial=clamp(pilot.dial-4*Math.sign(e.deltaY),99-pilot.cruise,pilot.maxSpeed-20-pilot.cruise);announce('巡航速度   '+round(clamp(pilot.cruise+pilot.dial,99,pilot.maxSpeed-20)*3.6)+' km/h',.95)}})
 for(const el of [$('stick'),$('view')]){
  el.onpointerdown=e=>{
   if(phase!=='play')return
   if(view===1&&el===$('view')&&(e.button===1||e.pointerType==='touch'||e.button===2&&!advanced||key('KeyJ'))){
    headDrag={x:0,y:0,u:e.clientX,v:e.clientY};el.setPointerCapture(e.pointerId);return
   }
   if(advanced&&e.pointerType==='mouse'){const k=e.button===2?'KeyF':'Space';action(k);keys[k]=true;el.setPointerCapture(e.pointerId);return}
   if(e.button!==0)return
   const r=el.getBoundingClientRect()
   drag=el===$('view')?[e.clientX,e.clientY,124]:[r.x+r.width/2,r.y+r.height/2,43]
   el.setPointerCapture(e.pointerId);el.onpointermove(e)
  }
  el.onpointermove=e=>{
   if(phase!=='play')return
   if(headDrag&&el.hasPointerCapture(e.pointerId)){
    headDrag.x=clamp((e.clientX-headDrag.u)*5/width,-2.3,2.3)
    headDrag.y=clamp((headDrag.v-e.clientY)*2.8/height,-1.1,1.2);return
   }
   if(advanced&&e.pointerType==='mouse'){
    const scale=min(width,height)*.325,curve=v=>Math.sign(v)*Math.pow(clamp((abs(v)/scale-.065)/.935),1.56)
    stick=[curve(e.clientX-width/2),curve(height/2-e.clientY)];armedMouse=true;return
   }
   if(!drag||!el.hasPointerCapture(e.pointerId))return
   stick=[clamp((e.clientX-drag[0])/drag[2],-1,1),clamp((drag[1]-e.clientY)/drag[2],-1,1)]
   $('stick').firstElementChild.style.transform='translate('+stick[0]*34+'px,'+-stick[1]*34+'px)'
  }
  el.onpointerup=el.onpointercancel=e=>{if(headDrag){headDrag=null;return}if(advanced&&e.pointerType==='mouse'){keys[e.button===2?'KeyF':'Space']=false;return}drag=null;stick=[0,0];$('stick').firstElementChild.style.transform=''}
 }
}


const cyan='#d0f1e8',amber='#ffbc66',red='#ff6846',white='#fffef7'
function line(x,y,a,b,c=white,w=1.35){
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
}
function circle(x,y,r,c=white,w=1.45,fill=false,angle=PI*2){
 ctx.beginPath();ctx.arc(x,y,r,-PI/2,-PI/2+angle)
 if(fill){ctx.fillStyle=c;ctx.fill()}else{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
}
function label(msg,x,y,n=13,c=white,align='center'){
 ctx.fillStyle=c;ctx.font=(n>=17?'700 ':'500 ')+n+'px "Helvetica Neue", "PingFang SC", sans-serif';ctx.textAlign=align;ctx.textBaseline='middle'
 if(n>=17){ctx.strokeStyle='#11171c66';ctx.lineWidth=1.6;ctx.strokeText(msg,x,y)}
 ctx.fillText(msg,x,y)
}
function chip(x,y,w,h){
 ctx.fillStyle='#101518a8';ctx.fillRect(x,y,w,h)
}
function screen(pt){
 const local=pt.clone().applyMatrix4(camera.matrixWorldInverse)
 const p=pt.clone().project(camera)
 const x=(p.x+1)*width/2,y=(1-p.y)*height/2
 return {x,y,shown:local.z<0&&x>38&&x<width-38&&y>60&&y<height-56,angle:atan2(-local.y,local.x||.0001)}
}
function arrow(pt,color,text){
 // Keep off-screen bearings clear of the two instrument tapes.
 const a=pt.angle,small=width<800||height<510
 const rx=small?width*.25:width>1080?width*.443:min(width*.333,height*.538)-79
 const x=width/2+clamp(cos(a)*1.25,-1,1)*rx,y=height/2+sin(a)*height*.321
 ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=color;ctx.beginPath()
 ctx.moveTo(15,0);ctx.lineTo(-7,9);ctx.lineTo(-3,0);ctx.lineTo(-7,-9);ctx.fill();ctx.restore()
 label(text,x,y+20,12,color)
}
function display(){
 const p=pilot,w=width,h=height,cx=w*.5,cy=h*.5,compact=w<800||h<510,pad=compact?16:w*.039
 const r=screen(pos.clone().addScaledVector(boresight(p),900)),xx=r.x,yy=r.y
 let proximity=false
 if(airborne()&&!p.gear&&!p.home&&!p.loop&&!p.dash&&!p.climb){
   const lookahead=clamp(p.speed*1.84,152,560)
   const end=pos.clone().addScaledVector(dir,lookahead)
   proximity=blocksSight(pos,end,4)
   for(let j=1;j<=6&&!proximity;j++){
    const x=pos.x+dir.x*lookahead*j/6,z=pos.z+dir.z*lookahead*j/6
    const surface=terrain(x,z)
    proximity=pos.y+dir.y*lookahead*j/6<surface+(surface>4?14:6)
   }
 }
 const hd=(p.yaw*deg%360+360)%360,spd=round((p.trackSpeed??p.speed)*3.6),alt=round(pos.y),warn=pos.y<25||pos.y-terrain(pos.x+dir.x*193,pos.z+dir.z*193)<16
 ctx.clearRect(0,0,w,h)
 if(p.sweep?.seat>.47)return
 if(view===1&&(p.look>.55||abs(p.headX)>.25||abs(p.headY)>.22)){
   if(airborne()&&(warn||proximity)&&!p.gear)label('拉升',cx,38,15,amber)
   return
 }
 airflow(ctx,w,h,p,view,screen(pos.clone().addScaledVector(dir,3000)))
 if(p.stress>.03){
  const shade=ctx.createRadialGradient(cx,cy,h*(.38-.25*p.stress),cx,cy,.58*w)
  shade.addColorStop(0,'#00000000');shade.addColorStop(1,'rgba('+(p.gLoad<0?'115,5,6':'3,5,9')+','+.71*p.stress+')')
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
 }
 if(p.flashCut>0&&p.flashCut<.44){
   const pulse=exp(-(.44-p.flashCut)*14)
   ctx.save()
   if(view===1){
     const near=p.cutSign>0?0:w
     const fill=ctx.createLinearGradient(near,0,near+w*.34*p.cutSign,0)
     fill.addColorStop(0,'rgba(255,165,64,'+.45*pulse+')')
     fill.addColorStop(1,'rgba(255,98,8,0)')
     ctx.fillStyle=fill;ctx.fillRect(0,0,w,h*.66)
   }
   ctx.globalAlpha=clamp(p.flashCut*6)
   const combo=p.combo>1?'  × '+p.combo:''
   label((p.cutSide||'')+'翼斩击'+combo,cx,h*.32,19,amber)
   for(const s of [-1,1]){
     const x=cx+s*(combo?76:52),y=h*.32
     const end=x+s*w*(.047+(s===-p.cutSign?.17:.055)*pulse)
     const fade=ctx.createLinearGradient(x,y,end,y)
     fade.addColorStop(0,'#fff5ac');fade.addColorStop(.31,'#ffa940');fade.addColorStop(1,'#ff6a0000')
     line(x,y,end,y,fade,2+pulse*1.8)
   }
   ctx.restore()
 }
 if(p.damage>0){
  if(Number.isFinite(p.hitBearing)){
    const angle=p.hitBearing-p.yaw-PI/2
    ctx.beginPath();ctx.arc(cx,cy,h*.158,angle-.32,angle+.32)
    ctx.lineWidth=4;ctx.strokeStyle=red;ctx.stroke()
  }
  let g=ctx.createRadialGradient(cx,cy,h*.14,cx,cy,w*.61)
  g.addColorStop(0,'#ff2b0000');g.addColorStop(1,'rgba(255,43,0,'+p.damage+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
 }
 ctx.shadowColor='#080e13db';ctx.shadowBlur=3;ctx.shadowOffsetY=1
 const shade=ctx.createLinearGradient(0,0,0,h)
 shade.addColorStop(0,'#080f1872');shade.addColorStop(.185,'#080f1800')
 shade.addColorStop(.76,'#080f1800');shade.addColorStop(1,'#080f185a')
 ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
 const y0=compact?25:h*.03+17,amount=mode===2?(p.distance/1000).toFixed(1)+' km':p.progress+' / '+(mode?(p.enemyTotal||6):route.length)
 label((episode?.name||modes[mode])+'    '+amount,pad,y0,compact?13:17,white,'left')
 label(clock(p.t)+(mode===1&&p.wave?'   第 '+p.wave+' 波':''),pad,y0+(compact?19:24),13,white,'left')
 const ty=compact?29:y0
 if(w>590&&view!==1){
  const pitch=min(5.4,w*.00465)
  for(let i=Math.floor(hd/5)*5-30;i<=hd+30;i+=5){
   const x=cx+(i-hd)*pitch
   if(abs(x-cx)<11)continue
   line(x,ty+13,x,ty+(i%10?9:4),'#fffef7ce',1)
   if(i%10===0&&abs(x-cx)>28)label(String((i+360)%360).padStart(3,0),x,ty-8,11)
  }
  label(String(round(hd)%360).padStart(3,0),cx,ty-6,17)
  line(cx-4,ty+7,cx,ty+12,amber,2);line(cx+4,ty+7,cx,ty+12,amber,2)
 }
 if(!compact&&(mode===1||p.hp<specs[id].hp)){
  const y=y0+36
  label('机体   '+p.hp+' / '+specs[id].hp,w-pad,y,12,p.hp<38?red:white,'right')
  line(w-pad-104,y+15,w-pad,y+15,'#13191d8c',3)
  line(w-pad-104,y+15,w-pad-104+104*p.hp/specs[id].hp,y+15,p.hp<38?red:cyan,3)
 }else if(compact&&mode===1)label('HP '+p.hp,w-pad,54,13,p.hp<38?red:white,'right')
 if(view!==1||compact||p.power<.82)for(const s of [-1,1]){
  const x=cx+s*(compact?w*.365:min(w*.333,h*.538)),y=h*.46
  const value=s<0?spd:alt
  const tick=s<0||alt<2500?10:alt<8500?50:100
  const tone=s>0&&warn&&airborne()&&!p.gear?red:white
  if(!compact){
   for(let j=-5;j<=5;j++){
    const k=Math.floor(value/tick)*tick+j*tick,d=y+(value-k)*15/tick
    if(k<0||abs(d-y)<14||abs(d-y)>75)continue
    line(x+s*41,d,x+s*(k%(5*tick)===0?55:48),d,'#fffef7c9',1.15)
    if(k%(5*tick)===0)label(k,x+s*74,d,10,white)
   }
   line(x+s*40,y,x+s*58,y,tone,2)
  }
  label(s<0?'KM/H':'ALT   M',x,y-(compact?17:23),10)
  label(value,x,y,compact?19:25,tone)
  if(s<0&&p.brake<=.3&&(p.boost>.38||p.blade>.1))label(id?(p.dash?'闪斩':p.stage==='roll'?'推进':p.slash?'高速斩击':p.blade>.9?'光刃展开':'充能'):'加力',x,y+26,13,amber)
  if(s<0&&p.brake>.3)label('减速',x,y+26,13,amber)
 }
 if(view===3&&!p.sweep)label('机构跟拍     C  返回追尾',cx,h*.75,13,white)
 const ret=mode===1?15:7
 if(!p.sweep&&view!==3&&r.shown){
 circle(xx,yy,ret,white,1.4)
 for(let s of [-1,1])line(xx+s*ret,yy,xx+s*(ret+13),yy,white,1.55)
 line(xx,yy-ret,xx,yy-ret-7,white,1.4)
 }
 if(mode===0&&p.sortie&&!p.done&&!p.home){
  const goal=route[p.progress],q=screen(goal),dist=round(goal.distanceTo(pos))
  if(q.shown){
   const gap=clamp(90000/dist,25,112)
   if(q.y-gap>70){
    label(dist+' m',q.x,q.y-gap-2,14)
   }
   circle(q.x,q.y,2.6,'#ffffff',1,true)
  }else arrow(q,cyan,dist+' m')
 }
 if(mode===1&&p.sortie&&!p.home&&!p.done&&view!==3){
  if(!p.sweep&&r.shown)circle(xx,yy,2,white,1,true)
  for(const b of bots)if(b.alive){
    let q=screen(b.pos),d=round(pos.distanceTo(b.pos))
    const target=b===focus,locked=target&&p.lock>=1,color=locked?amber:red
    if(p.sweep&&(!target||p.sweep.hit||p.dash?.u>.61))continue
    if(!q.shown){arrow(q,color,d+'m');continue}
    const z=clamp(15000/d,13,48)
    const corner=min(11,z*.54)
    for(let u of [-1,1])for(let v of [-1,1]){
      const x=q.x+u*z,y=q.y+v*z
      line(x-u*corner,y,x,y,color,1.8)
      line(x,y-v*corner,x,y,color,1.8)
    }
    if(target&&p.lock>0&&!locked)circle(q.x,q.y,z*1.44+2,cyan,1.6,false,p.lock*PI*2)
    if(target&&d<1600&&!p.dash)label(b.decoy>0?'释放诱饵':b.title+' · '+b.intent,q.x,q.y+z*1.45+15,12,white)
    if(!target||!p.dash)label((locked?'锁定    ':'')+d+' m',q.x,q.y-z*1.44-13,13,locked?amber:white)
    if(b.hp<b.maxHp)line(q.x-z,q.y+z+6,q.x-z+2*z*b.hp/b.maxHp,q.y+z+6,color,2)
  }
  if(!p.sweep&&r.shown&&p.hit>0)for(let s of [-1,1])for(let j of [-1,1])line(xx+s*10,yy+j*10,xx+s*18,yy+j*18,amber,2.4)
  if(bots.some(b=>b.alive&&b.mark&&!b.coverFire))label('来袭火力  ·  立即转向',cx,h*.29,16,red)
  else if(p.t-p.dodgeTime<.73)label('规避成功',cx,h*.29,14,cyan)
  if(view!==3&&!p.sweep&&!p.dash&&!(p.flashCut>0)){
   const lock=p.lock>=1,aux=p.cd>.02?'冷却 '+p.cd.toFixed(1)+' s':id?'F 强脉冲':p.spent>=6?'导弹用尽':'F 导弹 ×'+(6-p.spent)
   const msg=lock?'空格  跟踪连射　　 '+aux+(id?'　　 B  闪斩':''):id?'保持瞄准锁定　　 B  光刃':'保持瞄准锁定'
   label(msg,cx,h*(view===1?.575:.795),compact?11:14,lock?amber:white)
  }
  if(id&&touch)$('touchB').textContent=p.lock>=1?'闪斩':'光刃'
 }
 if(episode)chaptersHUD(p,w,h)
 if(!episode&&mode===2&&!compact&&view!==1)label(alt>2500?'升限  '+specs[id].ceiling+' m   /   基地  '+(hypot(pos.x,pos.z-1665)*.001).toFixed(1)+' km':'贴海里程  '+round(p.skim)+' m',pad,h-54,14,cyan,'left')
 if(!compact&&view!==1){
  const x=w-pad-77,y=h-110,r=72,scale=r/Math.max(2450,pos.y*1.72,hypot(pos.x,pos.z-1665)*1.1)
  ctx.save();circle(x,y,r,'#101a20a6',1,true);circle(x,y,r,'#f3f6f48c',1.2);ctx.clip()
  line(x-r,y,x+r,y,'#d7ffff33');line(x,y-r,x,y+r,'#d7ffff33')
  ctx.translate(x,y);ctx.rotate(-p.yaw);ctx.fillStyle=amber;ctx.fillRect(-pos.x*scale-2,(510-pos.z)*scale,4,2310*scale)
  inletChart(ctx,pos.x,pos.z,scale,'#adc5bb80')
  for(let [a,b,w,d] of islands){
   ctx.fillStyle='#b9c3ad73';ctx.beginPath();ctx.ellipse((a-pos.x)*scale,(b-pos.z)*scale,w*.84*scale,d*.84*scale,0,0,2*PI);ctx.fill()
  }
  if(p.convoy)circle((p.convoy.pos.x-pos.x)*scale,(p.convoy.pos.z-pos.z)*scale,4,cyan,1,true)
  ctx.fillStyle=amber;ctx.fillRect(-pos.x*scale-2.5,(carrierZ-170-pos.z)*scale,5,340*scale)
  if(mode===1&&!p.home)for(let b of bots)if(b.alive)circle((b.pos.x-pos.x)*scale,(b.pos.z-pos.z)*scale,3.6,red,1,true)
  ctx.fillStyle=amber;ctx.fillRect(clamp(-pos.x*scale,-r*.87,r*.87)-2,clamp((1665-pos.z)*scale,-r*.87,r*.87)-2,4,4);if(mode===0&&!p.home)for(let a of route.slice(p.progress))circle((a.x-pos.x)*scale,(a.z-pos.z)*scale,3,cyan,1,a===route[p.progress])
  ctx.restore()
  line(x-5,y+6,x,y-7,white,2);line(x,y-7,x+5,y+6,white,2)
 }
 const guideText=prompt()
 if(proximity){
   chip(cx-103,h*.181-18,206,36);label('前方障碍　↑　立即拉升',cx,h*.181,15,red)
 }else if(p.t-p.grazeTime<.74&&pos.y<18){
   const y=h*(compact?.235:.187)
   chip(cx-111,y-18,222,36)
   label((p.wetSide>0?'右':'左')+'翼擦水　松开转向并拉升',cx,y,15,amber)
 }else if(p.dash&&!p.dash.exit&&!p.sweep?.hit){
   const y=h*(compact?.235:.173)
   chip(cx-96,y-16,192,35);label('光刃闪斩　'+round(focus?.pos.distanceTo(pos)||0)+' m',cx,y,15,amber)
   line(cx-96,y+17,cx-96+192*p.dash.u,y+17,amber,2)
 }else if(p.loop){
   const u=p.loop.u,y=h*(compact?.235:.173),s=byKey[p.loop.which]
   if(p.chainMove)label('接续  '+byKey[p.chainMove.which].name,cx,y+34,12,amber)
   chip(cx-110,y-16,220,35);label(s.name+'   '+(s.duration*(1-u)).toFixed(1)+' s    R 改出',cx,y,13,cyan)
   line(cx-110,y+17,cx-110+220*u,y+17,amber,2)
 }else if(guideText){
   const ww=Math.min(w-14,Math.max(265,guideText.length*15+46)),y=h*(compact?.235:.174)
   chip(cx-ww/2,y-19,ww,38);label(guideText,cx,y,compact?12:15,cyan)
 }else if(warn||hypot(pos.x,pos.z)>airspaceRadius-5200){
   label(warn?'高度过低   ↑   拉升':'接近空域边缘   请掉头',cx,h*.223,17,amber)
 }else if(noticeT>0)label(brief,cx,h*.211,16,white)
 if(!episode&&!touch&&h>495&&view!==1&&(!airborne()||mode!==1&&p.t<6&&!p.loop&&!p.dash)){
  const hint=airborne()?'W / S   俯仰        A / D   转弯        Shift   加速        H   返航':'I   引擎        Shift   推力        W   抬头        G   起落架'
  if(w>695)label(hint,cx,h-41,13,white)
 }
 if(!episode&&airborne()&&(p.gearTarget||p.home)&&view!==3){
   const inbound=p.home||cos(p.yaw)<0
   const landing=V(0,runway+1,inbound?810:2490)
   const q=screen(landing),range=round(pos.distanceTo(landing))
   if(range>92&&!(p.gearTarget&&p.climb>0)&&(!p.home||p.leg>=1)){
    const name=(inbound?'RWY 18':'RWY 36')+'   '+(range/1000).toFixed(1)+' km'
    if(q.shown&&(p.look<.15||view!==1)){
     const x=q.x,y=q.y;line(x-10,y,x,y-10,amber);line(x,y-10,x+10,y,amber);line(x+10,y,x,y+10,amber);line(x,y+10,x-10,y,amber)
     label(name,x,y+25,13,amber)
    }else arrow(q,amber,name)
   }
 }
 if(advanced&&view!==3&&!p.sweep&&armedMouse){
   const len=min(w,h)*.32
   circle(cx,cy,18,'#ffffff72')
   const get=v=>Math.sign(v)*Math.pow(abs(v),1/1.56)*len
   const x=cx+get(stick[0]),y=cy-get(stick[1])
   line(cx,cy,x,y,'#ffcf88ab',1.5);circle(x,y,6,amber)
   label('V  摇杆',cx,cy+38,10,amber)
 }
 if(!compact&&view!==1){
  const x=pad,y=h-103
  if(p.gear>0)label(p.gear>.995?'起落架锁定':'起落架收放中',x,y-(airborne()?48:24),13,p.gear>.995?cyan:amber,'left')
  if(airborne()){
    const v=id?p.energy:p.heat
    const caution=p.overheat||id&&v<.25||!id&&v>.78
    label((id?'场能   ':'热量   ')+round(v*100)+'%',x,y-24,13,caution?amber:white,'left')
    line(x+84,y-24,x+154,y-24,'#10161b88',3)
    line(x+84,y-24,x+84+70*v,y-24,caution?amber:cyan,3)
  }
  label('推力   '+round(p.thrust*100)+'%         '+p.gLoad.toFixed(1)+' G',x,y,13,white,'left')
  label(id?(p.reload>0?'突进冷却  '+p.reload.toFixed(1)+' s':p.lock>=1?'闪斩就绪':'B    前缘光刃'):'F    导弹  ×  '+(6-p.spent)+(p.release?'   舱门开启':''),x,y+24,13,p.lock>=1||p.release?amber:white,'left')
 }
 ctx.shadowOffsetY=0
 ctx.shadowBlur=0
}
