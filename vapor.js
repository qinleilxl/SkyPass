import * as T from 'three'
import {atmosphere} from './weather.js'

// Share density, height, advection and sunlight with the sky and terrain.
// Only mass() is needed here. Three injects the camera and matrix uniforms.
const vertexShader=`
uniform vec3 sunlight, origin, course;
uniform mat3 attitude;
uniform float now, flow, speed, wet, load, pulse, lifting, flex, manta, outside, rush;
attribute vec4 seed;
attribute vec2 family;
varying vec2 uv0;
varying vec4 mist;
varying vec3 noiseCoord;
`+atmosphere+`
void main(){
  float kind=family.x;
  float lr=family.y;
  float a=seed.x,b=seed.y,c=seed.z,d=seed.w;
  vec3 center;
  vec3 along=-course;
  float opacity=0., radius=0., stretch=0.;
  float bankDensity=0.;
  if(origin.y>645. && origin.y<1390.) bankDensity=mass(origin);
  else if(origin.y>3760.&&origin.y<5580.)bankDensity=midCloud(origin);
  float humidity=wet+bankDensity*.72;
  float fine=0.;
  if(kind>4.5){
    // Close, torn cloud fragments. Track finite parcels in world space,
    // then split them over and under the wing in its local frame.
    float cell=55.;
    vec3 delta=mod(seed.xyz*cell+vec3(-9.*clock,0.,0.)-origin,cell)-.5*cell;
    vec3 local=transpose(attitude)*delta;
    float span=mix(9.32,12.49,manta);
    float reach=1.-smoothstep(span*.74,span+3.,abs(local.x));
    float distanceAft=3.-.76*abs(local.x)-local.z;
    float weight=reach*smoothstep(-3.,3.,distanceAft)*(1.-smoothstep(9.,24.,distanceAft));
    float face=local.y>.32?1.:-1.;
    float deflect=weight*(1.-smoothstep(0.,5.,abs(local.y-.32)));
    local.y+=face*deflect*(1.55+1.15*d);
    local.x+=sign(local.x)*deflect*(1.3+.28*max(distanceAft,0.));
    center=origin+attitude*local;
    opacity=outside*bankDensity*rush*(.085+.132*deflect);
    opacity*=(1.-smoothstep(17.,26.,length(delta)))*smoothstep(6.,13.,length(center-cameraPosition));
    radius=1.1+1.48*d;
    stretch=1.+1.88*deflect;
  }else if(kind<2.5){
    // Spanwise stations measured from the two aircraft meshes. Pressure
    // clouds live above the suction side and shed into the slipstream.
    float span=mix(9.32,12.49,manta);
    float u=kind<.5?a:1.;
    float x=mix(2.6,span,u);
    float edge=mix(1.8-.774*x,3.2-.938*x-1.63*pow(u,10.),manta);
    float top=mix(1.08-.101*x,.405+.96*pow(u,5.),manta)+flex*u*u;
    vec3 local;
    if(kind<.5){
      float s=fract(b+flow*.019);
      float chord=mix(5.2,1.15,u);
      local=vec3(lr*x,top+.11+(c-.35)*(.22+.63*s),edge-chord*(s*1.47+.07));
      local.y-=(1.-lifting)*(.5+.44*(1.-u));
      opacity=(.044+.14*load+.125*bankDensity+.085*pulse)*humidity;
      opacity*=smoothstep(0.,.16,s)*(1.-smoothstep(.48,1.,s))*(1.-.85*u*u);
      radius=(.32+.43*d+.25*load)*(.67+.63*s)*(1.-.44*u);
      stretch=.48+1.52*s;
    }else if(kind<1.5){
      // Corkscrew filaments just aft of the tips. The longer path history
      // is already drawn by the game's wingtip ribbons.
      float s=fract(b+flow*.036);
      float theta=6.283185*(a*.39+3.*s-now*1.53);
      float r=(.085+.48*s)*(.66+c*.45);
      local=vec3(lr*(span-.32+cos(theta)*r),top+sin(theta)*r+.09-s*.56,mix(-6.43,-9.92,manta));
      local+=transpose(attitude)*along*(s*18.);
      opacity=(.042+.097*load+.13*bankDensity)*humidity*sin(s*3.14159);
      radius=.105+s*(.34+d*.31);
      stretch=.48+.72*c;
    }else{
      // A short, broken condensation envelope, expanding downstream. No
      // persistent torus while cruising near the speed of sound.
      float angle=(a-.5)*3.14159;
      float s=fract(b+flow*.011);
      float r=(.26+s*.83)*span*(.84+.21*c);
      local=vec3(lr*r*cos(angle),sin(angle)*r*.64,1.1-s*8.5-c*1.65);
      opacity=pulse*(.12+.165*humidity)*smoothstep(0.,.22,s)*(1.-smoothstep(.61,1.,s));
      opacity*=.4+.6*cos(angle);
      radius=(.77+1.44*d)*(.7+.66*s);
      stretch=.3+.9*s;
    }
    center=origin+attitude*local;
    opacity*=outside;
  }else{
    // Droplets and shreds of low cloud are stationary in the air mass.
    // Real camera displacement drives parallax, including side views.
    fine=step(3.5,kind);
    float cell=mix(196.,86.,fine);
    vec3 delta=mod(seed.xyz*cell+vec3(-9.*clock,0.,0.)-cameraPosition,cell)-.5*cell;
    center=cameraPosition+delta;
    float dist=length(delta);
    float gate=(1.-smoothstep(.31,.49,dist/cell))*smoothstep(5.8,12.,dist);
    if(fine<.5){
      float cloud=0.;
      if(center.y>695. && center.y<1335.) cloud=mass(center);
      else if(center.y>3760.&&center.y<5580.)cloud=midCloud(center);
      radius=1.38+6.1*d;
      stretch=radius*(.42+.65*a);
      opacity=(.018*wet+.108*cloud)*(.26+d)*gate;
    }else{
      radius=.018+.044*d;
      // Approximate the short exposure of glints on nearby droplets.
      stretch=speed*(.00039+.00111*d);
      opacity=(.09+.135*d)*gate*humidity;
    }
    opacity*=rush*smoothstep(.1,4.,center.y);
  }
  vec3 eye=(viewMatrix*vec4(center,1.)).xyz;
  vec3 axis=mat3(viewMatrix)*along;
  vec2 motion=axis.xy+eye.xy*axis.z/max(1.,-eye.z);
  float sideSpeed=max(.001,length(motion));
  vec2 tang=sideSpeed<.002?vec2(1.,0.):motion/sideSpeed;
  if(kind>2.5 && kind<4.5){
    float offAxis=length(eye.xy)/max(1.,-eye.z);
    opacity*=smoothstep(.13,.62,offAxis)*(1.-smoothstep(1.1,1.75,offAxis));
  }
  float glare=max(0.,dot(normalize(center-cameraPosition),sunlight));
  mist=vec4(mix(vec3(.74,.87,.995),vec3(1.,.978,.91),.28+pow(glare,4.)*.72),opacity);
  uv0=position.xy;
  noiseCoord=vec3(c,d,a)+vec3(uv0*.045,now*.12+flow*.0007);
  eye.xy+=position.x*vec2(-tang.y,tang.x)*radius+position.y*tang*(radius+stretch*min(sideSpeed,1.5));
  gl_Position=opacity>.0007?projectionMatrix*vec4(eye,1.):vec4(2.,2.,2.,1.);
}
`
const fragmentShader=`
uniform highp sampler3D vapor;
varying vec2 uv0;
varying vec4 mist;
varying vec3 noiseCoord;
void main(){
  float r=dot(uv0,uv0);
  if(r>=1.) discard;
  float f=texture(vapor,noiseCoord).r;
  float cut=clamp(1.-r+.38*(f-.5),0.,1.);
  gl_FragColor=vec4(mist.rgb,mist.a*cut*cut*(.31+1.27*f));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export function atmosphereFX(scene,uniforms){
  const {vapor,sunlight,clock}=uniforms
  const u={vapor,sunlight,clock,origin:{value:new T.Vector3()},course:{value:new T.Vector3()},attitude:{value:new T.Matrix3()}}
  for(const key of ['now','flow','speed','wet','load','pulse','lifting','flex','manta','outside','rush']) u[key]={value:0}
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const seed=[],family=[]
  let state=10271
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  for(const [kind,n] of [320,152,420,156,940,560].entries()){
    for(let i=0;i<n;i++){
      seed.push(rand(),rand(),rand(),rand())
      family.push(kind,i%2?1:-1)
    }
  }
  geometry.instanceCount=family.length/2
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4))
  geometry.setAttribute('family',new T.InstancedBufferAttribute(new Float32Array(family),2))
  const clearCount=geometry.instanceCount-560
  const material=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide})
  material.forceSinglePass=true
  const haze=new T.Mesh(geometry,material)
  haze.name='Boundary layer / airborne moisture'
  haze.visible=false
  haze.frustumCulled=false
  haze.renderOrder=3
  scene.add(haze)
  const e=new T.Euler(),m=new T.Matrix4()
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
  let previous=null,lastTime=-1,lastMach=0,trigger=-10,flow=0
  return (t,camera,pos,dir,speed,p,id,view)=>{
    haze.visible=false
    if(!p || !Number.isFinite(speed)){previous=null;return}
    const now=p.t??t
    const mach=speed/Math.max(299,340-.0038*Math.max(0,pos.y))
    const dt=now-lastTime
    if(p!==previous||dt<0||dt>.65||speed<45){
      trigger=-10
      flow=0
    }else if(dt>0){
      flow+=speed*dt
      if((mach-.993)*(lastMach-.993)<=0 && mach!==lastMach && now-trigger>1.5) trigger=now
    }
    previous=p
    lastTime=now
    lastMach=mach
    if(speed<45 || p.stage!=='air')return
    haze.visible=true
    geometry.instanceCount=clearCount+((pos.y>695&&pos.y<1335||pos.y>3760&&pos.y<5580)&&view!==1?560:0)
    u.origin.value.copy(pos)
    u.course.value.copy(dir).normalize()
    e.set(-p.pitch-(p.alpha||0),Math.PI-p.yaw-(p.drift||0),p.bank+(p.spin||0),'YXZ')
    u.attitude.value.setFromMatrix4(m.makeRotationFromEuler(e))
    const g=p.gLoad??1
    const age=now-trigger
    u.now.value=now
    u.flow.value=flow
    u.speed.value=speed
    u.rush.value=smooth(speed,60,265)
    u.pulse.value=smooth(age,0,.11)*(1-smooth(age,.17,.68))*(1-smooth(Math.abs(mach-1),.11,.31))
    u.wet.value=(.41-.37*smooth(pos.y,1440,7300)+.41*(1-smooth(pos.y,45,1250))+.45*(p.rain||0))*smooth(speed,60,167)
    u.load.value=Math.min(1,.74*smooth(Math.abs(g),1,5.8)+.32*(p.boost||0)+.17*smooth(speed,180,420))
    u.lifting.value=smooth(g,-.7,.7)
    u.flex.value=p.servoFlex||0
    u.manta.value=id?1:0
    u.outside.value=view===1?0:1
  }
}
