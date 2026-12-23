// Flight-path angles and body angles are distinct. SI game units, radians.
import {clamp} from './world'
const {abs,sin,cos,tan,atan,exp,min,max,PI,atan2,sqrt}=Math
const approach=(v,t,k,h)=>v+(t-v)*(1-exp(-k*h))
const angle=r=>atan2(sin(r),cos(r))
export const systems=()=>({heat:0,energy:1,overheat:false,stress:0,stall:0,slip:0,accel:0,wind:0,
  rollRate:0,pitchRate:0,shake:0,headX:0,headY:0,rain:0,chain:0,stallTime:0,maxG:1,assists:0,
  figures:0,lowTime:0,close:0,bankPeak:0,prevSpeed:0,surface:0})
export function engineCycle(p,id,h){
 const flying=p.stage==='air',speed=clamp(p.speed/270)
 const burning=flying&&!p.home&&!p.overheat
 const cost=p.boost*(id?.28:.238)+(p.blade||0)*.038
 const cool=p.overheat?.29+.08*speed:.094+speed*.044
 p.heat=clamp(p.heat+h*(burning?cost-cool:-cool))
 if(p.heat>=.999)p.overheat=true
 else if(p.heat<=.44)p.overheat=false
 if(id){
   const drain=(burning&&!p.dash?(abs(p.turn)*.026+p.boost*.112+(p.slash>0?.082:.0)):0)
   const regen=p.dash?0:p.boost>.5?.018:.115+.097*p.brake
   p.energy=clamp(p.energy+h*(regen-drain))
 }
 const demand=clamp((abs(p.gLoad)-5)/5)+clamp((-p.gLoad-2)/3)
 p.stress=approach(p.stress,clamp(demand),demand>p.stress?.72:1.96,h)
 p.maxG=max(p.maxG,abs(p.gLoad))
 const accel=p.prevSpeed?(p.speed-p.prevSpeed)/h:0
 p.accel=approach(p.accel,clamp(accel,-120,120),5,h)
 p.prevSpeed=p.speed
 if(!flying||p.loop||p.dash||p.home){
  p.stall=p.rollRate=p.pitchRate=p.slip=p.wind=0
 }
}
// Cruise assistance balances the engine at neutral commands. At sustained
// high bank the lift demand, induced drag and stall boundary all rise.
export function aerodynamicStep(p,id,spec,pos,dir,h,nav,advanced,assisted=false){
 const auto=!!(nav||p.gearTarget||p.home||p.climb>0||p.recover>0||p.exit||assisted)
 const intact=clamp(p.hp/spec.hp)
 const powered=id&&p.energy>.07&&!p.overheat
 const top=p.maxSpeed??spec.speed
 const v=p.speed,level=p.cruise??spec.cruise,cruise=clamp(level+p.dial,99,top-20)
 // Free flight and rings have a faster trim. Keep precision flight and
 // low-speed handling unchanged, restore turn authority as speed builds.
 const highSpeed=top===spec.speed&&!auto
 const gain=highSpeed?1+.21*clamp((v-spec.formation)/(spec.cruise-spec.formation)):1
 const pressure=clamp(v/(id?133:128),.25,1.24),authority=powered?.98:clamp(pressure*.89+.04,.22,1)
 const load=abs(sin(p.bank)),fast=clamp((v-level)/(top-level))
 const bankLimit=nav?1.08:advanced?1.392:1.09
 const maxRoll=nav?2.15:spec.bank*PI/180*(powered?1.19:1)*(.82+.18*intact)*authority
 const bankError=angle(p.axis*bankLimit-p.bank)
 const stickRelease=abs(p.axis)<.06&&!auto
 const rate=clamp(bankError*(auto?4:stickRelease?(advanced?1.35:2.85):3.88),-maxRoll,maxRoll)
 p.rollRate=approach(p.rollRate,rate,nav?28:auto?15:powered?10.5:7.35,h)
 p.bank=angle(p.bank+p.rollRate*h)
 p.bankPeak=max(p.bankPeak,abs(p.bank))
 p.roll=approach(p.roll,p.rollRate/1.75,14,h)
 const vCritical=(id?(powered?39:69):67)*sqrt(1+.68*load+.51*max(0,p.lift))
 const stallGoal=auto?0:clamp((vCritical+3-v)/16)
 p.stall=approach(p.stall,stallGoal,stallGoal>p.stall?3:2,h)
 if(p.stall>.52)p.stallTime+=h
 const gust=sin(p.t*1.72+pos.x*.0023)+.55*sin(p.t*3.33-pos.z*.0037)
 p.wind=approach(p.wind,auto?0:gust*(.0032+.011*p.rain+.019*p.stall)*(1-.64*fast),4.1,h)
 const old=p.pitch
 const lifting=p.climb>0&&pos.y<174&&p.lift>-.1
 let pitch=nav?nav.pitch:lifting?clamp((175-pos.y)*.0035,.012,.19)+.14*p.lift:p.lift*(advanced?1.12:.79)
 if(!lifting&&!nav)p.climb=0
 if(!auto)pitch+=p.wind-.049*load**3*(powered?.42:1)
 pitch=pitch*(1-.84*p.stall)-.59*p.stall
 // Enter a speed-dependent capture at the service ceiling. Reduce the
 // commanded climb first, leaving rate authority for a smooth level-off.
 // Negative input always has priority, including in assisted recovery.
 const gap=spec.ceiling-pos.y
 const capture=max(525,v*3.3)
 const cap=clamp(gap/capture,0,1.5)
 if(pitch>0)pitch=min(pitch,cap)
 const liftLimit=clamp((powered?163:122)*authority*gain/max(58,v),.305*gain,1.19)
 if(auto){
   p.pitch=approach(p.pitch,pitch,nav?3.5:p.recover?3.25:2.26,h)
   p.pitchRate=(p.pitch-old)/h
 }else{
   const k=advanced&&abs(p.lift)<.04?1.14:powered?2.76:2.22
   const pitchRate=clamp((pitch-p.pitch)*k,-liftLimit*.87,liftLimit)
   p.pitchRate=approach(p.pitchRate,pitchRate,powered?11.3:8.7,h)
   p.pitch=clamp(p.pitch+p.pitchRate*h,-1.38,1.38)
 }
 if(p.pitch>0&&p.pitch>gap/max(135,v*1.1)){
   p.pitch=max(0,gap/max(135,v*1.1))
   p.pitchRate=min(p.pitchRate,(p.pitch-old)/h)
 }
 // The Manta can impart lateral thrust; Kestrel tracks the bank with lag.
 const yawPower=auto?(id?.6:.71):(id?(powered?.78:.58):.711)*authority/(1+(powered?.21:.55)*fast)
 const assist=auto?1:1+.14*clamp((v-spec.formation)/55)*(1-.7*fast)
 const rateGoal=(gain*assist*yawPower*sin(p.bank)*(nav?1:1-.24*p.boost+.15*p.brake)+p.trim*(powered?.34:.24))*(1-.53*p.stall)
 p.turn=approach(p.turn,rateGoal,nav?8.4:auto?5:powered?8.9:4.55,h)
 p.yaw=angle(p.yaw+p.turn*h)
 p.slip=approach(p.slip,auto?0:(p.trim*.092+p.turn*.069+p.rollRate*.012)*(powered?1.27:1)+p.wind*.4,5.4,h)
 p.drift=p.slip
 const gVert=cos(p.pitch)+(p.pitch-old)*v/(9.81*h)
 const gSide=p.turn*v*cos(p.pitch)/9.81
 const g=Math.sign(gVert)*Math.hypot(gVert,gSide*(powered?.41:.66))
 p.gLoad=approach(p.gLoad,clamp(g,-5,12),5,h)
 p.alpha=approach(p.alpha,auto?0:clamp((p.gLoad-1)*.0088+p.stall*.30+p.wind*.44,-.09,.36),6,h)
 const brakeFloor=advanced?46:57
 let target=cruise+(top-cruise)*p.boost-(cruise-brakeFloor)*p.brake
 if(p.overheat)target=min(target,cruise*.92)
 if(id&&!powered)target=min(target,cruise*1.12)
 if(p.gearTarget)target=min(target,p.climb>0?129:105)
 if(nav)target=nav.speed
 // Longitudinal speed integrates thrust, drag, weight along the flight path,
 // gear drag and airbrake. Limits here are for game balance.
 const weight=powered?11.8:23.6
 const drag=auto?abs(p.turn)*9:load*load*(powered?5.1:9.2)+abs(p.trim)*2.8+abs(p.gLoad-1)*(powered?.39:.83)
 let drive=(target-v)*(auto?.86:p.brake>.01?.54+.59*p.brake:p.boost>.08?(highSpeed?1.62:1.24):.56)
 const braking=1+.42*clamp((v-(spec.combatLimit??top))/100)
 const burn=highSpeed?(powered?270:225):(powered?182:144)
 drive=clamp(drive,-braking*(auto?109:60+76*p.brake),auto||p.boost<.08?(powered?99:69):burn)
 const thrust=(p.slash>0&&!p.overheat)?(top-v)*5:drive-drag-weight*sin(p.pitch)
 p.speed=clamp(v+h*thrust,39,top)
 p.thrust=approach(p.thrust,clamp(.51*v/level+.36*(target-v)/100+.4*p.boost,.09,1),4,h)
 dir.set(sin(p.yaw)*cos(p.pitch),sin(p.pitch),-cos(p.yaw)*cos(p.pitch))
 pos.addScaledVector(dir,(v+p.speed)*.5*h)
}
