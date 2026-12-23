import * as T from 'three'
const V=(...v)=>new T.Vector3(...v),pi=Math.PI

// All dimensions are in the interior rig's local coordinates. Key caps,
// switch legends and lamp windows share a static atlas per multifunction unit.
export function hardware({id,brow,bow,rig,part,box,group,fasten,disk,cable,panel,pane,grey,graphite,steel,black,trim}){
 const pearl=0xabb2b2,lead=0x414949,oxide=0x292e31,coal=0x12161a
 const pale='#d3d9cb',shadow=0x090c0e
 const colors=[id?0x31414a:0x393c3c,0x191f23,0x5d6667]
 function screw(x,y,z,r,parent){
   disk(x,y,z,r*1.26,.003,shadow,parent)
   disk(x,y,z+.002,r,.004,steel,parent,12)
   disk(x,y,z+.004,r*.42,.002,black,parent,6)
 }
 function knob(x,y,z,r,p,mark=0){
   disk(x,y,z,r*1.28,.017,black,p,24)
   disk(x,y,z+.011,r*1.09,.012,steel,p,24)
   disk(x,y,z+.029,r,.037,oxide,p,28)
   for(let i=0;i<16;i++){
     const a=i*pi/8
     box(x+r*Math.cos(a),y+r*Math.sin(a),z+.029,.004,.004,.031,grey,p,0,0,0,a)
   }
   disk(x,y,z+.048,r*.79,.004,coal,p,24)
   box(x+Math.sin(mark)*r*.53,y+Math.cos(mark)*r*.53,z+.051,.003,.82*r,.003,pearl,p,0,0,0,-mark)
 }
 function decal(w,h,x,y,z,m,p){
   m.anisotropy=4
   const mat=new T.MeshStandardMaterial({map:m,roughness:.65,metalness:.19,transparent:true,depthWrite:false,alphaTest:.13,emissive:0x101616,emissiveMap:m})
   const f=pane(w,h,x,y,z,mat,p);f.receiveShadow=true
   return f
 }
 function shell(coords,z,depth,c,p,b=.004){
   const path=new T.Shape(coords.map(a=>new T.Vector2(...a)))
   part(new T.ExtrudeGeometry(path,{depth,bevelThickness:b,bevelSize:b,bevelSegments:2}),0,0,z,c,p)
 }
 function displayCase(p,j){
   const u=id?.226:.211,v=id?.191:.188
   // Captive glass seats behind the interior step of the frame.
   box(0,0,-.026,.534,.504,.134,graphite,p,.019)
   box(0,0,.027,.529,.491,.047,shadow,p,.016)
   box(0,0,.049,.519,.481,.026,colors[0],p,.012)
   box(0,0,.061,u*2+.024,v*2+.029,.016,black,p,.008)
   box(0,0,.069,u*2+.008,v*2+.008,.006,0x090e11,p,.003)
   for(const d of [-1,1]){
     box(0,d*(v+.008),.076,u*2+.02,.014,.018,oxide,p,.003)
     box(d*(u+.007),0,.076,.011,v*2+.013,.016,oxide,p,.003)
     box(0,d*(v+.003),.08,u*2-.008,.002,.007,0x586264,p,0)
     box(d*(u+.003),0,.077,.002,v*2,.005,lead,p,0)
   }
   const label=panel(1040,960)
   const names=[['MAP','TAC','WPT','INS','RNG','RTE'],['ADI','VEL','ALT','V/S','ATT','SYS'],['ENG','FCS','WPN','BIT','ECS','PWR']][j+1]
   const low=['MENU','SEL','ENT','CLR','RTN','BRT']
   for(const d of [-1,1]){
     const x=d*(u+.025)
     for(const h of [-1,1])screw(d*.243,h*.224,.067,.009,p)
     box(0,d*.221,.065,.42,.033,.013,black,p,.006)
     for(let i=0;i<6;i++){
       const bx=(i-2.5)*.066,by=.222*d
       box(bx,by,.077,.056,.028,.019,colors[0],p,.004)
       box(bx,by,.086,.05,.022,.002,oxide,p,.001)
       label.text(520+bx*2000,480-by*2000,d===1?names[i]:low[i],23,pale)
     }
     box(x,0,.064,id?.027:.044,.378,.007,black,p,.003)
     for(let i=-3;i<=3;i++){
       const y=i*.051
       box(x,y,.077,id?.022:.034,.038,.021,colors[0],p,.004)
       box(x,y,.088,.012,.0025,.001,i===0?trim:pearl,p,0)
     }
   }
   decal(.52,.48,0,0,.0886,label.m,p)
   return [2*u,2*v]
 }
 // A curved sill member and detachable rail clips under the canopy arch.
 for(const s of [-1,1]){
   function onArc(a,scale,z){
     return V(s*Math.cos(a)*(id?.907:.963)*scale,-.15+Math.sin(a)*(id?.923:.866)*scale,z+.08*Math.cos(a)**2)
   }
   const pts=Array.from({length:43},(_,k)=>onArc(-.178+k*.04,1.04,-.894))
   cable(pts,.006,0x8c8070,bow)
   for(const a of [.012,.334,.666,.998,1.33]){
     const v=onArc(a,.998,-.881)
     box(v.x,v.y,v.z,.086,.051,.029,grey,bow,.006,0,0,s*a)
     box(v.x,v.y,v.z+.015,.073,.031,.004,graphite,bow,.002,0,0,s*a)
     for(const d of [-1,1]){
       const f=onArc(a,.998+d*.026,-.862)
       screw(f.x,f.y,f.z,.006,bow)
     }
   }
   // Compression strut between the canopy pivot and the side sill.
   // Place the end bearings on flats rather than floating on the bow.
   const latch=group(.86*s,-.238,-.797)
   latch.rotation.y=-s*.865
   box(0,0,0,.135,.157,.127,graphite,latch,.013)
   box(0,.017,.065,.11,.103,.022,black,latch,.008)
   for(const edge of [-1,1]){
     box(.048*edge,.006,.065,.009,.138,.039,steel,latch,.004)
     screw(.047*edge,.052,.085,.006,latch)
     screw(.047*edge,-.052,.085,.006,latch)
   }
   box(0,.008,.075,.07,.081,.022,0x912e18,latch,.006)
   box(0,.021,.089,.044,.006,.006,pearl,latch,0)
   box(0,.045,.085,.081,.015,.015,0xb56c20,latch,.003)
   const warning=panel(512,128)
   warning.fill(0,0,512,128,'#151a1c')
   for(let i=-1;i<16;i++){
     warning.path([[i*36-4,24],[i*36+12,1]],'#ebb957',14)
     warning.path([[i*36-4,126],[i*36+12,102]],'#ebb957',14)
   }
   warning.text(256,63,s<0?'JETT':'OXY',52,pale)
   box(0,-.092,.036,.159,.048,.057,black,latch,.004)
   decal(.11,.033,0,-.092,.066,warning.m,latch)
   // Landing-gear and exterior-light panels set into the sloping shoulders.
   // A chamfered outer face carries selector legends, rails and fasteners.
   const panelRoot=group(.69*s,-.412,.02,brow)
   panelRoot.rotation.x=-.153
   panelRoot.rotation.y=-s*.126
   box(0,0,0,.167,.232,.122,graphite,panelRoot,.015)
   box(0,0,.06,.152,.215,.017,oxide,panelRoot,.008)
   for(const d of [-1,1])for(const row of [-1,1])screw(.062*d,.093*row,.069,.006,panelRoot)
   const placard=panel(320,448)
   placard.text(160,40,s<0?'GEAR':'EXT LT',36,pale)
   placard.text(160,247,s<0?'DUMP':'ANTI-COLL',30,pale)
   placard.fill(21,216,278,2,'#8e9894')
   for(let i=0;i<2;i++){
     const y=.035-i*.095
     box(0,y,.069,.118,.055,.011,black,panelRoot,.004)
     for(let k=-1;k<=1;k++){
       box(k*.035,y,.077,.03,.04,.012,i?0x303c46:s<0?0x5d3220:0x1a3440,panelRoot,.005)
       box(k*.035,y+.005,.084,.016,.004,.003,i?pearl:0xac7347,panelRoot,.001)
     }
   }
   decal(.152,.212,0,0,.071,placard.m,panelRoot)
   // Reinforced fairlead and a captive retaining pin at the end of the grab rail.
   for(let j of [-1,1]){
     const pivot=group(s*.783,-.39,.058+j*.135)
     pivot.rotation.y=-s*pi*.5
     disk(0,0,0,.038,.027,black,pivot)
     disk(0,0,.017,.027,.015,steel,pivot,20)
     screw(0,0,.027,.013,pivot)
   }
   // Socket inboard of each sill with the conduit emerging from a gland.
   for(let i=0;i<2;i++){
     const y=-.258+i*.037
     cable([V(s*.878,y,-.928),V(s*.9,y,-.718),V(s*.902,y-.016,-.417),V(s*.924,y-.03,.124),V(s*.91,y-.043,.724)],.012,i?oxide:black,rig)
     for(let j=0;j<6;j++)box(s*.904,y-.009*j,-.739+j*.24,.054,.043,.029,j%2?lead:graphite,rig,.005)
   }
   const hinge=group((id?.903:.948)*s,-.158,-.823,bow)
   box(0,-.012,0,.117,.158,.106,graphite,hinge,.022)
   box(0,-.011,.052,.098,.126,.012,oxide,hinge,.006)
   for(let a of [-1,1])screw(a*.031,-.057,.059,.007,hinge)
   disk(0,.005,.055,.044,.013,lead,hinge,24)
   disk(0,.005,.064,.032,.012,black,hinge,24)
   screw(0,.005,.073,.019,hinge)
   const bay=group(.905*s,-.552,-.955)
   bay.rotation.y=-.36*s;bay.rotation.x=-.14
   box(0,0,0,.156,.52,.154,black,bay,.019)
   box(0,0,.081,.146,.48,.021,graphite,bay,.014)
   for(let k=0;k<3;k++){
     const y=.139-k*.143
     knob(0,y,.096,.039,bay,.7*k-.6)
     for(let n=-4;n<=4;n++){
       const a=n*.526
       box(.058*Math.sin(a),y+.058*Math.cos(a),.095,.003,n%2?.007:.012,.003,pearl,bay,0,0,0,-a)
     }
   }
   for(const k of [-1,1])for(const j of [-1,1])screw(k*.056,j*.215,.093,.007,bay)
 }
 // Three-step leather glare shield. The hard carrier rolls down over
 // the two outer boxes, leaving the projector well between its shoulders.
 const outline=[[-.935,.17],[-.934,.237],[-.811,.324],[-.414,.351],[-.306,.303],[.306,.303],[.414,.351],[.811,.324],[.934,.237],[.935,.17],[.803,.256],[-.803,.256]]
 shell(outline,-.335,.398,graphite,brow,.007)
 shell(outline,.061,.023,black,brow,.005)
 const crest=outline.slice(1,9)
 for(let j=0;j<3;j++){
   const nodes=[]
   for(let k=1;k<crest.length;k++){
     const [x,y]=crest[k-1],[u,v]=crest[k],n=1+Math.floor(Math.hypot(u-x,v-y)*26)
     for(let i=0;i<n;i++)nodes.push(V(x+(u-x)*i/n,y+(v-y)*i/n-.009*j,.088+j*.002))
   }
   nodes.push(V(.934,.237-.009*j,.088+j*.002))
   cable(nodes,j===0?.008:.003,j===0?oxide:j===1?black:grey,brow)
 }
 // Projector hood and aperture in the combiner well.
 box(0,.309,-.079,.532,.033,.194,black,brow,.012)
 box(0,.33,-.074,.446,.014,.136,lead,brow,.007)
 box(0,.338,-.074,.419,.008,.108,0x14262b,brow,.004)
 const deckLabel=panel(2048,132)
 for(let s of [-1,1]){
   box(.586*s,.295,.089,.402,.056,.021,oxide,brow,.009)
   box(.586*s,.299,.101,.286,.04,.011,black,brow,.004)
   for(let j=-9;j<=9;j++){
     box(.586*s+j*.014,.299,.109,.005,.033,.013,lead,brow,.0015,.08,0,-.18*s)
   }
   for(let x of [.409,.76])screw(s*x,.293,.101,.008,brow)
   knob(s*.323,.28,.091,.022,brow,-s*.36)
   const lug=group(.842*s,.265,.052,brow)
   lug.rotation.z=-s*.579
   box(0,0,0,.124,.038,.075,black,lug,.008)
   box(0,0,.038,.11,.026,.007,grey,lug,.003)
   for(let j=-2;j<3;j++)box(j*.021,0,.043,.009,.024,.004,0xde9f43,lug,0,0,0,-.42)

   // Cast clamps with machined flats, bronze pivots and a rubber pad.
   const mount=group(s*(id?.322:.34),-.193,-1.236)
   shell([[-.052,-.043],[.052,-.043],[.046,.009],[.018,.077],[-.017,.077],[-.04,.018]],-.031,.065,graphite,mount)
   box(0,.026,.039,.051,.089,.014,lead,mount,.006)
   disk(0,.034,.048,.022,.009,black,mount,24)
   disk(0,.034,.054,.017,.007,0xa99b7f,mount,16)
   screw(0,.034,.057,.009,mount)
   box(0,-.025,.046,.078,.02,.01,black,mount,.003)
   for(let d of [-1,1])screw(d*.026,-.025,.054,.006,mount)
   // Flexible optic lead with strain relief.
   cable([V(.033*s,.009,-.002),V(.069*s,.008,.017),V(.083*s,-.023,.048),V(.103*s,-.055,.088)],.009,black,mount)
 }
 box(0,.272,.094,.553,.052,.018,black,brow,.006)
 for(const [n,t] of ['INS',id?'FIELD':'ENG','ARM','FCS','OXY'].entries()){
   const x=(n-2)*.105
   box(x,.271,.106,.098,.036,.011,colors[0],brow,.003)
   box(x,.271,.113,.093,.032,.004,coal,brow,.002)
   deckLabel.text(1024+x*2048/.627,66,t,57,n===2?'#eca968':pale)
 }
 decal(.627,.0404,0,.271,.116,deckLabel.m,brow)
 return displayCase
}
