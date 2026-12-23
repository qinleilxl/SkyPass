// Autonomous twin-duct interceptor. Local +Z is the nose, +X is port.
// Half shells, chordwise skins and exhaust tunnels share the same stations
// before and after a blade hit. Both halves are batched by vertex color.
import * as T from 'three'
import {glow} from './jet'
const V=(...p)=>new T.Vector3(...p)
const cache=[]
const paint={back:0x465466,skin:0x344151,belly:0x252e3c,chamfer:0x697583,
  rim:0x8998a1,edge:0x18212c,seal:0x0e151c,liner:0x0b0e14,
  titanium:0x535d68,mark:0xe0ded6,glass:0x241928,red:0xf13a17,fire:0xff7d11}
function shell(sign){
 const centre=[]
 const vertices=[],colors=[],tags=[]
 function tri(a,b,c,shade,flip){
  const color=new T.Color(paint[shade])
  if((sign===-1)!==!!flip)[b,c]=[c,b]
  for(const v of [a,b,c]){
    vertices.push(sign*v[0],v[1],v[2])
    colors.push(color.r,color.g,color.b)
    tags.push(shade==='red'?1:shade==='fire'?2:shade==='glass'?3:shade==='titanium'?4:0)
  }
 }
 function band(a,b,tint,flip=false){
   for(let j=0;j<a.length-1;j++){
     const shade=typeof tint==='string'?tint:tint(j)
     tri(a[j],a[j+1],b[j],shade,flip)
     tri(b[j],a[j+1],b[j+1],shade,flip)
   }
 }
 // Planform chine, spine, ventral keel. Small gaps are dark gaskets,
 // not open edges. The aftmost station tapers between the engines.
 function station(z,w,y,h,d){
   return [[0,y+h,z],[w*.32,y+h*.94,z],[w*.57,y+h*.72,z],[w*.79,y+h*.27,z],[w,y+.06*h,z],
     [w,y-.10*d,z],[w*.67,y-.53*d,z],[w*.40,y-.88*d,z],[w*.24,y-d,z],[0,y-d,z]]
 }
 const sections=[
  [10.24,.047,-.16,.028,.045],[9.62,.39,-.09,.23,.24],[8.21,.82,.01,.47,.48],
  [7.83,.9,.02,.51,.52],[7.79,.91,.02,.52,.53],[6.23,1.27,.04,.74,.72],
  [4.67,1.88,.06,.97,.99],[3.37,2.54,.08,1.14,1.16],[1.89,3.11,.08,1.23,1.27],
  [.24,3.64,.08,1.18,1.26],[-1.68,3.79,.08,1.02,1.1],[-3.49,3.37,.08,.88,.9],
  [-4.95,2.1,.07,.65,.63],[-5.93,1.21,.07,.46,.47],[-6.94,.49,.02,.18,.24],[-7.31,.20,.00,.11,.14]
 ].map(a=>station(...a))
 for(let j=1;j<sections.length;j++)band(sections[j-1],sections[j],i=>
    j<4?'belly':j===4?'seal':i<2?'back':i<4?'skin':i===4?'chamfer':i>6?'edge':'belly')
 const cap=(loop,material,reverse)=>{for(let i=2;i<loop.length;i++)tri(loop[0],loop[i-1],loop[i],material,reverse)}
 cap(sections[0],'edge',true);cap(sections.at(-1),'edge',false)
 // Elevated, shallow optical sensor fairing with a forward IR window.
 const nose=[
  [7.36,.27,.55,.068,.14],[6.78,.51,.59,.45,.17],[6.72,.53,.59,.50,.17],
  [5.43,.74,.67,.92,.22],[4.43,.78,.79,.96,.21],[4.33,.79,.80,.96,.21],
  [3.21,.85,.96,.71,.34],[1.9,.78,1.03,.39,.30],[.83,.62,1.06,.12,.32]
 ].map(a=>station(...a))
 for(let j=1;j<nose.length;j++)band(nose[j-1],nose[j],i=>i>=4?'edge':
   j===1?'edge':j===2?'rim':j<=4?'glass':j===5?'edge':'skin')
 cap(nose[0],'edge',true);cap(nose.at(-1),'back',false)
 // Swept wings and canted tails use the same curved airfoil function.
 // The control surface boundary continues over both faces and end caps.
 function wing(stations,fin){
   const profile=[0,.04,.098,.107,.30,.58,.75,.761,.95,1]
   function rib([x,y,le,te,th]){
     const point=(q,s)=>{
       const h=s*th*(.072+.928*Math.sin(Math.PI*q**.67)**.79)
       return [x-(fin?h:0),y+(fin?h*.52:h),le+(te-le)*q]
     }
     return [...profile.map(q=>point(q,1)),...profile.slice().reverse().map(q=>point(q,-1)),point(0,1)]
   }
   const ribs=stations.map(rib)
   for(let i=1;i<ribs.length;i++)band(ribs[i-1],ribs[i],j=>{
     let k=j>9?18-j:j
     if(k===6)return 'seal'
     if(k<0||k===9)return 'edge'
     if(i===ribs.length-1)return 'belly'
     if(i===ribs.length-2||(!fin&&i===4))return 'red'
     if(i===ribs.length-3)return 'mark'
     if(k===0)return 'chamfer'
     if(k===2||(!fin&&i===3))return 'edge'
     if(k>6)return 'skin'
     return fin?'belly':j>9?'belly':i<5?'back':'skin'
   },true)
   cap(ribs[0].slice(0,-1),'belly',false);cap(ribs.at(-1).slice(0,-1),'edge',true)
 }
 wing([[1.49,.14,5.0,-5.66,.57],[3.24,.07,2.83,-6.01,.45],
  [4.47,.01,1.61,-5.75,.37],[4.53,.01,1.55,-5.74,.36],[4.68,0,1.4,-5.71,.35],
  [7.92,-.11,-1.84,-5.02,.21],[8.06,-.11,-1.98,-4.99,.2],
  [9.51,-.07,-3.43,-5.29,.15],[10.92,.07,-4.84,-5.58,.078]],false)
 wing([[2.94,-.005,-.66,-5.7,.265],[3.44,1.07,-1.84,-5.92,.221],
   [4.31,2.71,-3.9,-6.31,.135],[4.42,2.92,-4.16,-6.36,.124],
   [4.78,3.59,-4.99,-6.51,.079],[4.81,3.65,-5.07,-6.52,.073]],true)
 // Two thick-lipped intake ducts, lined to a dark stop, stepped turbine
 // shrouds and hot recessed exhausts. The two radii vary independently.
 function duct([z,x,y,w,h,e=1]) {
   const pts=[]
   const smooth=t=>Math.sign(t)*Math.pow(Math.abs(t),e)
   for(let i=0;i<=24;i++){
     const a=i*Math.PI/12
     pts.push([x+w*smooth(Math.cos(a)),y-h*smooth(Math.sin(a)),z])
   }
   return pts
 }
 const intake=[
   [3.01,2.43,-.89,.59,.39,.56],[3.43,2.38,-.86,.66,.46,.51],[3.71,2.3,-.76,.72,.50,.48],
   [3.77,2.3,-.73,.76,.55,.48],[3.73,2.3,-.73,.83,.62,.48],[3.48,2.28,-.7,.87,.66,.52],
   [2,2.24,-.64,.98,.75,.58],[-.4,2.22,-.48,1.10,.95,.74],[-2.74,2.19,-.355,1.045,1],
   [-4.62,2.12,-.31,.94,.93],[-4.7,2.12,-.31,.926,.915],[-5.62,2.12,-.31,.869,.86],
   [-5.76,2.12,-.31,.891,.884],[-5.85,2.12,-.31,.884,.878],[-6.73,2.12,-.31,.718,.71],
   [-6.75,2.12,-.31,.64,.63],[-6.18,2.12,-.31,.59,.58],[-5.77,2.12,-.31,.5,.5]
 ].map(duct)
 const rings=['liner','seal','edge','rim','chamfer','skin','belly','belly','skin','seal','titanium','edge','rim']
 for(let j=1;j<intake.length;j++)band(intake[j-1],intake[j],i=>rings[j-1]||
   (j===14?i%2?'titanium':'edge':j===15?'chamfer':j===16?'seal':i%2?'red':'fire'))
 cap(intake[0].slice(0,-1),'liner',true);cap(intake.at(-1).slice(0,-1),'fire',false)
 for(const list of [nose,sections])for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i]
   for(const p of [a[0],a.at(-1),b[0],b[0],a.at(-1),b.at(-1)])centre.push(...p)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('trimCode',new T.Float32BufferAttribute(tags,1))
 geo.computeVertexNormals()
 // Preserve sharp chines and panel gaps while rounding the canopy and
 // nacelles. Smooth only triangles with a dihedral under 26 degrees.
 const normals=geo.attributes.normal, lookup=new Map()
 for(let i=0;i<normals.count;i++){
   const key=vertices.slice(i*3,i*3+3).map(n=>Math.round(n*1e4)).join('/')
   if(!lookup.has(key))lookup.set(key,[])
   lookup.get(key).push([i,V().fromBufferAttribute(normals,i)])
 }
 for(const adjacent of lookup.values())for(const [i,normal] of adjacent){
    const avg=V()
    for(const [,other] of adjacent)if(normal.dot(other)>.898)avg.add(other)
    normals.setXYZ(i,...avg.normalize().toArray())
 }
 geo.userData.centre=centre
 return geo
}
function finish(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.23})
 const livery={value:new T.Color(paint.red)}
 mat.userData.livery=livery
 mat.onBeforeCompile=s=>{
  s.uniforms.livery=livery
  s.vertexShader='attribute float trimCode;varying float tag;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntag=trimCode;')
  s.fragmentShader='varying float tag;uniform vec3 livery;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
      if(abs(tag-1.)<.5)diffuseColor.rgb=livery;`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      if(tag>2.5)roughnessFactor=tag>3.5?.29:.135;`)
   .replace('#include <opaque_fragment>',`
     vec3 view=normalize(vViewPosition);
     if(abs(tag-3.)<.5){
       vec3 d=inverseTransformDirection(reflect(-view,normal),viewMatrix);
       float fresnel=pow(1.-abs(dot(view,normal)),3.);
       outgoingLight+=mix(vec3(.066,.04,.047),vec3(.245,.19,.176),smoothstep(-.12,.27,d.y))*(.55+fresnel);
     }else if(abs(tag-2.)<.5)outgoingLight+=vec3(1.,.275,.026);
     else if(abs(tag-1.)<.5)outgoingLight+=livery*.45;
     #include <opaque_fragment>`)
 }
 return mat
}
export function interceptorWing(side){
 const i=side===1?1:0
 return new T.Mesh(cache[i]??=shell(side),finish())
}
export function interceptor(){
 const root=new T.Group(),halves=[],lights=[]
 for(const s of [-1,1]){
  const wing=interceptorWing(s)
  wing.name=s<0?'starboard':'port'
  const lamp=glow(0xff4e14,6.3,.91)
  lamp.position.set(s*2.12,-.31,-6.87)
  root.add(wing,lamp);halves.push(wing);lights.push(lamp)
 }
 return {g:root,halves,
  scheme(color){for(const o of halves)o.material.userData.livery.value.set(color)},
  light(t,damage,flash,boost,side){
   halves.forEach((o,i)=>{
     const hurt=damage*(side===(i?1:-1)?1:.28)
     o.material.color.setScalar(1-.49*hurt)
     o.material.emissive.setRGB(flash*.71+hurt**2*.17,flash*.23,flash*.025)
     lights[i].material.opacity=(.59+boost*.56+.08*Math.sin(t*74+i))*(1-hurt*.86)
     lights[i].scale.setScalar(5.3+boost*4.5+1.6*flash)
   })
  }}
}
