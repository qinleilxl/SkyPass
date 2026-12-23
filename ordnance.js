import * as T from 'three'
import {rand} from './world'
// Kestrel v17 effects13, adapted to Three shader uniforms
const optical=`varying vec2 st; uniform vec3 data;
uniform float gain;uniform sampler2D randoms;
float noise(vec2 p){vec2 a=fract(p);return texture2D(randoms,(floor(p)+.5+a*a*(3.-2.*a))/256.).r;}
float field(vec2 p){
 mat2 m=mat2(1.78,1.36,-1.36,1.78);
 return .52*noise(p)+.269*noise(m*p)+.14*noise(m*m*p)+.071*noise(m*m*m*p);
}
void main(){
 float t=st.x, y=st.y, k=data.x,time=data.y,bright=data.z;
 vec3 rgb; float a;
 if(k<.5){
   // Translucent cooling wake with billowing edges and a thinner core.
   float j=field(vec2(10.*t-time*3.1,2.7*y+time*.71))-.5;
   float r=abs(y+j*(.24+t*.4))/(.13+.74*sqrt(t));
   float fog=field(vec2(28.*t-time*5.,5.*y+time*.51));
   float ex=exp(-4.*r*r)*(.64+1.75*j+.68*fog);
   a=clamp(ex*bright*smoothstep(0.,.08,t)*(1.-smoothstep(.19,1.,t)),0.,.83);
   rgb=vec3(.91,.924,.965)*(.74+fog*.54+1.48*j);
 }else if(k<1.5){
   float f=field(vec2(12.*t-time*16.,4.*y+.41*time))-.5;
   float j=field(vec2(4.*t-11.5*time,9.*y+time))-.5;
   float r=abs(y+.11*f*t)/(.225+.267*t+.32*f*t);
   float x=t*(1.34-.76*f-.47*j);
   float line=exp(-r*r*3.5)*max(0.,1.-x)*1.43;
   float plume=exp(-r*r*1.35)*(1.-smoothstep(.16,1.,t))*(.59+f*.68+j*.32);
   a=clamp((line+plume)*bright,0.,1.);
   rgb=mix(vec3(4.26,.505,.036),vec3(13.,7.51,2.467),smoothstep(.06,.86,line))*bright;
   rgb+=vec3(6.,9.,14.)*exp(-19.*t-1.81*r*r);
 }else if(k<2.5){
   // Unbroken white filament, cyan sheath and a soft optical bloom.
   float dy=max(.075,.51*fwidth(y));
   float beam=1.-smoothstep(.0,.183+dy,abs(y));
   float halo=exp(-7.6*y*y);
   a=bright*(.62*halo+.78*beam)*(1.-smoothstep(.93,1.,t));
   rgb=mix(vec3(.022,1.93,9.82),vec3(13.,21.,28.),beam*beam);
 }else if(k<3.5){
   float r2=dot(vec2((t-.5)*2.,y),vec2((t-.5)*2.,y));
   a=bright*exp(-6.*r2)*(1.-smoothstep(.46,1.,r2));
   rgb=vec3(7.,1.62,.169);
 }else if(k<4.5){
   float r2=dot(vec2(t*2.-1.,y),vec2(t*2.-1.,y));
   float c=exp(-82.*r2);
   a=bright*(.46*exp(-6.4*r2)+.98*c)*(1.-smoothstep(.68,1.,r2));
   rgb=mix(vec3(.019,2.03,10.7),vec3(13.,28.,33.),c);
 }else{
   vec2 p=vec2(t*2.-1.,y);float r=length(p);
   float f=field(p*3.+time*vec2(-1.7,.2));
   a=clamp((1.-smoothstep(.05,1.,r+f*.38-.19))*bright*f,0.,.83);
   rgb=vec3(.73,.745,.752)*(.33+.78*f);
 }
 if(a<.001)discard;
 gl_FragColor=vec4(sqrt(rgb*gain),clamp(a,0.,1.));
}`
// The K-17 emitters are ~2.4 m from the pilot, inside the world's 5.5 m
// near plane. Split each edge at the plane. Only the inboard segment gets
// depth clamped, preserving the projected muzzle, aim and far occlusion.
const seatBeam=`varying vec2 st;
void main(){
 vec4 a=projectionMatrix*(modelViewMatrix*vec4(0.,position.y,0.,1.));
 vec4 b=projectionMatrix*(modelViewMatrix*vec4(1.,position.y,0.,1.));
 float u=position.x;
 if(u==.5){
   float da=a.z+a.w, db=b.z+b.w;
   u=da*db<0.?da/(da-db):0.;
 }
 st=vec2(u,position.y);
 gl_Position=mix(a,b,u);
 gl_Position.z=max(gl_Position.z,-gl_Position.w);
}`
const V=(...a)=>new T.Vector3(...a)
export function weaponFX(scene,planes){
 const rng=rand(47),noise=new T.DataTexture(Uint8Array.from({length:65536},()=>rng()*256),256,256,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const strip=new T.PlaneGeometry(1,2).translate(.5,0,0)
 const splitStrip=new T.PlaneGeometry(1,2,2,1).translate(.5,0,0)
 function ray(parent,kind,seat=false){
   const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:kind===0?T.NormalBlending:T.AdditiveBlending,uniforms:{gain:{value:.54},data:{value:V(kind,0,1)},randoms:{value:noise}},
    vertexShader:seat?seatBeam:`varying vec2 st;void main(){st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:optical})
   m.forceSinglePass=true
   const g=new T.Mesh(seat?splitStrip:strip,m);parent.add(g);g.visible=false;g.frustumCulled=false
   return (a,b,r,time,power)=>{
     g.visible=power>.001
     if(!g.visible)return
     const x=b.clone().sub(a),n=x.length();x.normalize()
     const y=x.clone().cross(eye.clone().sub(a)).normalize()
     g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))
     g.position.copy(a);g.scale.set(n,r,1);m.uniforms.data.value.set(kind,time,power)
   }
 }
 let eye
 const bundle=new T.Group(),rocket=new T.Group(),fire=ray(bundle,1),smoke=ray(bundle,0)
 const rays=[ray(bundle,2),ray(bundle,2)],flashes=[ray(bundle,4),ray(bundle,4)]
 const seatRays=[ray(bundle,2,true),ray(bundle,2,true)]
 const pulses=planes[1].hard.pulse.map(({p,ix},i)=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix)
   const m=new T.Mesh(g,new T.MeshBasicMaterial({color:i?0xe7ffff:0x29dfff,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide}))
   bundle.add(m);return m
 })
 const darts=planes[0].hard.racks.map((c,i)=>{
   let m=planes[0].root.getObjectByName('dart'+(i+1)).clone()
   m.position.set(...c).negate();rocket.add(m);return m
 })
 scene.add(bundle);bundle.add(rocket)
 // A short trail follows the dart through its turns.
 const zaxis=V(0,0,1),smokeTail=Array.from({length:10},()=>ray(bundle,0))
 let trail=[]
 return {clear(){bundle.visible=false;trail=[]},update(p,q,id,t,missile,camera,inSeat=false){
   bundle.visible=true;eye=camera.position
   rocket.visible=!!missile
   const origin=V(),fwd=V(0,0,1)
   if(missile){
     rocket.position.copy(missile.at);rocket.quaternion.setFromUnitVectors(zaxis,missile.v)
     darts.forEach((o,j)=>o.visible=j===missile.i)
     origin.copy(missile.at).addScaledVector(missile.v,-1.09)
     fwd.copy(missile.v).negate()
     if(!trail.length||trail[0].distanceTo(origin)>11)trail.unshift(origin.clone())
     if(trail.length>11)trail.pop()
   }else trail=[]
   fire(origin,origin.clone().addScaledVector(fwd,4.7),.62,t,missile?1:0)
   smoke(origin,origin.clone().addScaledVector(fwd,21),1.25,t,missile?.74:0)
   for(let j=0;j<10;j++)smokeTail[j](trail[j],trail[j+1],.81+j*.23,t+j,trail.length>j+1?.56-.047*j:0)
   const k=p.flash||0,nearGuns=inSeat&&id===0
   const v=V(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(id?1.9:.96)
   for(const i of [0,1]){
    const a=planes[id].hard.gun[i],on=a&&k>0
    let start=on?V(...a).applyQuaternion(q.quaternion).add(q.position):null
    rays[i](start,p.impact,id?(p.big?2.1:.77):.42,t,on&&!nearGuns?k:0)
    seatRays[i](start,p.impact,.16,t,on&&nearGuns?k:0)
    // Muzzle blooms are hidden behind the coaming. The cockpit already
    // lights the panel from p.flash, including when skimming the water.
    const bloom=on&&!nearGuns
    flashes[i](bloom?start.clone().sub(v):null,bloom?start.clone().add(v):null,v.length(),t,bloom?k:0)
    const ob=pulses[i]
    ob.visible=!!id&&k>0
    if(ob.visible){ob.position.set(...planes[1].hard.gun[0]).applyQuaternion(q.quaternion).add(q.position);ob.lookAt(p.impact);ob.scale.set(p.big?2:1,p.big?2:1,1);ob.material.opacity=k}
   }
 }}
}
