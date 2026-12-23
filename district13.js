import * as T from 'three'

// The solid list and the orthographic shadow bake keep their unfiltered
// transforms. The flight camera uses one pair of compacted batches per type.
function buildingLOD(scene,source){
 const {geometry,material,instanceMatrix,instanceColor,count}=source
 const low=material.userData.coating==='round'?new T.CylinderGeometry(.424,.5,1,12,1,false):geometry.clone()
 if(low.type==='BoxGeometry'){
   const idx=low.index.array
   low.setIndex([...idx.slice(0,18),...idx.slice(24)]) // omit the buried bottom
 }
 const make=g=>{
   const out=new T.InstancedMesh(g,material,count)
   out.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
   out.instanceMatrix.setUsage(T.DynamicDrawUsage)
   out.instanceColor.setUsage(T.DynamicDrawUsage)
   out.count=0;out.frustumCulled=false
   scene.add(out);return out
 }
 const batches=[make(geometry),make(low)]
 const cells=new Map(),a=instanceMatrix.array,tint=instanceColor.array
 for(let i=0;i<count;i++){
   const j=i*16,x=a[j+12],y=a[j+13],z=a[j+14]
   const key=Math.floor(x/210)*1000+Math.floor(z/210)
   if(!cells.has(key))cells.set(key,{list:[],area:new T.Box3(),tier:-1})
   const cell=cells.get(key)
   cell.list.push(i)
   const dx=(Math.abs(a[j])+Math.abs(a[j+8]))*.5,dz=(Math.abs(a[j+2])+Math.abs(a[j+10]))*.5
   cell.area.expandByPoint(new T.Vector3(x-dx,y-a[j+5]*.5,z-dz))
   cell.area.expandByPoint(new T.Vector3(x+dx,y+a[j+5]*.5,z+dz))
 }
 const blocks=[...cells.values()]
 source.visible=false
 return (camera,frustum,quality,numbers)=>{
   let changed=false
   for(const o of blocks){
     const d=o.area.distanceToPoint(camera.position)
     const near=(quality>.9?720:580)+(o.tier===0?126:0)
     const out=9000+Math.max(0,camera.position.y-750)*2
     const tier=(d>out||!frustum.intersectsBox(o.area))?-1:d<near?0:1
     if(tier!==o.tier){changed=true;o.tier=tier}
   }
   if(changed){
     for(const b of batches)b.count=0
     for(const o of blocks)if(o.tier>=0){
       const b=batches[o.tier]
       const matrix=b.instanceMatrix.array,color=b.instanceColor.array
       for(const i of o.list){
         const dst=b.count++
         for(let j=0;j<16;j++)matrix[16*dst+j]=a[16*i+j]
         for(let j=0;j<3;j++)color[3*dst+j]=tint[3*i+j]
       }
     }
     for(const b of batches){
       b.visible=b.count>0
       for(const attr of [b.instanceMatrix,b.instanceColor]){
         attr.clearUpdateRanges();attr.addUpdateRange(0,b.count*attr.itemSize)
         attr.needsUpdate=true
       }
     }
   }
   numbers.close+=batches[0].count;numbers.far+=batches[1].count
 }
}

