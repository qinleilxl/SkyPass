import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const stories=[
 ['launch','破晓离舰','外海舰队失联。弹射起飞，收轮后与先遣机编队保持 8 秒。',2,33],
 ['canyon','峡谷穿袭','沿西岸岩峡穿过 10 道低空航门，绕开高空警戒网。',0,47],
 ['chase','长街追猎','入侵机群正向港区突进。沿主街追击，拦下 6 架敌机。',1,56],
 ['escort','白鲸归航','掩护载有撤离人员的白鲸号，清除三波来袭战机。',1,78],
 ['swarm','封锁线','在北部海域阻截三支四机编队，为舰队打开通道。',1,108],
 ['ace','最后的双星','击穿前两道防线，迎战对方的双王牌。',1,78],
 ['trap','归舰','舰队已重获联络。对正甲板，浅角下滑，勾住阻拦索。',2,36]
].map(([key,name,brief,mode,par],i)=>({key,name,brief,mode,par,i}))
const V=(...a)=>new T.Vector3(...a)
export const gorgeX=z=>-4700+273*Math.sin((z+2900)/822)-65*Math.sin((z+2900)/410)
export const valley=Array.from({length:10},(_,i)=>{
 const z=-2900-i*645
 return V(gorgeX(z),89+29*Math.sin(1.34*i),z)
})
export function saveScore(p,id,story,respawns,win){
 const op=stories.find(x=>x.key===p.operation)
 const time=Math.round(p.t*10)/10
 const hp=Math.max(0,p.hp)/(id?90:120)
 const f=op?.par||[75,60,120][story]
 const points=Math.max(0,Math.round(3200*(win?1:0)+190*p.progress+hp*1800+2200*Math.min(f/time,1.32)+Math.min(1100,(p.figures||0)*180+(p.cuts||0)*125+p.skim*.035)-respawns*550-(p.aided?800:0)))
 const badge=hp>.79&&time<f*1.1&&!respawns&&!p.aided?'金翼':hp>.44&&time<1.53*f&&respawns<2?'银翼':'铜翼'
 const key='skypass.log.'+id+'.'+(p.operation||story)
 let best=0
 try{
  best=Number(localStorage.getItem(key))||0
  if(win&&points>best)localStorage.setItem(key,points)
  if(win&&op){
   const k='skypass.wing.'+op.key
   if(({'金翼':3,'银翼':2,'铜翼':1}[localStorage.getItem(k)]||0)<({'金翼':3,'银翼':2,'铜翼':1}[badge]))localStorage.setItem(k,badge)
  }
 }catch{}
 return win?badge+'　'+points+' 分　'+(points>best?'个人新高':'个人最佳 '+best):''
}
export function chapterList(choose){
 const target=document.getElementById('episodes')
 target.innerHTML=''
 stories.forEach((op,i)=>{
   let medal=''
   try{medal=localStorage.getItem('skypass.wing.'+op.key)||''}catch{}
   const b=document.createElement('button')
   b.innerHTML='<small>0'+(i+1)+'</small><strong>'+op.name+'</strong><span>'+op.brief+'</span><em>'+(medal||'↗')+'</em>'
   b.onclick=()=>choose(op)
   target.append(b)
 })
}
export function ally(scene){
 const root=new T.Group(),parts=[],g=new T.Group();root.add(g)
 const add=(geo,x,y,z,col,rz=0,ry=0)=>{
   geo=geo.index?geo.toNonIndexed():geo
   geo.rotateZ(rz).rotateY(ry).translate(x,y,z)
   const c=new T.Color(col),a=new Float32Array(geo.attributes.position.count*3)
   for(let k=0;k<a.length;k+=3)c.toArray(a,k)
   geo.setAttribute('color',new T.BufferAttribute(a,3));parts.push(geo)
 }
 const hull=(x,y,z,w,h,d,c)=>add(new T.SphereGeometry(1,24,16).scale(w,h,d),x,y,z,c)
 const box=(x,y,z,w,h,d,c,a=0,b=0)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,a,b)
 const white=0xeae8dc,teal=0x187a91,gray=0x687787,ink=0x203142
 hull(0,0,0,2.85,2.8,19,white)
 hull(0,.97,-14.1,2,1.43,3.9,ink)
 hull(0,.43,.8,2.92,.98,17.3,teal)
 for(let s of [-1,1]){
   add(new T.SphereGeometry(1,24,10).scale(11.8,.57,3.86),10.1*s,1.31,.5,white,-s*.044,-s*.34)
   box(19*s,.97,3.76,3,.17,2.7,teal,0,-s*.34)
   box(1.1*s,3.16,12.4,.34,6.47,5.87,gray,-s*.35)
   hull(4.3*s,.15,13.43,5.47,.37,2.04,white)
   for(let j=0;j<17;j++)box(2.89*Math.sqrt(1-((j*1.26-10)/19)**2)*s,.45,j*1.26-10,.22,.53,.52,ink)
   for(let x of [6.5,13.5]){
    const z=.35*x-5
    box(x*s,.29,z+1,.49,2.81,3,gray)
    hull(x*s,-1.03,z,1.19,1.23,3.89,gray)
    for(let j of [-1,1])add(new T.CylinderGeometry(1.09,1.03,.68,20).rotateX(Math.PI*.5),s*x,-1.03,z+j*2.12,ink)
    hull(x*s,-1.03,z+2.51,.78,.8,.12,0x40bdff)
   }
 }
 const m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.52}))
 g.add(m);scene.add(root);root.visible=false
 return {root,g,reset(p){
   root.visible=!!p.convoy
   if(root.visible){root.position.copy(p.convoy.pos);g.scale.setScalar(p.operation==='launch'?.69:1)}
 },update(p){
   const a=p.convoy
   if(!a)return
   root.position.copy(a.pos);root.rotation.set(.008,-Math.atan2(a.vel.x,-a.vel.z),.045*Math.sin(p.t*.62))
 }}
}
