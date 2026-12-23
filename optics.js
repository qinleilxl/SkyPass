import {volume} from './clouds12'
import * as T from 'three'
import {filmCurve} from './dawn'
import {clamp,sun} from './world'

// The game is rendered into a linear colour + depth target. Downsampled
// lighting, adaptation, bloom and grading all run before the HUD. No GPU
// readbacks and no full screen copy from the browser backbuffer.
const vertexShader=`varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`
const common=`
 varying vec2 uv0;
 uniform vec2 texel,lens,clipRange,sourceStep,solar;
 uniform float elapsed,visibleSun,aspect,highAir;
 uniform sampler2D deckCloud;
 uniform sampler2D original,depthTex,feed,meter,glowWide,glowMid,veil;
 uniform mat3 basis;
 uniform vec3 eye,sunDir;
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float linearZ(float z){
   return clipRange.x*clipRange.y/(clipRange.y*(1.-z)+clipRange.x*z);
 }
 float distanceZ(vec2 p){return linearZ(texture2D(depthTex,p).r);}
 vec3 viewRay(vec2 p){return vec3((2.*p-1.)*lens,-1.);}
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
`
// Average the logarithm over a small fixed lattice. A separate occlusion
// measurement suppresses glare when the sun disappears behind a building.
const measure=`
 void main(){
   vec2 old=texture2D(meter,vec2(.5)).rg;
   float sum=0.,weight=0.;
   for(int y=0;y<6;y++)for(int x=0;x<9;x++){
    vec2 p=(vec2(x,y)+.5)/vec2(9.,6.);
    float w=1.-length(p-.5);
    vec3 l=texture2D(feed,p).rgb;
    if(highAir>0.&&distanceZ(p)>72.){
      vec4 c=texture2D(deckCloud,p)*highAir;
      l=l*(1.-c.a)+c.rgb;
    }
    sum+=log(clamp(lum(l),.017,2.6))*w;
    weight+=w;
   }
   float key=clamp(.24*pow(exp(sum/weight),-.82),.51,1.56);
   float visible=0.;
   if(visibleSun>.5){
     for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 p=solar+vec2(x,y)*texel*3.5;
      visible+=(highAir>0.?1.-highAir*texture2D(deckCloud,p).a:1.)*smoothstep(3.,13.,lum(texture2D(original,p).rgb))*smoothstep(3200.,10500.,distanceZ(p))/9.;
     }
   }
   vec2 response=1.-exp(-elapsed*vec2(key>old.r?.94:1.72,14.));
   gl_FragColor=vec4(mix(old,vec2(key,visible),response),0.,1.);
 }
`
const down=`
 void main(){
   vec4 accum=vec4(0.);
   for(int j=0;j<4;j++){
     vec2 p=uv0+vec2((j&1)==0?-1.:1.,j<2?-1.:1.)*sourceStep;
     vec3 c=max(vec3(0.),texture2D(feed,p).rgb);
     float w=1./(1.+.048*lum(c));
     accum+=vec4(c,1.)*w;
   }
   gl_FragColor=vec4(accum.rgb/accum.a,1.);
 }
`
// Scene alpha carries the polished/wet fraction only on opaque horizontal
// receivers. March a reflected ray in reciprocal depth, fade grazing hits and
// both screen borders, and retain the prefiltered sky for unobserved space.
const mirror=`
 uniform sampler2D waves;
 uniform float now;
 void main(){
   vec2 p=uv0;
   gl_FragColor=vec4(0.);
   float wet=1.-texture2D(original,p).a;
   if(wet<.018)return;
   float z=distanceZ(p);
   vec3 ray=viewRay(p),up=vec3(basis[0].y,basis[1].y,basis[2].y);
   vec3 point=ray*z;
   vec3 w=eye+basis*point;
   if(z>1150.||w.y>18.3||w.y<-.42||dot(ray,up)>-.024)return;
   bool ocean=w.y<1.;
   vec3 r=reflect(ray,up);
   vec2 wave=textureLod(waves,w.xz/(ocean?70.:24.)+now*(ocean?.016:.0005),clamp(log2(z*.064),.0,6.)).rg-.5;
   r.xy+=wave*(ocean?.143:.016);
   vec3 end=point+r*min(1360.,r.z>0.?z*.84/r.z:1360.);
   vec2 total=.5-.5*end.xy/(end.z*lens)-p;
   if(dot(total,total)<.000004)return;
   vec2 bound=(step(vec2(0.),total)-p)/(total+1.e-7);
   float lim=min(1.,min(bound.x,bound.y));
   float prev=0.;
   for(int j=1;j<=16;j++){
     float t=float(j)/16.;
     float u=t*(.25+.75*t)*lim;
     vec2 q=p+u*total;
     float actual=distanceZ(q);
     float expected=1./mix(1./z,-1./end.z,u);
     if(expected>actual&&actual>z*.33){
       float low=prev,high=u;
       for(int i=0;i<4;i++){
         float f=(low+high)*.5;
         if(distanceZ(p+f*total)<1./mix(1./z,-1./end.z,f))high=f;
         else low=f;
       }
       q=p+high*total;actual=distanceZ(q);
       float dy=dot(up,viewRay(q)*actual-point);
       expected=1./mix(1./z,-1./end.z,high);
       vec2 edge=abs(q-.5);
       float hit=(1.-smoothstep(.394,.497,max(edge.x,edge.y)))*(1.-smoothstep(.06,.19,(expected-actual)/expected));
       hit*=smoothstep(.06,.45,dy)*(1.-smoothstep(460.,1150.,z));
       vec3 c=texture2D(original,q).rgb;
       hit*=1.-smoothstep(.35,.84,abs(dot(normalize(ray),up)));
       gl_FragColor=vec4(clamp(c,0.,2.)*hit,hit);return;
     }
     prev=u;
   }
 }
`
const light=`
 uniform mat4 cityProjection;
 uniform sampler2D cityDepth;
 // Reconstruct each ray from the centre of exactly the texel we read.
 // At half resolution interpolated UVs can straddle full-size texel edges.
 vec3 viewSample(ivec2 pixel,ivec2 last){
   ivec2 q=clamp(pixel,ivec2(0),last);
   return viewRay((vec2(q)+.5)*texel)*linearZ(texelFetch(depthTex,q,0).r);
 }
 // One-sided derivatives avoid blending foreground and background at edges.
 vec3 tangentAt(ivec2 cell,ivec2 axis,ivec2 last,vec3 x){
   vec3 a=x-viewSample(cell-axis,last);
   vec3 b=viewSample(cell+axis,last)-x;
   if(any(lessThan(cell-axis,ivec2(0))))return b;
   if(any(greaterThan(cell+axis,last)))return a;
   return abs(a.z)<abs(b.z)?a:b;
 }
 void main(){
   ivec2 last=textureSize(depthTex,0)-1;
   ivec2 cell=min(ivec2(gl_FragCoord.xy)*2+1,last);
   vec3 x=viewSample(cell,last);
   float z=-x.z;
   float rng=length(x);
   vec3 look=basis*normalize(x);
   float ao=0.;
   if(z<810.){
    vec3 n=cross(tangentAt(cell,ivec2(1,0),last,x),tangentAt(cell,ivec2(0,1),last,x));
    n=dot(n,n)>1.e-14?normalize(n):vec3(0.,0.,1.);
    if(dot(n,x)>0.)n=-n;
    float radius=clamp(.051*z,.38,11.);
    float extent=clamp(radius/(lens.y*z*texel.y*2.),3.,21.);
    vec2 u=vec2(.98,.199);
    for(int i=0;i<8;i++){
     ivec2 q=cell+ivec2(round(u*extent*(.22+.108*float(i))));
     vec3 v=viewSample(q,last)-x;
     float l=length(v);
     ao+=max(0.,dot(n,v)/max(l,.001)-.084)*(1.-smoothstep(.16,1.22,l/radius));
     u=mat2(-.737,.676,-.676,-.737)*u;
    }
    ao=min(.59,ao*.34)*(1.-smoothstep(316.,810.,z));
   }
   // Integrate the sun path in the harbour shadow atlas. Obstructions
   // cast shafts through damp air. Much thinner than the indoor reference.
   float reach=min(rng,1350.);
   vec3 start=(cityProjection*vec4(eye,1.)).xyz*.5+.5;
   vec3 delta=(cityProjection*vec4(look*reach,0.)).xyz*.5;
   float lit=0.;
   float jitter=.24+.52*grain(floor(gl_FragCoord.xy));
   for(int j=0;j<8;j++){
    float f=(float(j)+jitter)*.125;
    vec3 t=start+delta*f*f;
    float depth=texture2D(cityDepth,t.xy).r;
    vec2 c=abs(t.xy-.5);
    float w=1.-smoothstep(.432,.49,max(c.x,c.y));
    lit+=mix(1.,1.-smoothstep(.00018,.001,t.z-depth),w)*.25*f;
   }
   float s=max(0.,dot(look,sunDir));
   float amount=(1.-exp(-reach*.00143))*(1.-.77*smoothstep(320.,1440.,eye.y));
   float scatter=lit*amount*(.026+.16*pow(s,4.)+.55*pow(s,36.));
   gl_FragColor=vec4(ao,scatter,z*.001,1.);
 }
`
const finish=filmCurve+`
 uniform vec3 motion;
 uniform float power,traceScale;uniform sampler2D mirrored;
 void main(){
   vec2 p=uv0,ndc=p*2.-1.,screen=ndc*vec2(aspect,1.);
   float z=distanceZ(p);
   vec4 initial=texture2D(original,p);
   vec3 color=initial.rgb;
   if(initial.a<.98&&traceScale>.001){
     vec4 hit=texture2D(mirrored,p)*.42;
     for(int j=0;j<4;j++){
       vec2 q=texel*vec2((j&1)==0?-1.:1.,j<2?-1.:1.);
       hit+=.145*texture2D(mirrored,p+q*vec2(1.45,2.26));
     }
     color+=(hit.rgb-hit.a*color)*(1.-initial.a)*traceScale;
   }
   vec3 ray=viewRay(p);
   // Exposure smear uses actual view-relative speed and scene depth.
   if(power>.001){
     float side=smoothstep(.48,1.12,length(ndc*vec2(.96,.86)+vec2(0.,.084)));
     float invZ=1./max(z,14.);
     vec2 d=(motion.xy+motion.z*ray.xy)/lens*invZ*.5;
     d*=min(1.,.022/max(length(d),.00001))*side*power;
     if(dot(d,d)>.00000008){
       vec3 taps=vec3(0.);
       for(int j=1;j<=4;j++){
         vec2 off=d*(float(j)*.21);
         taps+=texture2D(original,p+off).rgb+texture2D(original,p-off).rgb;
       }
       color=mix(color,taps*.125,.78);
     }
   }
   // Depth-weighted upsample keeps wing edges and skyline free of halos.
   vec2 effect=vec2(0.);float total=.0001;
   vec2 halfPixel=(gl_FragCoord.xy-1.5)*.5;
   ivec2 base=ivec2(floor(halfPixel)),edge=textureSize(veil,0)-1;
   vec2 f=fract(halfPixel);
   for(int i=0;i<4;i++){
     ivec2 corner=ivec2(i&1,i>>1);
     vec2 wxy=mix(1.-f,f,vec2(corner));
     vec3 v=texelFetch(veil,clamp(base+corner,ivec2(0),edge),0).rgb;
     float diff=(z-1000.*v.z)/(.038*z+.028);
     float w=wxy.x*wxy.y/(1.+diff*diff);
     effect+=w*v.rg;total+=w;
   }
   effect/=total;
   float ambient=1.-smoothstep(.12,1.17,lum(color));
   color*=1.-effect.x*(.3+.7*ambient);
   color+=vec3(1.,.681,.37)*effect.y;
   if(highAir>0.&&z>72.){
     vec4 cloud=texture2D(deckCloud,p)*.26;
     for(int j=0;j<4;++j){
       vec2 tap=texel*vec2(j<2?-1.:1.,(j&1)==0?-1.:1.);
       cloud+=.185*texture2D(deckCloud,p+tap*1.39);
     }
     cloud*=highAir;
     color=color*(1.-cloud.a)+cloud.rgb;
   }
   vec3 b=vec3(0.);
   for(int i=0;i<4;i++){
     vec2 q=texel*vec2((i&1)==0?-1.:1.,i<2?-1.:1.);
     b+=mix(texture2D(glowMid,p+q*3.5).rgb,texture2D(glowWide,p+q*13.).rgb,.54);
   }
   color=mix(color,.25*b,.072);
   vec2 met=texture2D(meter,vec2(.5)).rg;
   if(met.y>.001){
    vec2 toSun=(p-solar)*vec2(aspect,1.);
    float r=length(toSun);
    vec2 ghost=(p-.5+(solar-.5)*.42)*vec2(aspect,1.);
    float g=dot(ghost,ghost);
    color+=met.y*(vec3(1.,.705,.45)*(.42*exp(-r*7.)+.13*exp(-abs(toSun.y)*238.-abs(toSun.x)*3.))
       +vec3(.023,.061,.083)*exp(-g*610.));
   }
   color*=met.r;
   color=mix(slAces(color),slAgx(color),.25);
   float l=lum(color);
   color*=mix(vec3(.8,1.01,1.13),vec3(1.07,1.,.90),smoothstep(.03,.55,l));
   color=mix(color,color*color*(3.-2.*color),.22);
   color=color*.988+vec3(.006,.0085,.011);
   color=mix(vec3(lum(color)),color,1.034);
   float r2=dot(screen,screen)/(1.+aspect*aspect);
   color*=1.-.26*r2*r2;
   // A stationary subpixel dither avoids crawling during a slow turn.
   gl_FragColor=vec4(toSRGB(clamp(color,0.,1.))+(grain(gl_FragCoord.xy)-.5)*.0048,1.);
 }
`


