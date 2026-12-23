import * as T from 'three'

// A ribbon is a strip in world space. Only its thickness is camera-facing.
// Keep all the filaments and the contact streaks in one dynamic draw.
const V=()=>new T.Vector3(), sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>(x=sat(x),x*x*(3-2*x))
const count=88
const hash=i=>{let n=Math.imul(i,0x27d4eb2d);return Math.imul(n^(n>>>15),0x85ebca6b)/2147483648}
function field(s){
 const i=Math.floor(s)
 return hash(i)*(1-(s-i))+hash(i+1)*(s-i)
}
function ribbons(scene,exhibit){
 const size=2*(12*(count+1)+64*3+4*(320+6*14)+2*96),g=new T.BufferGeometry()
 const attr=(key,n)=>{
   const a=new T.BufferAttribute(new Float32Array(size*n),n).setUsage(T.DynamicDrawUsage)
   g.setAttribute(key,a);return a
 }
 const p=attr('position',3),dir=attr('slope',3),shape=attr('profile',4),info=attr('fuel',2)
 const idx=new T.BufferAttribute(new Uint16Array(size*3),1).setUsage(T.DynamicDrawUsage)
 g.setIndex(idx)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
   uniforms:{time:{value:0},gain:{value:exhibit?.72:1}},
   vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   attribute vec3 slope;
   attribute vec4 profile;
   attribute vec2 fuel;
   varying vec4 v;
   varying vec2 f;
   void main(){
     vec4 q=modelViewMatrix*vec4(position,1.);
     vec3 ray=isPerspectiveMatrix(projectionMatrix)?normalize(q.xyz):vec3(0.,0.,-1.);
     vec3 across=cross(ray,mat3(modelViewMatrix)*slope);
     float d=dot(across,across);
     across=d>1.e-10?across*inversesqrt(d):vec3(0.,1.,0.);
     q.xyz+=profile.x*across;
     v=vec4(sign(profile.x),profile.yzw);
     f=fuel;
     gl_Position=projectionMatrix*q;
     #include <logdepthbuf_vertex>
   }`,
   fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   uniform float time,gain;
   varying vec4 v;
   varying vec2 f;
   void main(){
     #include <logdepthbuf_fragment>
     float u=v.y,key=v.w,side=v.x,delta=clamp(.5*fwidth(v.x),.001,.62);
     float y=abs(side),intensity=v.z;
     float run=f.x-time;
     float flow=sin(12.*run+key*11.+sin(5.6*run+key));
     float crest=0.5+0.5*cos(24.*run+key*5.7+.76*flow);
     float flare=1.-smoothstep(.0,1.,u);
     if(key>=10.){
       intensity*=.86+.14*crest;
     }else if(key>=8.){
       flare=pow(max(0.,1.-abs(u*2.-1.)),.68);
     }else{
       intensity*=.87+.13*flow;
       // The longest, hottest filaments travel continuously. Their thinner
       // neighbours break into displaced streaks as the gas cools.
       if(key>=1.)intensity*=.23+.77*smoothstep(.03,.85,crest);
       if(key>=3.)intensity*=smoothstep(.38,.89,.5+.5*flow);
     }
     float hot=.046+f.y*.046;
     float core=hot/(hot+delta)*exp(-y*y/((hot+delta)*(hot+delta)));
     float body=exp(-6.2*y);
     float glow=max(0.,1.-y);glow*=glow;
     vec3 col=vec3(6.8,4.65,1.68)*core+vec3(3.24,.695,.038)*body+vec3(.78,.105,.003)*glow;
     if(key>=10.)col=vec3(6.7,6.8,7.3)*core+vec3(2.9,1.8,.74)*body+vec3(1.,.21,.018)*glow;
     col*=mix(vec3(1.),vec3(.84,.37,.11),smoothstep(.12,.94,u)*float(key<8.));
     gl_FragColor=vec4(col,gain*flare*intensity);
     #include <colorspace_fragment>
   }`
 })
 mat.forceSinglePass=true
 const mesh=new T.Mesh(g,mat);mesh.name='M11 / blade persistence';mesh.renderOrder=10
 mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh)
 let n=0,j=0
 const tangent=V()
 return {
   begin(){n=j=0},
   point(a,b,width,u,energy,key,drift,core,cont){
     tangent.subVectors(b,a).normalize()
     for(let l=0;l<2;l++){
       p.setXYZ(n,a.x,a.y,a.z);dir.setXYZ(n,tangent.x,tangent.y,tangent.z)
       shape.setXYZW(n,l?width:-width,u,energy,key)
       info.setXY(n++,drift,core)
     }
     if(cont){
       idx.setXYZ(j,n-4,n-3,n-2);idx.setXYZ(j+3,n-2,n-3,n-1);j+=6
     }
   },
   end(t){
     g.setDrawRange(0,j);mesh.visible=j>0
     if(!j)return
     mat.uniforms.time.value=t
     for(const a of [p,dir,shape,info,idx]){
       a.clearUpdateRanges();a.addUpdateRange(0,a===idx?j:n*a.itemSize);a.needsUpdate=true
     }
   },
   hide(){mesh.visible=false;g.setDrawRange(0,0)}
 }
}
const anchor=(a,side)=>new T.Vector3(side*a[0],a[2],345-a[1]+.82*a[3]+a[4]).multiplyScalar(.032)
// Normalized span, luminous radius, radiance, length, outward slip.
const lines=[[.992,.885,1,1,0],[.969,.343,.75,.83,.35],[.915,.264,.53,.68,-.22],
 [.876,.139,.76,.82,.15],[.775,.179,.68,.56,-.39],[.642,.136,.71,.43,.33]]
