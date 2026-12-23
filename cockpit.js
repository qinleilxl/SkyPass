import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {rand,sun,clamp} from './world'
import {route} from './objects'
const {sin,cos,round,PI,abs,min}=Math,V=(...a)=>new T.Vector3(...a)
const ink='#07151b',white='#d7edf0',amber='#ffbb58',cyan='#68edee',green='#a6ff95'
function panel(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const a=c.getContext('2d')
 const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4
 const text=(x,y,s,size=21,color=white,align='center')=>{a.textAlign=align;a.textBaseline='middle';a.font='bold '+size+'px Menlo, sans-serif';a.fillStyle=color;a.fillText(s,x,y)}
 const fill=(x,y,w,h,c)=>{a.fillStyle=c;a.fillRect(x,y,w,h)}
 const path=(pts,c,l=2)=>{a.beginPath();for(let [x,y] of pts)a.lineTo(x,y);a.strokeStyle=c;a.lineWidth=l;a.stroke()}
 const cir=(x,y,r,c,l=2,start=0,end=6.284)=>{a.beginPath();a.arc(x,y,r,start,end);a.strokeStyle=c;a.lineWidth=l;a.stroke()}
 return {m,a,fill,text,path,cir}
}
import {display} from './avionics13'
import {hardware} from './hardware13'
import {lcd,combiner} from './flightGlass13'
// The model's +Z points down the nose. Cabin drawings use -Z and a 7 degree
// drafting tilt. Both cameras rotate about one eye, including head translation.
const necks=new WeakMap(),halfTurn=new T.Quaternion().setFromAxisAngle(V(0,1,0),PI)
const drawToBody=new T.Quaternion().setFromAxisAngle(V(1,0,0),-.126)
const bodyToDraw=drawToBody.clone().invert()
export function seatView(camera,q,p,id,pos,dt){
 let h=necks.get(p)
 if(!h){
  h={body:new T.Quaternion(),local:new T.Quaternion(),rot:new T.Euler(),eye:V(),worldEye:V(),inverse:new T.Quaternion(),x:0,y:0,z:0,roll:0,root:q,time:p.t}
  necks.set(p,h)
 }
 const yaw=clamp(p.headX||0,-2.45,2.45),look=clamp((p.headY||0)-.69*p.look,-1.28,1.32)
 const d=1-Math.exp(-9*clamp(dt,0,.08)),g=clamp(p.gLoad-1,-5,10),t=p.t
 if(t<h.time||t-h.time>.3)h.x=h.y=h.z=h.roll=0
 h.time=t
 h.x+=(-.035*p.roll-.021*p.turn-h.x)*d
 h.y+=(-.0047*g-h.y)*d
 h.z+=(.025*(p.boost-p.brake)+.016*p.lift-h.z)*d
 h.roll+=(.03*p.roll+.012*p.axis-h.roll)*d
 const rough=clamp((p.stage!=='air'?.32*clamp(p.speed/63):.09*p.boost)+.57*(p.stall||0)+.16*(p.stress||0)+.77*p.shake+.14*p.flash)
 const a=rough*(sin(73*t)+.41*sin(112*t)),b=rough*(cos(61*t)-.48*sin(137*t))
 const x=.164*sin(yaw)+h.x+.003*a,down=clamp(-look)
 h.eye.set(x,h.y+.004*b+.0027*sin(t*1.9)-.018*down+.072*(1-cos(yaw)),h.z+.009*down-.017*(1-cos(yaw))+.008*p.flash)
 h.local.setFromEuler(h.rot.set(look-.126+.042*(1-cos(yaw))+.004*b+.014*h.y,-yaw+.003*a,h.roll-.026*sin(yaw)+.003*a,'YXZ'))
 h.body.copy(q.quaternion).multiply(halfTurn)
 camera.position.set(0,id?.91:1.285,id?4.53:4.62).applyQuaternion(q.quaternion).add(pos).addScaledVector(h.worldEye.copy(h.eye).applyQuaternion(h.body),.56)
 h.eye.applyQuaternion(bodyToDraw);h.inverse.copy(h.body).invert()
 camera.quaternion.copy(h.body).multiply(h.local)
 const rush=clamp((p.speed-125)/305)
 camera.fov=71+4.9*rush+3.2*p.boost+.5*down
}

// Share the actual wing meshes and animated transforms without showing a
// duplicate cockpit, the pilot's exterior helmet or a second layer of glass.
function exterior(root,env){
 const pass=new T.Scene(),cam=new T.PerspectiveCamera(),wings=new T.Group(),links=[]
 pass.environment=env;pass.environmentIntensity=.41
 const key=new T.DirectionalLight(0xffdead,2.96)
 key.position.copy(sun)
 pass.add(wings,key,new T.HemisphereLight(0xd4eaff,0x98a9c0,1.55))
 for(const src of root.children){
  if(!src.isMesh||/^(canopy|glass|gear|gun|bay|dart|rack)/.test(src.name))continue
  let geo=src.geometry
  if(src.name==='airframe'){
   const vertices=geo.attributes.position,ix=geo.index.array,retained=new Uint32Array(ix.length)
   let count=0
   for(let j=0;j<ix.length;j+=3){
    const a=ix[j],b=ix[j+1],c=ix[j+2]
    if(vertices.getZ(a)>1.75&&Math.max(abs(vertices.getX(a)),abs(vertices.getX(b)),abs(vertices.getX(c)))<.88)continue
    if(vertices.getZ(a)>4.61)continue
    retained[count++]=a;retained[count++]=b;retained[count++]=c
   }
   geo=new T.BufferGeometry()
   for(const [k,attr] of Object.entries(src.geometry.attributes))geo.setAttribute(k,attr)
   geo.setIndex(new T.BufferAttribute(retained.subarray(0,count),1))
  }
  const inst=new T.Mesh(geo,src.material)
  inst.matrixAutoUpdate=false
  wings.add(inst);links.push([src,inst])
 }
 return (renderer,camera)=>{
  wings.quaternion.copy(root.quaternion)
  for(const [src,inst] of links){
   inst.visible=src.visible
   if(src.matrixAutoUpdate)src.updateMatrix()
   inst.matrix.copy(src.matrix);inst.matrixWorldNeedsUpdate=true
  }
  cam.position.copy(camera.position).sub(root.position);cam.quaternion.copy(camera.quaternion)
  cam.aspect=camera.aspect;cam.fov=camera.fov;cam.near=.52;cam.far=38;cam.updateProjectionMatrix()
  renderer.clearDepth();renderer.render(pass,cam)
 }
}

