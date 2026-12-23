import {cumulus} from './clouds12'
import {occluders} from './dawn'
import * as T from 'three'
export function banks(random){
 const n=48,field=Uint8Array.from({length:n**3},()=>random()*255)
 const tex=new T.Data3DTexture(field,n,n,n)
 Object.assign(tex,{format:T.RedFormat,magFilter:T.LinearFilter,minFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,wrapR:T.RepeatWrapping,needsUpdate:true})
 return tex
}
// Shoreline samples come from the same triangles as the visible islands.
// Zoom filtering is applied to bathymetry, not to a binary alpha test.
export function shelf(){
 const W=1024,H=2048,buf=new Uint8Array(W*H*2)
 function stamp(p){
  for(let i=0;i<p.count;i++){
   const h=p.getY(i);if(h<0)continue
   const u=Math.floor((p.getX(i)+4096)/8),v=Math.floor((p.getZ(i)+12800)/8)
   if(u<0||v<0||u>=W||v>=H)continue
   const k=(u+v*W)*2;buf[k]=255;buf[k+1]=Math.max(buf[k+1],Math.min(255,h/3+1))
  }
 }
 function texture(){
   for(let d of [2,-2])for(let k=d>0?W*2+2:buf.length-W*2-4;k>=W*2+2&&k<buf.length-W*2-2;k+=d){
     const j=k-d*W
     if(buf[k]!==255)buf[k]=Math.max(buf[k],buf[k-d]-13,buf[j]-13,buf[j-d]-18,buf[j+d]-18)
     buf[k+1]=Math.max(buf[k+1],buf[k-d+1]-3,buf[j+1]-3,buf[j-d+1]-4,buf[j+d+1]-4)
   }
   let m=new T.DataTexture(buf,W,H,T.RGFormat)
   Object.assign(m,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,magFilter:T.LinearFilter,needsUpdate:true})
   return m
 }
 return {stamp,texture}
}
export const atmosphere=`
uniform highp sampler3D vapor;
uniform float clock;
${cumulus}
float opticalScale(float h){
  float shallow=1.-.49*smoothstep(260.,1540.,h);
  return shallow*mix(1.,.167,smoothstep(1550.,15400.,h));
}
vec3 seaHorizon(vec3 ray){
  float toward=pow(max(0.,dot(normalize(ray.xz+vec2(.00001)),normalize(sunlight.xz))),4.);
  vec3 low=mix(vec3(.22,.316,.46),vec3(1.15,.75,.41),toward);
  vec3 high=mix(vec3(.191,.326,.511),vec3(.59,.58,.52),toward);
  return mix(low,high,smoothstep(1400.,8900.,cameraPosition.y));
}
vec3 aerial(vec3 rgb,vec3 ray,float dist){
  float f=1.-exp(-dist*.000216*opticalScale(cameraPosition.y));
  float maxRange=mix(23900.,76500.,smoothstep(1200.,12700.,cameraPosition.y));
  return mix(rgb,seaHorizon(ray),mix(f,1.,smoothstep(.61*maxRange,maxRange,dist)));
}
float mass(vec3 p){
 vec3 q=vec3(p.x+clock*9.,p.z,p.y*1.53);
 float d=texture(vapor,q/80800.).r*.64+texture(vapor,q/20800.).r*.26+texture(vapor,q/5900.).r*.10;
 return smoothstep(.47,.77,d)*smoothstep(695.,916.,p.y)*(1.-smoothstep(984.,1335.,p.y));
}
vec3 bank(vec3 rgb,vec3 ray,float dist){
 float y=abs(ray.y)<.00001?.00001:ray.y;
 vec2 edge=(vec2(695.,1335.)-cameraPosition.y)/y;
 float a=max(0.,min(edge.x,edge.y));
 float b=min(min(6900.,dist),max(edge.x,edge.y));
 if(b<=a)return rgb;
 float stepSize=min(b-a,4200.)*.125;
 float trans=1.;
 vec3 scatter=vec3(0.);
 for(int j=0;j<8;++j){
  vec3 q=cameraPosition+ray*(a+(float(j)+.5)*stepSize);
  float m=mass(q);if(m<.003)continue;
  float extinction=(1.-exp(-m*stepSize*.007))*(1.-smoothstep(3700.,6800.,length(q-cameraPosition)));
  float lit=.27+.51*smoothstep(687.,1220.,q.y)+.22*(1.-mass(q+sunlight*168.));
  float phase=pow(max(dot(sunlight,ray),0.),5.);
  vec3 tint=mix(vec3(.083,.118,.204),vec3(.76,.805,.89),lit*lit);
  tint+=vec3(1.64,.81,.32)*lit*phase;
  scatter+=trans*extinction*tint;
  trans*=1.-extinction;
  if(trans<.03)break;
 }
 return scatter+rgb*trans;
}`
export function rainAt(p){
 const r=Math.hypot((p.x+1600)/1970,(p.z+6370)/2080)
 return Math.min(1,Math.max(0,(1-r)*2.4))*Math.min(1,Math.max(0,(1240-p.y)/380))
}