export function bladeWake(scene,atlas,exhibit=false){
 const batch=ribbons(scene,exhibit)
 const life=exhibit?.57:.395
 const paths=[]
 for(const side of [-1,1])for(let i=0;i<lines.length;i++){
   const [span,width,lit,len,slip]=lines[i]
   const a=anchor(atlas[Math.round((atlas.length-1)*span)],side)
   paths.push({side,a,width,lit,len,slip,key:i,bend:(Math.abs(a.x)-2.5)**2*.01})
 }
 const ring=Array.from({length:count},()=>({x:V(),q:new T.Quaternion()}))
 let head=0,num=0
 const sample=i=>ring[(head-i+count)%count]
 function push(t,x,q,power,bend){
   let arc=0
   if(num){
     const prev=sample(0),dt=t-prev.t
     if(dt<0||dt>.16||x.distanceToSquared(prev.x)>Math.pow(24+dt*12500,2))num=0
     else{
       arc=prev.arc+x.distanceTo(prev.x)
       if(dt<.00001)num--
       else head=(head+1)%count
     }
   }
   const s=sample(0)
   s.arc=arc
   s.t=t;s.x.copy(x);s.q.copy(q);s.power=power;s.bend=bend||0
   num=Math.min(count,num+1)
 }
 const points=Array.from({length:count},V),energy=new Float32Array(count),range=new Float32Array(count)
 const poses=new Array(count)
 const edges=[-1,1].map(side=>Array.from({length:60},(_,i)=>anchor(atlas[Math.round((atlas.length-1)*(.012+.98*i/59))],side)))
 const bolts=Array.from({length:320},V),fork=Array.from({length:14},V)
 const spark=new Float32Array(320),heat=new Float32Array(320),tmp=V(),tilt=new T.Quaternion()
 const ray=V(),a=V(),b=V(),e=V(),start=V(),end=V(),aux=V()
 const hit={t:-100,x:V(),q:new T.Quaternion(),sign:1}
 function mark(t,x,q,sign){
   hit.x.copy(x);hit.q.copy(q);hit.t=t;hit.sign=sign
 }
 function conductor(t,side){
   const s=sample(0),edge=edges[side>0?1:0]
   if(s.power<.29)return
   // Trace the leading edge from the root. The electrical streamer peels
   // into the slipstream, then touches down again on the conductive strip.
   for(let i=0;i<edge.length;i++){
     const u=i/(edge.length-1),h=Math.sin(u*Math.PI)
     const p=bolts[i].copy(edge[i]),r=i*1.73+side*172
     p.y+=(Math.abs(p.x)-2.5)**2*.01*s.bend+.05+h*(.33+.25*field(r*.23-t*8)+.15*field(r+t*12))
     p.z+=h*(.43*field(r*.18+t*5)+.19*field(r-t*7))
     p.applyQuaternion(s.q).add(s.x)
   }
   for(let i=0;i<edge.length;i++){
     const p=bolts[i],u=i/(edge.length-1)
     ray.subVectors(bolts[Math.min(i+1,edge.length-1)],bolts[Math.max(0,i-1)]).add(p)
     batch.point(p,ray,.186,.1,s.power*(.44+.49*u),11,u*2,1,i>0)
   }
 }
 function discharge(t,n,side,inner){
   // Measure the stroke along the recorded wing path, independently of
   // render FPS. Multi-scale kinks stay anchored as the fighter pulls away.
   if(n<2)return
   const scale=exhibit?.18:1,extent=(inner?88:198)*scale
   const seed=side*63+(inner?920:370),phase=t*6.3
   let length=0,m=0
   for(let i=1;i<n&&m<320&&length<extent;i++){
     const p=points[i-1],q=points[i],d=p.distanceTo(q)
     const prev=poses[i-1],curr=poses[i]
     const steps=Math.max(1,Math.ceil(d/(.94*scale)))
     for(let j=i===1?0:1;j<=steps&&m<320;j++){
       const w=j/steps,r=length+w*d,u=r/extent
       const z=(prev.arc+w*(curr.arc-prev.arc))/scale+seed
       const a=z*.136+phase,b=z*.43-phase*1.4,c=z*1.19+phase*2.44
       const f=(inner?.74:1)*scale*ease(r/(4*scale))*(.72+.62*ease(u*3))
       const dx=1.82*field(a)+.94*field(b)+.43*field(c)
       const dy=1.43*field(a+73)+.83*field(b+530)+.48*field(c+32)
       tilt.slerpQuaternions(prev.q,curr.q,w)
       bolts[m].lerpVectors(p,q,w).add(tmp.set(dx*f,dy*f,0).applyQuaternion(tilt))
       spark[m]=Math.max(u,range[i-1]+(range[i]-range[i-1])*w)
       heat[m]=ease(((1-w)*energy[i-1]+w*energy[i]-.21)*1.87)
       m++
       if(u>=1)break
     }
     length+=d
   }
   for(let i=0;i<m;i++){
     const p=bolts[i],u=spark[i]
     ray.subVectors(bolts[Math.min(m-1,i+1)],bolts[Math.max(0,i-1)]).add(p)
     batch.point(p,ray,(inner?.245:.42)*(exhibit?.55:1)*(1-.57*sat(u)),u,heat[i]*(inner?.78:1.15),10,u*4,1.1,i>0)
   }
   // Small arcing forks lose their charge faster than the main filament.
   if(inner||m<20)return
   for(let k=0;k<6;k++){
     const root=6+k*27+Math.floor(5*field(k+side*37+t*3))
     if(root+14>=m||!heat[root])break
     const drift=side*(k%2?1:-1),twist=field(15+seed+k+phase*.5)
     for(let j=0;j<14;j++){
       const u=j/13
       fork[j].copy(bolts[root]).lerp(bolts[root+13],u)
       tmp.set(drift*4.9*u+field(k*63+j+phase),twist*7*u+field(j*8.1-phase),0)
       fork[j].add(tmp.multiplyScalar(scale*ease(u*6)).applyQuaternion(poses[0].q))
     }
     for(let j=0;j<14;j++){
       const p=fork[j],u=j/13
       ray.subVectors(fork[Math.min(13,j+1)],fork[Math.max(0,j-1)]).add(p)
       batch.point(p,ray,exhibit?.076:.195,u,heat[root]*(1-sat(spark[root]))*.86,11,u,.89,j>0)
     }
   }
 }
 function draw(t){
   batch.begin()
   const age=t-hit.t
   const flare=age>=0?Math.exp(-age*(exhibit?5:9)):0
   const limit=exhibit?28:535
   if(num>1&&t-sample(0).t<life){
     conductor(t,-1);conductor(t,1)
     for(const path of paths){
       const {side,width,lit,len,slip,key,bend}=path
       let n=0,dist=0
       for(let i=0;i<num;i++){
         const s=sample(i),dt=t-s.t
         if(dt>life)break
         const p=points[n].copy(path.a)
         p.y+=bend*s.bend
         p.applyQuaternion(s.q).add(s.x)
         // A moving wing leaves the light at its previous position. Loosen
         // the outer threads progressively without moving their roots.
         if(n){
            const walk=p.distanceTo(points[n-1])
            if(walk<.0001)continue
            dist+=walk
            const curl=(exhibit?1.1:1.8)*(1.-Math.exp(-dist/(exhibit?11:33)))
            p.add(aux.set(side*slip*curl,curl*(.12*Math.sin(t*6.8-key+dist*.18)+.62*slip),0).applyQuaternion(s.q))
         }
         const u=Math.max(dt/life,dist/limit)/len
         range[n]=u
         poses[n]=s
         energy[n]=s.power*(1.+(side===hit.sign?1.65:.44)*flare)
         n++;if(u>=1)break
       }
       if(key===0||key===5)discharge(t,n,side,key===5)
       for(let i=0;i<n;i++){
         const u=sat(range[i]),p=points[i]
         ray.subVectors(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)]).add(p)
         const radius=width*(exhibit?.74:1)*(.61+.39*ease(7*u))*(1-.59*u*u)
         const along=range[i]*(exhibit?1:2.65)
         const grow=ease((p.distanceTo(points[0]))/(exhibit?1.02:1.48))
         batch.point(p,ray,radius*(.106+.894*grow),range[i],lit*energy[i],key,along,key===0?1:0,i>0)
         // The root stays needle-thin at the emitter even when a single
         // integration step moves the aircraft tens of metres.
         if(!i&&n>1&&points[1].distanceToSquared(p)>3){
           const r=1.46/points[1].distanceTo(p),u=range[1]*r
           batch.point(aux.copy(p).lerp(points[1],r),points[1],radius,u,lit*energy[i],key,u*2.65,key===0?1:0,true)
         }
       }
     }
   }
   const k=age/(exhibit?.56:.09)
   if(k>=0&&k<1){
     const size=exhibit?.235:1,dir=hit.sign,power=(1-k)**1.42
     // A shearing line follows the blade tangent at contact. Bright fragments
     // leave in its plane, plus a smaller fan perpendicular to the cut.
     for(let i=0;i<(exhibit?41:3);i++){
       const odd=i%2?1:-1,u=(i*.61803399)%1
       const spread=.48+u*.78,fan=i<3?0:Math.sin(i*87)*.74
       const length=(i===0?17:i<3?12:4+u*11)*size
       aux.set(dir*odd*(.86+.41*fan),fan,(-.97+.39*fan)*odd-.42*Math.cos(i*7)).normalize()
       const d=i===0?0:length*(i<3?.19:spread)*(.22+1.48*k)
       const half=length*(i===0?.98:i<3?.62:(.04+.19*u))*(1-.67*k)
       a.copy(aux).multiplyScalar(d).applyQuaternion(hit.q).add(hit.x)
       b.copy(aux).multiplyScalar(half).applyQuaternion(hit.q)
       start.copy(a).sub(b);end.copy(a).add(b)
       const w=size*(i===0?1.17:i<3?.36:.051+.11*u)*(1-.4*k)
       const bright=power*(i===0?2.55:i<3?1.62:.73+u*.92)
       batch.point(start,a,w*.075,.0,bright,9,0,1,false)
       batch.point(a,end,w,.5,bright,9,0,1,true)
       batch.point(end,e.copy(end).add(b),w*.075,1,bright,9,0,1,true)
     }
   }
   batch.end(t)
 }
 function reset(){head=num=0;hit.t=-100;batch.hide()}
 // Live physics and the recorder use the same blade activation thresholds.
 function flight(t,x,q,p){
   if(p.stage!=='air'||(p.blade<.01&&!num))return
   const charge=ease((p.blade-.62)/.35)
   // Stop appending samples below the visible threshold. Let the part
   // already in the air dissipate independently after the blade retracts.
   const value=charge*(p.slash>0?.27+.77*ease(p.slash/.15):.034+.24*sat(p.boost))
   const power=value<.05?0:value
   if(power===0&&num&&t-sample(0).t>life){reset();return}
   if(power>0||num&&sample(0).power>0)push(t,x,q,power,p.servoFlex)
 }
 return {push,flight,mark,draw,reset}
}
