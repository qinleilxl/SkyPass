import * as T from 'three'
import {glow} from './jet'
import {rand} from './world'
import {bladeWake} from './stand/m11/edgeLight'
import atlas from './build/edge.json'
const V=(...a)=>new T.Vector3(...a),R=rand(661)
const flat=color=>new T.MeshBasicMaterial({color})
export const route=[[0,119,-620],[0,121,-1300],[122,172,-2070],[342,250,-2830],[285,187,-3580],[22,133,-4330],[-346,138,-5100],[-635,225,-5860],[-531,253,-6640],[-143,185,-7350],[197,124,-8120],[355,106,-8920],[97,145,-9710],[-240,245,-10500]].map(p=>V(...p))
export const radius=112
export function portals(scene,course=route,origin=V(0,route[0].y,0)){
 const ring=new T.RingGeometry(radius-1.55,radius,144),edge=new T.RingGeometry(radius-6.1,radius-5.1,144)
 const marks=new T.RingGeometry(radius+.8,radius+6.6,9,1,-.074,.148)
 const aura=new T.RingGeometry(radius-11,radius+12,144)
 const group=new T.Group()
 scene.add(group)
 const arr=course.map((point,i)=>{
  const g=new T.Group()
  g.position.copy(point)
  g.lookAt(course[i-1]||origin)
  group.add(g)
  const m=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false})
  const rim=m.clone()
  g.add(new T.Mesh(ring,m),new T.Mesh(edge,rim))
  const glow=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms:{gain:{value:1}},
   vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;uniform float gain;void main(){gl_FragColor=vec4(.12,.84,1.,gain*.4*exp(-.38*abs(length(v)-111.)));}`})
  g.add(new T.Mesh(aura,glow))
  for(let j=0;j<12;j++){const t=new T.Mesh(marks,m);t.rotation.z=j*Math.PI/6;g.add(t)}
  return {g,m,rim,glow}
 })
 return (which,t)=>{
  group.visible=which>=0
  for(let i=0;i<arr.length;i++){
   const {g,m,rim,glow}=arr[i],d=i-which
   g.visible=d>=0&&d<3
   m.color.set(d?0xd9fbff:0x50faff)
   m.opacity=d?.52/d:1
   rim.opacity=d?.1:.62
   glow.uniforms.gain.value=d?.21:1.1+.35*Math.sin(t*4)
  }
 }
}
import {interceptor} from './interceptor'
import {cutBursts} from './cutBurst'
export function squad(scene){
 return Array.from({length:4},(_,i)=>{
   const model=interceptor(),g=model.g
   const muzzle=glow(0xff3311,11,.89)
   muzzle.position.set(0,-1.28,1.95);muzzle.visible=false;g.add(muzzle)
   scene.add(g);g.visible=false
   return {g,i,model,muzzle,pos:g.position,vel:V(),alive:false}
 })
}
export function effects(scene){
 const blade=bladeWake(scene,atlas)
 const explosions=[],rays=[],sparks=[],wake=[],tails=[]
 const colors=[0xff9631,0x43eaff,0xff3215]
 const raygeo=new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2)
 for(let i=0;i<40;i++){
  const g=new T.Mesh(raygeo,flat(0xffffd7))
  g.material.transparent=true;g.material.depthWrite=false
  g.visible=false;scene.add(g);rays.push(g)
 }
 for(let i=0;i<3;i++){const obj=glow(0xff8933,50,1);scene.add(obj);obj.visible=false;explosions.push(obj)}
 const shard=new T.OctahedronGeometry(1,0)
 for(let i=0;i<84;i++){
    const hot=i%4!==0,obj=new T.Mesh(shard,flat(hot?(i%3?0xff9421:0xffdf7d):0x373e46))
    obj.visible=false;scene.add(obj)
    if(hot)Object.assign(obj.material,{transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    obj.userData={v:V(),hot};sparks.push(obj)
 }
 for(const s of [-1,1]){
  const g=new T.BufferGeometry(),arr=new Float32Array(38*6),indices=[],alpha=[]
  for(let i=0;i<38;i++){
   alpha.push((1-i/37)**1.7,(1-i/37)**1.7)
   const j=i*2;if(i)indices.push(j-2,j-1,j,j-1,j+1,j)
  }
  g.setAttribute('position',new T.BufferAttribute(arr,3));g.setIndex(indices)
  g.setAttribute('a',new T.Float32BufferAttribute(alpha,1))
  g.setAttribute('edge',new T.Float32BufferAttribute(Array.from({length:76},(_,i)=>i%2?1:-1),1))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{strength:{value:.3},filled:{value:1}},
    vertexShader:`attribute float a,edge;varying vec2 st;void main(){st=vec2(a,edge);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float strength,filled;
    void main(){
      float y=abs(st.y),core=exp(-y*y*32.);
      float alpha=(1.-smoothstep(.08,1.,y))*.69+.62*core;
      vec3 rgb=vec3(.87,.97,1.);
      gl_FragColor=vec4(rgb,alpha*st.x*strength*smoothstep(1.-filled,1.135-filled,st.x));
    }`})
  mat.forceSinglePass=true
  const line=new T.Mesh(g,mat);line.frustumCulled=false;scene.add(line);tails.push({s,line,history:[],arr})
 }
 let at=0,burst=0
 const cuts=cutBursts(scene)
 // A pooled trail of heat, burning oil and decoys. These live in world
 // space so a damaged engine draws its actual path through the turn.
 const smokeMap=new T.DataTexture(new Uint8Array(64*64*4),64,64)
 for(let i=0;i<4096;i++){
   const d=Math.hypot((i%64-31.5)/32,((i>>6)-31.5)/32)
   const alpha=Math.max(0,1-d*d*(.84+.27*R()))**2
   smokeMap.image.data.set([255,255,255,Math.min(255,alpha*(202+R()*54))],i*4)
 }
 smokeMap.magFilter=T.LinearFilter;smokeMap.needsUpdate=true
 const smoke=Array.from({length:54},()=>{
   const puff=new T.Sprite(new T.SpriteMaterial({map:smokeMap,color:0x232433,depthWrite:false}))
   scene.add(puff);puff.visible=false;return puff
 })
 const flames=Array.from({length:19},()=>{
   const flame=glow(0xff9137,9,1)
   scene.add(flame);flame.visible=false;return flame
 })
 let smokeAt=0,flareAt=0
 function puff(point,vel,hot,size,life){
   const o=hot?flames[flareAt++%flames.length]:smoke[smokeAt++%smoke.length]
   o.visible=true;o.position.copy(point);o.material.rotation=R()*Math.PI
   o.userData={vel,life,max:life,size,hot}
   o.scale.setScalar(size);o.material.opacity=hot?1.45:.57
 }
 return {
  blade,
  leak(p,v,strength){
   puff(p,v.clone().multiplyScalar(.17).add(V(0,4+R()*7,0)),false,(4.6+R()*4)*strength,.93+R()*.48)
   if(strength>.8&&R()<.45)puff(p,v.clone().multiplyScalar(.37),true,6+6*R(),.18)
  },
  flare(b){
   for(const s of [-1,1])for(let i=0;i<3;i++){
     const v=V(s*(27+i*15),17-21*i,-33).applyQuaternion(b.g.quaternion).addScaledVector(b.vel,.24)
     puff(b.pos,v,true,12+4*R(),1.1+.51*R())
   }
  },
  strike(p,v){
   puff(p,v.clone().multiplyScalar(.71),true,19,.18)
   for(let i=0;i<5;i++){
     const to=p.clone().add(V(R()-.5,R()-.5,R()-.5).multiplyScalar(14)).addScaledVector(v,-.038)
     this.beam(p,to,0,.105+.078*R(),.13)
   }
  },
  beam(from,to,kind,width,life){
   const g=rays[at++%rays.length];g.visible=true;g.userData={life,max:life}
   g.position.copy(from).lerp(to,.5);g.lookAt(to)
   g.material.color.set(colors[kind]);g.material.opacity=1;g.scale.set(width,width,from.distanceTo(to))
  },
  split:cuts.split,cutState:cuts.cutState,seekCuts:cuts.seekCuts,
  explode(p,slash=false){
   const g=explosions[burst++%3];g.position.copy(p);g.visible=true
   g.userData={life:slash?.28:.64,slash}
   for(const obj of sparks){
    const a=obj.userData,sz=(slash?.46:1)*(.5+R())
    a.life=a.max=(a.hot?.18+R()*.54:.64+R()*.88)
    obj.visible=true;obj.position.copy(p)
    a.v.set(R()-.5,R()-.5,R()-.5).multiplyScalar(slash?105:140)
    obj.lookAt(p.clone().add(a.v))
    if(a.hot)obj.scale.set(.083*sz,.075*sz,sz*(1.2+R()*3.1))
    else obj.scale.set(.32*sz,.079*sz,.85*sz)
   }
  },
  clear(){
   blade.reset()
   cuts.clear()
   for(const o of [...rays,...explosions,...sparks,...smoke,...flames])o.visible=false
   for(const w of tails){w.history=[];w.line.visible=false}
  },
  update(dt,craft,id,force,eye,heat=0,now){
   if(now!=null)cuts.update(now)
   const advance=o=>{
     if(!o.visible)return
     const a=o.userData,u=Math.max(0,(a.life-=dt)/a.max)
     o.visible=u>0
     a.vel.y+=dt*(a.hot?-31:1.7);o.position.addScaledVector(a.vel,dt)
     o.material.opacity=a.hot?Math.min(1.6,2.3*u):.61*u
     o.scale.setScalar(a.size*(a.hot?.5+.7*u:3-2*u))
   }
   flames.forEach(advance);smoke.forEach(advance)
   for(const o of rays)if(o.visible){o.userData.life-=dt;o.material.opacity=o.userData.life/o.userData.max;o.visible=o.userData.life>0}
   for(const o of explosions)if(o.visible){
    const a=o.userData,x=1-(a.life-=dt)/(a.slash?.28:.64)
    o.material.opacity=(a.slash?1.08:1.84)*(1-x)**2
    o.scale.setScalar(a.slash?19+20*x:70+93*x);o.visible=x<1
   }
   for(const o of sparks)if(o.visible){
    const a=o.userData
    o.visible=(a.life-=dt)>0
    a.v.y-=41*dt;o.position.addScaledVector(a.v,dt)
    if(a.hot)o.material.opacity=Math.max(a.life/a.max,0)
    else{o.rotation.x+=dt*5;o.rotation.y+=dt*2}
   }
   for(const w of tails){
    const p=V(...(id?[12.49*w.s,1.35,-10.2]:[9.32*w.s,0,-6.73])).applyQuaternion(craft.quaternion).add(craft.position)
    const h=w.history
    // Sample wingtip positions in simulation time, independent of render rate.
    if(!h.length){w.previous=p.clone();w.clock=0;h.push(p.clone())}
    const sample=1/54
    w.clock+=dt
    while(w.clock>=sample){
      w.clock-=sample
      h.unshift(p.clone().lerp(w.previous,w.clock/dt))
      if(h.length>37)h.pop()
    }
    w.previous.copy(p)
    w.line.visible=force>.04
    if(!w.line.visible)continue
    w.line.material.uniforms.strength.value=.69*force*(1-.92*heat)
    w.line.material.uniforms.filled.value=1.-(1.-h.length/37)**1.7
    for(let i=0;i<38;i++){
     const a=i?h[Math.min(h.length-1,i-1)]:p
     const tangent=(i>1?h[Math.min(h.length-1,i-2)]:p).clone().sub(h[Math.min(h.length-1,i+1)])
     const side=a.clone().sub(eye).cross(tangent).normalize().multiplyScalar((.105+i*.033)*(1+heat*1.23))
     const q=i===0?p:a
     q.clone().sub(side).toArray(w.arr,i*6);q.clone().add(side).toArray(w.arr,i*6+3)
    }
    w.line.geometry.attributes.position.needsUpdate=true
   }
  }
 }
}
