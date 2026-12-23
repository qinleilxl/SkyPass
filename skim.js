import * as T from 'three'
// A contact patch is a mark in the water, not an emitter locked to the jet.
// Retain the last 1.25 seconds of 90 Hz samples, including short touches
// entirely between frames. The simulation can call deposit more than once
// during a single RAF. Lifetime and throw are in seconds and metres.
export function foamTrail(scene){
 const slots=144,drops=44,n=slots*drops,geom=new T.BufferGeometry()
 const a=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 const b=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
 geom.setAttribute('position',a);geom.setAttribute('spray',b)
 const u={time:{value:0},pixels:{value:1}}
 const points=new T.Points(geom,new T.ShaderMaterial({
  transparent:true,uniforms:u,depthWrite:false,
  vertexShader:`attribute vec4 spray;
   uniform float time,pixels;
   varying float strength;
   void main(){
    float age=time-spray.w;
    if(age<0.||age>1.24||spray.w<=0.){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;strength=0.;return;
    }
    vec3 p=position+spray.xyz*age;
    p.y=max(.038,p.y-9.81*age*age);
    vec4 v=modelViewMatrix*vec4(p,1.);
    float span=mix(.51,1.73,min(1.,age*2.9))*(1.32-.069*spray.y);
    gl_PointSize=clamp(pixels*span/max(1.,-v.z),1.,92.);
    strength=(1.-smoothstep(.06,1.24,age))*(.35-.014*spray.y);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`varying float strength;
  void main(){
   vec2 s=gl_PointCoord-.5;
   gl_FragColor=vec4(.89,.97,1.,strength*(1.-smoothstep(.018,.25,dot(s,s))));
  }`
 }))
 points.frustumCulled=false;points.visible=false;points.renderOrder=2;scene.add(points)
 let owner=null,head=0,until=-1,seed=918
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 function deposit(p,tip,dir,lr,amount,h){
  if(owner!==p){owner=p;b.array.fill(0);head=0}
  for(let i=0;i<drops;i++){
   const width=lr*(.38+random()*6.7),up=i%2===0?random()*.35:random()*(6.9+5.2*amount)
   const travel=-p.speed*h*(i+random())/drops
   const j=head*drops+i
   a.setXYZ(j,tip.x+dir.x*travel+random()-.5,.104+.21*random(),tip.z+dir.z*travel+random()-.5)
   b.setXYZW(j,width*(-dir.z)+dir.x*up,up,width*dir.x+dir.z*up,p.t)
  }
  head=(head+1)%slots;until=p.t+1.24
  a.needsUpdate=b.needsUpdate=true
 }
 function update(camera,p){
   points.visible=!!p&&p===owner&&p.t<=until
   if(!points.visible)return
   u.time.value=p.t;u.pixels.value=innerHeight*.53*camera.projectionMatrix.elements[5]
 }
 return {deposit,update}
}