// A top-down height atlas of the built district. One texel spans 2 m.
// Trace sightlines from panes in world coordinates, including neighbours
// behind the camera. This only changes when a destructible site changes.
export function cityDetail(scene,shadows){
 const blocks=scene.children.filter(o=>o.isInstancedMesh&&o.material.userData.coating)
 const base=blocks.filter(o=>o.userData.cityBlock)
 const W=2048,H=4096,buf=new Uint8Array(W*H)
 const atlas=new T.DataTexture(buf,W,H,T.RedFormat)
 atlas.name='Strait / roof elevations'
 atlas.magFilter=atlas.minFilter=T.LinearFilter
 function bake(){
   buf.fill(0)
   for(const mesh of blocks){
     const round=mesh.material.userData.coating==='round'
     const a=mesh.instanceMatrix.array
     for(let k=0;k<mesh.count*16;k+=16){
       const w=Math.hypot(a[k],a[k+2]),d=Math.hypot(a[k+8],a[k+10])
       if(w<2||d<2)continue
       const roof=Math.round(a[k+13]+a[k+5]*.5),ex=a[k]/w,ez=a[k+2]/w
       const x=a[k+12]*.5+1024,z=a[k+14]*.5+3072
       const dx=.25*(w*Math.abs(ex)+d*Math.abs(ez)),dz=.25*(w*Math.abs(ez)+d*Math.abs(ex))
       const lastX=Math.min(W-1,Math.floor(x+dx)),lastZ=Math.min(H-1,Math.floor(z+dz))
       for(let j=Math.max(0,Math.floor(z-dz));j<=lastZ;j++){
         for(let i=Math.max(0,Math.floor(x-dx));i<=lastX;i++){
           let u=(i+.5-x)*4,v=(j+.5-z)*4
           let X=(u*ex+v*ez)/w,Z=(v*ex-u*ez)/d
           if(round?X*X+Z*Z>.89:Math.abs(X)>1||Math.abs(Z)>1)continue
           buf[j*W+i]=Math.max(buf[j*W+i],roof)
         }
       }
     }
   }
   atlas.needsUpdate=true
 }
 bake()
 const keep=shadows.bake
 shadows.bake=()=>{
   for(const m of base)m.visible=true
   keep()
   for(const m of base)m.visible=false
   bake()
 }
 shadows.uniforms.roofs={value:atlas}
 const counts=scene.userData.cityLOD={close:0,far:0,total:base.reduce((v,m)=>v+m.count,0)}
 const runs=base.map(o=>buildingLOD(scene,o))
 for(const o of scene.children)if(o.geometry?.attributes.coastline&&o.geometry.userData.grid)runs.push(shoreLOD(o.geometry))
 const frustum=new T.Frustum(),matrix=new T.Matrix4()
 return camera=>{
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   counts.close=counts.far=0
   for(const run of runs)run(camera,frustum,camera.userData.detail||1,counts)
 }
}

// All strips share every vertex in their boundary row. Even when adjacent
// strips use different longitudinal steps, no shoreline crack can open.
function shoreLOD(geometry) {
 const {stride,rows}=geometry.userData.grid
 const {position}=geometry.attributes
 const index=geometry.index, cells=[]
 const right=index.array[1]===1
 const point=new T.Vector3()
 for(let start=0;start<rows;start+=48){
   const end=Math.min(start+48,rows),area=new T.Box3()
   for(let k=start*stride;k<(end+1)*stride;k++)area.expandByPoint(point.fromBufferAttribute(position,k))
   const layers=[index.array.slice(start*(stride-1)*6,end*(stride-1)*6)]
   for(const step of [2,4]){
     const layer=new index.array.constructor(Math.ceil((end-start)/step)*(stride-1)*6)
     for(let j=start,n=0;j<end;j+=step){
       const next=Math.min(j+step,end)*stride
       for(let i=0;i<stride-1;i++){
         const a=j*stride+i,d=next+i
         layer[n++]=a;layer[n++]=right?a+1:d+1;layer[n++]=right?d+1:a+1
         layer[n++]=a;layer[n++]=right?d+1:d;layer[n++]=right?d:d+1
       }
     }
     layers.push(layer)
   }
   cells.push({layers,area,level:-2})
 }
 index.setUsage(T.DynamicDrawUsage)
 return (camera,frustum)=>{
   let change=false
   for(const tile of cells){
     const d=tile.area.distanceToPoint(camera.position)
     const level=!frustum.intersectsBox(tile.area)?-1:
       d<(tile.level===0?1870:1660)?0:d<(tile.level===1?4740:4480)?1:2
     if(level!==tile.level){change=true;tile.level=level}
   }
   if(!change)return
   let length=0
   for(const tile of cells)if(tile.level>=0){
     const layer=tile.layers[tile.level]
     index.array.set(layer,length);length+=layer.length
   }
   geometry.setDrawRange(0,length)
   if(length){
     index.clearUpdateRanges();index.addUpdateRange(0,length)
     index.needsUpdate=true
   }
 }
}