function cockpitModel(id,tex,env){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(73,1,.027,12),rig=new T.Group()
 scene.environment=env;scene.environmentIntensity=.52
 const R=rand(14+id)
 scene.add(rig)
 const sunKey=new T.DirectionalLight(0xffe0b2,3.08),rim=new T.DirectionalLight(0x99cfff,.62)
 rim.position.set(0,1,-2)
 scene.add(new T.HemisphereLight(0xf0f7ff,0x65738a,1.09),sunKey,rim)
 sunKey.castShadow=true
 Object.assign(sunKey.shadow.camera,{left:-1.62,right:1.62,top:1.6,bottom:-1.6,near:.04,far:6.7})
 sunKey.shadow.camera.updateProjectionMatrix()
 sunKey.shadow.mapSize.set(1024,1024)
 sunKey.shadow.bias=-.00023;sunKey.shadow.normalBias=.0028;sunKey.shadow.radius=1.65
 const graphite=id?0x1d2c37:0x252c30,grey=id?0x394b59:0x464e52,black=0x0e1216,steel=0x939493,trim=id?0x60b9d3:0xe7812b
 const groups=new Map(),baseMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.29})
 const grit=new T.DataTexture(Uint8Array.from({length:65536},()=>R()*255),256,256,T.RedFormat)
 grit.wrapS=grit.wrapT=T.RepeatWrapping;grit.magFilter=T.LinearFilter;grit.generateMipmaps=true;grit.minFilter=T.LinearMipMapLinearFilter;grit.needsUpdate=true
 baseMat.onBeforeCompile=sh=>{
   sh.uniforms.pebble={value:grit}
   sh.vertexShader='varying vec3 p0;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\np0=position;')
   sh.fragmentShader='varying vec3 p0; uniform sampler2D pebble;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      vec2 tc=(p0.xy+p0.z*vec2(.36,.87))*2.5;
      float grain=texture2D(pebble,tc).r-.5;
      float fleck=texture2D(pebble,tc*vec2(2.,.12)).r-.5;
      float alloy=smoothstep(.058,.242,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
      roughnessFactor=clamp(.597-.26*alloy+.246*grain+.098*fleck,.245,.86);
      diffuseColor.rgb*=.97+.33*grain+.115*fleck+.085*texture2D(pebble,tc*.062).r;`)
     .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=.19+.6*alloy;`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(normal+vec3(grain,fleck,-grain)*(.08+.048*alloy));`)
 }
 function part(g,x,y,z,c,parent=rig,rx=0,ry=0,rz=0){
   g=g.index?g.toNonIndexed():g
   g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
   const a=new Float32Array(g.attributes.position.count*3),color=new T.Color(c)
   for(let i=0;i<a.length;i+=3)color.toArray(a,i)
   g.setAttribute('color',new T.BufferAttribute(a,3))
   if(!groups.has(parent))groups.set(parent,[])
   groups.get(parent).push(g)
 }
 const box=(x,y,z,w,h,d,c,parent,r=.004,rx=0,ry=0,rz=0)=>part(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,c,parent,rx,ry,rz)
 const disk=(x,y,z,r,d,c,parent,n=16)=>part(new T.CylinderGeometry(r,r,d,n),x,y,z,c,parent,PI/2)
 const cable=(pts,r,c,parent)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(16,pts.length),r,8),0,0,0,c,parent)
 function group(x,y,z,parent=rig){
   let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
 }
 const pane=(w,h,x,y,z,mat,parent=rig)=>{
   const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);parent.add(m);m.position.set(x,y,z);return m
 }
 function fasten(x,y,z,parent){
   disk(x,y,z,.009,.004,steel,parent,8)
   disk(x,y,z+.002,.005,.002,black,parent,6)
 }
 // Laminated bow with inner seals, latch rails and visible fasteners.
 const bow=group(0,0,0)
 for(const [r,rad,c,z] of [[1,.046,graphite,-.921],[.943,.013,black,-.91],[1.056,.017,grey,-.934],[.976,.009,steel,-.875],[1.026,.012,black,-.885]]){
   const pts=[]
   for(let j=0;j<=80;j++){
     let a=-.29+(PI+.58)*j/80
     pts.push(V(cos(a)*r*(id?.907:.963),-.15+sin(a)*r*(id?.923:.866),z+.08*cos(a)**2))
   }
   cable(pts,rad,c,bow)
 }
 for(let s of [-1,1]){
  for(let j=0;j<13;j++){
    const a=.111*j
    fasten(s*cos(a)*(id?.907:.963),-.15+(id?.923:.866)*sin(a),-.875+.08*cos(a)**2,bow)
  }
  box(s*1.023,-.593,-.956,.293,.689,1.267,graphite,rig,.036,0,-s*.18)
  box(s*.962,-.27,-.865,.171,.068,.95,grey,rig,.021,0,-s*.18)
  for(let j=0;j<5;j++){
    box(s*(.91+j*.024),-.235,-1.21+j*.14,.067,.021,.079,graphite,rig,.007)
  }
  for(let k=0;k<3;k++)cable([V(s*(.836+k*.009),-.298,-1.09),V(s*(.797+k*.012),-.326,-.91),V(s*(.823+k*.012),-.537,-.736),V(s*.873,-.773,-.694)],.007,k===1?0x9a5524:black)
 }
 const brow=group(0,-.526,-1.12);brow.rotation.x=-.166
 box(0,-.25,-.19,1.99,1.11,.32,black,brow,.064)
 box(0,.203,-.123,1.83,.14,.35,graphite,brow,.044)
 box(0,.28,-.152,1.78,.042,.4,grey,brow,.018)
 box(0,.282,.046,1.68,.019,.024,black,brow)
 const displayCase=hardware({id,brow,bow,rig,part,box,group,fasten,disk,cable,panel,pane,grey,graphite,steel,black,trim})
 const screens=display(id,panel)
 const screenMaterial=lcd(screens.m,sunKey)
 const lamps=new Map()
 const lamp=(x,y,z,w,h,c,parent=brow)=>{
   if(!lamps.has(parent))lamps.set(parent,[])
   const slot=lamps.get(parent)
   slot.push({matrix:new T.Matrix4().makeScale(w,h,.006).setPosition(x,y,z),color:new T.Color(c)})
   return slot.length-1
 }
 for(let j=-1;j<=1;j++){
   const console=group(j*(id?.537:.545),0,j?(id?.033:.062):0,brow)
   console.rotation.y=-j*(id?.103:.19)
   const [w,h]=displayCase(console,j)
   const screen=pane(w,h,0,0,.074,screenMaterial,console)
   let attr=screen.geometry.attributes.uv
   for(let i=0;i<4;i++)attr.setX(i,(attr.getX(i)+1+j)/3)
 }
 const warningPanel=group(0,0,0,brow)
 warningPanel.scale.x=.742
 const labels=panel(1536,112)
 box(0,-.348,-.008,1.614,.154,.052,graphite,warningPanel,.012)
 for(let side of [-1,1])box(0,-.345+.061*side,.019,1.597,.008,.011,grey,warningPanel,.003)
 labels.fill(0,0,1536,112,'#1c2329')
 for(let j=0;j<10;j++){
    const x=76+j*153
    labels.text(x,23,['BATT','GEN 1','GEN 2','FUEL','HYD','GEAR','BRAKE','CABIN','ARM','MASTER'][j],24)
    labels.text(x,88,['APU','IGN','ECU','PUMP','TEST','DOWN','PARK','LOCK','SAFE','WARN'][j],19,'#a3b6b4')
 }
 pane(1.59,.117,0,-.345,.019,new T.MeshBasicMaterial({map:labels.m}),warningPanel)
 const annunciators=[],dials=[],toggles=[]
 for(let j=0;j<10;j++){
   const x=(j-4.5)*.159
   box(x,-.345,.021,.123,.036,.013,black,warningPanel)
   box(x,-.345,.026,.098,.025,.006,grey,warningPanel,.002)
   box(x,-.345,.029,.093,.023,.004,black,warningPanel,.001)
   for(let i=-3;i<=3;i++){
     const a=i*.635
     box(x+.051*sin(a),-.471+.051*cos(a),-.022,.003,.009,.025,steel,warningPanel,0,0,0,-a)
   }
   annunciators.push(lamp(x,-.345,.032,.079,.01,0x88e676,warningPanel))
   const button=group(x,-.471,.014,warningPanel);dials.push(button)
   disk(0,0,-.017,.051,.06,graphite,button,20)
   disk(0,0,0,.044,.026,black,button)
   disk(0,0,.011,.037,.004,steel,button,24)
   for(let k=0;k<14;k++){
     const a=k*PI/7
     box(.032*cos(a),.032*sin(a),.025,.003,.004,.028,black,button,0,0,0,a)
   }
   disk(0,0,.02,.032,.039,j===9?0xb13c22:grey,button,12)
   box(0,.016,.042,.006,.024,.004,steel,button)
 }
 // The side coaming, seat and rear pressure bulkhead close the cockpit even
 // with the pilot looking over a shoulder. The sill follows the canopy rail.
 const aft=group(0,0,1.214)
 for(let s of [-1,1]){
  box(s*1.039,-.798,.267,.236,1.01,2.219,graphite,rig,.038)
  const sill=group(0,-.166,0)
  box(s*.949,-.205,.173,.225,.083,2.23,grey,sill,.022)
  box(s*.937,-.16,.173,.156,.024,2.23,black,sill,.009)
  box(s*.918,-.143,.173,.026,.012,2.23,steel,sill,.004)
  box(s*.904,-.321,.04,.055,.18,1.8,black,sill,.019)
  box(s*.824,-.916,-.012,.41,.206,1.05,graphite,sill,.027)
  for(const z of [-.57,-.071,.412,.769]){
   box(s*.936,-.157,z,.179,.055,.142,graphite,sill,.013)
   for(const u of [-1,1])part(new T.CylinderGeometry(.013,.013,.006,6),s*.923,-.127,z+.042*u,steel,sill)
  }
  for(let j=0;j<2;j++)cable([V(s*.875,-.344-.032*j,-.86),V(s*.84,-.36-.039*j,-.308),V(s*.872,-.376-.036*j,.396),V(s*.892,-.401,.68)],.016,j?grey:black,sill)
  for(let j=2;j<6;j++){
   box(s*.874,-.32,-.737+.266*j,.071,.153,.029,grey,sill,.006,-.19,0,.03*s)
   box(s*.87,-.313,-.52+.266*j,.085,.09,.14,graphite,sill,.018)
  }
  const grab=group(.826*s,-.242,.058,sill)
  for(let j of [-1,1])box(.027*s,-.021,j*.134,.082,.093,.063,grey,grab,.015)
  box(0,0,0,.065,.06,.283,0xd79625,grab,.022)
  for(let j=-2;j<=2;j++)box(0,.001,.044*j,.069,.065,.022,black,grab,.01,.11,.03)
  box(s*.696,-.558,-.055,.512,1.097,.25,graphite,aft,.062)
  box(s*.592,-.223,-.089,.087,.489,.226,grey,aft,.027)
  for(let j=0;j<4;j++)fasten(.596*s,-.098-j*.086,-.206,aft)
  cable([V(.934*s,-.349,1.018),V(.825*s,.11,1.061),V(.65*s,.33,1.082),V(.39*s,.528,1.11),V(0,.578,1.125)],.066,graphite)
  cable([V(.888*s,-.324,.97),V(.763*s,.108,1.014),V(.608*s,.33,1.032),V(.372*s,.491,1.064),V(0,.552,1.074)],.022,grey)
  box(.401*s,-.286,-.35,.121,1.137,.388,black,aft,.043)
  box(.366*s,-.156,-.45,.093,.877,.309,grey,aft,.037)
  for(let j=0;j<6;j++){
   box(.384*s,.169-j*.092,-.612,.064,.066,.033,graphite,aft,.009)
   fasten(.386*s,.167-j*.092,-.635,aft)
  }
 }
 box(0,-.584,.002,2.12,1.548,.224,black,aft,.055)
 box(0,-1.322,.484,2.12,.178,1.793,black,rig,.04)
 box(0,-.644,.304,.782,.839,.43,0x1d2327,rig,.15)
 box(0,.212,.028,1.326,.592,.168,graphite,aft,.076)
 box(0,-.399,-.393,.847,1.404,.333,graphite,aft,.049)
 box(0,.049,-.569,.606,.606,.158,0x212729,aft,.066)
 box(0,.039,-.635,.529,.482,.119,black,aft,.049)
 box(0,-.944,.008,1.151,.21,1.14,black,rig,.037)
 // Throttle and stick travel inside independent gimbals. The hand transforms
 // are derived from the actual grips to avoid separating during combined input.
 const throttle=group(-.713,-.812,-.623),stick=group(.714,-.807,-.636)
 for(let s of [-1,1]){
   box(.068*s,.134,0,.042,.304,.066,black,throttle,.013)
   box(.068*s,.149,.033,.021,.241,.009,steel,throttle)
   box(s*.758,-.909,-.65,.368,.179,.74,graphite,rig,.024)
   box(s*.718,-.818,-.636,.251,.036,.401,grey,rig,.009)
   box(s*.718,-.801,-.636,.176,.024,.37,black,rig,.007)
   for(let j=0;j<14;j++)box(s*.834,-.794,-.807+.027*j,j%3?.013:.026,.003,.004,steel,rig,0)
 }
 box(0,.281,0,.228,.102,.109,graphite,throttle,.03)
 for(let j=-9;j<=9;j++)box(.011*j,.269,.053,.005,.05,.015,black,throttle)
 box(0,.239,.058,.208,.011,.01,trim,throttle)
 disk(.096,.276,.055,.028,.011,black,throttle)
 const masterKey=group(.096,.276,.067,throttle)
 disk(0,0,0,.022,.019,0xcd4423,masterKey)
 disk(0,0,.012,.014,.007,0xe87238,masterKey)
 disk(0,0,0,.065,.122,grey,stick)
 box(0,.188,0,.097,.361,.107,black,stick,.034,-.128)
 for(let i=0;i<11;i++)box(0,.1+.016*i,.058-.002*i,.101,.008,.019,graphite,stick)
 box(0,.359,-.029,.182,.151,.133,graphite,stick,.035)
 box(0,.32,.041,.123,.031,.018,black,stick,.006)
 for(let k=-3;k<=3;k++)box(k*.014,.32,.051,.007,.016,.005,grey,stick,.001)
 for(let side of [-1,1]){
   fasten(.068*side,.414,.043,stick)
   fasten(.068*side,.316,.043,stick)
   box(.076*side,.371,.014,.027,.063,.045,black,stick,.009)
   box(.085*side,.371,.027,.011,.042,.024,side<0?0xa74622:grey,stick,.004)
 }
 box(0,.43,-.041,.119,.022,.079,black,stick,.009)
 for(let i=-4;i<=4;i++)box(.012*i,.442,-.043,.005,.005,.049,grey,stick,.001)
 box(0,.366,.024,.165,.126,.039,grey,stick,.017)
 for(let x of [-.039,.039]){
    disk(x,.379,.048,.033,.025,black,stick)
    if(x>0){
     disk(x,.379,.059,.024,.021,grey,stick,10)
     for(let j of [-1,1])box(x,.379,.071,.033,.006,.004,steel,stick,0,0,0,j*PI/4)
    }
 }
 const button=group(-.039,.379,.067,stick)
 disk(0,0,0,.022,.022,0xc43a20,button)
 disk(0,0,.011,.017,.005,0xf65d37,button)
 const trigger=group(-.021,.317,-.091,stick)
 box(0,-.029,.013,.084,.065,.041,trim,trigger,.012)
 const lever=group(-.428,-.753,-.868)
 box(0,.071,0,.026,.156,.026,steel,lever)
 box(0,.144,0,.149,.073,.076,black,lever,.023)
 box(0,.148,.037,.123,.034,.009,grey,lever)
 for(let j=-2;j<=2;j++)box(j*.022,.145,.043,.009,.029,.004,trim,lever,.001)
 const pedals=[-1,1].map(s=>{
  let pedal=group(s*.22,-1.06,-.89)
  box(0,0,0,.266,.29,.098,grey,pedal,.025)
  for(let j=-3;j<=3;j++)box(0,j*.034,.053,.221,.019,.016,black,pedal)
  return pedal
 })
 // Chamfered optical combiner, edge bond and independent clamp assemblies.
 const hud=panel(1024,768)
 hud.a.scale(1.6,1.6)
 hud.m.generateMipmaps=false;hud.m.minFilter=T.LinearFilter
 const glassOutline=id?[[-.32,-.235],[.32,-.235],[.382,.146],[.288,.29],[-.288,.29],[-.382,.146]]:
  [[-.34,-.235],[.34,-.235],[.34,.225],[.304,.288],[-.304,.288],[-.34,.225]]
 const outline=new T.Shape(glassOutline.map(v=>new T.Vector2(...v)))
 const glass=new T.Mesh(new T.ShapeGeometry(outline),combiner(id,sunKey))
 glass.position.set(0,.026,-1.246);glass.renderOrder=-1;rig.add(glass)
 const marks=pane(.675,.579,0,.026,-1.235,new T.MeshBasicMaterial({map:hud.m,transparent:true,depthWrite:false}))
 marks.renderOrder=2
 for(let j=1;j<glassOutline.length;j++){
  const [x,y]=glassOutline[j],[u,v]=glassOutline[(j+1)%glassOutline.length]
  box((x+u)/2,.026+(y+v)/2,-1.246,Math.hypot(x-u,y-v),.003,.006,id?0x78b2c7:0x8db8b0,rig,0,0,0,Math.atan2(v-y,u-x))
 }
 // Recessed footwell, cable boots, illuminated switch guards and side rails.
 box(0,-1.314,-.788,2.25,.148,1.57,black)
 box(0,-1.03,-1.285,2.37,.72,.16,graphite)
 box(0,-1.10,-.77,.113,.362,.91,black)
 for(let s of [-1,1]){
  box(s*.532,-1.064,-.694,.127,.523,1.02,graphite)
  box(s*.668,-.938,-.694,.408,.275,1.02,black)
  for(let i=0;i<7;i++)box(s*.298,-1.235,-.88+i*.085,.38,.023,.02,grey)
  for(let j=0;j<3;j++){
   cable([V(s*(.346+j*.025),-.723,-1.164),V(s*.401,-.952,-1.12+j*.023),V(s*.44,-1.197,-.94+j*.052)],.009,j===1?0x856042:black)
  }
  box(s*.22,-1.133,-1.029,.087,.192,.33,steel,rig,.015)
  for(let j=0;j<2;j++)box(s*.22,-1.115,-1.016,.114,.028,.3,black,rig,.004,.33*j)
  for(let j=0;j<6;j++){
   const x=s*(.528+.063*j)
   box(x,-.784,-.315,.059,.032,.16,grey)
   box(x,-.774,-.312,.032,.032,.11,black)
   const sw=group(x,-.762,-.306);toggles.push(sw);box(0,.021,0,.026,.055,.036,j===1?trim:steel,sw,.006)
   lamp(x,-.766,-.264,.032,.01,j%4===3?0xd19348:0x7cb3b8,rig)
  }
 }
 for(let j=0;j<6;j++){
  const w=.19-.018*j
  box(0,.016*j,0,w,.022,w,j%2?graphite:black,stick,.009)
 }
 // Tapered fabric sections in wrist / knee coordinates. Vary the radius as
 // well as the contour of each fold so leather, webbing and cloth read apart.
 const cloth=id?0x324d5b:0x606452,web=id?0x263746:0x43483b,thread=id?0x637982:0x898975
 const glove=id?0x243745:0x343a37,pad=id?0x415661:0x545d54,rubber=0x151b20
 const ball=(x,y,z,w,h,d,c,parent,ax=0,ay=0,az=0)=>part(new T.SphereGeometry(1,16,10).scale(w,h,d),x,y,z,c,parent,ax,ay,az)
 function tailoring(parent,rows,color,yScale=1,ripple=0){
  const n=24,xyz=[],uv=[],ix=[]
  for(let j=0;j<rows.length;j++){
   const [z,r]=rows[j]
   for(let i=0;i<n;i++){
    const a=i*PI*2/n,f=r*(1+ripple*(.027*cos(6*a+z*11)+.03*sin(3*a-z*19)))
    xyz.push(f*cos(a),f*sin(a)*yScale,z+ripple*.016*sin(a+z*25))
    uv.push(i/n,j/rows.length)
    const k=j*n+i,l=j*n+(i+1)%n
    if(j)ix.push(k-n,l-n,k,l-n,l,k)
   }
  }
  const g=new T.BufferGeometry()
  g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
  part(g,0,0,0,color,parent)
 }
 const zAxis=V(0,0,1),tmp=V(),dest=V()
 function span(o,start,end,len){
  o.position.copy(start)
  tmp.subVectors(end,start)
  o.scale.z=tmp.length()/len
  o.quaternion.setFromUnitVectors(zAxis,tmp.normalize())
 }
 const markings=panel(512,204)
 markings.fill(0,0,512,204,id?'#1b2b35':'#32362e')
 markings.fill(23,25,9,150,id?'#64ccde':'#d5964c')
 markings.text(57,58,id?'MANTA  11':'KESTREL  17',47,'#e3e6db','left')
 markings.fill(56,100,409,3,'#7f887e')
 markings.text(56,142,'FLIGHT CREW   /   01',32,'#b1beb9','left')
 const limbs=[]
 for(let s of [-1,1]){
  const upper=group(0,0,0),arm=group(0,0,0),leg=group(0,0,0),shin=group(0,0,0)
  const hip=V(s*.202,-.793,.117),knee=V(),ankle=V(),elbow=V(),shoulder=V(s*.381,-.301,.249)
  limbs.push({s,upper,arm,leg,shin,hip,knee,ankle,elbow,shoulder})
  tailoring(upper,[[-.097,.014],[-.06,.092],[.014,.124],[.075,.118],[.106,.132],[.15,.126],[.2,.138],[.33,.143],[.413,.127],[.483,.105],[.55,.004]],cloth,1,1)
  tailoring(upper,[[.21,.13],[.22,.143],[.261,.146],[.27,.139]],web,1)
  tailoring(upper,[[.231,.139],[.235,.146],[.24,.147],[.243,.14]],thread,1)
  // Broad webbing curves over the shoulder and into the lap harness.
  const beltPath=[[.261,-.252,.49],[.275,-.165,.36],[.276,-.139,.206],
   [.263,-.169,.115],[.246,-.237,.071],[.219,-.371,.052],[.191,-.548,.053],[.126,-.772,.099]]
  const strap=new T.CatmullRomCurve3(beltPath.map(([x,y,z])=>V(s*x/3.3,y,z)))
  part(new T.TubeGeometry(strap,31,.018,14,false).scale(3.3,1,1),0,0,0,web)
  const buckle=group(.219*s,-.371,.038)
  buckle.rotation.z=-s*.17
  box(0,0,0,.137,.093,.035,rubber,buckle,.009)
  for(let j of [-1,1])box(0,j*.027,-.022,.113,.012,.012,grey,buckle,.003)
  box(0,0,-.022,.061,.025,.011,steel,buckle,.003)
  tailoring(arm,[[-.038,.045],[0,.081],[.086,.09],[.131,.103],[.138,.098],[.156,.108],[.23,.119],[.267,.11],[.287,.116],[.353,.127],[.405,.132],[.428,.124],[.448,.131],[.516,.115],[.55,.043]],cloth,.93,1)
  tailoring(arm,[[-.047,.028],[-.026,.075],[.008,.09],[.076,.093],[.09,.098],[.125,.096],[.138,.082]],glove,.94)
  tailoring(arm,[[.042,.087],[.051,.095],[.095,.096],[.101,.089]],rubber,.98)
  for(let j=0;j<2;j++)tailoring(arm,[[.055+j*.031,.094],[.056+j*.031,.098],[.059+j*.031,.098],[.061+j*.031,.094]],thread,.97)
  box(0,.089,.077,.094,.018,.047,glove,arm,.007)
  box(.002*s,.098,.077,.056,.004,.009,trim,arm,.001)
  for(let i=0;i<6;i++)box(.054*s,.091+i*.003,.16+.026*i,.004,.004,.018,thread,arm,0)
  box(-.028*s,.102,.295,.104,.036,.177,web,arm,.013,0,0,.19*s)
  box(-.03*s,.12,.289,.081,.015,.122,rubber,arm,.006,0,0,.19*s)
  for(let j=0;j<3;j++)box(-.029*s,.129,.265+j*.017,.047,.005,.006,j===0?trim:thread,arm,.001,0,0,.19*s)
  // Boots are children of the pedals. Heel and shank share the same ankle.
  const boot=pedals[s>0?1:0]
  box(0,-.02,.108,.15,.272,.075,rubber,boot,.035)
  ball(0,.025,.156,.077,.101,.062,glove,boot,-.2)
  for(let j=-2;j<=2;j++)box(0,-.023+.026*j,.204-.004*j,.116,.013,.018,rubber,boot,.005,.22,0,.07*j)
  tailoring(shin,[[-.048,.041],[-.018,.095],[.048,.092],[.13,.095],[.18,.116],[.276,.123],[.372,.118],[.405,.074],[.436,.015]],web,1,.7)
  tailoring(leg,[[-.135,.01],[-.112,.091],[-.064,.127],[.008,.135],[.068,.127],[.099,.138],[.17,.134],[.22,.143],[.267,.14],[.303,.153],[.41,.159],[.54,.166],[.615,.173],[.7,.16],[.799,.035]],cloth,.97,.93)
  for(const z of [.12,.387])tailoring(leg,[[z-.005,.132],[z,.01+.138+z*.052],[z+.053,.01+.138+z*.052],[z+.059,.131]],web,.988)
  ball(0,.053,.014,.123,.082,.147,web,leg,-.35)
  box(0,.123,.038,.188,.058,.198,glove,leg,.027,-.14)
  for(let j=-2;j<=2;j++)box(0,.155+.004*j,.044+.033*j,.144-.011*abs(j),.013,.019,pad,leg,.006,-.14)
  box(0,.134,.329,.202,.06,.255,web,leg,.022,-.03)
  box(0,.162,.321,.176,.014,.228,cloth,leg,.005,-.03)
  box(0,.172,.254,.182,.012,.072,web,leg,.005,-.03)
  box(0,.184,.256,.049,.014,.041,rubber,leg,.005)
  box(0,.193,.255,.026,.004,.009,steel,leg,.001)
  if(s<0){
   const name=pane(.131,.053,0,.174,.349,new T.MeshBasicMaterial({map:markings.m}),leg)
   name.rotation.x=-PI/2-.029
  }else{
   for(let j=0;j<2;j++){
    box(.029-j*.047,.182,.369,.026,.022,.183,rubber,leg,.009)
    box(.029-j*.047,.196,.405,.012,.008,.055,j?steel:trim,leg,.003)
   }
   box(.005,.197,.357,.096,.023,.051,web,leg,.007)
  }
  for(let j=0;j<12;j++)for(const side of [-1,1])box(.077*side,.167+j*.00055,.214+.019*j,.003,.004,.012,thread,leg,0)
 }
 // Finger centre lines wrap the control body. Each articulated finger has
 // separate contact leather, knuckle pads, and a narrow reinforcement seam.
 function finger(parent,pts,r,axis){
  const line=pts.map(p=>V(...p))
  part(new T.TubeGeometry(new T.CatmullRomCurve3(line),16,r,10,false),0,0,0,glove,parent)
  const end=line.at(-1)
  ball(end.x,end.y,end.z,r*.98,r*.98,r*.98,glove,parent)
  for(let i=1;i<=2;i++){
   const q=line[i]
   ball(q.x,q.y,q.z,r*1.11,r*1.09,r*1.1,rubber,parent)
   const u=q.clone().addScaledVector(axis,r*.61)
   ball(u.x,u.y,u.z,r*.84,r*.79,r*.84,pad,parent)
  }
 }
 const palmL=group(0,0,0),palmR=group(0,.199,0,stick)
 ball(-.014,.072,.037,.101,.052,.093,glove,palmL,.26,.06,.08)
 ball(-.028,.056,.092,.079,.061,.075,glove,palmL,-.12)
 box(-.018,.122,.034,.146,.021,.083,rubber,palmL,.01,.16)
 for(let i=0;i<4;i++){
  const x=.056-.041*i,y=.081-.004*abs(i-1),z=-.064+.008*abs(i-1)
  finger(palmL,[[x,.07,.033],[x,y,-.005],[x,y-.019,z+.022],[x,.025,z-.009],[x,-.025+.009*i,z-.008]],.0207,V(0,1,0))
  box(x-.008,.136,.027,.032,.013,.058,pad,palmL,.005,.16)
 }
 const thumbL=group(.01,.057,.089,palmL)
 finger(thumbL,[[0,0,0],[.039,.005,.005],[.074,.001,.016],[.09,-.021,.009]],.026,V(0,1,0))
 ball(.067,.008,.028,.041,.084,.09,glove,palmR,.12)
 ball(.033,.006,.069,.076,.091,.053,glove,palmR,-.38)
 ball(.102,.013,.026,.016,.071,.064,rubber,palmR)
 ball(-.009,.026,.089,.047,.062,.036,glove,palmR,.23)
 ball(.389,-.317,.24,.155,.132,.153,cloth)
 ball(-.389,-.317,.24,.155,.132,.153,cloth)
 for(let i=0;i<4;i++){
  const y=.074-.043*i,z=-.091+i*.009
  const parent=i?palmR:group(0,y,0,palmR),dy=i?y:0
  if(!i)parent.name='trigger finger'
  finger(parent,[[.073,dy,.018],[.082,dy+.008,-.025],[.057,dy+.004,z+.012],[-.006,dy-.003,z-.012],[-.052,dy-.008,z+.014]],.0207,V(1,0,0))
 }
 const indexR=palmR.getObjectByName('trigger finger')
 const thumbR=group(.021,.052,.098,palmR)
 finger(thumbR,[[.012,-.036,-.002],[-.024,-.006,0],[-.043,.042,.013],[-.06,.086,.009]],.029,V(0,0,1))
 // Side transfer: reach the handle, throw the switch, release and settle
 // back onto the current throttle position. Timing follows actual gear motion.
 const leftWrist=V(),rightWrist=V()
 let leverState
 function pilotPose(p){
  const smooth=x=>clamp(x)**2*(3-2*clamp(x))
  const u=clamp(p.gearTarget?p.gear:1-p.gear)
  if(lastPilot!==p)leverState={target:p.gearTarget,base:1-p.gearTarget,grip:0}
  if(leverState.target!==p.gearTarget){
   leverState={target:p.gearTarget,base:(lever.rotation.x-.42)/.74,grip:leverState.transfer||0,changed:p.t}
  }
  const elapsed=leverState.changed==null?u*2.04:p.t-leverState.changed
  const reach=.28*(1-leverState.grip),sweep=smooth((elapsed-reach)/.25)
  const transfer=leverState.transfer=(leverState.grip+(1-leverState.grip)*smooth(elapsed/Math.max(.001,reach)))*(1-smooth((elapsed-reach-.25)/.3))
  lever.rotation.x=.42+.74*(leverState.base+(p.gearTarget-leverState.base)*sweep)
  palmL.position.set(0,.281,0).applyQuaternion(throttle.quaternion).add(throttle.position)
  palmL.position.lerp(dest.set(0,.144,0).applyQuaternion(lever.quaternion).add(lever.position),transfer)
  palmL.position.y+=.089*sin(PI*transfer)
  palmL.rotation.set(throttle.rotation.x*(1-transfer)+.11*transfer,-.26*transfer,.04*transfer)
  const power=(p.stage==='start'||p.stage==='shutdown')?sin(PI*clamp((p.timer||0)/.81)):0
  thumbL.rotation.x=.18-.31*power;thumbL.position.y=.041-.012*power;masterKey.position.z=.067-.012*power
  const press=Math.max(p.big?p.flash:0,p.release?smooth(p.release.time*10)*(1-smooth((p.release.time-.26)*6)):0)
  indexR.rotation.y=-.18*p.flash;thumbR.rotation.x=-.06-.019*press
  thumbR.rotation.z=.03-.03*press;thumbR.position.y=.05+.047*press
  button.position.z=.067-.008*press
  leftWrist.set(-.022,.045,.127).applyQuaternion(palmL.quaternion).add(palmL.position)
  rightWrist.set(.045,.175,.111).applyQuaternion(stick.quaternion).add(stick.position)
  for(const {s,upper,arm,leg,shin,hip,knee,ankle,elbow,shoulder} of limbs){
   const wrist=s>0?rightWrist:leftWrist
   elbow.set(.505*s+.23*(wrist.x-.7*s),-.588+.29*(wrist.y+.44),.035+.48*(wrist.z+.52))
   span(arm,wrist,elbow,.51);span(upper,elbow,shoulder,.46)
   const pedal=pedals[s>0?1:0]
   ankle.set(0,-.045,.171).applyQuaternion(pedal.quaternion).add(pedal.position)
   knee.set(.231*s,-.698+.028*p.brake+.027*s*p.trim,-.518+.047*s*p.trim)
   span(leg,knee,hip,.683);span(shin,ankle,knee,.4)
  }
 }

 const moving=group(-.437,-.767,-.918)
 box(0,0,0,.144,.111,.119,black,moving,.015)
 disk(0,0,.062,.047,.022,grey,moving)

 // Body-fixed curved canopy. A wide reflection lobe is driven by the real
 // sky texture, with faint reversed light from the powered MFD stack. Rain
 // tracks accelerate away from the forward stagnation point with airspeed.
 const film={
  amount:{value:0},sunDir:{value:V()},basis:{value:new T.Matrix3()},sky:{value:tex},
  mfd:{value:screens.m},wet:{value:0},speed:{value:0},clock:{value:0},travel:{value:0},displayOn:{value:0}
 }
 const glassFilm=new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,uniforms:film,
 vertexShader:`varying vec3 surface;
 void main(){
  surface=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying vec3 surface;
 uniform vec3 sunDir;
 uniform mat3 basis;
 uniform samplerCube sky; uniform sampler2D mfd;
 uniform float amount,wet,speed,clock,travel,displayOn;
 vec3 hash23(vec2 cell){
  vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
 }
 float droplet(vec2 uv,float scale,float depth){
  vec2 q=uv*scale;
  vec3 rn=hash23(floor(q));
  vec2 d=(fract(q)-(.23+.54*rn.xy));
  d.y*=.67+speed*.16;
  float r=length(d)*(.78+1.44*rn.z);
  float lip=smoothstep(.029,.057,r)*(1.-smoothstep(.065,.094,r));
  float highlight=smoothstep(.0,.04,d.y-.16*d.x);
  return (lip*(highlight+.29)-.48*(1.-smoothstep(.025,.077,r)))*smoothstep(.3,.53,rn.x)*depth;
 }
 void main(){
  vec3 n=normalize(surface),d=normalize(surface-cameraPosition);
  float off=1.-smoothstep(.24,1.,-n.z);
  float lobe=max(dot(d,sunDir),0.);
  vec3 r=basis*reflect(d,normalize(vec3(n.x*.83,n.y*1.38-.18,n.z)));
  vec3 skyLight=textureLod(sky,normalize(r),3.).rgb;
  float arc=exp(-abs(n.y-.49+.21*n.x*n.x)*176.);
  float glare=pow(lobe,8.)*.17+.54*pow(lobe,217.);
  vec3 tint=vec3(.067,.21,.28)+skyLight*.29+vec3(.82,.75,.55)*glare;
  float opacity=.049+.053*off+.022*arc+glare*.4;
  vec2 reflected=vec2(.5-.68*n.x,.41+3.8*(n.y-.337+.19*n.x*n.x));
  if(n.z<-.31&&reflected.y>0.&&reflected.y<1.&&displayOn>.1){
   float fade=smoothstep(.0,.21,reflected.y)*(1.-smoothstep(.72,1.,reflected.y));
   tint+=.49*fade*texture2D(mfd,reflected,2.1).rgb*displayOn;
  }
  if(wet>.008){
   vec2 uv=vec2(atan(n.x,-n.z),asin(clamp(n.y,-.999,.999)));
   vec2 q=vec2(atan(uv.x,uv.y+.014),length(uv+vec2(.0,.014))-travel);
   float d1=droplet(q*vec2(1.96,.63),22.,.33+off*.33);
   float d2=droplet(vec2(uv.x,uv.y+clock*.115),34.,.63);
   float drop=wet*mix(d2,d1,smoothstep(.0,.37,speed))*smoothstep(.11,.5,length(uv));
   tint=mix(tint,drop>0.?vec3(.87,.96,1.):vec3(.024,.109,.136),min(1.,abs(drop)*3.));
   opacity+=abs(drop)*.85+wet*.049;
  }
  gl_FragColor=vec4(tint,amount*min(.79,opacity));
 }`})
 const dome=new T.Mesh(new T.SphereGeometry(2.31,48,26),glassFilm)
 dome.renderOrder=-3;rig.add(dome)
 const bodyMatrix=new T.Matrix4(),orientation=new T.Quaternion()
 for(const [holder,rows] of lamps){
  const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),rows.length)
  rows.forEach(({matrix,color},i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)})
  holder.add(batch);lamps.set(holder,batch)
 }
 const lightColor=new T.Color(),strip=lamps.get(warningPanel),keys=lamps.get(rig)
 for(const [parent,geos] of groups){
   const node=new T.Mesh(mergeGeometries(geos),baseMat)
   node.receiveShadow=true;node.castShadow=geos.length>3||parent===bow
   parent.add(node)
 }
 groups.clear()
 const dashLight=new T.PointLight(id?0x58ddff:0x87ffc7,0,.86)
 dashLight.position.set(0,-.37,-.78);scene.add(dashLight)
 let last=-1,drawWings,lastPilot,rainClock=0
 return function draw(renderer,p,t,cam,mode,focus,pos,course){
  const h=necks.get(p)
  camera.aspect=cam.aspect;camera.fov=cam.fov
  if(h){
   camera.position.copy(h.eye);camera.quaternion.copy(bodyToDraw).multiply(h.local)
   sunKey.position.copy(sun).applyQuaternion(h.inverse).applyQuaternion(bodyToDraw)
   if(abs(p.headX||0)>.58){
    drawWings??=exterior(h.root,env)
    drawWings(renderer,cam)
   }
  }else{
   camera.position.set(0,0,0);camera.rotation.set(-p.look*.69,0,0)
   sunKey.position.copy(sun).applyQuaternion(cam.quaternion.clone().invert())
  }
  camera.updateProjectionMatrix()
  bow.position.y=p.canopy*(id?.56:.91);bow.position.z=p.canopy*(id?.44:.08)
  bow.rotation.x=p.canopy*(id?0:.46)
  throttle.rotation.x=.363-.709*p.thrust;stick.rotation.z=-.201*p.axis;stick.rotation.x=.248*p.lift
  trigger.rotation.x=-.42*p.flash

  film.amount.value=1-p.canopy;film.wet.value=p.rain||0
  sunKey.position.normalize().multiplyScalar(3.36)
  film.sunDir.value.copy(sunKey.position).normalize();film.clock.value=t
  film.speed.value=clamp(p.speed/335);film.displayOn.value=p.power
  film.travel.value+=clamp(t-rainClock,0,.1)*(.15+.62*film.speed.value)
  rainClock=t;dome.visible=p.canopy<.998
  if(h)film.basis.value.setFromMatrix4(bodyMatrix.makeRotationFromQuaternion(orientation.copy(h.body).multiply(drawToBody)))
  pedals.forEach((o,i)=>{o.rotation.x=.26*p.brake;o.position.z=-.86+(i?1:-1)*p.trim*.09})
  pilotPose(p)
  const alert=p.stall>.47?'STALL':p.overheat?'THR LIMIT':p.stress>.64?'G LIMIT':p.damage>.02?'DAMAGE':id&&p.energy<.18?'LOW FIELD':p.heat>.81?'HOT':''
  const on=[p.power>.08,p.power>.63,p.thrust>.13,p.power>.26,p.power>.46,p.gear>.998,p.brake>.24||p.stage==='hold'||p.stage==='park',p.canopy<.01,p.deploy>.66||p.blade>.5,Boolean(alert)]
  const drives=[p.power,p.thrust,clamp((p.trackSpeed??p.speed)/p.maxSpeed),p.dial/(p.maxSpeed-p.cruise-20),abs(p.gLoad)/10,p.gear,p.brake,p.canopy,p.deploy,p.blade]
  dials.forEach((o,j)=>o.rotation.z=.6-2.4*drives[j])
  toggles.forEach((o,j)=>o.rotation.x=(j===10?p.home:j===11?p.advanced:on[j])?-.59:.54)
  annunciators.forEach((l,i)=>strip.setColorAt(l,lightColor.set(p.power>.1&&on[i]?(i===9?0xff3122:i===6||i===8?0xffad42:0x87ffad):0x15221f)))
  toggles.forEach((o,i)=>keys.setColorAt(i,lightColor.set(p.power>.1&&o.rotation.x<0?(i===8?0xffad42:0x68dfd1):0x131c1d)))
  strip.instanceColor.needsUpdate=keys.instanceColor.needsUpdate=true
  dashLight.intensity=.046*p.power+.03*p.flash
  if(t-last>.041||t<last||lastPilot!==p){
   screens.draw(p,mode,pos,focus,t,course);last=t;lastPilot=p
   const {a,text,path,m}=hud
   a.clearRect(0,0,640,480)
   if(p.power>.82){
    a.save()
    a.beginPath();a.rect(155,70,330,253);a.clip()
    a.shadowColor="#092f32";a.shadowBlur=3;a.translate(320,138);a.rotate(-p.bank-p.spin+(cos(p.pitch+p.alpha)<0?PI:0))
    const pitch=Math.asin(sin(p.pitch+p.alpha))*180/PI
    for(let j=-9;j<=9;j++){
     let y=(pitch-10*j)*17.6
     if(y< -124||y>202)continue
     for(let s of [-1,1]){
      if(j<0)a.setLineDash([9,5])
      path([[s*56,y],[s*115,y],[s*115,y+(j<0?-7:7)]],guideColor(id),2)
      a.setLineDash([])
      text(s*137,y,10*j,20,guideColor(id))
     }
    }
    a.restore()
    const hue=guideColor(id)
    a.shadowColor='#041918';a.shadowBlur=3
    const hd=(p.yaw*180/PI+360)%360
    for(let j=Math.floor(hd/5)-4;j<=Math.floor(hd/5)+4;j++){
      const x=320+(j*5-hd)*9.3
      if(x<151||x>489)continue
      path([[x,41],[x,41+(j%2?6:11)]],hue,2)
      if(j%2===0&&Math.abs(x-320)>55)text(x,27,(j*5+360)%360,18,hue)
    }
    path([[312,61],[320,52],[328,61]],hue,2)
    text(320,24,String(round(hd)%360).padStart(3,'0'),25,hue)
    for(const s of [-1,1]){
      const x=320+223*s
      const v=s<0?round((p.trackSpeed??p.speed)*3.6):round(p.alt)
      text(x,165,s<0?'KM/H':'ALT M',17,hue)
      path([[x-50,183],[x+50,183],[x+50,225],[x-50,225],[x-50,183]],hue,2)
      text(x,205,v,28,hue)
      text(x,250,s<0?'M '+((p.trackSpeed??p.speed)/343).toFixed(2):Math.round(p.verticalSpeed??p.speed*sin(p.pitch))+' VS',19,hue)
    }
    if(alert){
     hud.fill(185,319,270,47,'rgba(59,16,6,.77)')
     text(320,344,alert,30,'#ffbc70')
    }else if(p.gear>0&&p.gear<1)text(320,344,'GEAR  '+round(p.gear*100)+'%',24,amber)
    else if(p.recover||p.brake>.34||p.slash>0||p.lock>.02)text(320,344,p.recover?'LEVEL':p.slash?'CUT':p.brake>.34?'BRAKE':'LOCK  '+round(p.lock*100)+'%',23,guideColor(id))
    else if(p.advanced)text(320,344,'SET  '+round(3.6*clamp(p.cruise+p.dial,99,p.maxSpeed-20)),23,guideColor(id))
    a.shadowColor='#042927';a.shadowBlur=4
    text(320,388,p.gLoad.toFixed(1)+' G',25,guideColor(id))
    text(120,388,p.operation==='trap'?'CV APP':p.home?'ILS 18':p.recover?'LEVEL':p.loop?p.loop.which.toUpperCase().slice(0,6):p.stage.toUpperCase(),23,guideColor(id))
    text(520,388,p.slash?'CUT':p.gear>.99?'GEAR':p.lock>=1?'LOCK':p.blade>.92?'BLADE':p.thrust>.9?'MAX':'NAV',24,guideColor(id))
   }
   a.shadowBlur=0;m.needsUpdate=true
  }
  renderer.clearDepth();renderer.render(scene,camera)
 }
}
const guideColor=id=>id?'#8af1eb':'#9afa9c'
export function cockpit(tex,env){
 const decks=[cockpitModel(0,tex,env),cockpitModel(1,tex,env)]
 return (renderer,p,id,t,cam,mode,focus,pos,course=route)=>decks[id](renderer,p,t,cam,mode,focus,pos,course)
}
