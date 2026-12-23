import * as T from 'three'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const s=.032
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
export function interceptor(scene,bands,atlas,flex){
 const charge={value:1},tick={value:0},rush={value:0}
 const sides=[],gates=new Set()
 const sheet=new T.ShaderMaterial({
   transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,
   uniforms:{charge,tick,rush,flex},
   vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   attribute vec3 lift;
   uniform float charge,flex;
   varying vec2 coords;
   varying float lit;
   void main(){
     coords=uv;
     lit=smoothstep(uv.x*.49,uv.x*.49+.51,charge);
     vec3 p=position+lift*lit;
     float arm=max(0.,abs(position.x)-2.5);p.y+=arm*arm*flex;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     #include <logdepthbuf_vertex>
   }`,
   fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   uniform float tick,rush;
   varying vec2 coords;
   varying float lit;
   void main(){
     #include <logdepthbuf_fragment>
     float x=coords.x,y=coords.y;
     float aa=min(.11,fwidth(y)*.68);
     float core=smoothstep(.893-aa,.971+aa,y);
     float glow=exp(-5.2*abs(y-.974));
     float rim=exp(-abs(y-.158)*85.)*.62+exp(-abs(y-.058)*67.)*.65;
     float ripple=.5+.5*sin(84.*x+2.5*sin(21.*x-3.*tick)-11.*tick-8.*y);
     float lane=fract(x*.917-tick*.372+.043*y);
     float sweep=exp(-abs(lane-.48)*17.);
     float threads=.0;
     for(int j=0;j<4;j++){
       float z=float(j)/4.;
       float track=.232+.576*z+.038*sin(14.*x+11.*z-4.*tick);
       threads+=exp(-abs(y-track)*112.)*(.1+.38*ripple)*(.45+sweep);
     }
     float heat=clamp(.11+.49*glow+.21*sweep+.074*ripple+.084*rush,0.,1.);
     vec3 c=mix(vec3(.99,.018,.001),vec3(1.,.45,.009),heat);
     c+=vec3(.48,.391,.067)*(rim+threads)+vec3(.215,.108,.009)*sweep;
     c=mix(c,vec3(1.,.979,.713),core);
     float alpha=.31+.7*glow+.42*core+.18*ripple+.52*rim+.35*sweep+.15*rush+threads;
     gl_FragColor=vec4(c,clamp(alpha,0.,1.)*smoothstep(.065,.31,lit));
     #include <colorspace_fragment>
   }`
 })
 sheet.forceSinglePass=true
 // Same GLB delta vectors and UV chart, batched to one draw.
 const geo=new T.BufferGeometry(),p1=[],a1=[],uv1=[],i1=[]
 for(const b of bands){
   const n=p1.length/3
   for(let k of b.ix)i1.push(k+n)
   p1.push(...b.p);a1.push(...b.lift);uv1.push(...b.uv)
 }
 for(const [k,d,n] of [['position',p1,3],['lift',a1,3],['uv',uv1,2]])geo.setAttribute(k,new T.Float32BufferAttribute(d,n))
 geo.setIndex(i1)
 const surface=new T.Mesh(geo,sheet)
 surface.frustumCulled=false;surface.renderOrder=8;sides.push(surface);scene.add(surface)
 // View-aligned, depth-tested bloom follows the cutting edge, even seen edge-on.
 const halo=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,
   blending:T.AdditiveBlending,uniforms:{charge,tick,rush,flex},
   vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   attribute float lengthF;
   attribute vec3 tangent;
   uniform float charge,flex;
   varying vec3 c;
   void main(){
     float f=smoothstep(.49*uv.x,.49*uv.x+.51,charge);
     vec3 p=position+vec3(0.,0.,lengthF*f);
     float arm=max(0.,abs(position.x)-2.5);p.y+=arm*arm*flex;
     vec4 pt=modelViewMatrix*vec4(p,1.);
     vec3 t=mat3(modelViewMatrix)*tangent;
     vec3 n=normalize(cross(t,normalize(-pt.xyz)));
     float size=.16+.77*smoothstep(.0,.69,lengthF);
     pt.xyz+=n*uv.y*size;
     c=vec3(uv.x,uv.y,f);
     gl_Position=projectionMatrix*pt;
     #include <logdepthbuf_vertex>
   }`,
   fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   varying vec3 c;
   uniform float tick,rush;
   void main(){
     #include <logdepthbuf_fragment>
     float a=abs(c.y),dx=min(.064,fwidth(c.y)*.51);
     float core=exp(-a/(.04+dx)),beam=exp(-a*5.4);
     float pulse=.55+.45*cos(11.*c.x-3.8*tick);
     float ridge=c.x-(1.52*fract(tick*1.73)-.26);
     float sweep=rush*exp(-ridge*ridge*68.);
     float amp=smoothstep(.15,.45,c.z)*smoothstep(.0,.075,c.x)*smoothstep(0.,.031,1.-c.x);
     vec3 t=vec3(.61,.042,.0006)*beam+vec3(1.,.52,.061)*core;
     t*=amp*(.85+.42*pulse+.79*rush)*(1.-a*a);
     t+=amp*sweep*(vec3(.79,.24,.014)*beam+vec3(1.,.92,.6)*core);
     gl_FragColor=vec4(t,1.);
     #include <colorspace_fragment>
   }`
 })
 halo.forceSinglePass=true
 const glows=[]
 for(const d of [1,-1]){
   const p=[],uv=[],w=[],ix=[],tan=[]
   const center=i=>{let [x,y,z,k,b]=atlas[i];return v(d*x,z,345-y+.82*k).multiplyScalar(s)}
   for(let i=0;i<atlas.length;i++){
     const a=atlas[i],t=center(Math.min(atlas.length-1,i+1)).sub(center(Math.max(0,i-1)))
     for(let j of [-1,1]){p.push(...center(i).toArray());uv.push((a[0]-81.6)/308.67,j);w.push(s*a[4]);tan.push(...t.toArray())}
     let b=2*i;if(i)ix.push(b-2,b,b+1,b+1,b-1,b-2)
   }
   const g=new T.BufferGeometry()
   for(let [n,a,k] of [['position',p,3],['tangent',tan,3],['uv',uv,2],['lengthF',w,1]])g.setAttribute(n,new T.Float32BufferAttribute(a,k))
   g.setIndex(ix)
   const o=new T.Mesh(g,halo)
   o.renderOrder=9;o.frustumCulled=false;scene.add(o);glows.push(o)
 }

 return (power,speed,clock,at)=>{
    tick.value=clock;charge.value=power;rush.value=speed
    for(let o of sides)o.visible=power>.003
    for(let o of glows)o.visible=power>.003
    for(let m of gates){m.emissive.setRGB(1.,.198,.012);m.emissiveIntensity=.01+power*2.1}

 }
}
