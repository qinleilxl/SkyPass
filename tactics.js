import * as T from 'three'
import {clamp,terrain} from './world'
const {max,min,sin,cos,atan2,hypot,abs,exp,PI}=Math
const V=(...p)=>new T.Vector3(...p)
const angle=x=>atan2(sin(x),cos(x))
const smooth=(x,y,k,h)=>x+(y-x)*(1-exp(-k*h))

// Speed, sustained turn authority and gunnery are independent. A damaged
// engine reduces both available thrust and the ability to turn uphill.
const types={
 rookie:{title:'新手',speed:91,turn:.41,hp:93,power:9,period:6.9,color:0xff4b18},
 hunter:{title:'格斗机',speed:132,turn:.9,hp:125,power:12,period:5.3,color:0xff3122},
 diver:{title:'俯冲机',speed:187,turn:.55,hp:121,power:14,period:5.9,color:0xff8422},
 guard:{title:'防御机',speed:124,turn:.72,hp:140,power:10,period:6.2,color:0xf03967},
 ace:{title:'王牌',speed:167,turn:1.08,hp:182,power:16,period:4.9,color:0xffba29}
}
const squads={
 standard:[['rookie','rookie'],['hunter','diver'],['guard','ace']],
 ace:[['hunter','guard'],['ace','diver'],['ace','ace']],
 swarm:[['rookie','rookie','hunter','rookie'],['hunter','rookie','diver','guard'],['ace','hunter','guard','diver']],
 escort:[['rookie','diver'],['guard','hunter'],['diver','ace']],
 chase:[['rookie','hunter'],['guard','diver'],['hunter','ace']]
}
export function scramble(p,bots,pos){
 const plan=squads[p.operation]||squads.standard,order=plan[p.wave-1]
 const escort=p.operation==='escort'&&p.convoy,chase=p.operation==='chase',swarm=p.operation==='swarm'
 const elite=p.operation==='ace'&&p.wave===3
 p.enemyTotal=plan.flat().length
 p.nextShot=0
 for(const b of bots){
   const i=b.i,role=order[i]
   b.alive=b.g.visible=!!role;b.muzzle.visible=false;b.mark=null
   if(!role)continue
   const profile=types[role],side=i%2?1:-1,hp=elite?231:swarm?Math.round(profile.hp*.68):profile.hp
   const lane=chase&&pos.z>-2980&&pos.z<-560&&Math.abs(pos.x-560)<350
   const heading=lane?0:p.yaw
   const bearing=heading+(lane?0:elite?side*.61:[[0,.128,-.37,.47],[-.21,.31,-.52,.67],[.28,-.44,-.64,.74]][p.wave-1][i])
   const origin=escort?escort.pos:pos
   const distance=(escort?[620,935]:lane?[618,983]:[845,1378,1180,1060])[i]+(lane?0:46*p.wave)
   b.pos.copy(origin).addScaledVector(V(sin(bearing),0,-cos(bearing)),distance)
   if(lane)b.pos.x=560+side*9
   const alt=lane?(i?225:164):clamp(origin.y+(elite?side*132:role==='diver'?220:i?56:-9),150,1610)
   b.pos.y=max(alt,terrain(b.pos.x,b.pos.z)+96)
   const start=heading+(lane?0:role==='diver'||escort?PI+side*.35:side*(i?.077:.023))
   const speed=profile.speed*(role==='diver'?.73:.91)
   Object.assign(b,{role,profile,side,age:0,wait:elite?1.45+i*1.18:2.74+i*1.4-(p.wave-1)*.24-(swarm?.54:0),seed:i*2.13+p.wave*1.7,
    heading:start,course:heading,pitch:0,roll:0,rate:0,base:b.pos.y,speed,pass:'',until:0,
    title:profile.title,intent:'编队',hp,maxHp:hp,flareReady:role==='guard'||role==='ace',decoy:0,
    damageSide:side,damageFlash:0,reaction:0,leak:0,horizon:0,ground:0,coverFire:false,lane})
   b.vel.set(sin(start)*speed,0,-cos(start)*speed)
   b.g.rotation.set(0,PI-start,0,'YXZ')
   b.model.scheme(profile.color);b.model.light(0,0,0,.5,side)
 }
}
export function flyOpponent(b,p,h,all,pos,dir,threat,fx){
 const {side,profile,role}=b,partner=all[b.i^1]
 const escort=p.operation==='escort'&&p.convoy
 const target=escort&&(b.i===0||!all[0].alive)&&b.reaction<=0?escort.pos:pos
 const delta=target.clone().sub(b.pos),range=delta.length(),bearing=atan2(delta.x,-delta.z)
 const loss=clamp(1-b.hp/b.maxHp),age=b.age+=h
 b.damageFlash=max(0,b.damageFlash-h*5.5);b.decoy=max(0,b.decoy-h);b.reaction=max(0,b.reaction-h)
 const closing=delta.dot(b.vel)/max(range,1)
 let course=b.course,speed=profile.speed,alt=b.base,intent='编队'
 if(b.lane&&b.pos.z<-3440)b.lane=false
 if(b.lane){
   // Follow the avenue until clear of the last roof, then split wide.
   course=clamp((560-b.pos.x)/179,-.16,.16)
   alt=b.i?224:166;speed=b.i?132:119;intent='穿街'
 }else if(hypot(b.pos.x,b.pos.z)>13000){
   course=atan2(-b.pos.x,b.pos.z);alt=1200;intent='折返'
 }else if(range>1880){
   const intercept=delta.addScaledVector(dir,min(760,range*.29))
   course=atan2(intercept.x,-intercept.z);speed=min(373,max(234,p.speed+62));alt=target.y+80;intent='拦截'
 }else if(target!==pos){
   // Strike leader presses the convoy unless the player draws it away.
   course=bearing+(range<330?side*1.49:0);speed=range<462?124:166;alt=target.y+88;intent='袭击护航目标'
 }else if(b.decoy>0){
   course=b.escape;speed=203;alt=b.escapeY;intent='诱饵脱离'
 }else if(partner?.alive&&partner.reaction>0&&b.reaction<=0&&age>(p.operation==='swarm'?.74:1.8)){
   const cover=delta.addScaledVector(dir,-179)
   course=atan2(cover.x,-cover.z)+side*.24;alt=pos.y+77;speed=168;intent='掩护僚机'
 }else if(role==='rookie'){
   course=b.course+side*(.12+.18*sin(age*.79+b.seed));alt=b.base+22*sin(age*.67)
   if(age>6.2||range<310){course=bearing+side*1.05;intent='慢转'}
 }else if(role==='hunter'){
   const tail=delta.addScaledVector(dir,range>680?96:-164)
   course=atan2(tail.x,-tail.z)
   if(range<165)course+=side*1.18
   alt=pos.y+41*sin(age*1.41+b.seed)+26;speed=range<425?105:152;intent='咬尾'
 }else if(role==='diver'){
   if(!b.pass||age>b.until){
     if(!b.pass||b.pass==='climb'){b.pass='dive';b.until=age+4.8}
     else if(b.pass==='dive'){b.pass='extend';b.until=age+2.16;b.escape=b.heading+side*.39}
     else {b.pass='climb';b.until=age+3.24}
   }
   if(b.pass==='dive'){
     course=bearing+side*.12;alt=pos.y-73;speed=225;intent='俯冲'
     if(range<276||closing<0&&age>1.8)b.until=age
   }else if(b.pass==='extend'){
     course=b.escape;alt=b.pos.y+24;speed=245;intent='高速脱离'
   }else{course=bearing;alt=pos.y+391;speed=156;intent='跃升'}
 }else if(role==='guard'){
   const bait=threat||b.reaction>0
   course=bearing+side*(bait?2.22:1.02)
   alt=pos.y+(bait?144:-39)+44*sin(age*1.53)
   speed=bait?167:123;intent=bait?'防御转向':'侧卫'
 }else{
   // The ace changes both the horizontal and vertical plane in a
   // rolling scissors, then dives back toward the projected intercept.
   const phase=(age+b.seed*.11)%7.6
   if((threat||range<596)&&phase<3.95){
     course=bearing+side*(1.84+1.24*sin(phase*2.61))
     alt=pos.y+192*sin(phase*2.05);speed=152;intent='滚转剪刀'
   }else if(phase<5.6){
     course=bearing-side*.84;alt=pos.y+248;speed=164;intent='高悠悠'
   }else{course=bearing;alt=pos.y-91;speed=235;intent='反切'}
 }
 // Pair spacing is applied after tactics, so crossing fire doesn't
 // collapse a two-ship element into a single centre point.
 for(const other of all)if(other.alive&&other!==b){
   const dist=other.pos.distanceTo(b.pos)
   if(dist<126&&!b.lane){
     const away=atan2(b.pos.x-other.pos.x,other.pos.z-b.pos.z)
     course+=angle(away-course)*clamp((126-dist)/86)
     alt+=(b.i>other.i?1:-1)*(126-dist)
   }
 }
 b.intent=intent
 const rate=profile.turn*(1-.28*loss)
 b.rate=smooth(b.rate,clamp(angle(course-b.heading)*1.86,-rate,rate),3.4,h)
 b.heading=angle(b.heading+b.rate*h)
 b.speed=smooth(b.speed,speed*(1-.32*loss),1.23,h)
 const dx=sin(b.heading),dz=-cos(b.heading)
 if((b.horizon-=h)<=0){
   b.horizon=.108;b.ground=0
   for(const d of [0,52,108,174,270,360,445]){
     const x=b.pos.x+dx*d,z=b.pos.z+dz*d
     b.ground=max(b.ground,terrain(x,z)+94-d*.09,x>415&&x<825&&z< -1640&&z> -3500&&!b.lane?229:0)
   }
 }
 const targetY=clamp(max(b.ground,alt),84,2080)
 b.pitch=smooth(b.pitch,clamp(atan2(targetY-b.pos.y,max(115,b.speed)),-.68,.79),3.5,h)
 b.vel.set(dx*cos(b.pitch),sin(b.pitch),dz*cos(b.pitch)).multiplyScalar(b.speed)
 b.pos.addScaledVector(b.vel,h)
 const floor=terrain(b.pos.x,b.pos.z)+29
 if(b.pos.y<floor){b.pos.y=floor;b.pitch=max(.17,b.pitch)}
 const roll=atan2(b.rate*b.speed,36)+.18*loss*b.damageSide+.13*b.damageFlash*b.damageSide
 b.roll=smooth(b.roll,roll,5.1,h)
 b.g.rotation.set(-b.pitch,PI-b.heading,b.roll,'YXZ')
 b.model.light(age,loss,b.damageFlash,clamp((b.speed-73)/129),b.damageSide)
 if(loss>.33&&(b.leak-=h)<=0){
   b.leak=.118-.063*loss
   fx.leak(V(2.12*b.damageSide,-.31,-6.9).applyQuaternion(b.g.quaternion).add(b.pos),b.vel,loss)
 }
}
