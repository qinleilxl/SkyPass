import {wetSlab} from './apron'
import {waterfrontMaterial} from './portMaterials'
import {quay} from './estuary'
import {marina} from './marina'
import * as T from 'three'
import {detailDeck} from './flightdeck'
import {rand} from './world'
const V=(...a)=>new T.Vector3(...a),grid=new Map(),damage=new Set()
export const carrierZ=-12400,deckY=18
export const carrier=(x,z)=>Math.abs(x)<38&&Math.abs(z-carrierZ)<170
const cell=x=>Math.floor(x/100),key=(i,j)=>i*10000+j
export function solid(x,y,z,w,h,d,kind='建筑',wreck=null){
 const obj={box:new T.Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2)),kind,wreck,hp:120}
 for(let i=cell(x-w/2);i<=cell(x+w/2);i++)for(let j=cell(z-d/2);j<=cell(z+d/2);j++){
   const k=key(i,j);if(!grid.has(k))grid.set(k,[])
   grid.get(k).push(obj)
 }
 return obj
}
export function resetStructures(){previous=[];for(const o of damage){o.hp=120;o.wreck?.(false)}damage.clear()}
export function contact(a){return a.y<260&&grid.get(key(cell(a.x),cell(a.z)))?.find(o=>o.hp>0&&o.box.containsPoint(a))}
const ray=new T.Ray(),temp=new T.Box3(),at=V(),pt=V()
function trace(a,b,r=0){
 if(Math.min(a.y,b.y)>260+r)return
 ray.origin.copy(a);ray.direction.subVectors(b,a)
 let len=ray.direction.length(),hit=null
 if(!len)return
 ray.direction.normalize()
 for(let i=cell(Math.min(a.x,b.x)-r);i<=cell(Math.max(a.x,b.x)+r);i++)
 for(let j=cell(Math.min(a.z,b.z)-r);j<=cell(Math.max(a.z,b.z)+r);j++){
  let arr=grid.get(key(i,j));if(!arr)continue
  for(let o of arr)if(o.hp>0&&ray.intersectBox(temp.copy(o.box).expandByScalar(r),at)){
   const s=at.distanceTo(a)
   if(s<=len){len=s;hit=o;pt.copy(at)}
  }
 }
 return hit
}
export const blocksSight=(a,b,r=0)=>!!trace(a,b,r)
export function hitStructure(a,b,hp,fx,limitBeam=false){
 const o=trace(a,b)
 if(!o)return false
 if(limitBeam)b.copy(pt)
 if(o.wreck){
   damage.add(o);o.hp-=hp
   if(o.hp<=0){o.wreck(true);fx.explode(pt.clone());return true}
 }
 if(fx?.strike)fx.strike(pt.clone(),V())
 return true
}
export function batch(scene,geo,arr,mat=new T.MeshStandardMaterial({vertexColors:false,roughness:.74})){
 const m=new T.InstancedMesh(geo,mat,arr.length)
 const v=new T.Object3D()
 for(let [i,[x,y,z,w,h,d,c,yaw=0,bank=0]] of arr.entries()){
  v.position.set(x,y,z);v.rotation.set(0,yaw,bank,'YXZ');v.scale.set(w,h,d)
  v.updateMatrix();m.setMatrixAt(i,v.matrix);m.setColorAt(i,new T.Color(c))
 }
 m.computeBoundingSphere();scene.add(m);return m
}
// Collapse subpixel detail in metre space before dropping the containing
// cell. Copy contiguous instance ranges only when cell membership changes.
// The fixed buffer keeps each population in one draw, including on a turn.
const viewVolume=new T.Frustum(),viewProjection=new T.Matrix4()
const bands={
  rock:[225,151,1150,.22],pine:[750,143,2080,.32],
  crown:[970,182,2630,.5],trim:[232,273,1380,0]
}
export function detailBatch(scene,geo,items,kind,mat=new T.MeshStandardMaterial({roughness:.74})){
 if(!items.length)return ()=>{}
 const [base,rate,limit,foot]=bands[kind]
 const groups=new Map()
 for(const item of items){
   const [x,y,z,w,h,d]=item
   // The second longest axis matters for tall lamps and thin rails.
   const size=Math.max(Math.min(w,h),Math.min(Math.max(w,h),d))
   const range=Math.min(limit,base+rate*size)
   const key=Math.floor(x/275)*1e5+Math.floor(z/275)*32+Math.floor(range/365)
   if(!groups.has(key))groups.set(key,{box:new T.Box3(),rows:[],range:0})
   const g=groups.get(key)
   g.box.expandByPoint(V(x,y,z))
   g.rows.push(item);g.range=Math.max(g.range,range)
 }
 const cells=[],rows=[]
 for(const {box,rows:list,range} of groups.values()){
   const first=rows.length
   for(const item of list)rows.push(item)
   const sphere=box.getBoundingSphere(new T.Sphere())
   sphere.radius+=42
   cells.push({sphere,reach:(sphere.radius+range)**2,first,last:rows.length,show:true})
 }
 const mesh=batch(scene,geo,rows,mat)
 mesh.name='streets-'+kind
 const matrices=mesh.instanceMatrix,colors=mesh.instanceColor
 matrices.setUsage(T.DynamicDrawUsage);colors.setUsage(T.DynamicDrawUsage)
 const frame=matrices.array.slice(),rgb=colors.array.slice()
 mat.customProgramCacheKey=()=>'detail13-'+kind
 mat.onBeforeCompile=sh=>{
   sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    float measure=max(min(dims.x,dims.y),min(max(dims.x,dims.y),dims.z));
    float reach=min(${limit}.0,${base}.0+${rate}.0*measure);
    float weight=1.-smoothstep(.64,1.,length(instanceMatrix[3].xyz-cameraPosition)/reach);
    transformed=mix(vec3(0.,-${foot.toFixed(2)},0.),transformed,weight);`)
 }
 return camera=>{
   const eye=camera.position
   if(mesh.boundingSphere.distanceToPoint(eye)>limit+50){mesh.visible=false;return}
   camera.updateMatrixWorld()
   viewVolume.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let changed=false
   for(const cell of cells){
     const on=cell.sphere.center.distanceToSquared(eye)<cell.reach&&viewVolume.intersectsSphere(cell.sphere)
     if(on!==cell.show){cell.show=on;changed=true}
   }
   if(changed){
     let count=0
     for(const c of cells)if(c.show){
       matrices.array.set(frame.subarray(c.first*16,c.last*16),count*16)
       colors.array.set(rgb.subarray(c.first*3,c.last*3),count*3)
       count+=c.last-c.first
     }
     mesh.count=count
     if(count){
       matrices.clearUpdateRanges();matrices.addUpdateRange(0,count*16);matrices.needsUpdate=true
       colors.clearUpdateRanges();colors.addUpdateRange(0,count*3);colors.needsUpdate=true
     }
   }
   mesh.visible=mesh.count>0
 }
}
export function uplands(scene,p,n,r){
 const rocks=[],wood=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(y<-3||y>585||Math.abs(x)>5800||z>3300||z<-11400)continue
  if(y<6||n.getY(i)<.57){
   if(r()<.45)rocks.push([x,y-1,z,2+r()*7,1+r()*5,2+r()*5,r()<.55?0x756f66:0x5b5957,r()*6,r()-.5])
  }else if(y>11&&n.getY(i)>.76&&r()<.37){
   const h=6+r()*12
   wood.push([x,y+.32*h,z,h*.52,h,h*.51,r()<.5?0x385936:0x274d3a,r()*6,0])
  }
 }
 const stones=detailBatch(scene,new T.DodecahedronGeometry(.63),rocks,'rock')
 const conifers=detailBatch(scene,new T.ConeGeometry(.54,1,6),wood,'pine')
 return camera=>{stones(camera);conifers(camera)}
}
// Body, dark beltline, roof and contact patch. Local +Z faces the
// oncoming lane. On the bridge the body axes are rotated 90 degrees.
function car(box,x,y,z,c,side=0,dir=1){
 const put=(u,v,w,a,b,d,r)=>side?box(x+w*dir,y+v,z+u,d,b,a,r):box(x+u,y+v,z+w*dir,a,b,d,r)
 put(0,.29,0,1.76,.53,3.98,0x272c32)
 put(0,.63,0,1.84,.65,4.54,c)
 put(0,1.16,-.24,1.66,.49,2.7,0x24323c)
 put(0,1.425,-.26,1.6,.115,2.31,c)
 put(0,.78,-2.29,1.53,.16,.09,0xbf4429)
}
// Crossed, mip-filtered leaf clusters for the approach to the city.
// A third crown faces up so the same trees read when looking straight down.
export function roadside(scene,trees,cull=false){
 const atlas=document.createElement('canvas');atlas.width=atlas.height=256
 const ctx=atlas.getContext('2d'),rnd=rand(51577)
 // Light and dark patches are coherent leaf groups, not per-frame speckles.
 const canopy=[]
 for(let i=0;i<85;i++){
  const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*95
  canopy.push([128+Math.cos(a)*r,130+Math.sin(a)*r,17+15*rnd()])
 }
 for(let [x,y,r] of canopy.sort((a,b)=>b[1]-a[1])){
   let value=114+(220-y)*.48+rnd()*29
   for(let n=0;n<125;n++){
    const angle=rnd()*Math.PI*2,arm=r*Math.sqrt(rnd())
    const X=x+Math.cos(angle)*arm,Y=y+Math.sin(angle)*arm
    const v=Math.min(255,Math.floor(value+.92*(y-Y)+rnd()*35-14))
    ctx.fillStyle='rgb('+v+','+v+','+v+')'
    ctx.beginPath();ctx.ellipse(X,Y,2+rnd()*4,2+rnd()*2,angle,0,6.284);ctx.fill()
   }
 }
 const leaves=new T.CanvasTexture(atlas)
 leaves.anisotropy=2
 const geom=new T.BufferGeometry(),p=[],uv=[],tri=[]
 for(const axes of [[1,0,0,0,1,0],[0,0,1,0,1,0],[1,0,0,0,0,-1]]){
   const j=p.length/3
   for(let v of [-.5,.5])for(let u of [-.5,.5]){
     for(let k=0;k<3;k++)p.push(axes[k]*u+axes[k+3]*v)
     uv.push(u+.5,v+.5)
   }
   tri.push(j,j+1,j+2,j+1,j+3,j+2)
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(tri);geom.computeVertexNormals()
 const m=new T.MeshBasicMaterial({map:leaves,side:T.DoubleSide,alphaTest:.35,alphaToCoverage:true})
 if(cull)return detailBatch(scene,geom,trees,'crown',m)
 batch(scene,geom,trees,m)
}
export function facade(){return waterfrontMaterial('office')}
function city(scene,box,r){
 const mat=facade(),buildings=[],debris=[],idx=[],steel=0x536573
 const c=document.createElement('canvas');c.width=1024;c.height=4096
 const g=c.getContext('2d'),tex=new T.CanvasTexture(c)
 tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const street=new T.Mesh(new T.BoxGeometry(326,.26,1810),new T.MeshStandardMaterial({map:tex,roughness:.68}))
 wetSlab(street.material,true)
 // Keep the common wet deck grain and wear fields. Here the tarmac has
 // two wheel paths per lane, a crown and drains along the kerbs. Limit
 // the glossy area to the carriageways rather than the whole city block.
 const wetRoad=street.material.onBeforeCompile
 street.material.customProgramCacheKey=()=>'central-avenue-13'
 street.material.onBeforeCompile=shader=>{
   wetRoad(shader)
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      vec2 metres=max(fwidth(st),vec2(.0001));
      float laneX=abs(st.x-560.);
      float sideStreet=abs(mod(st.y+1730.,60.)-30.);
      float crossing=1.-smoothstep(5.,6.5,sideStreet);
      float median=(1.-smoothstep(.8,1.24,laneX))*(1.-crossing);
      float paved=max(road,crossing)*(1.-median);
      float paintMask=smoothstep(.104,.239,diffuseColor.r);
      float track=abs(mod(laneX-1.58,3.5)-1.75);
      float tyre=(1.-smoothstep(.08,.54,abs(track-.76)))*(1.-smoothstep(.09,.92,metres.x));
      tyre*=road*(1.-paintMask);
      float gutter=smoothstep(11.7,15.2,laneX)*(1.-crossing);
      float cut=smoothstep(.42,.77,.58*depth+.31*rut.r+.11*tar.r);
      float slick=clamp(.19+.57*cut+.25*water+.13*gutter+.041*tyre,0.,1.);
      float blockWet=.123+.19*cut+.18*water;
      water=mix(blockWet,slick,paved)*(1.-median)*(1.-.54*paintMask);
      puddle=smoothstep(.67,.962,water);
      diffuseColor.rgb*=1.-.177*tyre-.12*gutter*road-.105*puddle;
      diffuseColor.rgb*=1.+.074*(1.-paved)*(tar.r-.5);
      roughnessFactor=mix(.76-.145*paved,.165,water)+.13*(tar.r-.5)*(1.-water);
      roughnessFactor+=.075*smoothstep(.32,1.91,max(metres.x,metres.y))*water;
      roughnessFactor-=.061*tyre*(1.-puddle);`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      reflectedLight.directSpecular=min(vec3(12.),reflectedLight.directSpecular);
      reflectedLight.indirectSpecular*=.76+.19*paved;`)
 }

 street.position.set(575,4.87,-2580);scene.add(street);street.receiveShadow=true
 let dirty=true
 function repaint(){
  if(!dirty)return
  dirty=false;g.fillStyle='#888a84';g.fillRect(0,0,1024,4096)
  g.save();g.scale(1024/326,4096/1810);g.translate(-412,3485)
  const mark=(x,z,w,d,ink)=>{g.fillStyle=ink;g.fillRect(x,z,w,d)}
  const lane='#45494c',ivory='#d8d5be',island='#647255',yellow='#dda648'
  mark(539,-3485,42,1810,'#717374')
  mark(544,-3485,32,1810,lane)
  for(let j=0;j<29;j++){
    const z=-1730-60*j
    mark(412,z+24,326,12,'#515458')
    for(let x=413;x<733;x+=9)if(x<540||x>577)mark(x,z+29.78,5,.24,yellow)
    for(let s of [-1,1]){
     const u=560+s*8
     mark(u-6.7,z-22,13.4,.54,ivory)
     for(let m=-2;m<=2;m++)mark(u+m*2.58-.61,z-27,1.26,3.8,ivory)
     for(let k=0;k<4;k++){
        let x=560+s*(1.58+k*3.5)
        for(let h=-3;h<=2;h++)mark(x-.11,z+7*h,.23,3.5,ivory)
     }
     mark(560+s*15.3,z-23,.24,46,ivory)
     mark(560+s*1.25,z-23,.23,46,yellow)
     mark(560+s*18.8,z-22,1.25,43,island)
     mark(560+s*23-2,z-21,4,39,island)
     mark(s<0?467:645,z-22,6,44,island)
     for(let k=0;k<6;k++)mark(560+s*146,z-17+k*5,14,.21,ivory)
    }
    mark(559,-23+z,2,46,island)
    mark(706,z-22,17,44,'#565a59')
    for(let n=0;n<15;n++)mark(712,z-21+2.91*n,6.6,.16,ivory)
    for(let i=0;i<21;i++){
     let x=543+i*1.62
     mark(x,z+19.5,.72,3.5,ivory)
    }
  }
  for(let [x,z,w,d,leaves] of shades){
   if(!leaves){mark(x,z,w,d,'#353e43');continue}
   g.fillStyle='#1624266d';g.beginPath()
   g.ellipse(x+2.12*w,z+1.53*w,w*1.33,d,.64,0,6.284);g.fill()
   g.beginPath();g.ellipse(x,z,.9,.7,0,0,6.284);g.fill()
  }
  g.fillStyle='#3f4c5458';g.beginPath()
  for(const {first,entry} of idx)if(entry.hp>0){
    const [x,y,z,w,h,d]=buildings[first],u=h*1.84,v=h*3.416
    g.moveTo(x-w/2,z-d/2);g.lineTo(x+w/2,z-d/2);g.lineTo(x+w/2+u,z-d/2+v)
    g.lineTo(x+w/2+u,z+d/2+v);g.lineTo(x-w/2+u,z+d/2+v);g.lineTo(x-w/2,z+d/2);g.closePath()
  }
  g.fill();g.restore();tex.needsUpdate=true
 }
 street.onBeforeRender=repaint
 solid(575,4.87,-2580,326,.26,1810,'主干道')
 const clusters=rand(926),tree=[],shades=[],people=rand(47358),colours=[0xddd9cd,0x435763,0xad4236,0xe4e4e3,0x29303e,0xa5b1b8,0xdaa54e]
 const shrub=(x,h,z)=>{
   box(x,5+h*.29,z,.23,h*.6,.23,0x675244)
   const color=[0x5c753e,0x425b33,0x6f8146,0x4c662e][Math.floor(people()*4)]
   tree.push([x,5+h*.68,z,h*.82,h*.81,h*.83,color,people()*5,.081])
   tree.push([x+.61,5+h*.79,z-.48,h*.57,h*.57,h*.62,0x69823c,people()*6,.14])
   for(let m=0;m<2;m++){
    let u=3.14*m+clusters()
    tree.push([x+Math.sin(u)*1.16,5+h*(.49+.29*clusters()),z+Math.cos(u)*1.21,2.71,3.3,2.83,[0x566c3b,0x495931][m],u,.19])
   }
   shades.push([x,z,h*.41,h*.34,true])
 }
 // Clear carriageways, curb lines and row spacing are all in metres.
 for(let j=0;j<29;j++){
   const z=-1730-j*60
   for(let [i,x] of [442,505,615,683].entries()){
    if((j%7===4&&i<2)||j%8===3){
      for(let w=-2;w<=2;w++)for(let k of [-15,15])shrub(x+w*8,6+clusters()*6,z+k)
      box(x,5.25,z,42,.48,37,0x657b52)
      box(x,5.53,z,31,.18,18,0x929387)
      box(x,5.66,z,24,.22,12,0x416680)
      continue
    }
    const h=4.2+Math.round((9+r()**1.45*(i===1?65:131)*(.36+.84*Math.exp(-(((j-16)/7)**2))))/3.45)*3.45,w=29+r()*15,d=29+r()*13,c=[0xbec5c8,0x8296a7,0xf7e3c6,0x979d9b,0xc4c3bb][Math.floor(r()*5)]
    const first=buildings.length
    const dir=i<2?1:-1,front=x+dir*w*.5
    const top=5+h
    const body=(...a)=>buildings.push(a)
    body(x,5+h/2,z,w,h,d,c)
    body(x,top+.26,z,w+.57,.59,d+.55,0xb9bdbe)
    body(x-2,top+1.95,z+3,w*.41,3.48,d*.36,steel)
    for(let e of [-1,1]){
     body(x+5*e,top+1.37,z-8,3.3,1.83,6.1,0xb0b7ba)
     body(x+5*e,top+2.33,z-8,2.55,.22,5.7,0x374248)
     body(x+e*(w/2-.48),top+.96,z,.59,.92,d,0xa3aaab)
     body(x,top+.96,z+e*(d/2-.48),w,.92,.6,0xa3aaab)
    }
    if((i+j)%3===1){
     for(let k=8;k<h-3;k+=10.35)body(x,5+k,z,w+.89,.39,d+.87,0xe1dfcf)
    }else if((i+j)%3===2){
     for(let k of [-1,1]){
       body(x+k*.36*w,5+h*.51,z-d*.5,.83,h*.98,.63,0xb7b8ad)
       body(x-w*.5,5+h*.51,z+k*.36*d,.61,h*.98,.88,0xb7b8ad)
     }
    }
    if(h>83){
     body(x,top+7.7,z,.48,10,.48,0x5c676e)
     body(x,top+12.7,z,.5,.69,.5,0xe73d1f)
    }
    body(front+dir*1.28,8.62,z,3.75,.43,11.05,j%6?0xa4a39d:0xd18c47)
    body(front+dir*.28,6.6,z,.8,3.2,4.6,steel)
    for(let e=-2;e<3;e++)body(front+dir*.14,7.2,z+e*6,.6,4.4,.65,0xcac7b9)
    const k=debris.length
    for(let l=0;l<8;l++)debris.push([x+(r()-.5)*22,6+r()*6,z+(r()-.5)*24,5+r()*16,6+r()*9,6+r()*13,l%2?0x544e45:0x856e5e,r()*2,r()-.5])
    const entry=solid(x,5+(h+1.4)*.5,z,w,h+1.4,d,'楼宇')
    const plant=solid(x-2,top+2.6,z+3,w*.41,2.2,d*.36,'楼顶设备')
    idx.push({first,count:buildings.length-first,k,entry,plant})
   }
   box(560,5.13,z,1.8,.27,45,0xa9ad92)
   for(let d of [-1,1]){
    box(560+d*18.45,5.08,z,4.6,.17,47,0xaeb0a8)
    for(let t of [-20,0,20])shrub(560+d*19,5+1.7*people(),z+t)
    for(let t of [-12,12])shrub(560+d*24,7+2.6*clusters(),z+t)
    for(let t of [-17,0,17])shrub(d<0?470:648,7+4*clusters(),z+t)
    for(let t of [-13,12]){
     const x=560+d*16.48,q=z+t
     box(x,9.2,q,.155,8.4,.155,0x46535b)
     box(x-1.38*d,13.2,q,2.91,.16,.22,0x7a8285,0,-d*.112)
     box(x-2.97*d,13.35,q,1.21,.25,.54,0xe1e0d7)
    }
    for(let i=0;i<(j%3?3:1);i++){
     const x=560+d*(3.41+3.5*Math.floor(people()*3)),q=z-17+i*13+people()*7
     const c=colours[Math.floor(people()*colours.length)]
     car(box,x,5,q,c,0,d)
     shades.push([x-1,q-2.12,3.66,5.39])
    }
   }
 }
 roadside(scene,tree)
 const block=new T.BoxGeometry(),m=batch(scene,block,buildings,mat),ruin=batch(scene,block,debris)
 const none=new T.Matrix4().makeScale(0,0,0)
 for(let {first,count,k,entry,plant} of idx){
   const toggle=(a,n,count)=>{
    let mats=Array.from({length:count},(_,i)=>{const v=new T.Matrix4();a.getMatrixAt(i+n,v);return v})
    return on=>{mats.forEach((v,i)=>a.setMatrixAt(n+i,on?v:none));a.instanceMatrix.needsUpdate=true}
   }
   let tower=toggle(m,first,count),rubble=toggle(ruin,k,8)
   rubble(false);entry.wreck=b=>{tower(!b);rubble(b);plant.hp=b?0:120;dirty=true}
 }
}
// The sea plane is analytic, so nearby structures get an instanced waterline
// pass for contact shadow, reflected hull colour and broken white water.
function waterline(scene,footprints){
 const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:`varying vec2 q,at,metres;
    void main(){
      vec4 p=instanceMatrix*vec4(position,1.);
      at=p.xz;q=abs(position.xz)*2.;metres=vec2(instanceMatrix[0][0],instanceMatrix[2][2]);
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:`varying vec2 q,at,metres;
    void main(){
      float dist=length(vec3(at.x,0.,at.y)-cameraPosition);
      float ripple=.4*sin(dot(at,vec2(1.91,1.42)))+.28*cos(dot(at,vec2(-2.32,1.807)))+.31*sin(.48*at.y+.97*at.x);
      float wide=min(14.,.27*min(metres.x,metres.y));
      float r=min((1.-q.x)*metres.x,(1.-q.y)*metres.y)*.5/wide;
      float froth=smoothstep(.67,1.,r+.121*ripple)*max(0.,ripple)*.44*(1.-smoothstep(100.,690.,dist));
      gl_FragColor=vec4(mix(vec3(.025,.109,.138),vec3(.85,.985,1.),froth),smoothstep(.02,1.,r+.09*ripple)*.68*(1.-smoothstep(750.,2300.,dist)));
    }`})
 batch(scene,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),footprints.map(([x,z,w,d])=>[x,.07,z,w+Math.min(28,w),1,d+Math.min(28,d),0xffffff]),mat)
}
// Project the freight terminal onto its receiving slab once, using
// the scene's sun, then mip-map that contact pass with the road markings.
function apron(scene,X,mid,len,side,freight,gear){
 const surface=document.createElement('canvas');surface.width=512;surface.height=2048
 const g=surface.getContext('2d'),rnd=rand(len)
 g.scale(512/134,2048/len);g.translate(67-X,len*.5-mid)
 g.fillStyle='#86847d';g.fillRect(X-67,mid-len/2,134,len)
 for(let j=0;j<134;j+=6)for(let l=0;l<len;l+=8){
  let v=126+Math.floor(rnd()*14)
  g.fillStyle='rgb('+v+','+(v-2)+','+(v-8)+')'
  g.fillRect(X-66.9+j,mid-len/2+l,5.9,7.87)
 }
 const edge=X-67*side
 for(let i of [9,25,41,68,102]){
   g.fillStyle='rgba(42,41,39,.27)';g.fillRect(edge+i*side-3,mid-len/2,5.9,len)
   for(let q=0;q<len;q+=10){g.fillStyle='#d7c9a7';g.fillRect(edge+i*side,mid-len/2+q,.29,4.9)}
 }
 g.beginPath()
 for(let [x,y,z,w,h,d,,yaw=0,b=0] of [...freight,...gear]){
   if(Math.abs(x-X)>96||Math.abs(z-mid)>len*.5||y+h/2<4.3)continue
   const u=w/2*Math.cos(b),v=d/2
   const at=(a,e,c)=>[x+a*u+1.84*(y-4+c*h*.5+a*w*.5*Math.sin(b)),z+e*v+3.416*(y-4+c*h*.5+a*w*.5*Math.sin(b))]
   for(let i=0;i<3;i++){
    const points=i===0?[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]:i===1?[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]:[[-1,1,-1],[-1,-1,-1],[-1,-1,1],[-1,1,1]]
    g.moveTo(...at(...points[0]))
    for(let k=1;k<4;k++)g.lineTo(...at(...points[k]))
    g.closePath()
   }
 }
 g.fillStyle='rgba(25,37,53,.32)';g.fill()
 const tex=new T.CanvasTexture(surface)
 tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const deck=new T.Mesh(new T.BoxGeometry(134,.34,len),new T.MeshStandardMaterial({map:tex,roughness:.78}))
 wetSlab(deck.material)
 deck.position.set(X,3.83,mid);deck.receiveShadow=true;scene.add(deck)
}
function shipping(scene,box,lights,cable,parts){
 const steel=0x667581,ink=0x202e39,rail=0xdddcd2,rust=0xa53e2a,signal=0xe2852d,slate=0x3d4e5c
 const r=rand(705),feet=[],boxes=[],pigments=[0xb74b2c,0x3a778c,0xb1aca1,0x993d2e,0x354b66,0x397669,0xe0b662]
 const container=(x,y,z)=>boxes.push([x,y+1.295,z,2.44,2.59,12.19,pigments[Math.floor(r()*pigments.length)]])
 // Lower wharves on the way out of the airfield. Offset the two terminals
 // so the pilot gets foreground motion without a symmetrical obstacle tunnel.
 for(const [side,mid,len,shore] of [[-1,-635,910,95],[1,-1325,548,126]]){
   const edge=side*shore,X=edge+side*67
   box(X,1.1,mid,134,5.2,len,0x626866)
   solid(X,1.25,mid,134,5.5,len,'集装箱码头');feet.push([X,mid,134,len])
   const begin=parts.length,start=boxes.length
   box(edge,1.2,mid,1.41,1.8,len,ink)
   for(let t=12;t<len-12;t+=18){
    const z=mid-len*.5+t
    box(edge,2.12,z,2,3.55,1.85,0x262a2e)
    box(edge+side,4.4,z,1.23,.86,.95,signal)
    box(edge,3.54,z+3,1.16,.65,6,rail)
   }

   for(let a=0;a<Math.floor(len/70);a++){
    let z=mid-len/2+33+a*70
    for(let c of [31,57,75,95,111])for(let j=0;j<4;j++){
     let n=Math.floor(r()*5)
     if(n&&r()>.12){
      for(let i=0;i<3;i++)for(let k=0;k<n;k++)container(edge+side*(c+2.54*i),4+2.59*k,z-19+j*12.56)
     }
    }
    if(a%4!==1)continue
    // Quayside gantry. Portal, braces, trolley drive, spreader and stays.
    const C=0xbc5433,axis=edge+side*13
    for(let u of [-1,1]){
     const zz=z+u*8
     for(let v of [-1,1]){
      let x=axis+side*v*9
      box(x,6,zz,4,4,6,slate)
      cable([x,7],[axis+v*side*6,39],zz,1.9,C)
      solid(x,21,zz,5,35,4,'岸桥支架')
      cable([x,8],[axis,24],zz,1,C)
     }
     box(axis,23,zz,22,2.25,2.5,C)
     box(axis-8*side,39,zz,91,2.48,2.2,C)
     box(axis-6*side,49,zz,1.6,20,1.6,C)
     for(let d of [-50,-33,20,34])cable([axis-6*side,58],[axis+d*side,40],zz,.28,slate)
    }
    box(axis-6*side,58,z,2.1,1.9,18,C)
    box(axis+19*side,42.45,z,14,5,16,rail)
    box(axis-27*side,38,z,5,2.6,19,slate)
    box(axis-27*side,35.35,z,3.4,3.1,3.4,0xdbc07c)
    solid(axis-8*side,39,z,91,2.48,18,'岸桥臂架')
    solid(axis+19*side,42.45,z,14,5,16,'岸桥')
    solid(axis-6*side,49,z,2,20,18,'岸桥')
    lights.push([axis-6*side,59.3,z,.78,.58,.8,0xff3925])
   }
   apron(scene,X,mid,len,side,boxes.slice(start),parts.slice(begin))
 }
 // Splayed bow plates, loading bays, wheelhouse and stack. Hull dimensions
 // are in the same units as the adjacent ISO-size container rows.
 for(let [x,z] of [[-241,-2780],[-316,-2450],[395,-4790],[-213,-7790],[178,-8910],[-380,-12230],[163,-655],[-152,-1585]]){
   feet.push([x,z,26,140])
   box(x,2.2,z+6,27,9.5,132,ink);box(x,.75,z+6,27.35,1.66,132,rust)
   solid(x,6,z+6,27,12,132,'货轮')
   for(let d of [-1,1]){
    box(x+6.6*d,2.2,z-66,2.34,9.5,20,ink,d*.698)
    box(x+6.6*d,.75,z-66,2.4,1.67,20,rust,d*.698)
    box(x+13*d,7.3,z+6,.54,1.42,131,rail)
   }
   const prow=new T.Shape();prow.moveTo(-13.41,0);prow.lineTo(0,15.54);prow.lineTo(13.41,0);prow.closePath()
   const cap=new T.Mesh(new T.ShapeGeometry(prow),new T.MeshStandardMaterial({color:steel,side:T.DoubleSide}));cap.rotation.x=-Math.PI*.5;cap.position.set(x,6.99,z-59.7);scene.add(cap)
   solid(x,3.4,z-65,13,7,13,'船艏')
   box(x,7,z+6,26.4,.26,132,steel)
   for(let j=0;j<7;j++){
    let n=2+Math.floor(r()*3)
    for(let i=-4;i<=4;i++)for(let k=0;k<n;k++)container(x+i*2.61,7.13+k*2.59,z-52+j*12.84)
    solid(x,7.13+n*1.295,z-52+j*12.84,23.5,n*2.59,12.19,'甲板货柜')
   }
   box(x,15,z+48,18,16,16,rail)
   for(let j=0;j<5;j++){
    box(x,10.16+j*3,z+48,18.33,1.19,16.31,slate)
    box(x,11.52+j*3,z+48,19,.43,17,rail)
   }
   solid(x,15,z+48,19,16,17,'货轮上层建筑')
   box(x,23,z+48,25,2.3,14,ink);box(x,24.35,z+48,26,.64,15,rail)
   solid(x,23,z+48,25,3,14,'货轮驾驶台')
   box(x,16,z+62,6,18,6,rust);box(x,24,z+62,6.2,3,6.3,ink)
   box(x,28,z+49,.6,9,.6,rail);box(x,30,z+49,8,.62,.61,rail)
   solid(x,16,z+62,6,18,6,'轮船烟囱')
 }
 const skin=waterfrontMaterial('freight')
 batch(scene,new T.BoxGeometry(),boxes,skin)
 for(let i of [-1,1]){
   feet.push([352*i,-4060,40,59])
   for(let j=1;j<=4;j++)feet.push([i*(519+j*114),-4060,9,21])
 }
 feet.push([0,carrierZ,74,340])
 waterline(scene,feet)
}

