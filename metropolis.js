import {waterfrontMaterial} from './portMaterials'
import {glassTowers,promenade} from './harbourfront'
import * as T from 'three'
import {batch,solid,facade,roadside,detailBatch} from './habitat'
import {shore,grade,platform,width,fade} from './estuary'
const {min,max,abs,sin,cos,floor,round,hypot,exp}=Math
const clamp=(t,a=0,b=1)=>min(b,max(a,t))
const band=(t,a,w)=>exp(-(((t-a)/w)**2))
const linear=(a,b,f)=>a+(b-a)*f
const from=-3776,to=7040,across=1940
const slate=0x68767b,white=0xeadfd0,ink=0x334651
const glazed=[0xbeb8ab,0x839598,0x7796a5,0xaaa6a0,0xaeb5ba,0x647780,0xc4b8a8]
const stucco=[0xd6c3a8,0xcac7bf,0xc0b4a9,0xa8937d,0xc9c5b5,0xcdba9e,0xa7aaa1,0xcfcabe]
const roofs=[0xad6044,0x9b503a,0xadb4b0,0x675c51,0x4c616b,0xaa5f43,0xbca58a]
function urbanTexture(side,r){
 const c=document.createElement('canvas')
 c.width=1536;c.height=6144
 const g=c.getContext('2d'),tex=new T.CanvasTexture(c)
 tex.flipY=false;tex.anisotropy=6;tex.colorSpace=T.SRGBColorSpace
 g.scale(c.width/across,c.height/(to-from));g.translate(0,-from)
 g.fillStyle='#658149';g.fillRect(-1,from,across+1,to-from)
 // Patchy cover in the gaps, including the hinterland.
 const hedge=['#436544','#35553e','#79854b','#7d8663','#586e45','#5c814f','#76844c']
 for(let j=0;j<3900;j++){
  g.fillStyle=hedge[floor(r()*hedge.length)]+'62'
  g.beginPath();g.ellipse(r()*across,from+r()*(to-from),12+145*r(),10+78*r(),r()*3.14,0,6.29);g.fill()
 }
 const line=(points,w,color,dash=[])=>{
  g.beginPath();g.lineCap='round';g.lineJoin='round'
  for(let [x,y] of points)g.lineTo(x,y)
  g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=w;g.stroke();g.setLineDash([])
 }
 // Retain the road centre lines for a separate coverage channel. This
 // keeps sidewalks, paint and baked shadow from changing the wet mask.
 const drives=[]
 const road=(points,w,major=false)=>{
   drives.push([points,w])
   line(points,w+5,'#a4a296');line(points,w+1,'#41464b');line(points,w,'#555a5d')
   line(points,w*.72,'#4b5154');line(points,w*.37,'#585b5b')
   if(w>=9)line(points,major?1.1:.58,major?'#d1ae68':'#d5cba9',major?[]:[4,6])
 }
 function quad(points,color){
   g.fillStyle=color;g.beginPath()
   for(let [x,y] of points)g.lineTo(x,y)
   g.closePath();g.fill()
 }
 function bakeRoads(){
   // One minus coverage is stored in the otherwise unused albedo alpha.
   // The shader saturates once a single road covers a texel.
   g.save()
   g.globalCompositeOperation='destination-out'
   for(const [points,w] of drives)line(points,w,'rgba(0,0,0,.43)')
   g.restore()
 }
 return {g,tex,line,road,quad,bakeRoads}
}
function ground(s,scene,uni,beach,surface){
 const v=[],uv=[],cells=[],coast=[]
 const rows=806,cols=[-9,-3,0,3,8,15,23,34,47,60,77,97,124]
 for(let i=148;i<1820;i+=34)cols.push(i)
 for(let i=1840;i<3130;i+=78)cols.push(i)
 const stride=cols.length
 for(let j=0;j<=rows;j++){
   const t=-4608+j*16,start=shore(s,t),beachWidth=width(s,t)
   for(let i=0;i<stride;i++){
     const d=cols[i],r=start+d,x=s*r,y=grade(s,t,r,start)
     v.push(x,y,-t);uv.push(r/across,(t-from)/(to-from))
     coast.push(d,beachWidth,r,t)
     if(i&&j){
       let n=v.length/3-1
       if(s>0)cells.push(n-stride-1,n-stride,n,n,n-1,n-stride-1)
       else cells.push(n-stride-1,n,n-stride,n-stride-1,n-1,n)
     }
   }
 }
 const mesh=new T.BufferGeometry()
 mesh.userData.grid={stride,rows}
 mesh.setIndex(cells);mesh.setAttribute('position',new T.Float32BufferAttribute(v,3))
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.setAttribute('coastline',new T.Float32BufferAttribute(coast,4))
 mesh.computeVertexNormals();beach.stamp(mesh.attributes.position)
 surface.bakeRoads()
 const mat=new T.MeshStandardMaterial({map:surface.tex,roughness:.86,metalness:.015})
 mat.customProgramCacheKey=()=>'coastal-ground-13'
 mat.onBeforeCompile=sh=>{
  sh.uniforms.soil=uni.seaTex
  sh.vertexShader='attribute vec4 coastline;varying vec4 region;varying vec3 here;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   region=coastline;here=position;`)
  sh.fragmentShader='uniform sampler2D soil; varying vec4 region;varying vec3 here;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 st=here.xz;
   vec4 a=texture2D(soil,st/157.);
   vec4 b=texture2D(soil,st/39.);
   vec4 c=texture2D(soil,st/627.);
   vec4 fine=texture2D(soil,st*.24);
   float city=(1.-smoothstep(1700.,1930.,region.z))*smoothstep(-3776.,-3360.,region.w)*(1.-smoothstep(6720.,7040.,region.w));
   vec3 soilColor=mix(vec3(.037,.081,.039),vec3(.223,.232,.086),smoothstep(.34,.77,a.a+.52*(c.g-.5)));
   vec3 ground=mix(soilColor,diffuseColor.rgb,city);
   float mask=smoothstep(.0,.047,ground.g-ground.r);
   ground*=.78+.29*c.a+.15*(a.a-.5)+(.21+.58*mask)*(b.a-.5)+.19*(fine.g-.5);
   float bed=region.x-.47*region.y+2.*(a.r-.5)+3.*(b.g-.5);
   float beachWidth=region.y*.54;
   vec3 sand=mix(vec3(.21,.202,.151),vec3(.642,.54,.338),smoothstep(-2.,4.2,region.x+2.*(b.g-.5)));
   sand*=.73+.45*a.a+.22*(b.a-.5)+.14*(fine.g-.5);
   ground=mix(sand,ground,smoothstep(-.63*beachWidth,beachWidth,bed));
   // The two riverbanks use the same world-space wetness field. The
   // broad depressions survive mip filtering at flight altitude while
   // aggregate and trowel marks drop out before they start to crawl.
   float inland=smoothstep(-.63*beachWidth,beachWidth,bed);
   float paving=city*inland;
   float asphalt=paving*smoothstep(.045,.41,1.-diffuseColor.a);
   vec3 pigment=diffuseColor.rgb;
   float chlorophyll=smoothstep(.038,.21,(pigment.g-pigment.b)/(.05+pigment.g))
                     *smoothstep(-.012,.034,pigment.g-pigment.r);
   float grass=inland*mix(1.,chlorophyll,city)*(1.-asphalt);
   float slab=max(0.,paving-asphalt-grass);
   float paint=asphalt*smoothstep(.15,.41,pigment.r);
   vec2 meters=max(fwidth(st),vec2(.0001));
   float span=max(meters.x,meters.y);
   mat2 turn=mat2(.6,-.8,.8,.6);
   vec4 patchy=texture2D(soil,turn*st/1183.);
   vec4 gravel=texture2D(soil,turn*st/12.6);
   float broken=.46*patchy.a+.32*a.a+.19*b.a+.03*gravel.a;
   float puddle=smoothstep(.566,.685,broken);
   float damp=smoothstep(.285,.602,broken);
   float wet=asphalt*(.14+.52*damp+.34*puddle)+slab*(.055+.29*damp+.34*puddle);
   float seal=wet*(1.-.53*paint);
   // Cast paving slabs have seams and a small variation in elevation.
   vec2 tile=st/vec2(3.8,4.9);
   vec2 distEdge=(.5-abs(fract(tile)-.5))*vec2(3.8,4.9);
   vec2 joint=1.-smoothstep(vec2(.0),.024+meters,distEdge);
   joint*=.042/(.042+meters);
   float seam=max(joint.x,joint.y)*slab;
   vec2 cell=floor(tile);
   float tint=fract(dot(fract(cell*vec2(.1031,.1343)),vec2(5.19,8.79)))-.5;
   float detail=1.-smoothstep(.34,2.2,span);
   ground*=1.+slab*tint*.19*detail-.68*seam;
   ground*=1.-.39*seal+.36*(gravel.a-.5)*detail;
   ground*=1.+grass*(.45*(patchy.a-.5)+.49*(gravel.g-.5));
   ground*=mix(vec3(1.),vec3(.78,.91,.83),grass);
   diffuseColor.rgb=ground;
   diffuseColor.a=1.;`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float glossBase=mix(.726,.595,asphalt)+.105*(gravel.a-.5);
    float dampR=mix(glossBase,.155,seal)+.066*(1.-detail)*seal;
    roughnessFactor=mix(.91,dampR,clamp(slab+asphalt,0.,1.));
    roughnessFactor=mix(roughnessFactor,.43,(1.-inland)*(1.-smoothstep(-.1,2.4,here.y)));`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 pebble=((gravel.gr-.5)*turn)*.145+.12*(fine.gr-.5);
    vec2 undulation=.084*(b.gr-.5)+.029*(a.gr-.5);
    vec2 tilt=(pebble+undulation)*(1.-.86*seal);
    tilt+=.091*slab*joint*sign(fract(tile)-.5);
    tilt+=grass*(.33*(b.gr-.5)+.15*(a.gr-.5));
    normal=normalize(normal+mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y));`)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(5.6))*(1.-.78*grass)*mix(.36,1.,inland);
    reflectedLight.indirectSpecular*=.69+.24*seal-.49*grass;`)
   .replace('#include <opaque_fragment>',`#include <opaque_fragment>
    gl_FragColor.a=1.-(.22*seal+.46*puddle*seal)*smoothstep(.945,.997,dot(normal,viewMatrix[1].xyz));`)
 }
 const land=new T.Mesh(mesh,mat)
 land.receiveShadow=true;scene.add(land)
}
// High roads touch the two ends of the bridge and descend to the shore
// highway. The piers are separated so routes below remain flyable.
function connection(s,box,map){
 const path=[]
 for(let i=0;i<=20;i++){
  const x=1244+25*i,y=linear(50.55,platform(s,4060-s*83),fade(0,1,i/20))
  const z=-4060+s*51*(1-cos(i*.113))
  path.push([x,y,z])
  if(i>0){
   const [a,b,c]=path[i-1],gradeAngle=Math.atan2(y-b,hypot(x-a,z-c))*s
   const yaw=Math.atan2(c-z,(x-a))*s,X=s*(x+a)*.5,Y=(y+b)*.5,Z=(z+c)*.5
   let L=hypot(x-a,z-c,y-b)+.08
   box(X,Y-1.51,Z,L,3,27,0x555959,yaw,gradeAngle)
   for(let k of [-13,13])box(X-k*sin(yaw),Y+.51,Z+k*cos(yaw),L,1.25,.61,0xbfc3b9,yaw,gradeAngle)
   solid(X,Y-1.26,Z,25,3.6+abs(b-y),27,'高架引桥')
   if(i%3===0&&y>13){
    box(s*x,y*.5,z,3.5,y-5,17,0x858781);solid(s*x,y*.5,z,3.5,y-5,17,'桥墩')
   }
  }
 }
 const end=-path[20][2]
 map.road([[1744,end],[1783,end],[1811,end-s*25],[1818,end-s*60],[1802,end-s*94],[1763,end-s*109],[1676,end-s*88],[1530,end-s*39],[1412,4060]],14,true)
 map.road(path.map(([x,y,z])=>[x,-z]),23,true)
}

