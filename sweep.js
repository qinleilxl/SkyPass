import * as T from 'three'
import {terrain,clamp} from './world'
import {blend} from './figures'
const V=(...a)=>new T.Vector3(...a)
const {min,max,sin,PI,exp}=Math
const N=32

export function beginSweep(origin,d,t,pos){
 const s={origin,d,start:t,abort:null,hit:null,head:-1,n:0,seat:origin===1?1:0,
   tape:Array.from({length:N},()=>({x:V(),f:V(),t:0}))}
 sampleSweep(s,t,pos,d.heading)
 return s
}
export function sampleSweep(s,t,pos,dir){
 s.head=(s.head+1)%N
 const k=s.tape[s.head];k.t=t;k.x.copy(pos);k.f.copy(dir)
 s.n=min(N,s.n+1)
}
// Sample by time, not by render frame. The rail follows the curved path
// late, with a bounded stand-off on long dashes.
function behind(s,time,out,course){
 let right=s.tape[s.head]
 for(let i=1;i<s.n;i++){
   const left=s.tape[(s.head-i+N)%N]
   if(left.t<=time){
     const u=clamp((time-left.t)/max(.000001,right.t-left.t))
     out.lerpVectors(left.x,right.x,u)
     course.lerpVectors(left.f,right.f,u).normalize()
     return
   }
   right=left
 }
 out.copy(right.x);course.copy(right.f)
}
export function sweepShot(cam,p,pos,dir,view){
 const s=p.sweep,d=s.d,elapsed=p.t-s.start
 const hit=s.hit,age=hit?p.t-hit.t:-1
 const abort=s.abort!==null
 const out=abort?blend((p.t-s.abort)/.36):hit?blend((age-.23)/.445):0
 const active=blend(elapsed/(d.duration*.39))*(1-out)
 const far=view===2,scale=(far?1.32:1)*max(1,1.43/cam.aspect)
 const follow=V(),f=V()
 behind(s,p.t-.105,follow,f)
 const tail=follow.sub(pos)
 const lag=tail.length()
 tail.multiplyScalar(43/(lag+43))
 const side=V(-f.z,0,f.x).normalize()
 // The under-wing camera is already on one side of the aircraft.
 // Arc out on that same side rather than flying through the fuselage.
 const lateral=view===3?1:-d.sign
 const approach=blend((d.u-.68)/.32)
 const split=hit?blend(age/.165):0
 const up=V(0,1,0)
 // The view slides outside the arc. Keep the fracture and departing
 // aircraft in the same frame while the aircraft pulls away.
 const focus=pos.clone().addScaledVector(dir,10*(1-approach))
 const offset=pos.clone().addScaledVector(tail,.84)
 offset.addScaledVector(f,-scale*(41+9*approach))
 offset.addScaledVector(side,lateral*scale*(29+14*approach+18*split))
 offset.y+=scale*(23+13*approach+13*split)
 if(hit){
   const wake=hit.x.clone().addScaledVector(hit.v,age).sub(pos)
   // Ease back alongside both jets until the separated airframe ignites.
   // Framing follows their actual separation, including relative velocity.
   const spacing=wake.length()
   wake.multiplyScalar(1/Math.pow(1+(spacing/228)**6,1/6))
   focus.addScaledVector(wake,.57*split)
   offset.addScaledVector(wake,.74*split)
   const spread=wake.length()*split*scale
   offset.addScaledVector(side,lateral*spread*.47)
   offset.y+=spread*.23
 }
 const zoom=sin(PI*d.u)**2
 offset.y=max(offset.y,terrain(offset.x,offset.z)+3)
 const normal=cam.position.clone()
 // Blend aim points rather than Euler angles: a camera which turns too
 // early would lose the blade on the outside of the curve.
 const aim=cam.getWorldDirection(V()).multiplyScalar(normal.distanceTo(pos)).add(normal)
 cam.position.lerp(offset,active)
 cam.up.lerp(up,active).normalize()
 aim.lerp(focus,active)
 cam.fov+=(46+zoom*14+split*5-cam.fov)*active
 const lead=s.lead
 if(lead&&elapsed<.19){
   const k=1-blend(elapsed/.19)
   const last=pos.clone().add(lead.offset)
   cam.position.lerp(last,k);cam.up.lerp(lead.up,k).normalize()
   aim.lerp(last.addScaledVector(lead.ray,lead.offset.length()),k)
   cam.fov+=(lead.fov-cam.fov)*k
 }
 cam.position.y=max(cam.position.y,terrain(cam.position.x,cam.position.z)+(view===3?.65:1.85))
 if(s.origin===1){
   const push=blend((age-.47)/.4)
   cam.position.lerp(pos,.46*push)
   aim.lerp(pos.clone().addScaledVector(dir,4),push)
 }
 cam.lookAt(aim)
 if(age>=.17){
   const q=age-.17
   cam.translateX(d.sign*.36*sin(49*q)*exp(-13*q))
   cam.fov+=1.1*sin(38*q)*exp(-11*q)
 }
 // The chase catches the airframe before the pilot sees the coaming.
 const returning=abort?blend((p.t-s.abort-.19)/.24):hit?blend((age-.625)/.29):0
 if(s.origin===1){
   const initial=(lead?.seat??1)*(1-blend(elapsed/.19))
   s.seat=initial+(1-initial)*returning
 }
 return s.origin===1?returning>=1:out>=1
}

// Only draw the second viewpoint during the two short optical transitions.
// Both passes read the same physics step. No frozen screenshot or camera
// travelling through solid canopy surfaces.
export function cockpitDissolve(){
 const scene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const frame={value:null},alpha={value:0},size=new T.Vector2()
 const mat=new T.ShaderMaterial({
   uniforms:{image:frame,alpha},depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
   vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 v;uniform sampler2D image;uniform float alpha;
   void main(){
     vec2 p=v-.5;
     float rush=4.*alpha*(1.-alpha);
     vec3 col=vec3(0.);
     for(int i=0;i<6;i++)col+=texture2D(image,.5+p*(1.-rush*float(i)*.013)).rgb;
     gl_FragColor=vec4(col/6.,alpha);
   }`
 })
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return (renderer,seat,drawSeat)=>{
   renderer.getDrawingBufferSize(size)
   if(frame.value?.image.width!==size.x||frame.value?.image.height!==size.y){
     frame.value?.dispose()
     frame.value=new T.FramebufferTexture(size.x,size.y)
     frame.value.magFilter=frame.value.minFilter=T.LinearFilter
     frame.value.generateMipmaps=false
   }
   renderer.copyFramebufferToTexture(frame.value)
   drawSeat()
   alpha.value=1-seat
   renderer.render(scene,ortho)
 }
}
