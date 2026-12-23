import {opticalPane} from './quartz.js'

import {bindDetail,fieldCache} from './detail.js'
import {makeMirage} from './mirage.js'
import {interceptor} from './foil.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
const OFFLINE=typeof MANTA_REEL!=='undefined' && MANTA_REEL
const $=id=>document.getElementById(id), board=$('space'), canvas=$('model')
const vec=(...p)=>new T.Vector3(...p)
const P=([x,y,z])=>vec(x,z,345-y).multiplyScalar(.032)
const clamp=(u,a=0,b=1)=>Math.min(Math.max(u,a),b), smooth=x=>(x=clamp(x),x*x*(3-2*x))
const plots={
 '总览':[[1.12,-1.44,1.04],[0,345,0],0,'persp'],
 '正面':[[0,-1,0],[0,340,7],843],
 '侧面':[[1,0,0],[0,343,8],707],
 '俯视':[[0,1e-5,1],[0,343,0],840],
 '机腹':[[0,1e-5,-1],[0,343,0],857],
 '后方':[[0,1,0],[0,345,6],839],
 '后掠翼':[[.55,1,.64],[0,345,0],0,'persp'],
 '翼刃全景':[[.51,-1.39,1.37],[0,345,0],0,'persp',{blade:1,engine:.88,dash:0}],
 '前缘透视':[[.44,-1,.26],[208,419,5],253,'persp',{blade:1,dash:0}],
 '光刃截面':[[.73,-1,.65],[222,429,6],91,'persp',{blade:1,dash:0}],
 '收纳槽':[[.81,-1,.31],[217,443,6],28,'persp',{blade:0,dash:0}],
 '翼下刃面':[[-.54,-.77,-1],[-222,427,6],152,'persp',{blade:1,dash:0}],
 '高速截击':[[.89,-1.19,.86],[0,345,0],0,'persp',{blade:1,dash:1,engine:1,wave:1}],
 '舱盖侧视':[[1,-.32,.233],[0,240,28],219,null,{canopy:1,gear:1,blade:0,engine:0,slat:0}],
 '舱盖闭合':[[1,-.32,.233],[0,210,28],149,null,{canopy:0,gear:0,blade:0,engine:0,slat:0}],
 '座舱俯视':[[.66,-.4,.815],[0,215.5,28],118,null,{canopy:1,blade:0,engine:0}],
 '滑座特写':[[1,-.26,.42],[13,247,31],66,null,{canopy:1,blade:0,engine:0}],
 '驾驶舱':[[.8,-.65,.78],[0,213,31],180,'persp',{canopy:1}],
 '飞行仪表':[[.014,1,.88],[0,186,16],24.3,'persp',{canopy:1}],
 '座舱滑轨':[[.92,-.38,.37],[13,236,29.4],59,'persp',{canopy:.86,blade:0}],
 '机鼻至翼根':[[1,0,0],[0,252.09,-6.29],523.52,null,{canopy:0,gear:0,survey:0,slat:0,blade:0,dash:0,engine:0,wave:0}],
 '翼根俯视':[[0,.00001,1],[0,241,0],185.31,null,{canopy:0,gear:0,survey:0,blade:0,dash:0,slat:0,engine:0,wave:0}],
 '翼根侧肩':[[.96,-.25,.37],[19,248,18],234,'persp',{canopy:0,gear:0,blade:0,slat:0,dash:0}],
 '舱门排布':[[-.12,-.06,-1],[0,380,-18],298,null,{gear:0,survey:0,fire:0,blade:0,slat:0,dash:0,engine:0,wave:0}],
 '短舱侧壁':[[1,0,-.126],[71,421,-12.6],238,null,{gear:0,blade:0,slat:0,dash:0,engine:0,wave:0}],
 '另一侧短舱':[[-1,0,-.126],[-71,421,-12.6],238,null,{gear:0,blade:0,slat:0,dash:0,engine:0,wave:0}],
 '进气口前唇':[[.91,-.51,-.22],[44,296,0],160,'persp',{gear:0,blade:0,slat:0,dash:0}],
 '前机身侧视':[[1,0,0],[0,178,9],356,null,{canopy:0,gear:0,survey:0,slat:0,blade:0,dash:0,engine:0,wave:0}],
 '前轮侧视':[[1,0,0],[0,178,-10],358,null,{gear:1,canopy:0,steer:0,engine:0}],
 '前舱正视':[[0,-1,.00001],[0,329,11],260,null],
 '拼板收口':[[.93,-.38,.48],[20.4,281.4,25.9],14.8,'persp'],
 '脊背检修盖':[[.64,-.81,.42],[17.84,349.4,27.75],22,'persp'],
 '翼根拼板':[[.14,-.18,1],[0,321,20],204,'persp'],
 '进气道':[[.34,-1,-.31],[50,337,-10],107,'persp'],
 '前起落架':[[.79,-.64,-.28],[0,290,-34],149,'persp',{gear:1,steer:.47}],
 '主起落架':[[.89,-.7,-.25],[50,409,-40],132,'persp',{gear:1}],
 '轮舱':[[.38,.4,-1],[50,431,-21],127,'persp',{gear:.52}],
 '激光炮':[[.89,-.93,-.61],[0,375,-29],61,'persp',{survey:1,scan:.09,look:.31,gear:0,fire:0}],
 '炮口内构':[[.33,-1,-.46],[0,365,-40],31,'persp',{survey:1,scan:0,look:.29,gear:0,fire:0}],
 '炮舱滑门':[[.14,-.24,-1],[0,378,-12],53,'persp',{survey:.168,gear:0,fire:0}],
 '主轮滑轨':[[.39,.31,-1],[50,420,-24],92,'persp',{gear:.126,survey:0}],
 '机背过渡':[[0,1,.49],[0,362,23],157,'persp',{blade:0,gear:0,survey:0,canopy:0}],
 '双进气口':[[0,-.58,-1],[0,396,-11],277,'persp',{gear:0,blade:0,survey:0,engine:0}],
 '双发截面':[[0,.00001,1],[0,435,7],250,null,{blade:0,engine:0}],
 '尾梁曲面':[[.09,1,1.69],[0,550,8],126,'persp',{engine:0}],
 '喷口俯视':[[0,.0001,1],[0,536,0],174,'persp',{engine:0}],
 '斜切喷口':[[.97,.67,.74],[50,538,-2],82,'persp',{engine:0,wave:0}],
 '双锥俯视':[[.028,-.44,1],[0,381,19],213,'persp',{engine:0}],
 '短舱前缘':[[.29,-.63,1],[50,359,20],105,'persp',{engine:0}],
 '锥尖拼缝':[[.26,-.51,.93],[50,340,17],55,'persp',{engine:0}],
 '短舱压环':[[.16,-.50,.96],[50,340,18],27,'persp',{engine:0}],
 '中央锁扣':[[-.22,-.29,1],[50,340,18.1],8.3,'persp',{engine:0}],
 '压环侧面':[[.75,-.41,.48],[55,341,17],16,'persp',{engine:0}],
 '蒙皮细节':[[.42,-.61,.96],[2,345,26],193,'persp',{engine:0}],
 '短舱侧线':[[1,-.32,.213],[50,376,19],148,'persp',{engine:0}],
 '翼身漆面':[[.68,-.84,.42],[18,347,28],41,'persp'],
 '镜腔':[[.012,1,.025],[50,550,-4],50,'persp',{engine:.75,wave:.46}],
 '重力波':[[1.17,1,.42],[50,573,-4],119,'persp',{engine:1,wave:1}],
 '双发推进':[[.34,1,.135],[0,550,-6],211,'persp',{engine:.85,wave:1}],
 '翼面转轴':[[.24,1,.7],[173,463,8],183,'persp',{slat:.73,flap:.61,pitch:.78,rollL:-.65}],
 '翼梢':[[.72,-1,.76],[329,579,21],212,'persp',{tipL:.81,rollL:-.43}]
}
const clearance=['gear','slat','canopy','survey']
const preset={'光刃待命':{blade:1,engine:.82},'收刃巡航':{engine:.66,blade:0},'高速截击':{blade:1,dash:1,engine:1,wave:1},'停机':{gear:1,canopy:1,engine:0},'着陆':{gear:1,slat:1,flap:.95,pitch:.23,engine:.35},'激光炮':{survey:1,scan:.09,look:.31,engine:.61},'滑门检视':{survey:.18,engine:0},'重力推进':{engine:1,wave:1}}
const views={'整机':'总览','正面':'正面','机背':'俯视','机翼':'后掠翼','机腹':'机腹','座舱':'驾驶舱','喷口':'双发推进'}
const controls={
 '飞行':{
   camera:'后掠翼',
   actions:[['左转',{bank:-.9,pitch:.14,flap:0,slat:0}],['右转',{bank:.9,pitch:.14,flap:0,slat:0}],['进近',{bank:0,slat:.86,flap:.92,pitch:.27}]],
   sliders:['bank 联动横滚 19','slat 前缘襟翼 16','flap 内襟翼 27','pitch 俯仰 18','rollL 左升降副翼 19','rollR 右升降副翼 19','tipL 左翼梢舵 14','tipR 右翼梢舵 14'],
   hint:'横滚会联动两侧升降副翼和翼梢舵。单独调整任一翼面可以解除联动。'
 },
 '起落架':{
   camera:'机腹',
   actions:[['收起',{gear:0,wheels:0}],['放下',{gear:1,steer:0}],['着陆',preset.着陆,'侧面']],
   sliders:['gear 起落架收放','steer 前轮转向 28','wheels 车轮滚动 360'],
   inspect:['前起落架','主起落架','主轮滑轨'],
   hint:'前轮转向会自动放下起落架。切到主轮滑轨，拖动收放进度观察舱门内收。'
 },
 '座舱':{
   camera:'驾驶舱',
   actions:[['关闭',{canopy:0}],['半开',{canopy:.5}],['全开',{canopy:1}]],
   sliders:['canopy 滑动舱盖'],inspect:['舱盖侧视','座舱滑轨','飞行仪表'],
   hint:'切换侧视或滑轨近景，观察舱盖抬升和向后滑动的过程。'
 },
 '推进':{
   camera:'双发推进',
   actions:[['关闭',{engine:0}],['巡航',{engine:.66,wave:1}],['重力推进',preset.重力推进,'重力波']],
   sliders:['engine 推进功率','wave 外部波强度','haze 空气扭曲'],
   inspect:['斜切喷口','镜腔','双发推进'],
   hint:'固定喷口内的光环随推进功率变亮。切到双发推进可观察重力波和空气折射。'
 },
 '光刃':{
   camera:'翼刃全景',
   actions:[['收刃巡航',preset.收刃巡航,'总览'],['光刃待命',preset.光刃待命,'翼刃全景'],['高速截击',preset.高速截击,'高速截击']],
   sliders:['blade 光刃展开','dash 冲刺强度'],
   inspect:['前缘透视','光刃截面','翼下刃面'],
   hint:'展开光刃时自动收起起落架、前缘襟翼和炮舱，关闭舱盖。按 X 播放掠切，可拖动时间轴查看任一瞬间。'
 },
 '激光':{
   camera:'激光炮',
   actions:[['收起',{survey:0}],['滑门检视',preset.滑门检视,'炮舱滑门'],['激光炮',preset.激光炮,'激光炮']],
   sliders:['survey 滑门与升降','scan 炮塔回转 76','look 炮口下俯 56'],
   inspect:['炮舱滑门','炮口内构','机腹'],
   hint:'炮舱滑门先内收，随后炮塔下降。发射双脉冲时会自动收轮并展开炮塔。'
 }
}
const sections=[
 ['整机','飞行','总览 正面 侧面 俯视 机腹 后方 后掠翼'],
 ['光刃与冲刺','光刃','翼刃全景 前缘透视 光刃截面 收纳槽 翼下刃面 高速截击'],
 ['座舱与滑轨','座舱','舱盖侧视 舱盖闭合 座舱俯视 滑座特写 驾驶舱 飞行仪表 座舱滑轨 前舱正视'],
 ['起落架与轮舱','起落架','前轮侧视 前起落架 主起落架 轮舱 主轮滑轨 舱门排布'],
 ['激光与滑门','激光','激光炮 炮口内构 炮舱滑门'],
 ['翼面与翼根','飞行','机鼻至翼根 翼根俯视 翼根侧肩 翼根拼板 翼面转轴 翼梢'],
 ['机体与蒙皮','飞行','前机身侧视 拼板收口 脊背检修盖 机背过渡 尾梁曲面 蒙皮细节 翼身漆面'],
 ['短舱与进气道','推进','短舱侧壁 另一侧短舱 进气口前唇 进气道 双进气口 双发截面 双锥俯视 短舱前缘 锥尖拼缝 短舱压环 中央锁扣 压环侧面 短舱侧线'],
 ['重力引擎','推进','喷口俯视 斜切喷口 镜腔 重力波 双发推进']
]
const ranges={...ANIM.keys,haze:[0,1],dash:[0,1],engine:[0,1],wave:[0,1],bank:[-1,1]},state={},target={},fields={},groups={},tracks={},buttons={}
const tabFor={},presets=[],details=[]
const scene=new T.Scene(), dark=new T.Color(0x13262e)
let renderMirage,illuminate, passMode=false, autoShot=false, elapsed=0, flightClock=0
const passLength=7.4
let fieldMode=false,gl,model,cam,orbit,samples,dirty=true,turn=false,playing=false,manual=true,time=0,view='总览',active='',last=performance.now(),lights=[],wellLights=[],echoes=[],fronts=[],uScale=1,phase=.49
let cache,fxVisible=true,detail, quality=OFFLINE||location.hash==='#full'?'full':'auto'
let movingUntil=0, pendingShadow=true, lastShadow=-Infinity, interactive=false
let width=1,height=1,density=0,bufferWidth=0,bufferHeight=0
const applied={}
function interact(){movingUntil=performance.now()+235;dirty=true}
function setup(){
 gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,logarithmicDepthBuffer:OFFLINE,powerPreference:'high-performance',preserveDrawingBuffer:OFFLINE})
 renderMirage=makeMirage(gl)

 gl.toneMapping=T.ACESFilmicToneMapping
 gl.shadowMap.enabled=true;gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true;gl.shadowMap.type=T.PCFSoftShadowMap
 const pm=new T.PMREMGenerator(gl),env=new RoomEnvironment()
 scene.environment=pm.fromScene(env,.035).texture
 env.dispose();pm.dispose()
 const lamp=(col,where)=>{let l=new T.DirectionalLight(col,1);l.position.copy(vec(...where));scene.add(l);lights.push(l);return l}
 const key=lamp(0xfff4e8,[-7,13,7]);key.castShadow=true;key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{near:.8,far:42,left:-17,right:17,top:17,bottom:-17})
 key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00012;key.shadow.normalBias=.009;key.shadow.radius=2
 lamp(0xe4eeff,[3,6,-10]);lamp(0xfff5ea,[9,-6,2])
 const h=new T.HemisphereLight(0xeaf3ff,0xf0e2d4,.5);scene.add(h);lights.push(h)
 for(let d of [-1,1]){
  const bulb=(y,z,col,p)=>{const o=new T.PointLight(col,p,1.085,2);o.position.copy(P([50*d,y,z]));scene.add(o);return o}
  wellLights.push(bulb(532,-4,0x34c9ff,.07))
  bulb(339,-13,0xfff0e3,.067)
 }
 lightMode(0)
}
const skies=[]
let lighting=0
function sky(id){
 if(skies[id])return skies[id]
 const plate=document.createElement('canvas')
 plate.width=1280;plate.height=850
 const ctx=plate.getContext('2d')
 // Keep an opaque plate for the refraction pass, matched at the canvas
 // edges to the shared header and timeline.
 ctx.scale(640,425)
 const field=ctx.createRadialGradient(.9,.86,0,1,1,1)
 const colors=id===1?['#294051','#192f41','#13283a']:id===0?['#e2e2e2','#dedede','#dadada']:['#e9ebed','#dee3e6','#d3dade']
 field.addColorStop(0,colors[0]);field.addColorStop(.67,colors[1]);field.addColorStop(1,colors[2])
 ctx.fillStyle=field;ctx.fillRect(0,0,2,2)
 const tex=new T.CanvasTexture(plate);tex.colorSpace=T.SRGBColorSpace
 tex.userData.border=colors[2]
 return skies[id]=tex
}
function lightMode(i){
 scene.background=sky(i)
 const l=[[1.78,1.16,.305,.23,.53,.787],[1.27,2.62,.37,.24,.46,.82],[1.34,1.07,1.02,1.23,.95,1.08]][i]
 lights.forEach((o,k)=>o.intensity=l[k]);scene.environmentIntensity=l[4];gl.toneMappingExposure=l[5]
 cache?.reset()
 lighting=i
 $('scene').style.background=scene.background.userData.border
 $('scene').classList.toggle('fast',i===1)
 $('sun').textContent='◐　'+['摄影棚','暗场','检修灯'][i]
 dirty=true
}
// All bands sample a continuous field on the same rounded-rectangle shell.
function fieldMaterial(){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
  uniforms:{gain:{value:1},ambient:{value:1},q:{value:0},t:{value:0}},
  vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 vCoord;
    uniform float q,t;
    void main(){
      vCoord=(vec2(abs(position.x),position.y)/.032-vec2(50.,-4.01))/vec2(10.91,7.405);
      vec3 p=position;
      float lean=exp(-q*3.9);
      float angle=atan(vCoord.y,vCoord.x);
      p.z+=.032*(16.15*(1.+vCoord.y)*lean+.32*sin(7.*angle-4.1*t+q*18.)*q);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 vCoord;
    uniform float gain,ambient,t,q;
    void main(){
      #include <logdepthbuf_fragment>
      vec2 c=pow(abs(vCoord),vec2(4.4843));
      float a=atan(vCoord.y,vCoord.x);
      float d=pow(c.x+c.y,1./4.4843);
      float glint=.5+.5*sin(6.*a+q*8.-3.1*t+.3*sin(16.*a));
      float f=.989+.006*sin(8.*a-4.*t+11.*q);
      float aa=min(.036,fwidth(d)*.47);
      float crest=exp(-pow(abs(d-f)/(.018+aa),2.));
      float veil=exp(-abs(d-f)*11.);
      float echo=exp(-abs(d-(.912-.035*q))/(.009+aa))*.43;
      float caustic=pow(.5+.5*cos(28.*a+7.*q-t*1.6),9.)*glint;
      float taper=smoothstep(.702,.852,d)*(1.-smoothstep(1.038,1.089,d));
      float alpha=gain*taper*(.83*crest+echo+(.36+.32*glint+.24*caustic)*veil);
      vec3 tint=mix(vec3(.009,.127,.52),vec3(.028,.41,1.),ambient);
      vec3 col=mix(tint,vec3(.135,.797,1.),veil*.59+echo*.46);
      col=mix(col,vec3(.72,.985,1.),clamp(crest*(.62+.37*glint)+caustic*.24,0.,1.));
      gl_FragColor=vec4(col,min(.992,alpha));
      #include <colorspace_fragment>
    }`
  })
}
let flashClock=-1, muzzleLight, pulseGlow, inspection
function setupPulse(){
 inspection=new T.PointLight(0xb7e4ff,0,1.58,2)
 scene.add(inspection)
 const node=tracks.fire.find(([dst])=>dst.isVector3)?.[0]
 let laser
 model.traverse(o=>{if(o.position===node)laser=o})
 if(!laser)throw Error('Missing pulse origin')
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [f,c] of [[0,'#ffffff'],[.1,'#c0faff'],[.28,'#61e5ffa8'],[.55,'#149bff30'],[1,'#0077ff00']])grad.addColorStop(f,c)
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const tex=new T.CanvasTexture(canvas)
 pulseGlow=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
 pulseGlow.position.z=.21;pulseGlow.scale.setScalar(.89);pulseGlow.renderOrder=8;laser.add(pulseGlow)
 muzzleLight=new T.PointLight(0x48d9ff,0,1.48,2)
 muzzleLight.position.z=.28;laser.add(muzzleLight)
 for(const r of [.041,.063,.102]){
   const a=new T.Mesh(new T.CylinderGeometry(r*.44,r,6.2,20,1,true),new T.MeshBasicMaterial({color:0x3ccaff,transparent:true,opacity:.0034/r,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
   a.rotation.x=Math.PI*.5;a.position.z=3.30;laser.add(a)
 }
}
function ready(data,indices){
 model=data.scene;scene.add(model)
 detail=bindDetail(data,OFFLINE,indices)
 let all=[],tri=0
 model.updateMatrixWorld(true)
 model.traverse(o=>{
  const marker=(o.userData?.name||o.name).match(/^FX[ _](\d+)[ _]([LR])$/)
  if(marker)fronts.push({o,j:+marker[1],d:marker[2]==='L'?1:-1})
  if(!o.isMesh)return
  const m=o.material, code=parseInt(m.name)
  o.castShadow=!m.transparent;o.receiveShadow=true
  if(m.transparent){m.depthWrite=false;o.renderOrder=code===40?6:4}
  if(code===40)opticalPane(m,scene.environment)
  if(code===70){
    const n=Number(m.name.slice(-2))
    const mat=m.clone();o.material=mat
    mat.emissive.setRGB(.041+.28*Math.exp(-n*.652),.398+.438*Math.exp(-n*.31),1.)
    mat.envMap=scene.environment;mat.envMapIntensity=.024
    echoes.push([mat,n])
  }
  if(code>=80&&code<=83){
    o.castShadow=false;o.receiveShadow=false
    const j=Number(m.name.slice(-2)),band=code-80
    const mat=fieldMaterial()
    mat.forceSinglePass=true;o.material=mat
    mat.userData={j,band}
  }
  if(code>=64&&code<=66){m.envMap=scene.environment;m.envMapIntensity=code===65?.68:.27;m.roughness=Math.max(.21,m.roughness)}
  if(code<=7){m.envMapIntensity=.76;m.clearcoatRoughness=.336}
  if(code>=20&&code<40&&m.metalness>.4)m.envMapIntensity=.58
  if(code===28||code===27)m.envMapIntensity=.19
  const a=o.geometry.attributes.position
  tri+=(o.geometry.index?.count||a.count)/3
  if(a.count>100&&[1,2,3,4,5,11,40].includes(code)){
    for(let j=0;j<a.count;j+=19)all.push(vec().fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld))
  }
 })
 samples=all
 let bound=0
 for(const clip of data.animations.slice(1)){
  if(clip.name==='blade')continue
  tracks[clip.name]=clip.tracks.map(t=>{
    const n=t.name.lastIndexOf('.'),ob=model.getObjectByName(t.name.slice(0,n)),prop=t.name.slice(n+1)
    if(!ob)throw Error('Missing '+t.name)
    bound++
    return [ob[prop],t.createInterpolant()]
  })
 }
 for(let f of fronts){
   f.bands=[];f.o.traverse(o=>{if(o.isMesh)f.bands.push(o.material)})
 }
 if(fronts.length!==22||echoes.length!==32)throw Error('Field binding '+fronts.length+'/'+echoes.length)
 console.log(tri+' triangles / '+bound+' control tracks / '+samples.length+' samples')
 illuminate=interceptor(scene,model,ANIM.edge)
 setupPulse()
 cache=fieldCache(gl,scene,model)
 bindUI();reset();$('notice').hidden=true
 const initialView=({ '#hood':'舱盖侧视','#quartz':'舱盖闭合','#slide':'滑座特写','#tub':'座舱俯视','#belly':'舱门排布','#flank':'短舱侧壁','#port':'另一侧短舱','#cannon':'激光炮','#bore':'炮口内构','#hatch':'炮舱滑门','#rail':'主轮滑轨','#spine':'机背过渡','#intake':'双进气口','#nozzles':'双发截面','#chine':'机鼻至翼根','#root':'翼根俯视','#quarter':'翼根侧肩','#lip':'进气口前唇','#profile':'前机身侧视','#gear':'前轮侧视','#cones':'双锥俯视','#ring':'短舱压环','#wear':'蒙皮细节' })[location.hash]
 if(initialView)choose(initialView)
 let tid
 new ResizeObserver(()=>{resize();clearTimeout(tid);tid=setTimeout(()=>{if(!passMode&&cam.isPerspectiveCamera&&!plots[view][2]&&!turn)fitWhole();dirty=true},60)}).observe(board)
 window.inspector={choose,startPass,cutFrame,leavePass,instant,seek,lightMode,state,tracks,model,frame,capture:()=>{present(true);return canvas.toDataURL('image/jpeg',.945)}}
 last=performance.now();requestAnimationFrame(loop)
 // Warm the hidden target, sparks and interior materials after first paint.
 if(!OFFLINE)requestAnimationFrame(()=>requestAnimationFrame(()=>{
   gl.compileAsync(scene,cam).catch(e=>console.warn('Material warmup',e))
 }))
}
function resize(){
 if(!cam)return
 let w=board.clientWidth,h=board.clientHeight,ar=w/h
 if(!w||!h)return
 width=w;height=h
 if(cam.isPerspectiveCamera)cam.aspect=ar
 else {
    const span=view==='舱门排布'?Math.max(uScale,ar*222*.032):uScale
    cam.left=-span/2;cam.right=span/2;cam.top=span/2/ar;cam.bottom=-cam.top
 }
 cam.updateProjectionMatrix();if(passMode&&autoShot)cutFrame(elapsed);dirty=true
}
function fitWhole(){
 const ar=board.clientWidth/board.clientHeight,p=vec(),c=vec(),right=vec(1,0,0).applyQuaternion(cam.quaternion),up=vec(0,1,0).applyQuaternion(cam.quaternion)
 for(let k=0;k<4;k++){
  cam.updateMatrixWorld()
  let x=99,y=99,r=-99,b=-99
  for(const v of samples){
   p.copy(v).project(cam)
   x=Math.min(x,p.x);y=Math.min(y,p.y);r=Math.max(r,p.x);b=Math.max(b,p.y)
  }
  const dist=cam.position.distanceTo(orbit.target),h=dist*Math.tan(cam.fov*Math.PI/360)
  c.copy(right).multiplyScalar(.5*(x+r)*h*ar).addScaledVector(up,.5*(b+y)*h)
  cam.position.add(c);orbit.target.add(c)
  const horizontalFit=board.clientWidth<560?1.76:1.63
  cam.position.sub(orbit.target).multiplyScalar(Math.max((r-x)/horizontalFit,(b-y)/1.64)).add(orbit.target)
 }
}
function choose(name,pose=true){
 const [d,targetPoint,width,persp,config]=plots[name]
 if(passMode)leavePass()
 if(['重力波','镜腔','双发推进','翼刃全景','光刃截面','翼下刃面','高速截击'].includes(name)){
   if(lighting===0){fieldMode=true;lightMode(1)}
 }else if(fieldMode){lightMode(0);fieldMode=false}
 view=name;turn=false;$('turn').setAttribute('aria-pressed',false)
 const ar=board.clientWidth/board.clientHeight
 const axis=vec(d[0],d[2],-d[1]).normalize(),center=P(targetPoint)
 let w=width*.032
 if(orbit)orbit.dispose()
 if(persp){
    cam=new T.PerspectiveCamera(29,ar,.018,700)
    w=width?Math.max(w,w*ar*.877):28
 }else{
    cam=new T.OrthographicCamera(-1,1,1,-1,.02,600)
    uScale=w*Math.max(1,ar*(width===238?.15:width===840||width===857?1.08:name==='双发截面'?1.08:name==='前轮侧视'?.49:name==='前机身侧视'?.373:name==='机鼻至翼根'?.3434:name==='翼根俯视'?1.655:.235))
 }
 cam.layers.enable(1);cache.reset()
 cam.position.copy(axis).multiplyScalar(persp?w/(2*Math.tan(cam.fov*Math.PI/360)):54).add(center)
 cam.lookAt(center);orbit=new OrbitControls(cam,canvas)
 orbit.target.copy(center);orbit.minDistance=.10;orbit.maxDistance=141;orbit.maxZoom=280;orbit.minZoom=.32;orbit.zoomToCursor=true;orbit.autoRotateSpeed=.82
 orbit.addEventListener('change',interact)
 orbit.addEventListener('start',()=>{autoShot=false;turn=false;$('turn').setAttribute('aria-pressed',false)})
 resize();orbit.update()
 if(!width)fitWhole()
 if(name==='前舱正视'){uScale=242*Math.max(1,ar*.635)*.032;resize()}
 if(name==='飞行仪表'){
    cam.position.copy(P([.32,205,32]));cam.fov=58;cam.updateProjectionMatrix()
 }
 orbit.update();movingUntil=0;dirty=true
 if(pose){
   if(config)drive({...config})
   selectTab(tabFor[name])
 }
 for(const [k,b] of Object.entries(buttons))pressed(b,k===name)
 for(const [k,b] of details)pressed(b,k===name)
 $('inspect').setAttribute('aria-pressed',name==='蒙皮细节')
 $('details').value=buttons[name]?'':name
}
function field(){
 const p=state.engine,beam=state.wave
 const safe=1-smooth(Math.max(state.slat,state.gear,state.canopy,state.survey)*38)
 illuminate(state.blade*safe,state.dash*safe,flightClock,passMode?elapsed:-9)
 for(const l of wellLights)l.intensity=.027*p
 const openBay=state.survey>.002
 const well=state.gear>.003&&!openBay
 const forward=view.includes('前轮')||view.includes('前起落')
 inspection.position.copy(P(openBay?[0,375,-11]:forward?[0,298,-4]:[(cam?.position.x??1)>=0?50:-50,418,-19]))
 inspection.intensity=openBay?.046*smooth(state.survey*7):well?.073*smooth(state.gear*8):0
 for(const [m,j] of echoes){
   m.emissiveIntensity=4.52*p*(.859**j)*(1+.135*Math.cos(phase*6*Math.PI/11-.82*j))
 }
 for(const f of fronts){
   const q=((phase+f.j)%11)/11,s=1+q*.296,amp=beam*p*smooth(13*q)*(1-q)**1.49
   f.o.visible=amp>.00045
   f.o.scale.set(s,s,1)
   f.o.position.set(.032*50*f.d*(1-s),-.032*4.01*(1-s),-.032*(565.7+q*(53+30*p)))
   for(const m of f.bands){
    m.uniforms.q.value=q;m.uniforms.t.value=flightClock;m.uniforms.gain.value=amp*(.95+.22*Math.sin(4.28*q))
    m.uniforms.ambient.value=lighting===1?1:0
   }
 }
 dirty=true
}
function place(){
 cache.reset()
 for(const [key,a] of Object.entries(tracks)){
    const [lo,hi]=ranges[key]
    let v=state[key]
    if(key==='steer')v*=smooth((state.gear-.90)*10)
    if(key==='look'||key==='scan')v*=smooth((state.survey-.88)/.12)
    if(key==='fire'){
      if(state.gear>.001||state.survey<.999||target.gear>.001||target.survey<.999)v=0
      muzzleLight.intensity=v*.059;pulseGlow.visible=v>.001
    }
    if(key==='wheels')v-=Math.floor(v)
    if(applied[key]===v)continue
    applied[key]=v;pendingShadow=true
    const position=clamp((v-lo)/(hi-lo))
    for(const [dst,curve] of a)dst.fromArray(curve.evaluate(position))
 }
 field()
}
function paint(inp){
 const span=inp.max-inp.min,pos=100*(+inp.value-inp.min)/span,zero=-100*inp.min/span
 inp.style.setProperty('--p1',Math.min(pos,zero)+'%')
 inp.style.setProperty('--p2',Math.max(pos,zero)+'%')
}
function pressed(button,on){
 if(button.getAttribute('aria-pressed')===String(on))return
 button.setAttribute('aria-pressed',on)
 button.classList.toggle('on',on)
}
function selectTab(name,focus=false){
 for(const [title,[tab,pane]] of Object.entries(groups)){
   pressed(tab,title===name)
   pane.classList.toggle('on',title===name)
 }
 if(focus)choose(controls[name].camera,false)
}
const stamp=t=>'00:'+String(Math.floor(t)).padStart(2,'0')
const chapters=Object.entries(ANIM.chapters).sort((a,b)=>a[0]-b[0])
function setText(id,text){
 const node=$(id)
 if(node.textContent!==text)node.textContent=text
}
function sync(){
 for(let [k,[e,t,m]] of Object.entries(fields)){
  let v=state[k]
  if(k==='wheels'&&v>1)v%=1
  if(e.lastSynced===v && Math.abs(+e.value-v)<.00051)continue
  e.lastSynced=v
  e.value=v
  const value=Math.round(v*(m||100))+(m?'°':'%')
  if(t.textContent!==value){t.textContent=value;e.setAttribute('aria-valuetext',value)}
  paint(e)
 }
 setText('pulse',flashClock<0?'发射双脉冲':state.survey<.999||state.gear>.001?'等待机构就位':'脉冲发射中')
 for(const b of presets)pressed(b,b===lastPreset&&b.textContent===active)
 const timeline=$('timeline'),position=passMode?elapsed:time
 const duration=passMode?passLength:26
 if(+timeline.max!==duration){timeline.max=duration;$('endPass').hidden=!passMode}
 timeline.value=position;paint(timeline)
 const label=playing?'暂停演示':'播放演示'
 if($('state').textContent!==label){
   $('state').textContent=label
   $('symbol').setAttribute('d',playing?'M11 10H14V22H11Z M18 10H21V22H18Z':'M13 10 23 16 13 22Z')
 }
 setText('clock',passMode?'00:0'+elapsed.toFixed(1)+' / 00:07.4':stamp(time)+' / 00:26')
 if(passMode){
   setText('phase',elapsed<1.36?'翼刃充能':elapsed<3.36?'加速接近':elapsed<4.17?'掠切':'脱离')
   return
 }
 setText('phase',manual?(active||'手动'):chapters.findLast(([k])=>time>=+k)[1])
}
function stop(){if(passMode)leavePass();playing=false;active='';manual=true}
function drive(set,all=false){
 stop()
 if(all||set.survey!==undefined||set.gear>0||set.blade>0){flashClock=-1;target.fire=0;dirty=true}
 if(all)for(let k in ranges)target[k]=k==='haze'?.78:k==='wave'?1:k==='engine'?.66:ANIM.start[k]||0
 Object.assign(target,set)
 if(set.dash>0)Object.assign(target,{blade:1,engine:1,wave:1})
 if(set.blade>0||set.dash>0)Object.assign(target,{gear:0,canopy:0,slat:0,survey:0,scan:0,look:0,steer:0})
 if(set.blade<.999||set.engine<.8)target.dash=0
 if(set.gear||set.slat||set.canopy||set.survey||set.steer||set.look||set.scan)target.blade=target.dash=0

 if(set.steer!==undefined&&set.steer!==0)target.gear=1
 if((set.look||set.scan)&&set.survey===undefined)target.survey=1
 if(set.survey<.98)target.scan=target.look=0
 if(set.gear<.98)target.steer=0
 if(set.bank!==undefined)Object.assign(target,{rollL:set.bank,rollR:-set.bank,tipL:set.bank*.82,tipR:-set.bank*.82})
 else if(['tipL','tipR','rollL','rollR'].some(k=>set[k]!==undefined))target.bank=0
 sync()
}
function instant(set){
 drive(set,true);Object.assign(state,target);place();sync();frame()
}
function reset(){
 time=0;flightClock=0;phase=.49;fieldMode=false
 instant(preset.收刃巡航);active='待命';lightMode(0);choose('总览',false);selectTab('飞行');sync()
}
function seek(t){
 flashClock=-1
 if(passMode)leavePass()
 manual=false;time=clamp(t,0,26);active=''
 let n=time*ANIM.fps,i=Math.floor(n),v=n-i
 for(let [key,a] of Object.entries(ANIM.data))state[key]=a[i]*(1-v)+(a[i+1]??a[i])*v
 const r=(a,b)=>smooth((time-a)/(b-a))
 state.engine=.66-.66*(r(1,4.21)-r(9.63,12.73))+.34*(r(15.52,16.54)-r(17.83,19.12))
 state.wave=1
 phase=time*66/26+.49+.48*(1-Math.cos(time*2*Math.PI/26))
 state.dash=r(16.3,16.81)*(1-r(17.62,18.14));flightClock=time
 state.bank=state.rollL
 Object.assign(target,state);place();sync()
}
// A separate timeline keeps the normal turntable and flight controls intact.
function leavePass(){
 passMode=false;playing=false;manual=true;autoShot=false;time=0
 Object.assign(target,state);field();sync()
}
function cutFrame(t){
 elapsed=clamp(t,0,passLength)
 const ramp=(a,b)=>smooth((elapsed-a)/(b-a))
 const boost=ramp(.82,2.14)*(1-ramp(5.92,7.36))
 state.blade=ramp(.14,1.58)
 state.dash=boost;state.engine=.56+.44*boost
 state.wave=1;flightClock=elapsed;phase=.49+elapsed*3.86
 const bank=.55*(ramp(1.34,2.54)-ramp(2.6,3.36))-.69*(ramp(4.26,5.39)-ramp(5.59,6.93))
 Object.assign(state,{bank,rollL:bank,rollR:-bank,tipL:bank*.82,tipR:-bank*.82})
 Object.assign(target,state)
 if(autoShot){
   const follow=ramp(1.37,3.01)-ramp(4.44,6.38)
   const theta=.16+.78*ramp(.04,3.63)+1.51*ramp(3.65,7.38)
   const elev=.71-.346*follow+.16*ramp(4.77,7.38)
   const dir=vec(Math.sin(theta)*Math.cos(elev),Math.sin(elev),Math.cos(theta)*Math.cos(elev))
   const aspect=Math.max(.38,cam.aspect)
   const range=T.MathUtils.lerp((53.5+13*ramp(4.52,5.75))*Math.max(1,1.24/aspect),11.32*Math.max(1,1.03/aspect),follow)
   orbit.target.copy(P([241*follow,351+follow*(92+24*(elapsed-3.65)),6]))
   cam.position.copy(orbit.target).addScaledVector(dir,range)
   orbit.update()
 }
 place();sync()
}
function startPass(){
 instant({blade:0,engine:.56})
 choose('高速截击',false)
 lightMode(1);fieldMode=true
 autoShot=passMode=playing=true;manual=false;active=''
 selectTab('光刃')
 cutFrame(0);last=performance.now()
}
function play(){
 if(passMode&&elapsed>=passLength){
    startPass();return
 }
 if(passMode){
   playing=!playing;sync();return
 }
 if(manual||time>=26)seek(0)
 playing=!playing
 sync()
}


function element(parent,tag,cls='',text=''){
 const el=document.createElement(tag)
 if(cls)el.className=cls
 if(text)el.textContent=text
 parent.append(el)
 return el
}
function buildSlider(box,str){
 const [k,n,m]=str.split(' '),row=element(box,'div','control')
 const line=element(row,'div','row'),label=element(line,'label','',n),value=element(line,'output','value')
 const e=element(row,'input')
 Object.assign(e,{id:'s_'+k,type:'range',min:ranges[k][0],max:ranges[k][1],step:'.001',value:0})
 label.htmlFor=e.id
 fields[k]=[e,value,+m||0]
 e.oninput=()=>{
   const v=+e.value
   drive({[k]:v})
   if(v>0&&clearance.includes(k))state.dash=state.blade=0
   if((k!=='blade'&&k!=='dash')||clearance.every(n=>!state[n]))state[k]=v
   if(k==='bank')Object.assign(state,{rollL:v,rollR:-v,tipL:v*.82,tipR:-v*.82})
   place();sync()
 }
}
let lastPreset=null
function addPreset(row,[name,config,camera]){
 const b=element(row,'button','',name)
 presets.push(b)
 b.onclick=()=>{
   drive(config,!!preset[name])
   lastPreset=b;active=name;time=0
   if(camera)choose(camera,false)
   sync()
 }
}
function buildPane(title,{actions,sliders,inspect,hint}){
 const tab=element($('tabs'),'button','',title)
 const pane=element($('panes'),'div','pane')
 groups[title]=[tab,pane]
 tab.onclick=()=>selectTab(title,true)
 const row=element(pane,'div','presets')
 for(const action of actions)addPreset(row,action)
 for(const slider of sliders)buildSlider(pane,slider)
 if(title==='座舱'){
   const park=element(pane,'button','launch','停机')
   park.onclick=()=>{drive(preset.停机,true);active='停机';time=0;choose('舱盖侧视',false);sync()}
 }
 if(title==='激光'){
   pane.id='optics'
   const pulse=element(pane,'button','launch','发射双脉冲')
   pulse.id='pulse'
   pulse.onclick=()=>{
     drive({survey:1,gear:0,fire:0})
     if(!['激光炮','炮口内构'].includes(view))choose('激光炮',false)
     flashClock=0
   }
 }
 if(title==='光刃'){
   const strike=element(pane,'button','launch','掠切演示')
   element(strike,'span','','7.4 s')
   strike.id='strike';strike.onclick=startPass;strike.setAttribute('aria-keyshortcuts','X')
   const back=element(pane,'button','off','退出掠切演示')
   back.id='endPass';back.hidden=true;back.onclick=()=>{leavePass();choose('翼刃全景')}
 }
 if(inspect){
   element(pane,'div','joint-title','观察角度')
   const bar=element(pane,'div','presets joint-views')
   for(const name of inspect){
     const b=element(bar,'button','',name)
     b.onclick=()=>choose(name,false)
     details.push([name,b])
   }
 }
 element(pane,'p','small',hint)
}
function bindUI(){
 for(const [name,camera] of Object.entries(views)){
   const button=element($('views'),'button','',name)
   button.onclick=()=>choose(camera,false);buttons[camera]=button
 }
 for(const [section,tab,views] of sections){
   const group=element($('details'),'optgroup');group.label=section
   for(const name of views.split(' ')){
     if(!plots[name]||tabFor[name])throw Error('Unknown or duplicate view '+name)
     tabFor[name]=tab
     group.append(new Option(name,name))
   }
 }
 if(Object.keys(tabFor).length!==Object.keys(plots).length)throw Error('Incomplete camera list')
 $('details').onchange=e=>choose(e.target.value||'总览')
 $('quality').value=quality
 $('quality').onchange=e=>{quality=e.target.value;dirty=true}
 document.addEventListener('visibilitychange',()=>{last=performance.now();dirty=true})
 canvas.addEventListener('webglcontextrestored',()=>{cache.reset();dirty=pendingShadow=true})
 $('panes').addEventListener('input',interact)
 $('timeline').addEventListener('input',interact)
 for(const [title,cfg] of Object.entries(controls))buildPane(title,cfg)
 $('play').onclick=play
 $('timeline').oninput=e=>{playing=false;passMode?cutFrame(+e.target.value):seek(+e.target.value)}
 $('reset').onclick=reset
 $('home').onclick=()=>choose(view,false)
 $('inspect').onclick=()=>choose(view==='蒙皮细节'?'总览':'蒙皮细节',false)
 $('sun').title='切换摄影棚、暗场与检修灯'
 $('sun').onclick=()=>{fieldMode=false;lightMode((lighting+1)%3)}
 $('hide').onclick=()=>document.body.classList.add('clean')
 $('expand').onclick=()=>document.body.classList.remove('clean')
 $('full').onclick=async()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 document.onfullscreenchange=()=>$('full').textContent=document.fullscreenElement?'退出全屏':'全屏'
 $('turn').onclick=()=>{autoShot=false;turn=!turn;$('turn').setAttribute('aria-pressed',turn)}
 document.addEventListener('keydown',e=>{
    if(e.target.matches('select,input')||e.metaKey||e.altKey||e.ctrlKey||e.repeat)return
    if(e.code==='Space'&&e.target.matches('button'))return
    if(e.code==='Space'){e.preventDefault();play()}
    if(e.key==='x')startPass()
    if(e.key==='h')document.body.classList.toggle('clean')
    if(e.key==='0')reset()
    if(e.key>='1'&&e.key<='6')choose(Object.keys(plots)[e.key-1])
 })
 canvas.ondblclick=e=>{
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(2*e.offsetX/board.clientWidth-1,1-2*e.offsetY/board.clientHeight),cam)
    const left=ray.intersectObjects(model.children,true).find(h=>h.object.visible&&!h.object.geometry.attributes.lift)
    if(!left){choose(view,false);return}
    let dir=cam.position.clone().sub(orbit.target)
    orbit.target.copy(left.point)
    if(cam.isPerspectiveCamera)dir.multiplyScalar(.44)
    else {cam.zoom=Math.min(cam.zoom*2.25,210);cam.updateProjectionMatrix()}
    cam.position.copy(orbit.target).add(dir);orbit.update();dirty=true
 }
}
// Avoid resizing the backing store for each pointer event. Settle once
// after the last gesture and repaint the same pose at inspection resolution.
function present(still=false){
 const now=performance.now()
 const busy=!still && quality!=='full' && (turn||playing||now<movingUntil)
 const lite=!still && (busy||quality==='fast')
 // A fitted near plane preserves close-up precision without writing
 // gl_FragDepth from every PBR fragment (which bypasses early depth rejection).
 if(!OFFLINE && cam.isPerspectiveCamera){
   const near=clamp(.035*cam.position.distanceTo(orbit.target),.018,2.4)
   if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
 }
 const max=OFFLINE?1:Math.min(Math.max(1.35,devicePixelRatio),2)
 const scale=lite?Math.min(max,quality==='fast' ? .9 : 1.24,Math.sqrt((quality==='fast'?750000:1440000)/(width*height))):max
 if(width!==bufferWidth||height!==bufferHeight||scale!==density){
   cache.reset()
   gl.setDrawingBufferSize(width,height,scale)
   bufferWidth=width;bufferHeight=height;density=scale
 }
 interactive=busy
 if(detail(lite,state))pendingShadow=true
 if(pendingShadow&&(!busy||now-lastShadow>48)){
   gl.shadowMap.needsUpdate=true;pendingShadow=false;lastShadow=now
 }
 const render=()=>renderMirage(scene,cam,state.haze*state.engine,flightClock)
 fxVisible=cache.inView(cam,state)
 if(!OFFLINE && !still && !busy && !playing && manual && fxVisible && quality!=='full' && width*height*scale*scale<=5500000)
   cache.draw(cam,gl.shadowMap.needsUpdate,render)
 else{cache.reset();render()}
}
function frame(){if(cam){cam.updateMatrixWorld();present()}dirty=false}
function loop(now){
 requestAnimationFrame(loop)
 if(document.hidden)return
 let dt=Math.min(.115,Math.max(0,(now-last)*.001));last=now
 if(playing){
   if(passMode){if(elapsed+dt>=passLength)playing=false;cutFrame(elapsed+dt)}
   else{if(time+dt>=26)playing=false;seek(time+dt)}
 }else if(manual){
    let touched=false
    if(flashClock>=0&&state.survey>=.999&&state.gear<.001){
      flashClock+=dt
      const pulse=a=>smooth(a/.115)*(1-smooth((a-.27)/.154))
      target.fire=state.fire=pulse(flashClock)+pulse(flashClock-.56)
      if(flashClock>=1)flashClock=-1
      touched=true
    }
    for(let k in ranges){

       let d=target[k]-state[k]
       if(!d)continue
       if(d>0){
         if(clearance.includes(k)&&state.blade>.001)continue
         if((k==='blade'||k==='dash')&&clearance.some(n=>state[n]>.001))continue
       }
       state[k]+=Math.sign(d)*Math.min(Math.abs(d),dt*({blade:.87,dash:.978,gear:.53,survey:.7,canopy:.67}[k]||1.85))
       if(Math.abs(d)<.0001)state[k]=target[k]
       touched=true
    }
    if(state.engine>.001||state.blade>.001){
      flightClock+=dt;phase=(phase+dt*(1.9+2.48*state.engine))%55
      if(!touched&&(dirty||fxVisible||turn))field()
    }
    if(touched){interact();sync();place()}
 }
 orbit.autoRotate=turn
 if(turn)orbit.update(dt)
 if(dirty || (interactive&&!playing&&!turn&&now>=movingUntil) || (pendingShadow&&now-lastShadow>48))frame()
}
loadStand(async ([modelData,indices])=>{
 setup()
 ready(await new GLTFLoader().parseAsync(modelData.buffer,''),indices)
})