// The low rise districts have plaster returns, small windows with deep reveals
// and occasional tiled roofs. Filter window coverage over a pixel footprint.
function dwellings(){return waterfrontMaterial('stucco')}
function reserve(s,n,r){
 if(s===-1){
  if(n<70&&r<328||n<1190&&r<262||n>=2240&&n<2870&&r<649||n>5300&&n<6050&&r<1100)return true
 }else{
  if(n>980&&n<1640&&r<288||n>4340&&n<5000&&r<758)return true
  if(n>1936&&n<2065&&r>288&&r<392)return true
  if(n>1650&&n<3510&&r>399&&r<751)return true
 }
 return abs(n-4060)<60
}
function boulevard(s,n){
 let inland=0
 for(let i=-85;i<=85;i+=17)inland=max(inland,shore(s,n+i)+width(s,n+i)+23-abs(i)*.43)
 const protect=(a,b,x)=>x*fade(a-240,a,n)*fade(b+240,b,n)
 return s===-1?max(inland,protect(-3100,0,343),protect(70,1120,260),protect(2220,2920,651),protect(5240,6110,1100)):
 max(inland,protect(980,1600,292),protect(4370,4970,764))
}
export function metropolis(scene,uni,beach,terrain,rand){
 const apts=[],towers=[],structures=[],small=[],tiles=[],trees=[],streetTrees=[],corners=[],monuments=[]
 const box=(...v)=>structures.push(v)
 const audit={buildings:0,highrise:0,rows:0,trees:0,steepest:0,minSetback:Infinity,minFoot:Infinity,maxMetres:0}
 const footprints=new Set()
 for(const s of [-1,1]){
   const infill=rand(s>0?91605:8179)
   const R=rand(s>0?31125:93317),pick=a=>a[floor(R()*a.length)]
   const surface=urbanTexture(s,R),{g,line,quad,road}=surface
   const shadows=[],avenues=[],axis=[],lowTrees=[],buildSites=[],gardens=[],plaza=[]
   const tree=(r,n,size,roadside=false)=>{
    let x=s*r,y=grade(s,n,r)
    if(y<3.3||reserve(s,n,r)||terrain(x,-n)>y+1.2)return
    const c=pick([0x3d6234,0x345438,0x698143,0x748949,0x537440,0x295234])
    const h=size*(.74+.52*R()),w=h*(.59+.37*R())
    ;(roadside?streetTrees:trees).push([x,y+h*.61,-n,w,h*.96,w,c,R()*6,.1])
    if(roadside)small.push([x,y+.23*h,-n,.29,h*.52,.3,0x564733])
    lowTrees.push([r,n,h]);audit.trees++
   }
   for(let n=-3140;n<6680;n+=22)axis.push([boulevard(s,n),n])
   // Inland collectors follow the ridge. At the old centre, align their
   // intersections with the 60 m cross streets beside the main avenue.
   const lines=[]
   const section=(n,core=false)=>{
     const start=linear(boulevard(s,n),boulevard(s,n+6),.5)
     const end=1495+104*sin(n*.0021+s)+60*cos(n*.00065)
     let row=[]
     for(let j=0;j<=10;j++){
       let f=j/10
       let r=linear(start,max(start+260,end),f)+sin(f*Math.PI)*(44*sin(.002*n+s*3+f*4)+11*sin(.005*n))
       if(core){
         if(j<2)r=linear(start,402,j/2)
         else if(j<5)r=linear(402,750,(j-2)/3)
         else r=linear(750,end,(j-5)/5)
       }
       row.push([r,n+(core?0:sin(f*Math.PI)*(50*sin(n*.00156+f*4)+25*cos(n*.0031+s)))])
     }
     lines.push(row)
   }
   for(let n=-2940;n<1485;n+=124+44*R())section(n)
   if(s===1)for(let n=1580;n<=3500;n+=120)section(n,true)
   else for(let n=1600;n<=3480;n+=135+25*R())section(n)
   for(let n=3630;n<6420;n+=126+36*R())section(n)
   // Roads, parks and courtyard blocks share a footprint. Subdivide large
   // blocks only. Roof scale, lane gauge and the flight model all use metres.
   for(let i=1;i<lines.length;i++)for(let j=0;j<10;j++){
    let A=lines[i-1][j],B=lines[i-1][j+1],C=lines[i][j+1],D=lines[i][j]
    let coord=(u,v)=>[0,1].map(k=>linear(linear(A[k],B[k],u),linear(D[k],C[k],u),v))
    const [r,n]=coord(.5,.5),slope=((D[0]-A[0])+(C[0]-B[0]))*.5
    const mid=band(n,2050,2170)
    const mass=s===1?max(band(n,2420,650)*band(r,944,360),.87*band(n,814,504)*band(r,634,338),.84*band(n,3460,550)*band(r,780,329),.65*band(n,5120,470)*band(r,732,240)):
    max(.84*band(n,1630,551)*band(r,675,292),.71*band(n,3380,492)*band(r,685,257),.61*band(n,-242,573)*band(r,543,221))
    let density=clamp((.56+mid*.43+.33*mass)*fade(-3240,-1410,n)*fade(6600,4940,n)*fade(1610,1190,r))
    const park=R()>density+.06||abs(n-4060)<58||i%12===3&&j%5===1
    const w=min(B[0]-A[0],C[0]-D[0]),d=min(C[1]-B[1],D[1]-A[1])
    if(w<26||d<44)continue
    if(park){
     gardens.push([r,n,w*.48,d*.48])
     if(density>.57)line([coord(.12,.15),coord(.51,.62),coord(.88,.84)],2.9,'#aa9c78')
     for(let k=0;k<18;k++)tree(...coord(.13+R()*.73,.1+R()*.77),6+10*R())
     continue
    }
    quad([A,B,C,D],pick(['#988f7d','#9b998d','#848680','#9c9b8e','#879179','#9d9b88']))
    quad([coord(.13,.11),coord(.86,.11),coord(.86,.9),coord(.13,.9)],R()>.55?'#74845d':'#acaa99')
    const office=R()<mass*.94,wide=office?62:42
    const count=clamp(floor(w/wide+.4),1,4),num=clamp(floor(d/wide+.3),1,4)
    if(count>1)line([coord(1/count,0),coord(1/count,1)],4.8,'#696e66')
    if(num>1)line([coord(0,1/num),coord(1,1/num)],5,'#72736b')
    for(let u=0;u<count;u++)for(let v=0;v<num;v++){
      let [r,n]=coord((u+.5+R()*.11-.055)/count,(v+.5+R()*.13-.065)/num)
      if(R()>density+.12||reserve(s,n,r)){
        for(let k=0;k<4;k++)tree(r+R()*19-9,n+R()*23-11,8+R()*7)
        continue
      }
      let W=min(office?44:34,w/count-(count===1?26:17))*(.68+.31*R())
      let D=min(office?48:35,d/num-(num===1?28:18))*(.66+.32*R())
      const a=clamp(-s*Math.atan2(slope,d),-.38,.38)
      const h=office?round(6+(10+38*mass**2)*(.12+.88*R())):round(2+(4+12*mass)*(.13+R()*.87))
      buildSites.push([r,n,W,D,a,h,office])
    }
   }
   for(let [i,row] of lines.entries())avenues.push([row,i%4===0?14:8,i%4===0])
   for(let j=1;j<=10;j++){
     const pts=lines.map(row=>row[j])
     avenues.push([pts,j===5||j===8?15:8,j===5||j===8])
   }
   avenues.push([axis,16,true])
   for(const args of avenues)road(...args)
   connection(s,box,surface)
   promenade(s,surface,box,solid)
   // Service links across the apron behind each gangway. These pass
   // under the existing wharf deck and reach the nearest collector.
   const docks=s>0?[[1300,260,530],[4660,720,488]]:[[640,229,807],[2561,607,480],[5680,1060,480]]
   for(let [n,edge,length] of docks){
     quad([[edge-17,n-length/2],[edge+23,n-length/2],[edge+23,n+length/2],[edge-17,n+length/2]],'#757670')
     for(let i of [-.34,0,.34]){
       const j=n+length*i
       road([[edge-15,j],[boulevard(s,j),j]],9)
     }
   }
   if(s<0){
     const roadPoints=[]
     for(let n=-2800;n< -500;n+=50)roadPoints.push([285,n])
     road(roadPoints,11)
     for(let n of [-2550,-2190,-1560,-980,-560])road([[254,n],[boulevard(s,n),n]],10)
   }
   // Embankment walks, alleys of trees and cars between the waterfront
   // and the first line of buildings.
   const walk=[]
   for(let [i,[r,n]] of axis.entries()){
     if(r>1330)continue
     walk.push([r-15,n])
     if(n> -2190&&n<5890){
      tree(r-12,n,7.6,true)
      if(i%2===0)tree(r-12,n+10,7,true)
      if(i%4===0){
       const x=s*(r-16),h=grade(s,n,r-16)
       if(h>3.33){
         small.push([x,h+3.5,-n,.19,7.2,.19,ink],[x+1*s,h+7.1,-n,2.4,.29,.4,slate])
       }
      }
      if(R()<.63){
       let a=Math.atan2(axis[i+1][0]-r,22)*s,X=s*(r+(R()>.5?4:-4)),y=grade(s,n,s*X)
       small.push([X,y+.54,-n,1.89,1.02,4.52,pick([0x232731,0xaca6a1,0xb25234,0xe5e0cc,0x415976]),-a],[X,y+1.21,-n,1.74,.49,2.58,0x344651,-a])
      }
     }
   }
   line(walk,4.5,'#c4b493')


   // Reject footprints touching the shoreline, buried in the surrounding
   // mountain mesh, traversing roads or encroaching on an earlier lot.
   const streets=new Set()
   const key=(a,b)=>floor(a/4)*10000+floor(b/4)
   for(let [route,w] of avenues){
    for(let i=1;i<route.length;i++){
      const [x,y]=route[i-1],[a,b]=route[i],l=hypot(a-x,b-y),step=2.7/l
      for(let u=0;u<1;u+=step)
       for(let k=-w*.5;k<=w*.5+.1;k+=3)
        streets.add(key(linear(x,a,u)+k*(b-y)/l,linear(y,b,u)-k*(a-x)/l))
    }
   }
   // Irregular courtyard infill next to backstreets.
   for(let i=0;i<21000;i++){
     const n=-1990+infill()*7790,r=173+infill()*1230
     if(r<boulevard(s,n)+22||reserve(s,n,r)||gardens.some(([x,y,u,v])=>abs(x-r)<u&&abs(y-n)<v))continue
     if(i%3===1)plaza.push([r,n])
     else buildSites.push([r,n,10+infill()*10,10+infill()*14,(infill()-.5)*.6,2+floor(infill()*4),false])
   }
   sites:for(let [r,n,W,D,yaw,floors,office] of buildSites){
     if(W<10||D<10)continue
     const X=s*r,Z=-n,base=grade(s,n,r),c=cos(yaw),q=sin(yaw)
     let w=W*c+abs(D*q),d=D*c+abs(W*q)
     let top=base,groundY=base,edge=r-shore(s,n)
     for(let u of [-1,1])for(let v of [-1,1]){
      let a=r+u*w*.5,b=n+v*d*.5,foot=grade(s,b,a)
      edge=min(edge,a-shore(s,b))
      if(reserve(s,b,a)||edge<13||foot<3.3||terrain(a*s,-b)>foot+.53)continue sites
      top=max(top,foot);groundY=min(groundY,foot)
     }
     if(top-groundY>3.8||terrain(X,Z)>base+.5)continue
     const cells=[]
     for(let x=floor((r-w*.5-1)/4);x<=floor((r+w*.5+1)/4);x++)
      for(let z=floor((n-d*.5-1)/4);z<=floor((n+d*.5+1)/4);z++){
        let k=x*10000+z
        if(streets.has(k)||footprints.has(k))continue sites
        cells.push(k)
      }
     for(let k of cells)footprints.add(k)
     if(r<415||r>1320||min(W,D)<15)floors=min(floors,10)
     if(n<0&&s<0&&r<600)floors=min(floors,6)
     const tall=floors>16,skyscraper=floors>26
     let height=office?floors*3.48+1.1:floors*3.16+.32
     height=min(194,height,min(W,D)*6.2)
     audit.steepest=max(audit.steepest,top-groundY);audit.minFoot=min(audit.minFoot,groundY)
     audit.maxMetres=max(audit.maxMetres,height);audit.minSetback=min(audit.minSetback,edge)
     audit.buildings++;if(tall)audit.highrise++
     const color=pick(office?glazed:stucco),kind=floor(R()*4)
     const body=office?towers:apts,L=groundY-.48,Y=top+height
     const tier=skyscraper?.66+.18*R():1
     const H=(Y-L)*tier
     let lip=1
     const roundTower=tall&&(kind===0||kind===2&&height>109)
     if(roundTower){
       monuments.push([X,(L+Y)*.5,Z,W,Y-L,D,color])
       const crown=kind===0?6:12
       monuments.push([X,Y+crown*.5,Z,W*.62,crown,D*.62,white])
       if(kind===2)box(X,Y+10,Z,.9,19,.9,slate)
       solid(X,Y+crown*.5,Z,W*.62,crown,D*.62,'塔冠')
       for(let j=1;j<=4;j++){
        let t=.2*j
        monuments.push([X,L+t*(Y-L),Z,W*(1.08-.15*t),1.38,D*(1.08-.15*t),white])
       }
     }else body.push([X,L+H*.5,Z,W,H,D,color,yaw])
     if(skyscraper&&!roundTower){
       lip=.79+R()*.14
       body.push([X,L+H+(Y-L-H)*.5,Z,W*lip,Y-L-H,D*lip,color,yaw])
       box(X,L+H-.3,Z,W+.18,1.2,D+.18,slate,yaw)
       if(kind===1||kind===2){
        const f=kind===1?.29:.54
        box(X,Y+3.1,Z,W*f,6.2,D*.61,white,yaw)
        box(X,Y+9,Z,.86,11,.86,slate)
       }
       // The pier wraps just the corner. A depth-wide slab here used
       // to conceal a whole elevation on the inland high-rises.
       for(let u of [-1,1])for(let v of [-1,1]){
        const dx=u*(W*.5-.14),dz=v*(D*.5-.14)
        box(X+dx*c+dz*q,L+H*.5,Z-dx*q+dz*c,.68,H+.45,.68,kind===1?white:slate,yaw)
       }
     }
     if(!office&&floors<=6&&R()<.6){
       tiles.push([X,Y+1.36,Z,W+.78,2.83,D+.8,pick(roofs),yaw])
     }else if(!roundTower){
       const unit=tall?4:1.64
       small.push([X+W*.13*c,Y+.5*unit,Z-W*.13*q,W*lip*.33,unit,D*lip*.34,pick([slate,0xbdbaae,0x888882]),yaw])
       if(tall||R()<.24)small.push([X-W*.26*c,Y+.72,Z+W*.26*q,3.54,1.44,6.44,0xc4bdaa,yaw])
     }
     if(!office&&height>17&&W>16&&D>15){
       small.push([X+s*(W*.5-.52)*c,top+height*.51,Z-s*(W*.5-.52)*q,2.44,height*1.02,D*.26,0x9a9484,yaw])
       // Recessed slab with a dark drip lip and steel stays. Align to the
       // same integer storeys as the plaster/brick window grid.
       const level=H/Math.max(1,round(H/3.16)),half=.405*D
       for(let j=2;j*level<H-.4;j+=2){
         const band=L+level*(j-.122)
         const part=(a,b,along,w,h,d,color)=>small.push([X-s*(W*.5+a)*c+along*q,band+b,Z+s*(W*.5+a)*q+along*c,w,h,d,color,yaw])
         part(.369,0,0,.922,.139,2*half,kind>1?0x98958b:0xc4bba8)
         part(.838,-.029,0,.056,.102,2*half+.04,0x484d4e)
         const spans=max(2,round((2*half-.56)/4.5))
         for(let i=0;i<=spans;i++)part(.374,-.127,(half-.28)*(2*i/spans-1),.796,.116,.094,0x4a545d)
       }
     }
     if(office&&height>38){
       const rise=4.9+R()*3
       box(X,top+rise*.5-.36,Z,W+1,rise+.72,D+1,pick([0x516775,0x927e65,0x485259]),yaw)
       box(X,top+rise,Z,W+1.41,.51,D+1.41,white,yaw)
     }
     solid(X,(Y+L)*.5,Z,w,Y-L,d,office?'商务楼':'公寓')
     if(tall)corners.push([X,Y,Z])
     shadows.push([r,n,w*.5,d*.5,height])
     g.fillStyle='#333d4559';g.fillRect(r-w*.55-1,n-d*.55-1,w*1.1+2,d*1.1+2)
   }
   for(let [r,n] of plaza){
    if(streets.has(key(r,n))||footprints.has(key(r,n)))continue
    line([[r-5,n-3],[r+7,n+4]],12,infill()<.5?'#646d529c':'#464f467c')
    tree(r,n,6+infill()*9)
   }
   footprints.clear()
   for(let [r,n,h] of lowTrees){
     g.fillStyle='#14232850';g.beginPath();g.ellipse(r+.62*h*s,n-.51*h,.84*h,.34*h,-s*.61,0,6.29);g.fill()
   }
   g.beginPath()
   for(let [r,n,u,v,h] of shadows){
    const a=1.84*h,b=-3.416*h
    g.moveTo(r-s*u,n+v);g.lineTo(r-s*u,n-v);g.lineTo(r+s*(a-u),n+b-v)
    g.lineTo(r+s*(a+u),n+b-v);g.lineTo(r+s*(a+u),n+b+v);g.lineTo(r+s*u,n+v);g.closePath()
   }
   g.fillStyle='rgba(17,34,56,.26)';g.fill()
   ground(s,scene,uni,beach,surface)
   audit.rows+=lines.length
 }
 beach.stamp({count:corners.length,getX:i=>corners[i][0],getY:i=>corners[i][1],getZ:i=>corners[i][2]})
 glassTowers(scene,monuments)
 const cube=new T.BoxGeometry()
 batch(scene,cube,towers,facade()).userData.cityBlock=true
 batch(scene,cube,apts,dwellings()).userData.cityBlock=true
 batch(scene,cube,structures)
 const hips=new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4).toNonIndexed()
 hips.computeVertexNormals()
 batch(scene,hips,tiles,waterfrontMaterial('tiles'))
 const micro=detailBatch(scene,cube,small,'trim')
 const crowns=roadside(scene,[...trees,...streetTrees],true)
 scene.userData.coastAudit=audit
 return camera=>{
  micro(camera);crowns(camera)
 }
}
