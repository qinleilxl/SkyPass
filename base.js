import {applyPaving,structures} from './apron'
import {solid} from './habitat'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {rand} from './world'
export const runway=4
export const onField=(x,z)=>x>=-265&&x<=203&&z>=455&&z<=2890
export const strip=(x,z)=>Math.abs(x)<34&&z>510&&z<2820
function asphalt(){
 const c=document.createElement('canvas'),w=1024,h=4096;c.width=w;c.height=h
 const a=c.getContext('2d'),r=rand(247),im=a.createImageData(w,h)
 for(let i=0;i<w*h;i++){
   const x=i%w,y=i>>10
   let shade=117+(r()-.5)*37+3*Math.sin(x*.54)+3*Math.cos(x*.21)+2*Math.cos(y*.02)
   if(x<65||x>959)shade+=20
   im.data.set([shade,shade+1,shade+3,255],i*4)
 }
 a.putImageData(im,0,0)
 // Bitumen repair patches and faded painted markings, all filtered by the mip chain.
 for(let i=0;i<53;i++){
   a.fillStyle='rgba(32,30,28,'+(.022+r()*.092)+')'
   a.fillRect(94*Math.floor(r()*10),103*Math.floor(r()*40),94,103*(1+Math.floor(r()*4)))
 }
 a.fillStyle='#e6e4d4'
 for(let x of [71,940])a.fillRect(x,0,12,h)
 for(let i=0;i<4;i++)a.fillRect(506,1024*i,12,538)
 for(let i=0;i<1600;i++){
   a.fillStyle='rgba(74,76,73,'+(.04+r()*.29)+')'
   a.fillRect(512+(r()>.5?1:-1)*(r()<.62?431+r()*16:r()*8),h*r(),1+r()*5,3+r()*41)
 }
 for(let i=0;i<1800;i++){
  const x=512+(r()>.5?1:-1)*(12+Math.pow(r(),1.4)*95)
  a.fillStyle='rgba(20,18,17,'+(.04+r()*.14)+')'
  a.fillRect(x,h*r(),1+5*r(),28+r()*340)
 }
 const m=new T.CanvasTexture(c);m.wrapT=T.RepeatWrapping;m.repeat.y=8;m.anisotropy=8;m.colorSpace=T.SRGBColorSpace
 return m
}
export function base(scene,uniforms={}){
 const R=rand(381),town=new T.Group(),field=new T.Group(),groups=new Map(),rotors=[]
 scene.add(town,field);field.position.y=runway
 let active=field
 const paint=(g,x,y,z,color,rot=0,yaw=0,glow=false)=>{
   g=g.index?g.toNonIndexed():g;g.rotateZ(rot).rotateY(yaw).translate(x,y,z)
   const c=new T.Color(color),data=new Float32Array(g.attributes.position.count*3)
   for(let j=0;j<data.length;j+=3)c.toArray(data,j)
   g.setAttribute('color',new T.BufferAttribute(data,3))
   const key=active.id+' '+glow
   if(!groups.has(key))groups.set(key,{parent:active,glow,arr:[]})
   groups.get(key).arr.push(g)
 }
 const box=(x,y,z,w,h,d,c,rz=0,ry=0,glow=false)=>paint(new T.BoxGeometry(w,h,d),x,y,z,c,rz,ry,glow)
 const drum=(x,y,z,r,l,c,n=12,r2=r)=>paint(new T.CylinderGeometry(r2,r,l,n),x,y,z,c)
 // Single continuous surface. Paint slabs, crossings and markings into a mipmapped
 // atlas instead of stacking several planes a few millimetres apart.
 const atlas=document.createElement('canvas')
 atlas.width=1024;atlas.height=4096
 const paint2=atlas.getContext('2d')
 paint2.scale(atlas.width/468,atlas.height/2435);paint2.translate(265,-455)
 const line=(x,z,w,d,c=0xf5f3de,angle=0)=>{
   paint2.save();paint2.translate(x,z);paint2.rotate(-angle)
   paint2.fillStyle='#'+c.toString(16).padStart(6,'0')
   paint2.fillRect(-w*.5,-d*.5,w,d);paint2.restore()
 }
 line(-31,1672.5,468,2435,0x888564)
 line(-115,1700,113,2240,0x9a9994)
 line(110,1737,76,2150,0x8c8982)
 for(let s of [-1,1]){
   box(-31+s*233.5,-2.55,1672.5,1,5.04,2435,0x595953)
   box(-31,-2.55,1672.5+s*1217,466,5.04,1,0x555551)
 }
  for(let z=740;z<=2690;z+=378)for(let s of [-1,1]){
   line(56*s,z,44,38,0x757573)
   line(58*s,z,49,.42,0xeeb548)
   for(let j of [-1,1]){
     line(s*55,z+j*17.5,41,.7,0xdcdccc)
     for(let i=0;i<5;i++)line(s*48,z+j*(2+i*3),.6,1.9,0xe2c57f)
   }
 }
 const asphaltMap=asphalt()
 paint2.clearRect(-34,510,68,2310)
 const overlay=new T.CanvasTexture(atlas)
 overlay.flipY=false;overlay.anisotropy=8;overlay.colorSpace=T.SRGBColorSpace
 const plane=new T.PlaneGeometry(468,2435,4,20).rotateX(-Math.PI/2)
 const v=plane.attributes.position,uv=plane.attributes.uv
 for(let i=0;i<v.count;i++)uv.setXY(i,(v.getX(i)+3)/68,(1147.5-v.getZ(i))/2310)
 const road=new T.Mesh(plane,new T.MeshStandardMaterial({map:asphaltMap,roughness:.63,metalness:.08}))
 road.position.set(-31,0,1672.5);road.receiveShadow=true;field.add(road)
 for(let z=525;z<=2810;z+=29)for(let s of [-1,1]){
    const x=s*31.5
    box(x,.16,z,.32,.38,.32,0x303840)
    box(x,.405,z,.36,.16,.39,z<815?0xffb94a:0xe2fdff,0,0,true)
    if(z%58===3)box(s*72,.2,z,.44,.37,.42,0x4289ff,0,0,true)
 }
 for(const s of [1,-1]){
   const z=s===1?510:2820
   for(let i=-6;i<=6;i++)if(i)line(4*i,z+s*22,2.14,31)
   for(let i=0;i<4;i++)for(let d of [-1,1]){
     const shift=z+s*(145+i*128)
     for(let n=0;n<(i===1?1:3);n++)line(d*(14.5+n*2.8),shift,i===1?6:1.39,38)
   }
   const c=document.createElement('canvas');c.width=512;c.height=512
   const a=c.getContext('2d');a.fillStyle='#faf8ee';a.font='900 337px Helvetica';a.textAlign='center';a.fillText(s>0?'18':'36',256,378)
   paint2.save();paint2.translate(0,z+s*65);paint2.rotate(s>0?Math.PI:0);paint2.drawImage(c,-12,-16,24,32);paint2.restore()
   for(let k=0;k<16;k++)box(k*3.6-27,.24,z,1,.4,.54,0xff6442,0,0,true)
   for(let z1=560;z1<2790;z1+=63){
     const x=s*(40+R()*16)
     line(x,z1,.48,2.2,0xaca487)
   }
 }
 for(let z=835;z<2760;z+=209){
   const x=z%2?105:-136
   drum(x,10,z,.23,20,0x717476)
   box(x,20,z,7,1.8,.76,0x475057);solid(x,14,z,.55,20,.55,'灯塔')
   for(let i=0;i<6;i++)box(x-2.8+i*1.11,20,z+.39,1,1.35,.1,0xffefcd,0,0,true)
 }
 for(let s of [-1,1])for(let i=0;i<10;i++){
   const x=s>0?151:-175,z=757+i*197
   if(i===8&&s<0)continue
   const accent=s>0?0x2f596b:0xac4b2a
   const wall= [0xa1acae,0xbdb9ac,0x989d98,0xc8c3ba][(i+(s>0?1:2))%4]
   // Office wings at the ends of the sheds. Window ribbons align with two 3.45 m storeys.
   for(let d of [-1,1]){
     const u=x-s*13,v=z+d*52
     if((i+d+s)%3===0)continue
     box(u,3.6,v,26,7.2,12,wall)
     solid(u,runway+3.8,v,26,7.6,12,'机库附楼')
     box(u,7.4,v,26.6,.45,12.45,0x515961)
     for(const y of [2.3,5.66]){
       box(u,y,v,26.24,1.64,12.24,0x435965)
       box(u,y+.87,v,26.44,.26,12.49,0xc6cbc6)
     }
     for(let k=-5;k<=5;k++)box(u+k*2.4,3.65,v+d*6.17,.2,7.12,.23,0xa8aba6)
     box(u-s*13.18,1.32,v, .53,2.64,2.14,0x363b3b)
     box(u-s*13.76,2.7,v, 1.75,.24,3.12,accent)
     box(u+4,8.25,v,5.6,1.35,2.6,0xa7afb3)
     box(u+4,8.8,v,5.88,.25,2.77,0x535b61)
     // Clerestory with mullions on both gables
     box(x,12.8,z+d*45.76,53,2.1,.79,0x3d5361)
     for(let k=-6;k<=6;k++)box(x+k*4,12.8,z+d*46.14,.31,2.35,.33,0xbfc3bd)
   }
   // Keep two bays open with folded doors, internal trusses and parked airframes.
   if(i===2||i===9){
     box(x+s*28,8,z,3,16,92,0x6f787c)
     solid(x+s*28,12,z,3,16,92,'机库')
     box(x,15.6,z,59,1.5,92,0x444c53);solid(x,20,z,59,2,92,'机库屋架')
     box(x-s*30,14,z,2,4,92,0x40546b);solid(x-s*30,18,z,2,4,92,'机库门楣')
     for(let d of [-1,1]){
       box(x,8,z+45*d,59,16,2,0xaaa9a4);solid(x,12,z+45*d,59,16,2,'机库')
       for(let j=0;j<6;j++)box(x,13,z+d*(j*7+5),39,.23,.72,0xffeed0,0,0,true)
     }
     for(let j=-2;j<=2;j++){
       const u=x-s*(j%2?14:39),v=z+17*j
       line(u,v,20,13,0x656463)
       paint(new T.CylinderGeometry(.22,1.47,12,12).rotateZ(s*1.57),u-s*4,2,v,0xe1ded9)
       paint(new T.CylinderGeometry(1.38,.99,8,12).rotateZ(s*1.57),u+s*5,2,v,0xabadab)
       paint(new T.SphereGeometry(1,12,8).scale(3.1,.83,.85),u-2*s,2.94,v,0x253949)
       for(let d of [-1,1]){
        box(u+2*s,2,v+3.45*d,3,.33,7.9,0xdddcd4,0,s*d*.56)
        box(u+7*s,3,v+d,4,3,.31,0xad402e,.49*s)
        box(u+s*2,.88,v+1.7*d,.55,1.72,.39,0x30363b)
       }
       solid(u,6,v,19,4,12,'停放的战机')
     }
     continue
   }
   solid(x,runway+9,z,61,18,91,'机库')
   box(x,8,z,59,16,91,wall)
   box(x-s*30,6,z,1.3,12,75,0x384654)
   box(x-s*30.8,11,z,1,1.5,74,0x17293a)
   box(x-s*30.8,13.45,z,1,1,87,accent)
   for(let k of [-1,1]){
     box(x-s*30.86,4.83,z+38*k,.42,9.68,1.4,0x767f80)
     box(x-s*31,1.33,z+41*k,.58,2.65,1.37,0x3a4348)
     box(x-s*31.46,2.84,z+41*k,1.54,.26,2.3,0x838483)
   }
   for(let k=-7;k<=7;k++){
     box(x-s*30.81,7.21,z+k*4.5,.38,1.52,3.89,0x657c85)
     box(x-s*30.83,1.03,z+k*4.5,.4,.23,4.14,0x788486)
   }
   for(let j=-8;j<=8;j++)box(x-s*30.66,6,z+4.5*j,.37,12,.17,0x7d858b)
   for(let j=-1;j<=1;j+=2)box(x+14.94*j,17,z,29.96,1.1,93,0xb2b9b7,-j*.084)
   // Service carts and 20-foot containers along the hangar apron.
   for(let j=0;j<4;j++){
    const q=x-s*(36+j*3.8),d=z+28
    box(q,1.3,d,2.44,2.6,6.1,[0xb44b24,0x465d6e,0xc4b9a4,0x79634b][j])
    line(q,d,3,6.48,0x555554);solid(q,runway+1.3,d,2.44,2.6,6.1,'机库货柜')
   }
   const v=s*69
   const cab=i%3===0?0xdfd9c8:0xeea944
   solid(v,5.22,z,2.44,2.44,5.7,'地勤车')
   box(v,.79,z,2.2,.86,5.54,cab)
   box(v,1.65,z+1.08,2.11,1.2,1.93,0x293b42)
   box(v,2.27,z+1.08,2.22,.13,2.03,cab)
   box(v,1.29,z-1.28,2.14,.57,2.49,0x697275)
   drum(v,2.46,z+1.08,.14,.25,0xe26b18,6)
   for(let j of [-1,1])for(let k of [-1,1]){
     paint(new T.CylinderGeometry(.445,.445,.3,9),v+1.04*j,.45,z+1.73*k,0x242728,Math.PI*.5)
     box(v+.93*j,.91,z+2.79*k,.29,.24,.15,k>0?0xffeed0:0x943025)
   }
   line(v,z,2.6,6,0x565556)
   if(i%2===0){
     const a=z-8
     solid(v,5.56,a,2.4,3.12,8,'加油拖车')
     box(v,.64,a,2.31,.61,7.65,0x3b4549)
     paint(new T.CylinderGeometry(1.08,1.08,7.1,12).rotateX(Math.PI*.5),v,1.99,a,0xcccdc3)
     for(let k of [-1,1]){
       paint(new T.CylinderGeometry(1.11,1.11,.26,12).rotateX(Math.PI*.5),v,1.99,a+k*2.19,0xc16a41)
       paint(new T.CylinderGeometry(.44,.44,2.4,9),v,.45,a+2.6*k,0x2f3536,Math.PI*.5)
     }
   }
 }
 for(let s of [-1,1]){
   const x=s*79
   line(x,1665,.27,2090,0xf4bd51)
   for(let j=0;j<22;j++){
    const z=675+j*97
    line(x+s*16,z,32,.24,0xf4bd51)
    line(x+s*30,z,.21,33,0xf4bd51)
    for(let m=0;m<9;m++)line(x+s*16,z+15+m*1.75,28,.34,0xe6e4cd,s*.34)
    box(39*s,.57,z,3.05,.95,.35,0x222825)
    box(39*s,.57,z+.2,2.7,.73,.08,0xeb9228)
    for(let m=-1;m<=1;m++)box(39*s+m*.78,.57,z+.27,.28,.43,.067,0x282421)
   }
   for(let j=0;j<10;j++){
    const z=757+j*197
    const x=s<0?-175:151
    if(j===8&&s<0)continue
    if(j%2===0&&s<0||j%2===1&&s>0){
     for(let d of [-1,1]){
      box(x,8,z+d*44,60,1.7,5,0x36434b)
      box(x,13,z+d*44,60,.41,5,0x566b75)
     }
    }
    for(let k=-6;k<7;k++){
      if(j===2||j===9)continue
      for(let d of [-1,1])box(x+14.94*d,17.56,z+k*6.8,29.89,.122,.28,0x768082,-d*.084)
      box(x,7.94,z+k*6.8,60,15.8,.35,0x737b78)
    }
    if(j!==2&&j!==9)for(let r of [-1,1])box(x+r*14,17.69,z,2.9,.27,81,0x637685,-r*.084)
   }
 }
 // The control cabin overhangs a tapered service core. Dimensions in metres.
 const tx=-105,tz=2325
 const band=(y,h,r,c,t=r)=>drum(tx,y,tz,r,h,c,16,t)
 const trim=0xe5e4da,navy=0x27333e,glass=0x395164
 solid(tx,runway+4,tz,32,8,32,'塔台大堂')
 solid(tx,runway+21,tz,12.5,29,12.5,'塔台')
 solid(tx,runway+42,tz,25,16,25,'塔台管制室')
 solid(tx,runway+56,tz,3.5,14,3.5,'塔台天线')
 band(4,8,15.8,0x868485,15.4)
 for(const y of [2.8,6.3]){
   band(y,1.9,15.91,glass)
   band(y+1.07,.22,16.18,trim)
 }
 band(8.1,.51,16.52,navy)
 band(21.6,27,6.9,0xbfbdb2,5.48)
 for(let i=0;i<8;i++){
   const a=i*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a)
   box(tx+dx*6.14,21.7,tz+dz*6.14,.58,26.8,1.53,i%2===0?glass:trim,.054,-a)
   for(let j=1;j<7;j++)box(tx+dx*(6.97-j*.202),8.5+j*3.64,tz+dz*(6.97-j*.202),.39,.38,1.66,0xa4a5a1,.05,-a)
 }
 band(35,2.6,5.8,navy,9.1)
 band(36.6,.9,9.21,trim)
 band(38.5,3,8.72,glass)
 band(40.6,1.5,9.1,0xb9bcb5,12.1)
 band(41.57,.43,12.32,navy)
 band(44.25,5,9.37,0x253c50,11.18)
 band(46.87,.42,11.88,navy)
 band(47.56,1.05,12.24,trim,11.94)
 band(48.24,.33,11.94,0xcb512b)
 band(49.4,2.1,6.7,0x92999c,6.33)
 band(52.6,5.2,1.43,navy)
 band(59.2,9,.23,0x434950)
 band(63.85,.5,.39,0xff4824)
 for(let j=0;j<16;j++){
   const a=j*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a)
   const mast=(d,y,w,h,b,c,rot=0)=>box(tx+dx*d,y,tz+dz*d,w,h,b,c,rot,-a)
   mast(10.28,44.25,.24,5.39,.2,0xbcbdba,-.35)
   mast(12.02,42.28,.086,1.13,.086,0x8b9597)
   mast(11.87,42.84,.105,.086,4.78,0x92999e)
   mast(15.85,4,.39,8,.44,trim)
   if(j%3===1){
     mast(4.5,52.9,.17,9.1,.17,trim)
     mast(4.5,55.22,.37,1.32,.37,0xb63e26)
   }
 }
 for(let j of [-1,1]){
   const z=tz+j*29
   solid(tx,8.3,z,23,8.6,26,'机场调度楼')
   box(tx,4.3,z,23,8.6,26,0xb8b6ae)
   box(tx,8.8,z,23.85,.45,26.55,trim)
   box(tx,9.7,z,6,1.47,11,0x808581)
   for(const y of [2.6,6.55]){
     box(tx,y,z,23.16,1.88,26.17,glass)
     box(tx,y+1.07,z,23.5,.25,26.4,navy)
   }
   for(let l=-4;l<=4;l++)box(tx+11.64,4,z+l*3,.3,8,.26,trim)
 }
 for(let k=0;k<408;k++){
   let x=R()*435-245,z=465+R()*2400
   if(x<-215||x>188){const h=5+R()*9;drum(x,1.8,z,.21,4,0x564637,6)
   for(let k=0;k<3;k++){
     const crown=new T.DodecahedronGeometry(1).scale(h*.253,h*.26,h*.24)
     paint(crown,x+Math.sin(z+k*5),h*(.42+k*.18),z+Math.cos(x+k*5),[0x354927,0x415932,0x52643b][k],k,x)
   }}
 }
 active=town
 // Outlying port, navigation lights, travelling cranes and offshore wind farm
 for(let j=0;j<3;j++){
   const px=[-518,631,-971][j],pz=[-2561,-4660,-5680][j]
   const shore=-Math.sign(px)
   box(px,0,pz,178,9,511,0x787773)
   solid(px,0,pz,178,9,511,'港区码头')
   box(px+shore*88.81,3.9,pz,1.09,1.8,509,0xadb3ad)
   for(const side of [-1,1]){
     box(px+shore*(67+side*9),4.66,pz,.43,.31,500,0x3c4851)
     for(let k=-9;k<=9;k++)box(px+shore*89.57,2.24,pz+26*k+side*2.1,1.88,5,1.28,0x333a3c)
   }
   const colors=[0xa74b34,0x374f69,0x637669,0x9b4e2b,0x637e92,0xd5c6a3]
   for(let i=0;i<11;i++){
     const z=pz+(i-5)*42,x=px-45*shore
     if(i%4===0){
       for(let k=-1;k<2;k++){
         const a=x+17*k
         drum(a,14,z,7.8,19,0xbcbfba,16)
         drum(a,24.32,z,8,1.69,0x74818a,16,2)
         for(let m=1;m<=3;m++)drum(a,4.5+m*6,z,7.98,.33,m===3?0xcb6b33:0x828883,16)
         solid(a,14.68,z,15,20.5,15,'港区储罐')
       }
     }else{
       const h=9+R()*6
       box(x,h/2+4.5,z,53,h,36,0xb3afa4)
       solid(x,h/2+5.5,z,53,h+2,36,'物流仓库')
       for(let side of [-1,1]){
         box(x+side*13.32,h+5.48,z,26.97,.62,37,0x697882,-side*.085)
         box(x,h+2.35,z+side*18,48,1.8,.42,0x304352)
       }
       for(let k=-2;k<=2;k++)box(x+shore*26.55,6.75,z+k*6,1.1,4.5,4.75,0x43515f)
     }
     for(let m=0;m<3;m++){
       const u=px+shore*(m*16+1),v=z+R()*3
       for(let l of [-1,1]){
         const rows=1+Math.floor(R()*4)
         solid(u,4.5+1.3*rows,v+l*7,10,2.6*rows,12.2,'货柜')
         for(let r=0;r<4;r++)for(let j=0;j<rows;j++)
           box(u+(r-1.5)*2.61,5.79+j*2.6,v+l*7,2.44,2.58,12.16,colors[Math.floor(R()*colors.length)])
       }
     }
   }
   // Portal cranes: rail bogies, braced legs, cable stays and suspended spreader.
   for(let i=0;i<4;i++){
     const x=px+shore*67,z=pz+i*112-167,red=0xac4629,orange=0xde6732
     const beam=(a,h,b,k,v,w,c)=>{
       const d=(b-a)*shore
       box(x+shore*(a+b)/2,(h+k)/2,v,Math.hypot(d,k-h),w,w,c,Math.atan2(k-h,d))
     }
     for(const d of [-1,1]){
       const v=z+d*8
       for(const a of [-1,1]){
         box(x+shore*a*9,6.38,v,3.2,3.5,7.1,0x454f55)
         beam(a*9,7,a*6,40,v,2.35,orange)
         solid(x+shore*a*7.5,22.7,v,4.8,36,3.1,'吊机支架')
       }
       beam(-6,40,0,61,v,1.87,red)
       beam(6,40,0,61,v,1.87,red)
       for(let a of [-28,28,62])beam(0,60,a,40,v,.47,0x5c4140)
       box(x+shore*17,39.75,v,95,2.45,2.39,orange)
       box(x,10,v,19,2,2.66,red)
     }
     box(x,60.42,z,3.25,2,19.4,red);solid(x,60.42,z,3.25,2,19.4,'吊机横梁')
     box(x-shore*21,43.11,z,15,4.3,13,0xafb6ac);solid(x-shore*21,43.11,z,15,4.3,13,'吊机机房')
     box(x+shore*19,40,z,93,1.3,11.3,0x94482d)
     solid(x+shore*17,40,z,95,2.6,18.4,'吊机悬臂')
     const q=x+shore*(30+i*6)
     for(const a of [-1,1])box(q,31,z+a*4,.32,16,.34,0x574940)
     box(q,22.85,z,3.2,1.3,12.85,0xe5832c);solid(q,22.85,z,3.2,1.3,12.85,'吊机吊具')
   }
 }
 for(let i=0;i<12;i++){
   const x=440+88*Math.sin(i*.68),z=900+i*185
   solid(x,44,z,6,90,6,'风机')
   drum(x,43,z,3.1,89,0xededdd,10,1.55);drum(x,5,z,3.6,12,0xdeb253,10)
   box(x,88,z,5.2,5.4,12,0xc3c8c4)
   drum(x,91.4,z-3,.15,1.5,0x30394a,6)
   drum(x,92.23,z-3,.24,.23,0xf44917,6)
   paint(new T.CylinderGeometry(.6,2.72,4,10).rotateX(Math.PI*.5),x,88,z+7.8,0xf7f4e6)
   for(let k=0;k<4;k++)drum(x,13+k*18,z,3.06-k*.319,.37,0xa1aaa9,10)
   const turbine=new T.Group();town.add(turbine);turbine.position.set(x,88,z+7)
   for(let j=0;j<3;j++){
    const b=new T.Mesh(new T.CylinderGeometry(.45,1.85,40,5),new T.MeshStandardMaterial({color:0xfff6e4}))
    b.rotation.z=j*2.0944;b.position.set(-Math.sin(b.rotation.z)*20,Math.cos(b.rotation.z)*20,0);turbine.add(b)
   }
   rotors.push(turbine)
 }
 for(const {parent,arr,glow} of groups.values()){
   const geo=mergeGeometries(arr)
   const material=glow?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.71,metalness:.09})
   if(parent===field&&!glow)pavement(geo,road,material,overlay,uniforms)
   const m=new T.Mesh(geo,material);parent.add(m)
 }
 scene.fog=new T.FogExp2(0xa4c6d8,.000268)
 return t=>rotors.forEach((g,i)=>g.rotation.z=t*.79+i*2.7)
}
// Project the buildings, carts and aprons along the same solar direction as the aircraft.
// The airfield occupies only a small strip of the playable world, so a local atlas
// retains individual floodlight shadows without a second moving shadow camera.
function pavement(geometry,road,material,overlay,uniforms){
 const sun=uniforms.sunlight?.value,dx=sun?-sun.x/Math.max(.115,sun.y):1.84,dz=sun?-sun.z/Math.max(.115,sun.y):3.416
 const c=document.createElement('canvas');c.width=1024;c.height=4096
 const a=c.getContext('2d')
 const map=new T.CanvasTexture(c)
 map.anisotropy=4;map.flipY=false
 a.fillStyle='#fff';a.fillRect(0,0,c.width,c.height)
 a.scale(c.width/468,c.height/2435);a.translate(265,-455)
 a.beginPath()
 const p=geometry.attributes.position
 for(let i=0;i<p.count;i+=3){
  if(Math.max(p.getY(i),p.getY(i+1),p.getY(i+2))<.22)continue
  let xy=[]
  for(let j=i;j<i+3;j++){
    let y=Math.max(0,p.getY(j))
    xy.push([p.getX(j)+y*dx,p.getZ(j)+y*dz])
  }
  const [b,d,e]=xy
  if((d[0]-b[0])*(e[1]-b[1])-(d[1]-b[1])*(e[0]-b[0])<=0)continue
  a.moveTo(...b);a.lineTo(...d);a.lineTo(...e);a.closePath()
 }
 a.fillStyle='#969696';a.fill()
 applyPaving(road.material,{clock:uniforms.clock,overlay,shadow:map})
 structures(material)
}
