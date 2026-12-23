// Two inertial wrecks per cut. Everything is a closed-form function of the
// contact time: slow motion, pause and dragging the recorder agree exactly.
import * as T from 'three'
import {interceptorWing} from './interceptor'
import {glow} from './jet'
import {rand} from './world'
import {bladeBreak} from './sound'

const crack=.09,blast=.17,lifetime=2.45
const {exp,min,max}=Math
const run=(dt,k)=>(1-exp(-dt*k))/k
const idle=Object.freeze([])

// Static quad seeds, in the interceptor's local axes. Two transparent draws
// per active burst, independent of the number of sparks and billows.
function spray(smoke){
 const random=rand(smoke?337:211),xyz=[],start=[],speed=[],profile=[],indices=[]
 function add(x,y,z,dx,dy,dz,when,life,width,kind){
   const j=xyz.length/3
   for(let i=0;i<4;i++){
     xyz.push(i&1?1:-1,i&2?1:-1,0)
     start.push(x,y,z)
     speed.push(dx,dy,dz)
     profile.push(when,life,width,kind)
   }
   indices.push(j,j+1,j+2,j+1,j+3,j+2)
 }
 if(smoke){
   // Cooler outer rolls first, incandescent core last. Let the rupture
   // travel along the fuel lines instead of flashing a uniform sphere.
   for(let i=0;i<17;i++){
     const side=i%2?1:-1,a=i*2.39996,r=6+random()*22
     add(side*(.2+random()*2),.1,random()*7-5,side*r,7+Math.sin(a)*r,Math.cos(a)*r,
          blast+.013+.048*random(),.66+.65*random(),2.8+random()*3.1,i*.143)
   }
   add(0,0,-.4,0,4,0,blast,.68,7.4,3.3)
 }else{
   for(let i=0;i<132;i++){
     const side=i%2?1:-1,fan=i<44,chip=i>=116
     const a=6.283*random(),v=fan?42+random()*83:22+random()*111
     const when=fan?crack+random()**2*.052:blast+random()**2*.048
     add(side*random()*.75,random()-.5,random()*7-4,
         side*v*(fan?.15+random()*.55:.31+random()*.66),
         v*(fan?.66:.83)*Math.sin(a),v*(Math.cos(a)*(fan?.63:.81)-.36),
         when,fan?.1+random()*.18:.27+random()*.42,
         (chip?.18:fan?.088:.119)*(.54+random()),chip?2:fan?0:1)
   }
 }
 const g=new T.BufferGeometry()
 g.setIndex(indices)
 for(const [name,values,n] of [['position',xyz,3],['origin',start,3],['kick',speed,3],['profile',profile,4]])
   g.setAttribute(name,new T.Float32BufferAttribute(values,n))
 return g
}

// A tileable random lattice. Sample the same field at several scales as
// the front expands, keeping the hot perimeter attached to the smoke.
function texture(){
 const r=rand(1780),data=Uint8Array.from({length:128*128},()=>Math.floor(r()*256))
 const t=new T.DataTexture(data,128,128,T.RedFormat)
 t.minFilter=t.magFilter=T.LinearFilter
 t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true
 return t
}

const vertex=`
 attribute vec3 origin,kick;
 attribute vec4 profile;
 uniform float elapsed,phase;
 uniform vec3 drift;
 varying vec2 coord;
 varying float u,kind;
 void main(){
   float dt=elapsed-profile.x;
   u=dt/profile.y;
   kind=profile.w;
   coord=position.xy;
   if(dt<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   #ifdef BILLOW
     float drag=5.6,gravity=9.;
   #else
     float drag=kind<1.5?3.7:1.47,gravity=-24.;
   #endif
   // The emitter was still moving at rupture. Carry its velocity along
   // with each fragment and integrate a different drag for each medium.
   float slip=exp(-dt*drag);
   vec3 viewUp=viewMatrix[1].xyz;
   vec3 v=mat3(modelViewMatrix)*kick+drift;
   vec3 p=(modelViewMatrix*vec4(origin,1.)).xyz+v*((1.-slip)/drag)-drift*dt
          +viewUp*(gravity*dt*dt*.5);
   #ifdef BILLOW
     float radius=profile.z*(.24+.76*(1.-exp(-dt*14.))+.58*u);
     p.xy+=coord*radius;
     kind+=phase;
   #else
     vec2 axis=(v*slip-drift*.44+viewUp*(gravity*dt)).xy;
     float speed=length(axis);
     axis=speed>.0001?axis/speed:vec2(1.,0.);
     // Preserve the front-facing winding of the particle quads as the
     // projected velocity turns, including on the far side of the wreck.
     vec2 side=vec2(-axis.y,axis.x);
     float tail=kind<1.5?min(3.3,speed*min(.028,dt)):.46;
     float radius=max(profile.z,-p.z*.00119);
     p.xy+=axis*(coord.x*tail)+side*coord.y*radius*(1.-.5*u);
   #endif
   gl_Position=projectionMatrix*vec4(p,1.);
 }`
