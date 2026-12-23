import {applyPaving} from './apron'
import * as T from 'three'
import {clamp} from './world'
import {carrierZ,deckY} from './habitat'
const V=(...p)=>new T.Vector3(...p)
// Deck fittings use the ship's local frame, arresting cable uses world coordinates.
export function detailDeck(ship,put){
 const navy=0x313c4e,white=0xdcdcd5,gold=0xffb641,steel=0x79878c
 const hull=new T.BufferGeometry(),v=[],idx=[]
 const sections=[[-172,16,2],[-151,28,-4],[-91,30,-7],[98,30,-7],[150,24,-5],[165,20,2]]
 for(let [j,[z,b,y]] of sections.entries()){
  let k=j*4
  v.push(-34,13,z,-b,y,z,b,y,z,34,13,z)
  if(j)for(let i=k;i<k+3;i++)idx.push(i,i-4,i+1,i-3,i+1,i-4)
 }
 const k=v.length/3-4
 idx.push(0,1,2,0,2,3,k,k+1,k+2,k,k+2,k+3)
 hull.setAttribute('position',new T.Float32BufferAttribute(v,3));hull.setIndex(idx);hull.computeVertexNormals()
 ship.add(new T.Mesh(hull,new T.MeshStandardMaterial({color:0x556470,roughness:.75,side:T.DoubleSide})))
 const antenna=new T.Group();ship.add(antenna)
 const dome=new T.Mesh(new T.SphereGeometry(3.1,22,12),new T.MeshStandardMaterial({color:0xd3d4cf}))
 dome.position.set(28,51,0);antenna.add(dome)
 const drum=dome.clone();drum.scale.setScalar(.74);drum.position.set(28,51,-31);antenna.add(drum)
 for(let [z,y] of [[-28,52],[-7,54],[-11,59],[-18,65],[-21,61],[-12,72]]){
   put(29,y,z,.32,2*(y-49),.32,steel);put(29,2*y-49,z,.49,.54,.49,0xff653b)
 }
 for(let d of [-1,1]){
   for(let i=0;i<18;i++){
    put(29+d*8.59,35,-35+i*2.4,.16,4.91,.39,steel)
    if(i<15)put(29+d*8.16,46,-32+i*2.4,.23,3.15,.32,white)
   }
   for(let j of [35,46])for(let i=-3;i<=3;i++){
     put(29+i*2.1,j,-15+d*(j===35?23:18),.26,3,.21,white)
   }
   for(let i=-8;i<=8;i++){
     put(d*31,18.06,i*18,8,.08,.49,white)
     put(d*36.6,18.17,i*18,1,.22,6,navy)
     put(d*38,15,i*18,3,.8,15,steel)
   }
   for(let i=0;i<14;i++)put(d*10,18.09,146+i*1.58,13,.07,.75,gold,-d*.36)
   for(let z of [64,77,90,103]){
    put(17.2*d,18.35,z,2.8,.61,1.16,steel)
    put(17.2*d,18.73,z,.89,.29,.41,navy)
   }
   for(let j=0;j<9;j++)put(d*14,18.09,-62-11*j,4,.1,5,white)
 }
 // A recessed arrestor lane and catapult shoes.
 for(let d of [-1,1]){
  put(d*5.55,18.09,-85,.27,.12,155,white)
  put(d*5,18.25,-22,.87,.23,3.4,steel)
 }
 for(let j=0;j<8;j++)put(-29,18.09,122-j*32,12,.1,.46,gold,.59)
 for(let z of [-135,-97,-60,-22,18,55,92]){
  const x=-29
  put(x,19.46,z,2.12,1.38,14,steel)
  put(x,20.29,z-3.54,1.51,.49,3.42,navy)
  for(let d of [-1,1]){
   put(x+d*3.02,19.63,z+1.28,5.76,.41,3.6,white,-.48*d)
   put(x+d*1.46,21.2,z+5.82,.31,3.35,2.9,steel,0,-d*.28)
   put(x+d*1.26,18.56,z,1,1.13,1.4,navy)
  }
 }
 return material=>applyPaving(material)
}
export function arrestor(scene,jet,id){
 const pivot=new T.Group(),m=new T.MeshStandardMaterial({color:0x69727d,metalness:.39,roughness:.52})
 pivot.position.set(0,id?-.29:-.41,id?-5.65:-5.86)
 jet.add(pivot)
 const extension=id?2.94:2.44
 const link=new T.Mesh(new T.CylinderGeometry(.082,.109,extension,10),m)
 link.position.z=-extension/2;link.rotation.x=Math.PI/2;pivot.add(link)
 const head=new T.Mesh(new T.BoxGeometry(.46,.18,.36),m);head.position.z=-extension;pivot.add(head)
 const wires=[-1,1].map(()=>{
  const w=new T.Mesh(new T.CylinderGeometry(.052,.052,1,8),new T.MeshStandardMaterial({color:0x262326}))
  scene.add(w);w.visible=false;return w
 })
 const up=V(0,1,0)
 return p=>{
  pivot.visible=p?.operation==='trap'&&p.gear>.51
  pivot.rotation.x=-clamp(((p?.gear||0)-.51)*2)*.769
  for(let i=0;i<2;i++){
    const w=wires[i]
    w.visible=pivot.visible&&p?.wire!=null&&p.stage==='land'
    if(!w.visible)continue
    const anchor=V(i?17:-17,deckY+.34,carrierZ+p.wire),tip=head.getWorldPosition(V())
    tip.y=Math.max(deckY+.24,tip.y)
    w.position.lerpVectors(anchor,tip,.5);w.scale.y=anchor.distanceTo(tip)
    w.quaternion.setFromUnitVectors(up,tip.sub(anchor).normalize())
  }
 }
}
