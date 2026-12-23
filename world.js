import {cityDetail} from './district13'
import {captureSky,sunColor,cityShadow,occluders} from './dawn'
import {foamTrail} from './skim'
import {atmosphereFX} from './vapor'
import {gorgeX} from './operations'
import {banks,shelf,atmosphere,rainAt,mist,wake} from './weather'
import {lowland} from './estuary'
import {metropolis} from './metropolis'
import {habitat,uplands,debrisMask} from './habitat'
import {base,onField,runway} from './base'
import * as T from 'three'
const V=(...a)=>new T.Vector3(...a)
export const sun=V(-.46,.25,-.854).normalize()
export const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x))
export function rand(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296}
const R=rand(397),grad=Float32Array.from({length:65536},()=>R()*2-1)
function noise(x,z){
 const i=Math.floor(x),j=Math.floor(z)
 let a=x-i,b=z-j;a*=a*(3-2*a);b*=b*(3-2*b)
 const k=i+j*193
 return (grad[k&65535]*(1-a)+grad[(k+1)&65535]*a)*(1-b)+(grad[(k+193)&65535]*(1-a)+grad[(k+194)&65535]*a)*b
}
const haze=`
uniform vec3 sunlight;
uniform samplerCube clouds;
${occluders}
${atmosphere}
const float TAU=6.2831853;
vec3 sky(vec3 d){
 vec3 base=textureLod(clouds,d,.24).rgb;
 float point=clamp(dot(d,sunlight),0.,1.);
 float high=smoothstep(1600.,7900.,cameraPosition.y);
 float zenith=smoothstep(4400.,18800.,cameraPosition.y);
 float sub=d.y+.00000388*max(cameraPosition.y,0.);
 float edge=exp(-abs(sub)*7.);
 vec3 tint=seaHorizon(d);
 vec3 blue=mix(vec3(.051,.139,.287),vec3(.012,.046,.129),zenith);
 vec3 loft=mix(blue,tint*(1.38+.37*edge),exp(-max(0.,sub)*5.6));
 loft+=vec3(1.,.885,.69)*(.23*pow(point,8.)+.66*pow(point,70.)+4.1*pow(point,640.));
 base=mix(base,loft,high);
 base=mix(tint,base,smoothstep(-.144,.024,sub));
 float disk=smoothstep(.999938,.999983,point);
 return base+vec3(1.,.75,.46)*(pow(point,2300.)*7.+disk*65.);
}
`
export const islands=[
 [-2370,-2010,1160,1830,534],[2660,-2470,1310,2230,543],[-2490,-4820,1300,2110,736],[2410,-5580,1310,2350,788],
 [-1030,-7850,960,1540,420],[1900,-8660,1740,1350,650],[-2280,-10400,1400,1380,675],
 [-2620,1850,1590,2000,465],[2890,1100,1600,2070,645],[570,4700,1800,1550,480],[-5000,1300,1370,1960,615],
 [-1430,-1370,332,514,112],[1690,-1320,412,567,197],[1930,-3610,379,690,144],[-440,-5930,235,321,128],
 [1140,-6600,570,520,192],[-1770,-7400,463,680,181],[-290,-8870,146,204,74],[-600,1450,342,540,145]
]
for(let n=0;n<28;n++){
 const t=R()*6.28,r=6400+R()*6200
 let x=Math.cos(t)*r,z=Math.sin(t)*r
 if(Math.abs(x)<3000&&z<0)continue
 islands.push([x,z,R()*1600+1010,R()*1600+1370,680+R()*880])
}
for(let i=0;i<9;i++)for(let s of [-1,1]){
 const z=-2900-750*i
 islands.push([gorgeX(z)+s*778,z,736,1024,536+103*Math.sin(i*4.1+s),s])
}
// Broken offshore ridgelines beyond the original island group.
const offshore=rand(12773)
for(const [x,z,heading,count] of [[-17500,-23100,-.62,7],[23500,-27200,.89,9],[-28000,18100,1.9,6],[32800,26300,-1.2,9],[6100,40300,.11,5],[-11800,-43500,.34,5],[44800,-5500,.65,5]]){
 for(let j=0;j<count;j++){
   const d=3740*(j+.5-count*.5),u=3200*(offshore()-.5),s=.41+offshore()*.67
   islands.push([x+d*Math.cos(heading)-u*Math.sin(heading),z+d*Math.sin(heading)+u*Math.cos(heading),s*(1830+1520*offshore()),s*(1620+1560*offshore()),(400+1420*offshore())*s,0,true])
 }
}
import {ridgeMesh} from './ridgeMesh'
const surveys=new WeakMap()
function outerRange(u,v){return u>6050||u< -8000||v>6350}
function peak(x,z,[u,v,w,d,h,wall,remote]){
 if(wall){
  const dist=(x-gorgeX(z))*wall
  const edge=dist-173-49*noise(x*.0008,z*.003)
  if(edge<0)return -15
  const t=1-Math.hypot((dist-767)/638,(z-v)/d)
  const crag=.19*noise(x*.004,z*.004)+.086*noise(x*.021,z*.014)
  return (t+crag)*h*Math.min(2.15,1+Math.max(0,770-dist)*.002)-11
 }
 const a=(x-u)/w,b=(z-v)/d
 const q=1-Math.sqrt(a*a+b*b)
 if(q<-.25)return -100
 // Only the outer archipelago is re-profiled. The city, carrier approach
 // and canyon retain their original surveyed elevations.
 if(remote||outerRange(u,v)){
  if(q<-.14)return -30
  const px=a*1.63+u*.003,pz=b*1.63+v*.003
  const cx=a+.138*noise(px,pz),cz=b+.136*noise(px-7,pz+17)
  const edge=clamp((q+.14)*3.6)
  const high=1-Math.sqrt(cx*cx+cz*cz)
  const fold=1-Math.abs(noise(3.17*cx+u*.006,2.46*cz+v*.006))
  const ribs=1-Math.abs(noise(8.68*cx+1.5*fold,6.81*cz-pz))
  const side=noise(4.3*cx-1.6*cz+pz,2.2*cx+3.3*cz+px)
  const range=.79*high+.207*side+.31*(fold*fold-.44)+.132*(ribs-.55)
  return (edge*(range+.042*noise(17*cx,17*cz))-.058)*h-2
 }
 let f=0
 for(let j=0;j<7;j++)f+=noise((a+u)*2.96*2**j,(b+v)*2.96*2**j)*.53**j
 return (q*(.93+.19*noise(a*2,b*2))+.34*f*Math.min(1,Math.max(0,q+.38)*1.2)-.11)*h-2
}
function groundAt(x,z,island){
 const grid=surveys.get(island)
 if(!grid)return peak(x,z,island)
 const {n,p}=grid,u=(x-p.getX(0))/(island[2]*2.52)*n,v=(z-p.getZ(0))/(island[3]*2.52)*n
 // Quantised XZ positions vary by millimetres tens of km offshore.
 // Evaluate barycentrics on the actual stored triangle, not a nominal grid.
 let i=(u|0)+(v|0)*(n+1)
 if(x<p.getX(i))i--
 else if(x>p.getX(i+1))i++
 if(z<p.getZ(i))i-=n+1
 else if(z>p.getZ(i+n+1))i+=n+1
 const fx=(x-p.getX(i))/(p.getX(i+1)-p.getX(i)),fz=(z-p.getZ(i))/(p.getZ(i+n+1)-p.getZ(i))
 return fx+fz<=1
    ?p.getY(i)*(1-fx-fz)+p.getY(i+1)*fx+p.getY(i+n+1)*fz
    :p.getY(i+n+2)*(fx+fz-1)+p.getY(i+n+1)*(1-fx)+p.getY(i+1)*(1-fz)
}
export function terrain(x,z){
 let y=onField(x,z)?runway:lowland(x,z)
 for(let a of islands)if(Math.abs(x-a[0])<a[2]*1.2&&Math.abs(z-a[1])<a[3]*1.2)y=Math.max(y,groundAt(x,z,a))
 return y
}
// Topographic lighting is evaluated on the same sampled height grid as the
// terrain. Store openness, a solar horizon mask, and local ridge prominence
// once per vertex. Do not displace the collidable surface.
function relief(geo,n){
 const p=geo.attributes.position,N=n+1,shade=new Float32Array(3*p.count)
 const w=p.getX(1)-p.getX(0),d=p.getZ(N)-p.getZ(0)
 const dz=Math.max(1,Math.round(76/w)),dx=Math.max(1,Math.round(76/d))
 const samples=[]
 for(let r of [32,74,145,233,380,584,839,1150,1510,2030]){
  const x=Math.round(sun.x*r/w),z=Math.round(sun.z*r/d)
  if(x||z)samples.push([x,z,x+z*N,Math.hypot(x*w,z*d)])
 }
 for(let i=0;i<p.count;i++){
   const h=p.getY(i)
   if(h< -30){shade[i*3]=.82;shade[i*3+1]=.56;shade[i*3+2]=.44;continue}
   let x=i%N,z=(i/N)|0,top=0
   const l=p.getY(i-Math.min(x,dz)),r=p.getY(i+Math.min(n-x,dz))
   const b=p.getY(i-Math.min(z,dx)*N),a=p.getY(i+Math.min(n-z,dx)*N)
   const cavity=(4*h-l-r-a-b)/220
   for(let j=0;j<samples.length;j++){
     let s=samples[j]
     if(x+s[0]<0||z+s[1]<0)break
     top=Math.max(top,(p.getY(i+s[2])-h)/s[3])
   }
   const index=i*3
   shade[index]=.98-.39*clamp(-cavity*1.73)-.14*clamp(top-.31)
   shade[index+1]=clamp((.445-top)/.32)
   shade[index+2]=clamp(.5+cavity*.82)
 }
 geo.setAttribute('relief',new T.BufferAttribute(shade,3))
}
function mountains(scene,uni){
 const beach=shelf(),r=rand(129),cover=[],lod=[]
 const stats=scene.userData.ridgeLOD={triangles:[0,0,0],active:[0,0,0],selected:0}
 const material=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,vertexShader:`
 varying vec3 wp,wn,rel;
 attribute vec3 relief;
 attribute vec2 ridgeHeights;
 void main(){
 wp=position;wn=normal;rel=relief;
 float range=distance(position,cameraPosition);
 wp.y=mix(wp.y,ridgeHeights.x,smoothstep(3350.,5350.,range));
 wp.y=mix(wp.y,ridgeHeights.y,smoothstep(8900.,13100.,range));
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,fragmentShader:haze+`
 uniform sampler2D seaTex;
 varying vec3 wp,wn,rel;
 void main(){
 vec3 ray=wp-cameraPosition;
 float dist=length(ray);
 vec3 face=normalize(wn);
 // Three scales of runoff and growth. Tilt the two cliff projections so
 // even a steep gorge wall has its own weathered vertical texture.
 vec2 uv=wp.xz+wp.y*vec2(.37,.73);
 vec4 a=texture2D(seaTex,uv/1309.);
 vec4 b=texture2D(seaTex,mat2(.8,.6,-.6,.8)*uv/281.);
 vec4 faceX=texture2D(seaTex,vec2(wp.z+.27*wp.x,wp.y*.62-wp.z*.14)/62.);
 vec4 faceZ=texture2D(seaTex,vec2(wp.x-.31*wp.z,wp.y*.73+wp.x*.13)/57.);
 vec4 talus=mix(faceX,faceZ,smoothstep(.05,.78,abs(face.z)));
 vec4 grove=texture2D(seaTex,(wp.xz+wp.yy*vec2(.13,.45))/89.);
 vec4 grit=texture2D(seaTex,uv/23.);
 float exposure=rel.z-.5;
 float up=clamp(face.y,0.,1.);
 float treeLine=1.-smoothstep(470.,820.,wp.y+205.*(a.a-.5));
 float cover=smoothstep(.43,.85,up+.65*(b.a-.5)+.39*(a.g-.5)-.42*exposure);
 cover*=smoothstep(2.,18.,wp.y+6.*b.g)*treeLine;
 float canopy=smoothstep(.23,.80,grove.a+.62*(grove.g-.5)+.26*(grit.a-.5));
 float growth=smoothstep(.40,.67,a.a+.48*(b.r-.5)+.56*(canopy-.5)-.14*exposure);
 vec3 fern=mix(vec3(.138,.227,.135),vec3(.41,.445,.233),smoothstep(.13,.83,b.a+.50*(a.a-.5)));
 vec3 pine=mix(vec3(.043,.115,.102),vec3(.184,.303,.151),canopy);
 vec3 green=mix(fern,pine,growth);
 green*=.62+.45*grove.a+.30*grit.a;
 // Mineral seams follow bedding, not the triangulation. Suppress strata
 // as soon as their wavelength projects below the camera's sampling rate.
 float strata=wp.y*.54+wp.x*.099+wp.z*.039+12.*a.a+3.3*b.a+1.37*talus.g;
 float pick=1.-smoothstep(.76,3.2,fwidth(strata));
 float bands=.5+.5*cos(strata);
 float mineral=smoothstep(.12,.89,.6*a.a+.54*b.a+.56*exposure+.5*(talus.a-.5));
 vec3 rock=mix(vec3(.145,.181,.187),vec3(.493,.465,.416),mineral);
 rock*=.56+.68*talus.a+.23*grit.a+pick*(.113*bands-.21*pow(bands,8.));
 rock*=1.-.29*smoothstep(.58,.81,talus.r+.13*b.g);
 vec3 col=mix(rock,green,cover);
 vec3 n=normalize(face+(a.rga-.5)*.25+(b.gra-.5)*.28+(mix(talus,grove,cover).rag-.5)*.62+(grit.gar-.5)*.37);
 float sunlit=max(0.,dot(n,sunlight));
 float light=rel.y*(1.-.67*mass(wp+sunlight*max(0.,(944.-wp.y)/sunlight.y)));
 float sand=(1.-smoothstep(1.,11.,wp.y+3.*a.r+3.*b.g))*smoothstep(.53,.88,up);
 col=mix(col,vec3(.735,.633,.458)*(.66+.65*grit.a),sand);
 col*=mix(.64,1.,smoothstep(0.,3.,wp.y+b.a));
 col=pow(max(col,vec3(.0001)),vec3(1.64));
 // Skylight in gullies, sunlit rock and a broad sky-facing fill give
 // the back slopes a legible form even when the sun is behind the ridge.
 float crest=smoothstep(.29,.79,rel.z);
 float vault=.41+.52*up+.22*crest+.15*max(0.,dot(face,vec3(.79,.04,-.61)));
 vec3 diffuseSky=vec3(.39,.535,.755)*rel.x*vault;
 float direct=light*(.72*sunlit+.28*max(0.,dot(face,sunlight)))*(1.-.14*smoothstep(2100.,7400.,dist));
 col*=diffuseSky+vec3(2.55,1.93,1.18)*direct;
 col+=vec3(.034,.037,.041)*rel.x*crest*(1.-direct)*up;
 float footprint=max(.08,fwidth(wp.y));
 float beach=1.-smoothstep(-.22,1.9+min(3.,footprint),wp.y+.31*(b.g-.5));
 float surf=beach*(.23+.59/(1.+footprint*.53));
 col=mix(col,vec3(.88,.951,.952),surf);
 col=mix(col,vec3(.235,.451,.48),beach*.68*smoothstep(530.,2800.,dist));
 // Slant optical depth through the coastal inversion. Extinction is
 // strongest at the waterline and drops off along rays to high peaks.
 vec3 gaze=ray/dist;
 float height=max(0.,wp.y);
 float nearSea=exp(-max(0.,cameraPosition.y)*.00134);
 float lower=exp(-height*.0026);
 float ridgeAir=exp(-height*.00123);
 float bankHeight=height+87.*(a.a-.5)+37.*(b.a-.5);
 float mist=nearSea*exp(-max(0.,bankHeight)*.0068)*smoothstep(540.,4800.,dist);
 float airMass=mix(.79,.35+.39*ridgeAir+.26*lower,nearSea);
 float distanceFog=1.-exp(-dist*.000183*opticalScale(cameraPosition.y)*airMass);
 vec3 horizon=seaHorizon(gaze);
 vec3 hazeTint=mix(horizon,horizon*vec3(.70,.765,.818),nearSea*(1.-lower)*.86);
 float lightPath=pow(max(dot(sunlight,gaze),0.),6.);
 hazeTint+=vec3(.125,.083,.033)*mist*lightPath;
 vec3 ridge=mix(col,hazeTint,distanceFog);
 ridge=mix(ridge,horizon,.15*mist);
 // Meet the same sky used by the water before crossing the far plane.
 float reach=mix(23900.,76000.,smoothstep(1200.,12700.,cameraPosition.y));
 if(dist>.54*reach)ridge=mix(ridge,sky(gaze),smoothstep(.54*reach,reach,dist));
 gl_FragColor=vec4(bank(ridge,gaze,dist),1.);
 }`})
 for(let a of islands){
  const far=a[6]||outerRange(a[0],a[1])
  const n=far?(a[6]?76:104):a[2]<500?44:a[2]>2000?62:106
  const geo=new T.PlaneGeometry(a[2]*2.52,a[3]*2.52,n,n).rotateX(-Math.PI/2).translate(a[0],0,a[1])
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,peak(p.getX(i),p.getZ(i),a))
  geo.computeVertexNormals();relief(geo,n);beach.stamp(p)
  if(far)surveys.set(a,{n,p})
  lod.push(ridgeMesh(geo,n,stats))
  if(!a[6]&&Math.abs(a[0])<5900&&a[1]<4600)cover.push(uplands(scene,p,geo.attributes.normal,r))
  scene.add(new T.Mesh(geo,material))
 }
 const districts=metropolis(scene,uni,beach,terrain,rand)
 uni.coast={value:beach.texture()}
 return camera=>{
  stats.active.fill(0);stats.selected=0
  for(let update of lod)update(camera)
  cover.forEach(frame=>frame(camera));districts(camera)
 }
}
export function landscape(scene,renderer,data){
 const tex=captureSky(renderer,scene,sun)
 const seaTex=new T.DataTexture(data,512,512)
 Object.assign(seaTex,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,magFilter:T.LinearFilter,minFilter:T.LinearMipmapLinearFilter,anisotropy:4,needsUpdate:true})

 const u={vapor:{value:banks(rand(997))},seaTex:{value:seaTex},clouds:{value:tex},sunlight:{value:sun},clock:{value:0},jet:{value:V()},course:{value:V()},shutter:{value:0}}
 const dome=new T.Mesh(new T.SphereGeometry(24500,36,22),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:`varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,fragmentShader:haze+`varying vec3 v;
 void main(){gl_FragColor=vec4(bank(sky(normalize(v)),normalize(v),87000.),1.);}`}))
 dome.frustumCulled=false;dome.renderOrder=-100
 scene.add(dome)
 const sea=new T.Mesh(new T.PlaneGeometry(180000,180000,48,48).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:u,vertexShader:`varying vec3 v;
 void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:haze+`
 uniform sampler2D seaTex;
 uniform float shutter;uniform sampler2D coast;
 uniform vec3 jet,course;
 varying vec3 v;
 void main(){
 vec3 r=v-cameraPosition;
 float dist=length(r);
 vec3 d=r/dist;
 vec2 st=v.xz;
 float span=length(fwidth(st));
 float blur=smoothstep(.32,5.8,span);
 vec4 a=texture2D(seaTex,(st+clock*vec2(.67,-1.14))/406.);
 vec4 b=texture2D(seaTex,mat2(.8,-.6,.6,.8)*(st-5.*a.rg+clock*.76)/113.);
 // Integrate the small wave bands along the flight path during a short
 // shutter interval. The horizon and the large swell retain full definition.
 mat2 rot=mat2(.92,.392,-.392,.92);
 vec2 flow=course.xz*shutter*(1.-smoothstep(55.,365.,dist));
 vec2 uvC=rot*(st-1.95*b.rg-clock*.38)/24.;
 vec2 uvF=(st+.265*clock)/4.5;
 vec4 c=texture2D(seaTex,uvC);
 vec4 f=texture2D(seaTex,uvF);
 vec2 dcx=dFdx(uvC),dcy=dFdy(uvC),dfx=dFdx(uvF),dfy=dFdy(uvF);
 float rush=smoothstep(.01,.81,length(flow));
 if(rush>.001){
   vec2 cstep=rot*flow/24.,fstep=flow/4.5;
   vec2 cy=mix(dcy,cstep*.38,step(length(dcy),length(cstep)*.38));
   vec2 fy=mix(dfy,fstep*.49,step(length(dfy),length(fstep)*.49));
   vec4 sweepC=textureGrad(seaTex,uvC+cstep*.34,dcx,cy)+textureGrad(seaTex,uvC-cstep*.34,dcx,cy);
   vec4 sweepF=textureGrad(seaTex,uvF+fstep*.32,dfx,fy)+textureGrad(seaTex,uvF-fstep*.32,dfx,fy);
   c=mix(c,sweepC*.5,.62*rush);
   f=mix(f,sweepF*.5,.84*rush);
 }
 // Wind-aligned rows of breakers. World coordinates and crest advection
 // are independent of the aircraft so the pilot can gauge closing speed.
 mat2 windAxis=mat2(.893,-.45,.45,.893);
 vec2 windUV=windAxis*st+vec2(.53,-3.4)*clock;
 vec4 wind=texture2D(seaTex,(windUV+11.*(a.rg-.5)+2.3*(b.rg-.5))/vec2(534.,118.));
 float windBand=smoothstep(.20,.86,.46*a.a+.54*b.a+.26*(wind.a-.5));
 // The FFT field packs the derivative along the row index into R and
 // the column derivative into G. Rotate each band back into world space.
 vec2 slope=(a.gr-.5)*.48+((b.gr-.5)*mat2(.8,-.6,.6,.8))*.69+
            ((c.gr-.5)*rot)*.62+(f.gr-.5)*.44+((wind.gr-.5)*vec2(.195,.51))*windAxis;
 // Short fetch behind the breakwaters. Keep open-sea whitecaps outside.
 float basin=(1.-smoothstep(84.,138.,abs(st.x+292.)))*(1.-smoothstep(287.,417.,abs(st.y+1700.)));
 float shelter=(1.-smoothstep(165.,765.,abs(st.x)))*smoothstep(-5650.,-4250.,st.y)*(1.-smoothstep(-150.,1200.,st.y));
 float puddle=(.78+.34*windBand)*(1.-.48*basin-.16*shelter);
 float near=1.-smoothstep(1200.,6200.,dist);
 vec2 offset=st-jet.xz;
 float back=-dot(offset,course.xz), across=dot(offset,vec2(course.z,-course.x));
 float skim=(1.-smoothstep(5.,43.,jet.y))*smoothstep(0.,.65,shutter);
 float pressure=skim*(1.-smoothstep(4.,26.,length(vec2(back*.74,across))));
 float spray=skim*smoothstep(2.,29.,back)*(1.-smoothstep(38.,176.,back))*(1.-smoothstep(.4,4.+.056*back,abs(abs(across+2.*(a.g-.5))-6.-back*.09)));
 slope+=pressure*.41*normalize(offset+.001);
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y)*vec3(.67*puddle+spray,1.,.67*puddle+spray));
 vec3 refl=reflect(d,n);
 float ndv=clamp(dot(n,-d),0.,1.);
 float fsr=.039+.64*pow(1.-ndv,4.);
 float leeward=smoothstep(.18,.79,.5+.51*slope.y-.38*slope.x+.43*(wind.a-.5));
 float swell=.64*windBand+.36*leeward;
 vec3 col=mix(vec3(.019,.111,.181),vec3(.078,.378,.442),swell);
 float breakHeight=wind.a+.26*(b.a-.5)+.13*(a.a-.5);
 float rollers=smoothstep(.687,.838,breakHeight)*(.55+.45*smoothstep(.21,.73,c.g+.17*f.a));
 float fine=smoothstep(.41,.94,b.b*.65+a.b*.39+c.b*.58+f.b*.23+spray*(.2+.86*f.a));
 float foam=rollers*(.94-.59*blur)+fine*.82;
 col+=vec3(.027,.102,.12)*smoothstep(.57,.85,breakHeight);
 col*=.77+.46*leeward-.22*pressure;
 float lee=1.-.86*inShadow(v);
 vec3 skyRay=normalize(mix(reflect(d,vec3(0.,1.,0.)),refl,.59+.25*windBand));
 vec3 sc=textureLod(clouds,skyRay,2.7+blur*2.1+leeward).rgb;
 col*=vec3(.36,.38,.425)*(.43+.57*lee);
 col=mix(col,sc,fsr);
 float cloud=texture2D(seaTex,st*.00049+clock*.00087).a;
 col*=.76+.31*smoothstep(.31,.73,cloud);
 vec2 chart=(st+vec2(4096.,12800.))/vec2(8192.,16384.);
 float littoral=textureLod(coast,chart,max(.75,log2(.12*span+.01))).r;
 littoral*=smoothstep(0.,.023,min(min(chart.x,chart.y),min(1.-chart.x,1.-chart.y)));
 // On the shelf, submerged colour and breaker intensity vary with
 // depth. Temporal ripples affect only the surf, never the shoreline.
 float kelp=smoothstep(.33,.76,.23*wind.a+.32*b.a+.45*a.g);
 vec3 shoal=mix(vec3(.016,.105,.136),vec3(.105,.336,.277),smoothstep(.16,.96,littoral));
 col=mix(col,shoal*(.64+.36*kelp+.22*b.a),smoothstep(.05,.98,littoral)*.79);
 float phase=littoral*36.-clock*1.74+3.*b.a+2.*c.g+2.5*wind.a;
 float chop=1.-smoothstep(1.,3.4,fwidth(phase));
 float breaking=mix(.26,smoothstep(.24,.91,sin(phase)),chop);
 float shelf=smoothstep(.56,.948,littoral+.061*(c.a-.5)+.043*(b.g-.5));
 foam+=shelf*(.086+breaking*(.27+.66*f.g)+.19*windBand)*(1.-smoothstep(1550.,5100.,dist));
 vec2 az=normalize(refl.xz+.00001);
 float silhouette=0.;
 if(dist<5300.&&refl.y>0.&&refl.y<.92){
  for(int i=1;i<=7;i++){
   float run=36.*float(i*i);
   vec2 loc=chart+(az*run+28.*(a.rg-.5))/vec2(8192.,16384.);
   float h=textureLod(coast,loc,2.+float(i)*.25).g*765.;
   silhouette=max(silhouette,smoothstep(0.,95.,h-run*refl.y));
  }
 }
 col=mix(col,vec3(.055,.127,.175),min(.86,silhouette*fsr*1.5)*(1.-smoothstep(3000.,5300.,dist)));
 col*=1.-.26*mass(v+sunlight*(934./sunlight.y));
 float pier=length(max(abs(st-vec2(-31.,1672.5))-vec2(234.,1217.5),0.));
 col=mix(col,vec3(.028,.23,.245),.55*(1.-smoothstep(1.,86.,pier)));
 foam+=.86*(1.-smoothstep(0.,6.,pier+3.5*(c.a-.56)))*(.31+f.a+c.g*.4);
 foam*=1.-.38*shelter-.58*basin;
 col=mix(col,vec3(.02,.097,.131),.33*basin+.1*shelter);
 vec3 hh=normalize(-d+sunlight);
 float power=mix(93.,426.,near*(1.-.82*blur));
 float glint=pow(max(dot(hh,n),0.),power)*(1.86-1.46*blur)+.21*pow(max(dot(hh,n),0.),26.);
 float hot=pow(max(0.,dot(hh,n)),min(880.,1.77*power));
 col+=vec3(1.,.725,.405)*(glint*2.72+hot*4.2)*(.59+.43*cloud)*lee*(1.-.42*leeward);
 col=mix(col,mix(vec3(.13,.21,.295),vec3(.77,.775,.745),lee),clamp(foam*(.68-.28*blur),0.,.98));
 vec2 shadow=offset+sunlight.xz*jet.y/sunlight.y;
 col*=1.-.45*exp(-dot(shadow,shadow)/66.)*(1.-smoothstep(20.,135.,jet.y));
 col=mix(col,vec3(.71,.88,.91),.38*spray*max(.2,c.a+f.g-.29));
 // Apply aerial extinction last on both sides of the horizon. A late
 // constant fog colour would cut a sharp blue stripe through the clouds.
 float horizon=mix(21600.,75200.,smoothstep(1200.,12700.,cameraPosition.y));
 col=mix(aerial(col,d,dist),sky(d),smoothstep(horizon*.58,horizon,dist));
 gl_FragColor=vec4(bank(col,d,dist),1.-(.19+.39*shelter+.15*basin)*(1.-clamp(foam,0.,1.))*(.55+.45*a.g));
 }`}))
 scene.add(sea)
 const foliage=mountains(scene,u)
 habitat(scene)
 const airport=base(scene,u)
 const shadows=cityShadow(renderer,scene,sun)
 const buildings=cityDetail(scene,shadows)
 Object.assign(u,shadows.uniforms)
 let damage=[]
 mist(scene,u)
 const foam=foamTrail(scene)
 const air=atmosphereFX(scene,u)
 const trail=wake(scene,rand(914))
 const lamp=new T.DirectionalLight(sunColor,7.35)
 lamp.castShadow=true
 Object.assign(lamp.shadow.camera,{left:-14,right:14,bottom:-14,top:14,near:8,far:84})
 lamp.shadow.camera.updateProjectionMatrix()
 lamp.shadow.mapSize.set(1536,1536);lamp.shadow.bias=-.00011;lamp.shadow.normalBias=.024;lamp.shadow.radius=1.35
 const ambient=new T.HemisphereLight(0xbbd8ff,0x8a929e,.71)
 scene.add(lamp,lamp.target,ambient)
 const draw=(time,camera,pos,fwd,speed=0,p=null,id=0,view=0)=>{
  const hits=debrisMask()
  if(hits.length!==damage.length||hits.some((item,i)=>item!==damage[i])){
    damage=hits;shadows.bake()
  }
  // Cover the enlarged play area while keeping the sea texture in world coordinates.
  sea.position.set(camera.position.x,0,camera.position.z)
  const far=28000+59000*T.MathUtils.smoothstep(camera.position.y,1200,12700)
  if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix()}
  foam.update(camera,p)
  air(time,camera,pos,fwd,speed,p,id,view)
  u.shutter.value=clamp((speed-98)/300)*speed*.008
  trail(time,pos,fwd,onField(pos.x,pos.z)||Math.abs(pos.z+12400)<180&&Math.abs(pos.x)<40?0:speed)
  ambient.intensity=camera.userData.showcase ? 2.12 : .71
  camera.updateMatrixWorld();buildings(camera);foliage(camera);lamp.intensity=7.35-rainAt(pos)*3.81;airport(time);u.clock.value=time;u.jet.value.copy(pos);u.course.value.copy(fwd)

  lamp.position.copy(pos).addScaledVector(sun,46)
  lamp.target.position.copy(pos)
 }
 return Object.assign(draw,{deposit:foam.deposit,sky:tex,u,lamp})
}
