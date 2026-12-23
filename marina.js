import * as T from 'three'

// Western basin, in metres. Solid details share one vertex-coloured buffer;
// the broad, feathered shadows underneath share one transparent pass.
export function marina(scene,box,lights,solid){
 let seed=1183
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const {PI,cos,sin,hypot,abs}=Math, tau=2*PI
 const stone=0x858078,iron=0x34414b,glass=0x293f4d,cream=0xf0ede1,wood=0xb28c69,red=0xb83a29
 const v=[],c=[],s=[],a=[],color=new T.Color()
 function tri(A,B,C,paint){
   v.push(...A,...B,...C)
   color.set(paint)
   for(let i=0;i<3;i++)c.push(color.r,color.g,color.b)
 }
 function quad(A,B,C,D,paint){tri(A,B,C,paint);tri(A,C,D,paint)}
 function skin(p,q,paint){
   for(let i=0,j=p.length-1;i<p.length;j=i++)
     quad(p[j],q[j],q[i],p[i],paint)
 }
 function lid(p,paint){
   for(let i=1;i<p.length-1;i++)tri(p[0],p[i],p[i+1],paint)
 }
 function shadow(x,z,w,d,opacity=.46,az=0){
   const u=cos(az),b=sin(az)
   const pt=(i,j)=>[x+u*i+b*j,.055,z-b*i+u*j]
   const ring=(k)=>[pt(-w*k,-d*k),pt(w*k,-d*k),pt(w*k,d*k),pt(-w*k,d*k)]
   const p=ring(.31),q=ring(.57)
   s.push(...p[0],...p[1],...p[2],...p[0],...p[2],...p[3])
   for(let i=0;i<6;i++)a.push(opacity)
   for(let i=0,j=3;i<4;j=i++){
     s.push(...p[j],...q[j],...q[i],...p[j],...q[i],...p[i])
     a.push(opacity,0,0,opacity,0,opacity)
   }
 }
 function rod(p,q,r,paint,n=4){
   const origin=new T.Vector3(...p),tip=new T.Vector3(...q)
   const axis=tip.clone().sub(origin).normalize()
   const across=axis.clone().cross(abs(axis.y)>.95?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
   const up=across.clone().cross(axis)
   const ring=at=>Array.from({length:n},(_,i)=>at.clone().addScaledVector(across,r*cos(tau*i/n)).addScaledVector(up,r*sin(tau*i/n)).toArray())
   skin(ring(origin),ring(tip),paint)
 }
 const loop=(x,y,z,r,n=16)=>Array.from({length:n},(_,i)=>[x+r*cos(tau*i/n),y,z+r*sin(tau*i/n)])
 function lathe(x,z,profile,n=16){
   let prev
   for(const [y,r,paint] of profile){
     const g=loop(x,y,z,r,n)
     if(prev)skin(prev,g,paint)
     prev=g
   }
   lid(prev,profile.at(-1)[2])
 }
 function beacon(x,z){
   lathe(x,z,[[-1,8],[2,7.4,0x656562],[3,7,stone],[3.4,6.65,0xb9b5a9],[3.4,4.6,0xb9b5a9],[4.2,4.5,0x504e4b],[4.45,4.3,cream],[4.45,3.75,cream],[9.3,3.33,cream],[14.7,2.83,red],[18.7,2.48,cream],[19.35,3.27,0x9d9585],[19.7,3.27,iron],[19.85,2.15,iron],[20.5,2.08,red],[22.53,2.08,glass],[22.68,2.47,iron],[23.14,2.38,red],[24.41,.69,red],[24.59,.52,iron]],24)
   solid(x,2,z,12.4,4,12.4,'灯塔基座');solid(x,14,z,5.96,20,5.96,'海堤灯塔')
   rod([x,24.4,z],[x,26.18,z],.115,iron)
   lights.push([x,26.17,z,.34,.35,.34,0xff6631])
   shadow(x,z,25,24,.58)
   // Small recessed lantern windows and a separate gallery balustrade.
   const point=(t,h,r)=>[x+r*cos(t),h,z+r*sin(t)]
   for(let i=0;i<16;i++){
     const t=i*tau/16
     for(let y of [20.32,20.93])rod(point(t,y,3.18),point(t+tau/16,y,3.18),.058,iron)
     rod(point(t,19.69,3.18),point(t,20.98,3.18),.063,iron)
     if(!(i%2))rod(point(t,20.38,2.1),point(t,22.74,2.1),.104,iron)
     if(!(i%4)){
       for(let y of [6.8,12.1,16.5]){
         const r=3.83-(y-4.45)*.089
         quad(point(t-.119,y-.68,r+.07),point(t+.119,y-.68,r+.07),point(t+.119,y+.68,r-.05),point(t-.119,y+.68,r-.05),glass)
       }
       const [u,h,w]=point(t,21.5,2.08)
       lights.push([u,h,w,.28,.86,.89,0xffdd97,-t])
     }
   }
 }
 // Curved breakwaters. Each cross-section belongs to two adjacent spans,
 // so there are no square end-caps or gaps on the bends.
 const south=[[-310,-1321],[-267,-1324],[-222,-1348],[-208,-1406],[-202,-1520],[-202,-1592],[-206,-1642],[-216,-1682]]
 const north=[[-310,-2078],[-263,-2063],[-230,-2036],[-214,-1990],[-209,-1907],[-210,-1838],[-218,-1787]]
 for(const path of [south,north]){
   const points=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z))).getSpacedPoints(50)
   let prev
   for(let i=0;i<points.length;i++){
     const {x,z}=points[i]
     const f=points[Math.min(i+1,50)].clone().sub(points[Math.max(0,i-1)]).normalize()
     const p=(m,h)=>[x+m*f.z,h,z-m*f.x]
     const seg=[p(-6.8,-.68),p(-2.58,2.47),p(2.58,2.47),p(6.8,-.68)]
     if(prev){
       for(let j=1;j<=3;j++)quad(prev[j-1],prev[j],seg[j],seg[j-1],j===2?0xb7b19e:stone)
       const u=points[i-1]
       const w=(u.x+x)*.5,k=(u.z+z)*.5
       solid(w,1.1,k,abs(u.x-x)+6.2,2.85,abs(u.z-z)+6.2,'防波堤')
       shadow(w,k,abs(u.x-x)+15.5,abs(u.z-z)+15.5,.36)
     }
     prev=seg
     if(i%5===1){
       box(x,2.89,z,.32,.89,.32,iron)
       lights.push([x,3.4,z,.37,.31,.37,0xffdc8a])
     }
     if(i===0)continue
     for(let j=0;j<8;j++){
       const offset=3.3+rand()*3.4
       const [rx,y,rz]=p((j%2?1:-1)*offset,2.07-.57*(offset-3.24))
       const size=1+rand()*1.4,angle=rand()*tau
       const base=Array.from({length:4},(_,k)=>[rx+size*cos(angle+k*PI/2),y-1.29,rz+size*sin(angle+k*PI/2)])
       const top=[rx-.16,y+size*.53,rz+.18],tint=[0x696762,0x545754,0x928c7b,0x77746e][j>>1]
       for(let k=0;k<4;k++)tri(base[k],base[(k+1)%4],top,tint)
     }
   }
 }
 beacon(-216,-1682)
 lathe(-218,-1787,[[-1,5.7],[2.78,4.3,stone],[3.1,4.1,cream],[3.2,1.4,cream],[8,.91,0x286957],[8.4,1.38,iron],[9.4,.76,0x3e9075]],12)
 solid(-218,4.5,-1787,3,9,3,'入港航标')
 lights.push([-218,9.5,-1787,.71,.72,.71,0x2effad])

 // Bow points out into the fairway; the boarding platform sits at the pier.
 // The beam, freeboard and rise of the bow scale independently with length.
 function yacht(x,z,heading,length,style){
   const sail=style===0,large=style===2
   const w=length*(sail?.148:large?.113:.155)
   const h=length*(sail?.079:large?.084:.096)
   const ca=cos(heading),sa=sin(heading)
   const pt=(u,y,k)=>[x+ca*u*w+sa*k*length,y*h,z-sa*u*w+ca*k*length]
   const white=[0xebede6,0xf1eee8,0xd8d4c7,0xb3c2c7][Math.floor(rand()*4)]
   const trim=rand()<.24?0x23475c:white
   const hull=[[-.75,-.49],[-.98,-.21],[-1,.098],[-.79,.298],[-.42,.431],[0,.519],[.42,.431],[.79,.298],[1,.098],[.98,-.21],[.75,-.49]]
   const section=(width,y,depth,rake)=>hull.map(([u,k])=>pt(u*width,y+Math.max(0,k-.14)*rake,k*depth))
   const r0=section(.57,-.29,.8,.01),r1=section(.86,.21,.88,.11)
   const r2=section(.9,.38,.91,.23),r3=section(1,1,1,.65)
   skin(r0,r1,iron);skin(r1,r2,0x3a525d);skin(r2,r3,trim);lid(r3,white)
   const glasshouse=(offset,y,width,depth)=>{
     const line=(u,k)=>pt(u*width,y,offset+k*depth)
     return [line(-.92,-1),line(-1,.42),line(-.64,1),line(.64,1),line(1,.42),line(.92,-1)]
   }
   const table=glasshouse(-.333,1.022,.68,.13)
   lid(table,wood)
   skin(glasshouse(-.028,1,.76,.244),glasshouse(-.017,1.27,.72,.225),white)
   skin(glasshouse(-.017,1.27,.72,.225),glasshouse(-.035,1.61,.56,.15),glass)
   const roof=glasshouse(-.035,1.61,.59,.156)
   lid(roof,white)
   const upper=large?2.33:1.61
   if(large){
     skin(roof,glasshouse(-.035,1.75,.61,.156),cream)
     const top=glasshouse(-.05,upper,.47,.113)
     skin(glasshouse(-.035,1.75,.61,.156),top,glass)
     lid(top,white)
     for(const sign of [-1,1]){
       rod(pt(sign*.88,1,.18),pt(sign*.74,1,.31),.055,iron)
       for(let j=0;j<4;j++){
         const k=j*.07-.22
         const q=pt(sign*.98,.75,k)
         box(...q,.07,.26,1.09,glass,heading)
       }
     }
   }
   shadow(x,z,w*3.26,length*1.34,.72,heading)
   solid(x,h*upper*.5,z,2*w*abs(ca)+length*abs(sa)*.86,h*upper,length*abs(ca)*.86+2*w*abs(sa),'游艇')
   if(sail){
     const height=10.6+rand()*8.5
     const mast=pt(0,1.62,.063),top=[mast[0],height,mast[2]]
     rod(mast,top,.101,0xbcc2c3,5)
     const y=height*.61/h
     rod(pt(-.52,y,.063),pt(.52,y,.063),.071,iron)
     const sailcloth=[0x314759,0xac5c3d,0x546875,0xe6dfd1][Math.floor(rand()*4)]
     rod(pt(0,2.3,.063),pt(0,2.3,-.35),.18,sailcloth)
     rod(top,pt(0,1.26,.48),.026,0x75818b,3)
     rod(top,pt(0,1.18,-.45),.025,0x818888,3)
     if(rand()>.52)tri(top,[top[0],height-.48,top[2]],[top[0]+1.43,height-.17,top[2]+.56],red)
     solid(mast[0],height*.5,mast[2],.24,height,.24,'桅杆')
   }else{
     const rack=pt(0,upper+.07,-.053),post=pt(0,upper+.62,-.12)
     rod(rack,post,h*.12,iron)
     box(...post,1.12*h,.15*h,.28*h,white,heading)
     const bimini=glasshouse(-.288,upper-.05,.59,.104)
     if(!large)lid(bimini,0x405365)
   }
 }
 for(const [i,z] of [-1433,-1512,-1596,-1665,-1826,-1900,-1983].entries()){
   const n=[4,5,4,4,3,5,4][i]
   const width=13*n+6
   box(-303,2.5,z,14.57,.29,2.22,0xb5a997,0,-.229)
   for(const d of [-1,1])rod([-310,5.09,z+d],[-296,1.9,z+d],.074,cream)
   box(-296+width*.5,.27,z,width,.93,2.68,iron)
   box(-296+width*.5,.816,z,width+.07,.22,2.78,wood)
   shadow(-296+width*.5,z,width*1.19,6.87,.56)
   solid(-296+width*.5,.44,z,width,.92,2.7,'浮桥')
   for(let j=0;j<n;j++){
     const x=-289+j*13
     box(x,.79,z,.52,1.58,.52,iron)
     box(x,1.61,z,.53,.18,.53,cream)
     for(let d of [-1,1]){
       let length=9.5+rand()*3.5
       box(x,.39,z+d*(1.36+length*.5),.87,.79,length,0xa58566)
       box(x,.58,z+d*(1.36+length),.49,1.72,.49,iron)
       shadow(x,z+d*(1.36+length*.5),2.74,length*1.43,.33)
       for(let k of [-1,1]){
         // Leave genuine vacant berths, particularly near each pier end.
         if(rand()<(j===n-1?.57:.3))continue
         const l=10.42+4.53*rand()
         yacht(x+k*3.22,z+d*(2.26+l*.5),(d<0?PI:0)+(.5-rand())*.04,l,rand()>.41?0:1)
       }
     }
   }
   box(-296+width,1.28,z,.48,2.55,.48,iron)
   lights.push([-296+width,2.7,z,.42,.27,.42,0xffcf8a])
 }
 for(const z of [-1387,-1471,-1554,-1630,-1862,-1940,-2025]){
   box(-306.8,.52,z,2.16,1.25,27.4,wood)
   yacht(-300.94,z,PI,20+rand()*6,2)
   shadow(-306.8,z,5.2,34,.3)
 }
 // Guard rail, capstones and street lighting on the 4.1 m quay.
 for(let j=0;j<19;j++){
   const z=-1341-j*40.4
   box(-310.63,4.19,z,1.13,.21,40.26,0xbbb6a9)
   box(-312.55,6.98,z,.192,5.74,.192,iron)
   box(-312.02,9.84,z,1.24,.22,.46,iron)
   lights.push([-311.62,9.7,z,.58,.14,.32,0xffdda8])
   for(let j=0;j<6;j++){
     const base=z-20+j*6.72
     if([-1433,-1512,-1596,-1665,-1826,-1900,-1983].some(k=>abs(base+3.37-k)<4.6))continue
     box(-310.63,4.76,base,.114,1.22,.114,iron)
     box(-310.63,5.33,base+3.36,.124,.112,6.72,iron)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
 geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.13,side:T.DoubleSide}))
 mesh.name='West marina and harbour lights';scene.add(mesh)
 const water=new T.BufferGeometry()
 water.setAttribute('position',new T.Float32BufferAttribute(s,3))
 water.setAttribute('shade',new T.Float32BufferAttribute(a,1))
 const occlusion=new T.Mesh(water,new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:`attribute float shade;varying float dim;
     void main(){dim=shade*(1.-smoothstep(750.,2200.,length(position-cameraPosition)));
     gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying float dim;
     void main(){gl_FragColor=vec4(.021,.097,.132,dim);}`
 }))
 occlusion.name='Marina water contact';scene.add(occlusion)
}