const tongues=`
 varying vec2 coord;
 varying float u,kind;
 uniform sampler2D grain;
 void main(){
   float d=dot(coord,coord);
   if(d>1.)discard;
   vec2 uv=(coord*2.3+vec2(kind*131.,kind*39.-u*3.9))*(1./128.);
   float n=texture2D(grain,uv).r*.49
          +texture2D(grain,uv*2.28+u*.009).r*.29
          +texture2D(grain,uv*5.41).r*.14
          +texture2D(grain,uv*12.49).r*.08;
   float mass=.82-1.28*d+(n-.53)*1.67;
   float cover=smoothstep(-.25,.55,mass)*smoothstep(0.,.036,u)*(1.-smoothstep(.36,1.,u));
   float heat=max(0.,1.23-u*3.38-.52*d+.92*(n-.57));
   vec3 soot=mix(vec3(.027,.022,.021),vec3(.15,.131,.125),clamp(n+.31*coord.y,0.,1.));
   vec3 fire=vec3(12.*heat*heat,3.08*pow(heat,3.7),.63*pow(heat,6.));
   gl_FragColor=vec4((soot+fire)*cover*.77,cover*.77);
 }`
const cinders=`
 varying vec2 coord;
 varying float u,kind;
 void main(){
   float body=max(0.,1.-abs(coord.y)-coord.x*coord.x);
   float opacity=body*(1.-u)*(1.-u);
   if(kind>1.5){
     gl_FragColor=vec4(mix(vec3(1.6,.19,.018),vec3(.046,.04,.039),smoothstep(.01,.34,u))*opacity,opacity);
   }else{
     vec3 hot=kind<.5?vec3(11.,6.4,2.26):vec3(14.,3.9,.36);
     gl_FragColor=vec4(mix(hot,vec3(7.,.64,.018),u)*opacity*(1.+.65*coord.x),0.);
   }
 }`

