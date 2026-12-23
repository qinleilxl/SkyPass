import * as T from 'three'
import {terrain,clamp,rand} from './world'
import {sample,blend} from './figures'
const {sin,cos,asin,atan2,exp,max,min,abs}=Math,V=(...a)=>new T.Vector3(...a)
const delta=(a,b)=>atan2(sin(a-b),cos(a-b))
export function tracking(){
 let yaw=0,pitch=0,roll=0,burst=0,pace=0,wake=0,margin=0,tilt=0,lag=0,yieldSide=0,duck=0,fresh=true
 return {reset(){fresh=true},update(cam,p,pos,dir,view,id,h){
  const l=p.loop,m=l&&sample(l.which,l.u,l.sign),speed=blend((p.speed-80)/337)
  // Keep the horizon on its own gimbal, including through inverted flight.
  const az=(m?.orbit!=null?l.yaw+m.orbit:p.yaw)+(m?.side||0)
  const el=asin(sin(p.pitch))*(l?.42:.87)
  const mix=k=>fresh?1:1-exp(-k*h)
  const rush=clamp(p.boost+(p.slash>0?.6:0))*clamp(p.speed/195)
  yaw+=delta(az,yaw)*mix(l?4.2:4.95)
  pitch+=(el-pitch)*mix(l?4:6.25)
  roll+=((l?0:clamp(p.bank*.11,-.105,.105))-roll)*mix(3.3)
  burst+=(rush-burst)*mix(4.05)
  pace+=(speed-pace)*mix(2.5)
  wake+=((l?sin(l.u*Math.PI)**2:0)-wake)*mix(5.5)
  // Ease the aim down as the wing line turns vertical. Anticipate the
  // travel on fast rolls so the near wing doesn't overrun the lower frame.
  const lean=clamp(abs(sin(p.bank+p.spin))+.32*abs(p.roll))
  tilt+=(blend(lean)-tilt)*mix(lean>tilt?9:3.2)
  // Follow the centre of mass on a slower spring than the nose. Keep the
  // horizon upright even when the aircraft departs from its velocity vector.
  lag+=((p.stage==='air'?clamp((p.accel||0)/126,-1,1)*.048:0)-lag)*mix(4.25)
  yieldSide+=((l?0:clamp(p.turn*.16,-.089,.089))-yieldSide)*mix(3.9)
  duck+=((p.dash?.14:0)-duck)*mix(6.4)
  const forward=V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
  const right=V(cos(yaw),0,sin(yaw)),up=right.clone().cross(forward).applyAxisAngle(forward,roll)
  const far=view===2,zoom=far?2.16:1.44
  const away=(id?32:26)*zoom*max(1,1.48/cam.aspect)*(1+lag+duck-.031*burst+.14*wake+.09*tilt-.11*pace)
  cam.position.copy(pos).addScaledVector(forward,-away).addScaledVector(up,away*(.315+.036*pace-.019*burst+.044*wake))
  cam.position.y=max(cam.position.y,terrain(cam.position.x,cam.position.z)+1.85)
  cam.up.copy(up)
  const target=pos.clone().addScaledVector(forward,away*(.86-.35*wake-.4*tilt))
  target.addScaledVector(dir,away*(l?.063:.14)).addScaledVector(right,away*yieldSide)
  const agl=pos.y-terrain(pos.x,pos.z)
  if(agl<105&&p.stage==='air')target.y-=1.1*(1-blend(agl/105))
  cam.lookAt(target)
  cam.fov=(far?46:53)+(far?.62:1)*(10*pace+6*burst+34*lag+(p.dash?6*sin(p.dash.u*Math.PI)**2:0))
  const att=new T.Quaternion().setFromEuler(new T.Euler(-p.pitch-p.alpha-.016,Math.PI-p.yaw-p.drift-p.trim*.035,p.bank+p.spin,'YXZ'))
  if(p.exit)att.slerp(new T.Quaternion().fromArray(p.exit.q),1-blend(p.exit.u))
  const inv=cam.quaternion.clone().invert(),tan=Math.tan(cam.fov*Math.PI/360)
  const span=id?12.65:9.55,y=id?1.35:0,z=id?-10.2:-6.73
  let room=0
  for(const point of [V(span,y,z),V(-span,y,z),V(0,0,11),V(0,0,-11)]){
   const v=point.applyQuaternion(att).add(pos).sub(cam.position).applyQuaternion(inv)
   room=max(room,v.z+max(abs(v.x)/cam.aspect,abs(v.y))/(tan*.835))
  }
  // An immediate safety bound with damped release for asymmetric airframes.
  margin=max(room,margin*(1-mix(2.1)))
  cam.translateZ(margin)
  cam.position.y=max(cam.position.y,terrain(cam.position.x,cam.position.z)+1.85)
  fresh=false
 }}
}

// Short highlights follow the projected flight path. Each is recycled at
// a different distance, angle and depth. No animation while paused.
const seed=rand(1959)
const streaks=Array.from({length:112},()=>[seed(),seed(),seed(),seed()])
export function airflow(ctx,w,h,p,view,focus){
 if(view===3||p.stage!=='air'||!focus.shown)return
 const strength=clamp((p.speed-98)/270+.15*p.boost+.18*clamp(p.accel/120)+(p.dash?.6:0))
 if(strength<=.01)return
 const ox=w*.5,oy=h*.5,cx=clamp(focus.x,.22*w,.78*w),cy=clamp(focus.y,.19*h,.81*h)
 const opacity=(view===1?.66:view===2?.75:1)*strength
 ctx.save();ctx.lineCap='round'
 for(const [a,b,c,d] of streaks){
  const travel=p.distance/(104+167*c)+d,k=Math.floor(travel)
  const angle=6.283*(a+k*(.319+.093*b))
  const ux=cos(angle),uy=sin(angle),r=1/Math.max(abs(ux),abs(uy))
  const x=ox*(1+ux*r*1.13)-cx,y=oy*(1+uy*r*1.13)-cy
  if(view===1&&(cy+y*.69>h*.62||Math.abs(x)<w*.25))continue
  const t=travel-k,q=.325/(1-.723*t)
  const X=cx+x*q,Y=cy+y*q,edge=max(abs(X/ox-1),abs(Y/oy-1))
  if(edge<.44||edge>1.02)continue
  const len=(.028+.18*strength)*(.62+.89*d)*q*q
  const ex=X+x*len,ey=Y+y*len
  const grad=ctx.createLinearGradient(X,Y,ex,ey)
  grad.addColorStop(0,'rgba(197,229,255,0)');grad.addColorStop(.73,'#e1f5ff');grad.addColorStop(1,'rgba(243,251,255,0)')
  ctx.strokeStyle=grad
  ctx.globalAlpha=opacity*(.091+.27*b)*blend((edge-.44)/.38)
  ctx.lineWidth=(.68+1.22*c)*clamp(h/790,.76,1.5)
  ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(ex,ey);ctx.stroke()
 }
 ctx.restore()
}