// Apply the same density field to opaque objects on the ground as to the ridge below them.
export function mist(scene,uniforms){
 const materials=new Set()
 scene.traverse(o=>{
   if(!o.isMesh||o.material.isShaderMaterial||materials.has(o.material))return
   const m=o.material;materials.add(m)
   const original=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'weather'
   m.onBeforeCompile=(s,r)=>{
    original(s,r)
    if(m.userData.coating){
      s.uniforms.roofs=uniforms.roofs
      s.uniforms.reflectedSky=uniforms.clouds
    }
    s.uniforms.cityDepth=uniforms.cityDepth;s.uniforms.cityProjection=uniforms.cityProjection
    s.uniforms.clock=uniforms.clock;s.uniforms.sunlight=uniforms.sunlight;s.uniforms.vapor=uniforms.vapor
    s.vertexShader='varying vec3 mistRay;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      mistRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;`)
    const lighting=T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',`
      getDirectionalLightInfo( directionalLight, directLight );
      vec3 onLand=cameraPosition+mistRay;
      float sc=mass(onLand+sunlight*max(0.,(950.-onLand.y)/sunlight.y));
      directLight.color*=(1.-.875*inShadow(onLand))*(1.-.52*sc);`)
    s.fragmentShader=occluders+'varying vec3 mistRay;uniform vec3 sunlight;\n'+atmosphere+'\n'+s.fragmentShader.replace('#include <lights_fragment_begin>',lighting).replace('#include <fog_fragment>',`
      float range=length(mistRay);
      vec3 sight=normalize(mistRay);
      gl_FragColor.rgb=aerial(gl_FragColor.rgb,sight,range);
      if(cameraPosition.y>695.)gl_FragColor.rgb=bank(gl_FragColor.rgb,normalize(mistRay),length(mistRay));`)
   }
 })
}
export function wake(scene,random){
 const a=Float32Array.from({length:1650*3},random),geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(a,3))
 const u={wing:{value:new T.Vector3()},pace:{value:1},strength:{value:0},eye:{value:1},age:{value:0}}
 const spray=new T.Points(geo,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:`
  uniform vec3 wing;uniform float age,pace,strength,eye;
  varying float alpha;
  void main(){
   float a=fract(position.x+age*.86),s=position.y<.5?-1.:1.,n=fract(2.*position.y);
   float z=pace*a+5.,x=s*(3.+n*3.+a*(8.+n*13.)),y=.5+sin(a*3.14159)*(1.+6.*position.z)*strength;
   vec3 p=position.yzx*.51+vec3(-wing.z*x-wing.x*z,y,wing.x*x-wing.z*z);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp((.32+a*4.2)*eye/(-mv.z),1.,94.);
   alpha=strength*(1.-a)*(.18+.33*n);
  }`,fragmentShader:`varying float alpha;void main(){vec2 st=gl_PointCoord-.5;gl_FragColor=vec4(.85,.97,1.,alpha*(1.-smoothstep(.02,.51,length(st))));}`}))
 scene.add(spray);spray.frustumCulled=false
 return (t,pos,fwd,speed)=>{
   spray.visible=pos.y<37&&speed>90
   if(!spray.visible)return
   spray.position.set(pos.x,0,pos.z)
   u.age.value=t;u.pace.value=Math.min(220,speed*.85);u.wing.value.copy(fwd)
   u.eye.value=innerHeight
   u.strength.value=Math.min(1,(speed-90)/100)*Math.min(1,(37-pos.y)/25)
 }
}
