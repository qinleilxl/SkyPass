import * as T from 'three'
import {channels} from './pose'
import {clamp,terrain} from './world'
import {debrisMask,setDebris} from './habitat'
const $=id=>document.getElementById(id),V=(...a)=>new T.Vector3(...a)
const slots=3600
const seconds=t=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0')
const props='roll lift trim brake boost gear deploy spent speed travel blade slash power canopy axis flash big bank gLoad rain trackSpeed'.split(' ').concat(channels)
export function recorder({present,land,scene,planes,fx,ord,bots,friend,updateRings,back}){
 const ghost={}
 const camera=new T.PerspectiveCamera(47,1,.35,28000)
 const tape=new Array(slots),bar=$('scrub'),play=$('rollTape'),rate=$('rate')
 let head=0,len=0,prev=0,accum=0,clock=0,fly=false,angle=0,pitch=.24,zoom=39,anchor=null,follow=0,restore,live=false,id=0,last=-1
 const sample=i=>tape[(head-len+i+slots)%slots]
 const run=b=>{fly=b;play.textContent=b?'暂停':'播放'}
 function reset(){
   head=len=prev=accum=clock=last=0;tape.fill(null)
 }
 function take(t,p,m,j){
   const q=planes[j].root
   const frame={t,cuts:fx.cutState(),x:q.position.clone(),q:q.quaternion.clone(),visible:q.visible,wear:planes[j].scars.value,debris:debrisMask(),
    actors:bots.map(b=>({x:b.pos.clone(),q:b.g.quaternion.clone(),alive:b.g.visible,color:b.profile?.color,age:b.age,loss:1-b.hp/b.maxHp,flash:b.damageFlash,side:b.damageSide,flame:b.muzzle.visible})),
    focus:friend.root.visible?{pos:friend.root.position.clone(),q:friend.root.quaternion.clone()}:null,
    p:{t:p.t,showRoute:p.showRoute,progress:p.progress,home:p.home,done:p.done,sortie:p.sortie,operation:p.operation,wire:p.wire,stage:p.stage,impact:p.impact?.clone(),release:p.release?{i:p.release.i,time:p.release.time}:null},
    cut:p.flashCut>0&&p.cutPoint?{t:t-(.61-p.flashCut),x:p.cutPoint,q:p.cutOrientation,side:p.cutSign}:null,
    missile:m?{i:m.i,v:m.v.clone(),at:m.at.clone()}:null}
   for(let k of props)frame.p[k]=p[k]
   return frame
 }
 function record(t,p,m,j,dt){
   accum+=dt
   if(len&&accum<1/30&&!(p.cutHold>0&&!sample(len-1).cut))return
   accum%=1/30;tape[head]=take(t,p,m,j);head=(head+1)%slots;len=Math.min(slots,len+1)
 }
 function begin(t,p,m,j){
   if(len<2)return false
   id=j;restore=take(t,p,m,id)
   bar.max=sample(len-1).t-sample(0).t;bar.value=clock=Math.max(0,+bar.max-9)
   prev=performance.now();live=true;last=-1;setDebris(restore.debris)
   angle=.57;pitch=.18;zoom=id?43:38;follow=0;anchor=null
   $('director').hidden=false;rate.value='1';run(true)
   fx.clear();ord.clear()
   return true
 }
 const x=V(),look=V(),course=V(),dir=V()
 function draw(a,b,w,closing=false){
   const jet=planes[id],q=jet.root
   q.visible=closing?a.visible:true
   q.position.lerpVectors(a.x,b.x,w);q.quaternion.slerpQuaternions(a.q,b.q,w)
   const p={...a.p}
   for(let k of ['roll','lift','bank','trim','gear','canopy','travel','boost','blade','deploy',...channels])p[k]=T.MathUtils.lerp(a.p[k],b.p[k],w)
   const t=a.t+(b.t-a.t)*w
   p.t=T.MathUtils.lerp(a.p.t,b.p.t,w)
   fx.seekCuts(b.cuts,p.t)
   const hit=b.cut&&b.cut.t<=t?b.cut:a.cut
   if(hit){p.flashCut=.61-(t-hit.t);p.cutPoint=hit.x}
   jet.animate(t,p.roll,clamp(p.lift+.21*Math.abs(Math.sin(p.bank)),-1,1),p.trim-.19*p.roll,p.boost,p.brake,p)
   jet.hook(p);jet.scars.value=a.wear;setDebris(a.debris)
   for(let i=0;i<bots.length;i++){
     const o=bots[i],s=a.actors[i],e=b.actors[i]
     o.g.visible=s.alive&&!b.cuts.some(e=>e.slot===i&&e.t<=p.t&&e.t>=a.p.t);o.muzzle.visible=s.flame&&o.g.visible
     o.pos.lerpVectors(s.x,e.x,e.alive?w:0);o.g.quaternion.slerpQuaternions(s.q,e.q,e.alive?w:0)
     if(!s.alive)continue
     o.model.scheme(s.color);o.model.light(s.age,s.loss,s.flash,.66,s.side)
   }
   friend.root.visible=!!a.focus
   if(a.focus){friend.root.position.lerpVectors(a.focus.pos,b.focus.pos,w);friend.root.quaternion.copy(a.focus.q)}
   updateRings(p.sortie&&!p.home&&!p.done&&p.showRoute?p.progress:-1,t)
   if(closing)return
   // Reconstruct from nearby recorded poses, so pausing, reverse scrubs
   // and jumps cannot connect trails from two different points in time.
   if(id){
     const blade=fx.blade
     blade.reset()
     for(let i=Math.max(0,last-21);i<=last;i++){
       const s=sample(i)
       if(t-s.t<.63)blade.flight(s.t,s.x,s.q,s.p)
     }
     if(hit)blade.mark(hit.t,hit.x,hit.q,hit.side)
     blade.flight(t,q.position,q.quaternion,p)
     blade.draw(t)
   }
   course.set(0,0,1).applyQuaternion(q.quaternion)
   look.copy(q.position)
   const u=follow===1?Math.atan2(-course.x,-course.z)+angle:angle
   x.set(Math.sin(u)*Math.cos(pitch),Math.sin(pitch),Math.cos(u)*Math.cos(pitch)).multiplyScalar(zoom)
   camera.position.copy(look).add(x)
   camera.position.y=Math.max(terrain(camera.position.x,camera.position.z)+.7,camera.position.y)
   camera.lookAt(look);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
   const m=a.missile
   if(m&&b.missile?.i===m.i)ord.update(p,q,id,t,{i:m.i,v:m.v,at:dir.lerpVectors(m.at,b.missile.at,w)},camera)
   else ord.update(p,q,id,t,m,camera)
   Object.assign(ghost,p,{t,pitch:-q.rotation.x,yaw:Math.PI-q.rotation.y,bank:q.rotation.z})
   land(t,camera,q.position,course,p.trackSpeed??p.speed,ghost,id,0)
   present(camera,p,0,course)
 }
 function render(now){
   const dt=Math.min(.08,(now-prev)*.001);prev=now
   if(fly){clock=Math.min(+bar.max,clock+dt*Number(rate.value));bar.value=clock;if(clock>=+bar.max)run(false)}
   const t=sample(0).t+clock
   let lo=0,hi=len-1
   while(hi-lo>1){const i=(lo+hi)>>1;if(sample(i).t>t)hi=i;else lo=i}
   const a=sample(lo),b=sample(hi)
   if(last!==lo&&last>=0&&lo>last&&lo-last<8)for(let i=last;i<lo;i++){
     const next=sample(i+1)
     sample(i).actors.forEach((s,j)=>{
       if(s.alive&&!next.actors[j].alive){
         if(!next.cuts.some(e=>e.slot===j&&e.t>=sample(i).p.t))fx.explode(s.x)
       }
     })
   }
   if(lo<last||lo>last+7){fx.clear();ord.clear()}
   last=lo
   fx.update(fly?dt*Number(rate.value):0,planes[id].root,id,0,camera.position)
   draw(a,b,clamp((t-a.t)/Math.max(.00001,b.t-a.t)))
   $('timecode').textContent=seconds(clock)+' / '+seconds(+bar.max)
 }
 function close(){
   if(!live)return
   live=false;fx.clear();ord.clear()
   draw(restore,restore,0,true)
   $('director').hidden=true;back()
 }
 play.onclick=()=>{if(clock>=+bar.max)clock=0;run(!fly)}
 $('exitTape').onclick=close
 bar.oninput=()=>{run(false);clock=+bar.value}
 $('camTape').onclick=()=>{follow=1-follow;angle=follow?.03:.57;$('camTape').textContent=follow?'跟随':'环绕'}
 const el=$('panTape')
 el.onpointerdown=e=>{anchor=[e.clientX,e.clientY,angle,pitch];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(anchor){angle=anchor[2]+(e.clientX-anchor[0])*.009;pitch=clamp(anchor[3]+(e.clientY-anchor[1])*.007,-1.46,1.46)}}
 el.onpointerup=el.onpointercancel=()=>anchor=null
 el.onwheel=e=>{zoom=clamp(zoom*Math.exp(e.deltaY*.001),12,176)}
 return {reset,record,begin,render,close,ready:()=>len>4}
}