function pool(scene,grain,billows,embers){
 const root=new T.Group()
 root.name='Interceptor / delayed fracture';root.visible=false;scene.add(root)
 const halves=[-1,1].map(side=>{
   const wing=interceptorWing(side)
   const cap=new T.BufferGeometry()
   cap.setAttribute('position',new T.Float32BufferAttribute(wing.geometry.userData.centre,3))
   const inside=new T.Mesh(cap,new T.MeshBasicMaterial({side:T.DoubleSide}))
   const nozzle=glow(0xff5b1b,7,.74)
   nozzle.position.set(side*2.12,-.31,-6.87)
   wing.add(inside,nozzle);root.add(wing)
   return {side,wing,inside,nozzle}
 })
 const uniforms={elapsed:{value:0},phase:{value:0},drift:{value:new T.Vector3()},grain:{value:grain}}
 const mesh=(geo,fragmentShader,smoke)=>{
   const mat=new T.ShaderMaterial({uniforms,defines:smoke?{BILLOW:1}:{},vertexShader:vertex,
     fragmentShader,transparent:true,premultipliedAlpha:true,depthWrite:false})
   const cloud=new T.Mesh(geo,mat)
   cloud.frustumCulled=false
   cloud.renderOrder=smoke?1:2
   // Geometry covers many independently moving fragments. Transform
   // inherited velocity once per camera rather than once per fragment.
   cloud.onBeforeRender=(_,scene,camera)=>{
     uniforms.drift.value.copy(root.userData.cut.vel).applyMatrix3(basis.setFromMatrix4(camera.matrixWorldInverse))
   }
   root.add(cloud)
   return cloud
 }
 const basis=new T.Matrix3(),fire=mesh(billows,tongues,true),spark=mesh(embers,cinders,false)
 const core=glow(0xff8127,23,1),halo=glow(0xff5716,47,1)
 root.add(core,halo)
 const offset=new T.Vector3()
 function show(event,age){
   const shock=max(0,age-blast)
   const part=max(0,age-.064)
   const spread=part-run(part,18)
   const loosen=run(shock,.91)
   const flash=age<blast?0:exp(-shock*11)
   const slit=min(1,age*42)*exp(-part*3.1)
   root.visible=true;root.userData.cut=event
   root.position.copy(event.pos).addScaledVector(event.vel,age)
   root.quaternion.copy(event.q)
   uniforms.elapsed.value=age;uniforms.phase.value=event.phase
   spark.visible=age>=crack&&age<blast+.75
   fire.visible=age>=blast&&age<blast+1.4
   core.visible=halo.visible=flash>.006
   core.material.opacity=4.9*flash;halo.material.opacity=1.24*flash
   core.scale.setScalar(15+48*shock);halo.scale.setScalar(41+81*shock)
   // Tumbling masses keep most of their inertia after the blast, whereas
   // the ejected gas loses it rapidly. Gravity is applied in world space.
   offset.copy(event.vel).multiplyScalar(run(shock,.32)-shock)
   offset.y-=12*part*part
   offset.applyQuaternion(event.inv)
   for(const {side,wing,inside,nozzle} of halves){
     wing.material.userData.livery.value.copy(event.livery)
     wing.material.emissive.setRGB(.21*slit+1.27*flash,.048*slit+.26*flash,.023*flash)
     inside.material.color.setRGB(.066+slit*4.3+flash*2,.034+slit*.77+flash*.46,.026+.051*slit)
     nozzle.material.opacity=.76*exp(-part*18)
     nozzle.visible=part<.25
     wing.position.set(side*(12*spread+24*loosen),side*(5*spread+9*loosen),side*loosen*3).add(offset)
     wing.rotation.set((1.7+side*.85)*loosen,side*.96*loosen,side*(1.39*spread+2.88*loosen))
   }
 }
 return {show,hide(){root.visible=false;root.userData.cut=null}}
}

export function cutBursts(scene){
 const grain=texture(),clouds=spray(true),sparks=spray(false)
 const groups=[pool(scene,grain,clouds,sparks),pool(scene,grain,clouds,sparks)]
 let events=idle,now=-Infinity
 function split(b,t,sign=1){
   const q=b.g.quaternion.clone()
   const event={t,slot:b.i,sign,pos:b.pos.clone(),q,inv:q.clone().invert(),vel:b.vel.clone(),
     phase:(t*.752)%1,livery:b.model.halves[0].material.userData.livery.value.clone()}
   for(const value of [event.pos,event.vel,event.q,event.inv,event.livery,event])Object.freeze(value)
   events=Object.freeze(events.length?[events.at(-1),event]:[event])
 }
 function sample(history,clock,live){
   for(let i=0;i<2;i++){
     const event=history[i],age=event?clock-event.t:-1
     if(age<0||age>=lifetime){groups[i].hide();continue}
     groups[i].show(event,age)
     if(live){
       const before=now-event.t
       if(before<crack&&age>=crack)bladeBreak(event.sign,false)
       if(before<blast&&age>=blast)bladeBreak(event.sign,true)
     }
   }
   now=clock
   events=history
 }
 return {
   split,
   cutState(){return events},
   seekCuts(history,clock){sample(history||idle,clock,false)},
   update(clock){
     if(!events.length)return
     if(clock-events.at(-1).t>=lifetime)events=idle
     sample(events,clock,true)
   },
   clear(){events=idle;now=-Infinity;for(const g of groups)g.hide()}
 }
}