export function habitat(scene){
 const r=rand(494),parts=[],lights=[],box=(...v)=>parts.push(v)
 const slate=0x47525e,steel=0x899aa5,ink=0x24313f,ivory=0xe6e5df,signal=0xf68435
 city(scene,box,r)
 box(...quay,0x89837a)
 solid(...quay,'游艇港海堤')
 marina(scene,box,lights,solid)
 const cable=(a,b,z,t,c)=>{const [x,y]=a,[X,Y]=b;box((x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y),t,t,c,0,Math.atan2(Y-y,X-x))}
 // Offshore viaduct. Towers share a deck but the roadway, rails and
 // underside beams are independent so flying underneath reads at close range.
 const z=-4060
 box(0,48,z,2488,5.1,28,0x4f585d);solid(0,48,z,2490,5.1,29,'跨海大桥')
 box(0,51.1,z,2488,1.1,.66,0xb7b9b3)
 for(let d of [-1,1]){
   const x=d*352
   box(0,49.6,z+13.8*d,2488,2.03,1.45,0xafb4b2)
   box(0,51.22,z+14.1*d,2488,1.41,.61,ivory)
   box(0,47.38,z+13.9*d,2488,.72,.45,0x313e46)
   box(0,45.28,z+8.7*d,2488,1.53,2.05,ink)
   box(0,50.61,z+12.6*d,2488,.13,.21,0xcbcabe)
   for(let w of [-1,1]){
     const zz=z+15*w
     box(x,84,zz,10,182,6.5,ivory)
     box(x-d*2.1,84,zz+w*3.26,3.28,151,.27,0xacb0ae)
     box(x,174.53,zz,10.43,2.55,7.08,0xad4f33)
     for(let j=1;j<=13;j++)for(let s of [-1,1]){
       let end=x+s*j*25
       cable([x,176-j*3.2],[end,51],z+14*w,.61,0xcfd3cf)
       box(end,51.61,z+14*w,3.16,2.07,1.55,steel)
     }
   }
   solid(x,85,z,12,180,36,'桥塔')
   for(let y of [36,105,166])box(x,y,z,10,7,33,0xbbbebb)
   box(x,3,z,40,12,59,steel);solid(x,3,z,40,12,59,'承台')
   box(x,6.4,z,40.2,1.27,59.23,signal)
   lights.push([x,176,z,2,2,3,0xff441f])
   for(let j=1;j<=6;j++){
    const a=d*(519+j*114)
    box(a,21,z,9,48,21,steel);solid(a,21,z,9,52,21,'桥墩')
    box(a,43,z,16,4,26,0x909a9f)
   }
   for(let j=-38;j<39;j++){
     let x=30*j
     box(x,51.9,z+d*14,1.15,.34,.83,ink)
     if(j%3===0)lights.push([x,52.3,z+d*14,.85,.47,.8,j%2?0xff9054:0xffe9b0])
     for(let k=0;k<2;k++)box(x+k*14.85,50.63,z+6.9*d,7,.17,.28,ivory)
     if(r()>.41)car(box,x+5,50.56,z+d*(r()>.6?4.19:9.9),[0xd8d8d0,0x94312e,0x828a8c,0x34516a][Math.floor(r()*4)],1,d)
     box(x,45.15,z+d*5,1,.85,12,slate)
   }
 }
 solid(0,45.2,z,2488,1.54,19,'桥梁钢架')
 solid(0,51.27,z,2488,1.53,29,'桥梁护栏')
 shipping(scene,box,lights,cable,parts)
 const ship=new T.Group();scene.add(ship);ship.position.z=carrierZ
 const deck=[],put=(...a)=>deck.push(a)
 const deckFinish=detailDeck(ship,put)
 put(0,15,0,76,6,340,0x4d5359)
 solid(0,7,carrierZ,76,22,340,'航母')
 for(let s of [-1,1]){
   put(28*s,9,0,7,12,319,steel,0,s*-.48)
   put(s*18,18.06,0,.63,.1,338,ivory)
   put(s*19.5,18.06,0,.42,.1,337,signal)
   for(let j=-15;j<=15;j++){
    lights.push([s*20,18.23,carrierZ+j*11,.49,.41,.63,j>9?0xff9447:0xa6faff])
    put(s*37,14,j*10,3,5,7,steel)
    if(j%2===0)put(s*28,18.06,j*10,11,.09,1,0xb2b4ab,-.52*s)
   }
 }
 for(let j=-12;j<=12;j++)put(0,18.09,j*13,.56,.12,7,ivory)
 for(let j=0;j<4;j++)put(0,18.15,64+j*13,35,.16,.36,ink)
 for(let d of [-1,1])put(d*5,18.17,-85,.38,.16,159,ink)
 for(let [y,w,h,l,c] of [[26,12,16,51,steel],[35,17,5,46,slate],[38,18,2,47,ivory],[42,14,6,34,steel],[46,16,3,36,ink],[48,17,1,37,ivory],[54,6,11,8,steel],[64,1,16,1,steel],[58,17,2,2,ink]])put(29,y,-15,w,h,l,c)
 solid(29,34,carrierZ-15,18,34,51,'舰岛')
 const platform=batch(ship,new T.BoxGeometry(),deck);platform.receiveShadow=true;deckFinish?.(platform.material)
 batch(scene,new T.BoxGeometry(),parts)
 batch(scene,new T.BoxGeometry(),lights,new T.MeshBasicMaterial())
}

// Replays only change the visible ruin state. Live durability and collision stay untouched.
export const debrisMask=()=>[...damage].filter(o=>o.hp<=0)
let previous=[]
export function setDebris(next){
 for(const o of previous)if(!next.includes(o))o.wreck(false)
 for(const o of next)if(!previous.includes(o))o.wreck(true)
 previous=next
}
