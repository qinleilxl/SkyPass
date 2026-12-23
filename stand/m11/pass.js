import * as T from 'three'
import {bladeWake} from './edgeLight.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const V=(...a)=>new T.Vector3(...a), sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>(x=sat(x),x*x*(3-2*x))
export function makePass(scene,atlas){
 let seed=80551
 function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const metal=(c,m=.71,r=.36)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r,side:T.DoubleSide})
 const bare=c=>new T.MeshBasicMaterial({color:c,side:T.DoubleSide,toneMapped:false})
 const ash=metal(0x222b39),pewter=metal(0x717682),obsidian=metal(0x0d111a),ceram=metal(0xb3bac2),bronze=metal(0xd57a32,.51),hot=bare(0xff6f14),cut=metal(0x181525)
 function part(parent,g,mat,x=0,y=0,z=0){
   const o=new T.Mesh(g,mat);parent.add(o);o.position.set(x,y,z);return o
 }
 function slab(group,mat,size,xyz,bevel=.026){return part(group,new RoundedBoxGeometry(...size,2,bevel),mat,...xyz)}
 const bits=new T.Group();scene.add(bits)
 const halves=[]
 // A fully modelled, uncrewed target with separate hulls and visible honeycomb at the cut.
 for(let dir of [-1,1]){
   const h=new T.Group();bits.add(h);halves.push(h)
   function disc(r1,r2,depth,y,mat,z=0,x=0,n=8){
     const o=part(h,new T.CylinderGeometry(r1,r2,depth,n),mat,x,y,z)
     o.rotation.y=Math.PI/n;return o
   }
   disc(1.08,1.04,.16,.082,obsidian)
   disc(1.007,1.037,.074,.166,bronze)
   disc(.728,1.079,.377,.394,ash)
   disc(.677,.724,.054,.606,pewter)
   disc(.543,.609,.107,.672,obsidian)
   disc(.479,.513,.032,.731,bronze)
   disc(.392,.408,.041,.758,ash)
   disc(.292,.31,.018,.786,obsidian)
   disc(.204,.222,.017,.805,hot)
   disc(.163,.176,.023,.817,ash)
   for(let i=0;i<8;i++){
     const th=i*Math.PI/4
     const rib=new T.Group();h.add(rib);rib.rotation.y=th
     slab(rib,i%4===2?bronze:pewter,[.43,.069,.428],[0,.402,.841]).rotation.x=.85
     for(let j of [-1,1]){
        slab(rib,obsidian,[.044,.05,.36],[.14*j,.441,.866],.01).rotation.x=.85
        slab(rib,hot,[.031,.041,.124],[.14*j,.39,.929],.01).rotation.x=.85
     }
     slab(rib,hot,[.458,.028,.032],[0,.084,1.008],.008)
   }
   for(let d of [-1,1]){
     slab(h,ash,[.69,.38,.637],[d*1.02,.215,.032],.072)
     slab(h,ceram,[.372,.242,1.431],[d*1.29,.151,-.008],.057)
     slab(h,bronze,[.38,.156,.237],[d*1.29,.222,-.446],.044)
     slab(h,obsidian,[.298,.177,.054],[d*1.29,.128,.704])
     slab(h,hot,[.214,.052,.04],[d*1.29,.125,.729],.013)
     for(let j=0;j<5;j++)slab(h,ash,[.26,.045,.045],[1.29*d,.272,.018+j*.089],.01)
     slab(h,cut,[.337,.024,1.34],[d*1.29,.01,-.008])
   }
   disc(1.03,1.031,.01,-.001,cut)
   for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++){
      const px=x*.163,pz=(z+.5*(x&1))*.181
      if(Math.hypot(px,pz)<.872)disc(.078,.087,.012,-.009,ash,pz,px,6)
   }
   // Each half moves rigidly. Keep one draw per finish, including the cut face.
   h.updateMatrixWorld(true)
   const byMaterial=new Map()
   h.traverse(o=>{
      if(!o.isMesh)return
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
      g.applyMatrix4(o.matrixWorld)
      if(!byMaterial.has(o.material))byMaterial.set(o.material,[])
      byMaterial.get(o.material).push(g)
   })
   h.clear()
   for(const [mat,pieces] of byMaterial)part(h,mergeGeometries(pieces,false),mat)
   h.scale.y=dir
 }
 // The contact flare sweeps across the emitter rather than staying at the target centre.
 const map=document.createElement('canvas');map.width=256;map.height=256
 const cx=map.getContext('2d'),shine=cx.createRadialGradient(128,128,0,128,128,128)
 for(const [v,c] of [[0,'#ffffff'],[.082,'#ffffed'],[.205,'#ffc15acc'],[.49,'#ff640b34'],[1,'#f7430600']])shine.addColorStop(v,c)
 cx.fillStyle=shine;cx.fillRect(0,0,256,256)
 const lightTex=new T.CanvasTexture(map);lightTex.colorSpace=T.SRGBColorSpace
 const flashes=[1,2,3].map(i=>{
    const f=new T.Sprite(new T.SpriteMaterial({map:lightTex,transparent:true,blending:T.AdditiveBlending,toneMapped:false,depthWrite:false}))
    f.renderOrder=11;scene.add(f);return f
 })
 const contact=atlas.reduce((a,b)=>Math.abs(a[0]-241)<Math.abs(b[0]-241)?a:b)
 const [x,y,z,k,width]=contact
 const center=V(x,z,345-y+.82*k+width).multiplyScalar(.032)
 const flash=new T.PointLight(0xff873a,0,4.8,1.6);scene.add(flash)
 // The exhibit camera orbits a fixed model. Reconstruct the passing air
 // in that model's space on every seek, including rewinds and slow motion.
 const trail=bladeWake(scene,atlas,true)
 const rotation=new T.Quaternion(),offset=V(),axis=V(0,0,1),spot=V()
 const bankAt=t=>.55*(smooth((t-1.34)/1.2)-smooth((t-2.6)/.76))-.69*(smooth((t-4.26)/1.13)-smooth((t-5.59)/1.34))
 const travel=t=>3.33*t+5.71*t**3
 function trace(rush,t,seconds){
   trail.reset()
   if(rush<.001)return
   const demo=seconds>=0,now=demo?seconds:t,dt=now-3.65
   for(let i=42;i>=0;i--){
     const delay=i/72,past=now-delay
     const s=demo?Math.min(64*delay,travel(dt)-travel(dt-delay)):delay*(26+29*rush)
     const bank=demo?bankAt(past)-bankAt(now):0
     offset.set(s*bank*.18,.0014*s*s,-s)
     rotation.setFromAxisAngle(axis,bank*.42)
     const strength=demo?smooth((past-.82)/1.32)*(1-smooth((past-5.92)/1.44)):rush
     trail.push(past,offset,rotation,strength,0)
   }
   if(demo&&dt>=-.07&&dt<.5){
     spot.copy(center);spot.z-=travel(dt)
     trail.mark(3.58,spot,rotation,1)
   }
   trail.draw(now)
 }
 const ticks=Array.from({length:580},()=>[(rnd()-.5)*74,(rnd()-.5)*35,rnd(),.3+2*rnd(),rnd()])
 const sparks=Array.from({length:384},()=>[rnd()-.5,rnd()-.5,rnd()-.5,rnd(),rnd()*.19])
 function streaks(list,c,flare=false){
   let g=new T.BufferGeometry()
   const pt=new T.BufferAttribute(new Float32Array(list.length*6),3)
   g.setAttribute('position',pt)
   let col=[]
   for(let [a,b,z,w] of list){
     const f=flare?(.6+.5*w):(.28+.4*Math.abs(b)/18)
     col.push(...c.map(x=>x*f),0,0,0)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(col,3))
   const mat=new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
   const o=new T.LineSegments(g,mat);o.frustumCulled=false;o.renderOrder=10;scene.add(o)
   return {o,pt,mat}
 }
 const dust=streaks(ticks,[.41,.74,1]),fire=streaks(sparks,[1.,.58,.13],true)
 return (rush,t,seconds)=>{
    const dt=seconds-3.65
    const fly=seconds>=0&&Math.abs(dt)<1.91
    const slow=fly?1.-.885*Math.exp(-dt*dt*2.05):1
    trace(rush,t,seconds)
    dust.o.visible=rush>.004;dust.mat.opacity=rush*(.07+.33*slow)
    if(dust.o.visible){
      const scroll=seconds>=0?seconds-.68*Math.atan(dt*1.42):t
      ticks.forEach(([x,y,z,sz,ph],i)=>{
        const depth=34-((z+scroll*(.91+.6*ph))%1)*68
        const far=sz*rush*(.114+slow*1.23)
        dust.pt.setXYZ(2*i,x,y,depth);dust.pt.setXYZ(2*i+1,x,y,depth+far)
      })
      dust.pt.needsUpdate=true
    }
    bits.visible=fly;fire.o.visible=fly&&dt>-.285&&dt<1.24
    flash.intensity=0
    for(const f of flashes)f.visible=false
    if(!fly)return
    const step=travel(dt)
    const parting=Math.max(0,dt+.291)
    const sep=parting*(.62+1.95*parting)
    const light=smooth((dt+.29)*4)*smooth((1.3-dt)*1.07)
    cut.emissive.setRGB(2.54*light,.35*light,.02*light)
    for(let [j,h] of halves.entries()){
      const di=j?1:-1
      h.position.copy(center)
      h.position.z-=step;h.position.y+=di*sep;h.position.x+=di*.54*parting*parting
      h.rotation.set(di*parting*parting*.765,di*parting*.394,-di*parting*.341)
    }
    flash.position.copy(center);flash.position.x+=sat((dt+.28)/.55)*2.6-1.3;flash.position.z-=step
    flash.intensity=light*9.5*Math.exp(-18*dt*dt)
    if(fire.o.visible){
      for(let i=0;i<3;i++){
         const flare=flashes[i],q=dt-i*.036
         const intensity=smooth((q+.32)/.06)*smooth((.367-q)/.135)
         if(intensity<.001)continue
         flare.visible=true
         flare.material.opacity=intensity*(1.-.24*i)
         flare.position.copy(center).add(V(4*q,.062-i*.062,-3.68*q+.062))
         const size=1.27+.35*Math.sin(dt*73.+3*i)+.46*light
         flare.scale.set(size*(i===1?2.34:.91),size*(i===1?.137:.8),1.)
      }
      sparks.forEach(([dx,dy,dz,along,size],i)=>{
         const e=along*.56-.28,elapsed=dt-e
         if(elapsed<0||elapsed>.45+size){for(let n of [0,1])fire.pt.setXYZ(i*2+n,0,0,0);return}
         for(let n of [0,1]){
            const age=Math.max(0,elapsed-n*(.029+size*.36))
            fire.pt.setXYZ(i*2+n,center.x+e*4.4+dx*age*5,center.y+age*dy*6,center.z-3.51*e-age*(3.43+dz*9.41)-age*age*3)
         }
      })
      fire.pt.needsUpdate=true
    }
 }
}
