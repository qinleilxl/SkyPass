import * as T from 'three'
// Three original avionics apertures in each GLB, dimensions in body space.
export function instruments(root,id){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256
 const c=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const panels=new T.Group(),fit=id?1.065:1
 for(let i=0;i<3;i++){
   const g=new T.PlaneGeometry(.145*fit,.148*fit)
   const uv=g.attributes.uv
   for(let j=0;j<uv.count;j++)uv.setX(j,(uv.getX(j)+i)/3)
   const screen=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
   screen.rotation.set(.68,Math.PI,0,'XYZ')
   screen.position.set((1-i)*.218*fit,id?.481:1.013,id?5.052:5.285)
   panels.add(screen)
 }
 if(id){
  const housing=new T.Mesh(new T.BoxGeometry(.36,.081,.044),new T.MeshStandardMaterial({color:0x1b2228,metalness:.44,roughness:.54}))
  housing.position.set(0,.639,5.734);panels.add(housing)
  const ribs=new T.InstancedMesh(new T.BoxGeometry(.009,.056,.012),new T.MeshStandardMaterial({color:0x434c51,metalness:.7,roughness:.34}),24)
  for(let i=0;i<24;i++)ribs.setMatrixAt(i,new T.Matrix4().makeTranslation((i-11.5)*.014,.639,5.712))
  panels.add(ribs)
 }
 root.add(panels)
 let last=-1
 return (enabled,p)=>{
  panels.visible=enabled
  if(!enabled||Math.abs(p.t-last)<.065)return
  last=p.t
  const sky='#70f4f2',green='#bcfdb1',gold='#ffc776'
  c.fillStyle='#071518';c.fillRect(0,0,768,256)
  function line(x,y,u,v,colour){
   c.beginPath();c.strokeStyle=colour;c.lineWidth=2;c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function text(s,x,y,size=17,color=sky){
   c.textAlign='center';c.fillStyle=color;c.font='600 '+size+'px Menlo, monospace';c.fillText(s,x,y)
  }
  for(let i of [128,384,640]){
   c.strokeStyle='#246467';c.strokeRect(i-116,12,232,232)
   for(let j=0;j<10;j++){
    line(i-110,25+j*22,i-104,25+j*22,sky)
    line(i+110,25+j*22,i+104,25+j*22,sky)
   }
  }
  text('AIR SPD',128,42)
  text(Math.round((p.trackSpeed??p.speed)*3.6),128,104,51,green);text('KM/H',128,132,14)
  for(let j=0;j<16;j++){c.fillStyle=j<(p.trackSpeed??p.speed)*16/p.maxSpeed?sky:'#1d3c43';c.fillRect(41+j*11,154,8,17)}
  text('PWR  '+Math.round(52+48*p.boost)+' %',128,213,20,gold)
  c.save();c.beginPath();c.arc(384,128,89,0,Math.PI*2);c.clip()
  c.translate(384,128);c.rotate(-p.bank)
  const y=p.pitch*99
  c.fillStyle='#216785';c.fillRect(-120,-220,240,220+y);c.fillStyle='#79502e';c.fillRect(-120,y,240,220)
  line(-120,y,120,y,sky)
  for(let j=-6;j<7;j++)line(-22,y+j*19,22,y+j*19,'#d0eafa')
  c.restore()
  line(311,128,366,128,gold);line(402,128,457,128,gold)
  text(String(Math.round((p.yaw*180/Math.PI+360)%360)).padStart(3,'0'),384,34,21)
  text('ATT',384,238,15,green)
  text('ALT   M',640,42);text(Math.round(p.alt),640,101,45,green)
  text('V/S  '+Math.round(p.verticalSpeed??p.speed*Math.sin(p.pitch)),640,139,18)
  line(549,159,731,159,sky)
  text('SYS   '+(p.hp<32?'DMG':'OK'),640,194,19,gold)
  text('HULL  '+p.hp,640,222,16,green)
  tex.needsUpdate=true
 }
}