export function optics(){
 const quadScene=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={},make=(names,f)=>{for(const n of names.split(' '))u[n]={value:f()}}
 make('texel lens clipRange sourceStep solar',()=>new T.Vector2())
 make('elapsed visibleSun aspect power traceScale now highAir',()=>0)
 make('eye sunDir motion',()=>new T.Vector3())
 make('basis',()=>new T.Matrix3())
 make('original depthTex feed meter glowWide glowMid veil waves mirrored deckCloud',()=>null)
 function program(stage){return new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:common+stage,
   depthWrite:false,depthTest:false,blending:T.NoBlending,toneMapped:false})}
 const cloudPass=program(volume),glints=program(mirror),reduce=program(down),expose=program(measure),haze=program(light),display=program(finish)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),reduce)
 quad.frustumCulled=false;quadScene.add(quad)
 let full,mips,air,cloudRT,reflections,last,next,reset=true
 const size=new T.Vector2(),localSun=new T.Vector3(),inv=new T.Quaternion()
 function allocate(renderer,w,h){
   const hdr=renderer.extensions.has('EXT_color_buffer_float')
   const makeTarget=(w,h,extra)=>new T.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,...extra})
   if(!full){
    last=makeTarget(1,1);next=makeTarget(1,1)
    renderer.info.autoReset=false
   }else for(let o of [full,...mips,air,cloudRT,reflections])o.dispose()
   const depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
   full=makeTarget(w,h,{depthBuffer:true,depthTexture,samples:hdr&&renderer.capabilities.maxSamples>=4?4:0})
   mips=[2,4,8,16].map(n=>makeTarget(w/n,h/n))
   cloudRT=makeTarget(1,1);u.deckCloud.value=cloudRT.texture
   air=makeTarget(Math.ceil(w/2),Math.ceil(h/2));reflections=makeTarget(w/2,h/2);u.mirrored.value=reflections.texture
   u.original.value=full.texture;u.depthTex.value=depthTexture
   u.glowMid.value=mips[1].texture;u.glowWide.value=mips[3].texture
   u.veil.value=air.texture;u.texel.value.set(1/w,1/h)
 }
 return function present(renderer,scene,cam,p,dir,view,quality,land,dt){
   renderer.getDrawingBufferSize(size)
   if(!full||size.x!==full.width||size.y!==full.height)allocate(renderer,size.x,size.y)
   u.cityProjection=land.u.cityProjection;u.cityDepth=land.u.cityDepth
   renderer.info.reset()
   renderer.setRenderTarget(full);renderer.clear();renderer.render(scene,cam)
   function pass(mat,target){
     quad.material=mat;renderer.setRenderTarget(target);renderer.render(quadScene,flatCam)
   }
   let prev=full
   for(const out of mips){
     u.sourceStep.value.set(.5/prev.width,.5/prev.height)
     u.feed.value=prev.texture;pass(reduce,out);prev=out
   }
   inv.copy(cam.quaternion).invert()
   const lens=u.lens.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5])
   u.clipRange.value.set(cam.near,cam.far);u.aspect.value=cam.aspect
   localSun.copy(sun).applyQuaternion(inv)
   const s=u.solar.value
   if(localSun.z<-.01)s.set(.5-.5*localSun.x/(localSun.z*lens.x),.5-.5*localSun.y/(localSun.z*lens.y))
   else s.set(-5,-5)
   u.visibleSun.value=Number(s.x>0&&s.x<1&&s.y>0&&s.y<1)
   u.elapsed.value=reset||u.eye.value.distanceTo(cam.position)>120?16:clamp(dt,.001,.12)
   reset=false
   u.sunDir.value.copy(sun);u.eye.value.copy(cam.position);u.basis.value.setFromMatrix4(cam.matrixWorld)
   u.vapor=land.u.vapor;u.clock=land.u.clock
   u.highAir.value=T.MathUtils.smoothstep(cam.position.y,1500,3300)
   if(u.highAir.value>0){
     const stride=quality>.9?2:quality>.8?2.5:3
     cloudRT.setSize(Math.ceil(size.x/stride),Math.ceil(size.y/stride))
     pass(cloudPass,cloudRT)
   }
   u.meter.value=last.texture;pass(expose,next);[last,next]=[next,last];u.meter.value=last.texture
   u.waves=land.u.seaTex;u.now.value=land.u.clock.value
   u.traceScale.value=quality<.8?0:.59*clamp((178-cam.position.y)/84)
   if(u.traceScale.value>0)pass(glints,reflections)
   pass(haze,air)
   const speed=p?.trackSpeed??p?.speed??0
   u.motion.value.copy(dir).applyQuaternion(inv).multiplyScalar(.018*speed)
   u.power.value=p?.stage==='air'&&view!==3&&quality>.75?clamp((speed-88)/193):0
   pass(display,null)
 }
}
