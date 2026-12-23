import * as T from 'three'

// A single seamless linear texture. R contains aggregate height, GB hold
// central differences of that height and A keeps the sparse repair cracks.
// Sampling with independent rotations and frequencies separates the masks
// for runoff, fines, abrasion and pavement waviness.
let grain
function aggregate(){
 if(grain)return grain
 const N=256,buf=new Uint8Array(4*N*N)
 let seed=1831
 const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const addr=(x,z)=>((x&255)+((z&255)<<8))*4
 for(let i=0;i<buf.length;i+=4)buf[i]=255*r()
 for(let x=0;x<N;x++)for(let z=0;z<N;z++){
  const i=addr(x,z)
  buf[i+1]=128+.5*(buf[addr(x+1,z)]-buf[addr(x-1,z)])
  buf[i+2]=128+.5*(buf[addr(x,z+1)]-buf[addr(x,z-1)])
 }
 const fracture=(x,y,angle,n,opacity)=>{
   for(let i=0;i<n;i++){
     angle+=r()*.58-.29
     const span=2+Math.floor(6*r())
     for(let j=0;j<span;j++){
       x+=Math.cos(angle)*.6;y+=Math.sin(angle)*.6
       const k=addr(Math.floor(x),Math.floor(y))
       buf[k+3]=Math.max(buf[k+3],opacity*(.75+.25*r()))
     }
     if(opacity===255&&r()<.24)fracture(x,y,angle+(r()<.5?-.8:.8),2+r()*6,193)
   }
 }
 for(let i=0;i<12;i++)fracture(N*r(),N*r(),6.28*r(),7+r()*24,255)
 grain=new T.DataTexture(buf,N,N,T.RGBAFormat)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter
 grain.generateMipmaps=true;grain.anisotropy=4;grain.needsUpdate=true
 return grain
}
const declarations=`
uniform sampler2D paving;
varying vec3 apronP;
#ifdef SHIP_FLOOR
 varying float deckTop;
#else
 uniform sampler2D paintAtlas,fieldShade;
 uniform float apronTime;
#endif
float sealCoverage(float d,float width,float span){
  return (1.-smoothstep(max(.0,width-span),width+span,d))*min(1.,width/max(span,.0001));
}
`
// Work in world metres. Preserve a common substrate for the paint, tyre
// deposits and water, with a damp fringe that follows each depression.
const layers=`
vec2 pad=apronP.xz;
#ifdef SHIP_FLOOR
 pad.y+=12400.;
 float deckMask=deckTop;
#else
 vec2 airportUV=(pad-vec2(-265.,455.))/vec2(468.,2435.);
 vec4 inkMap=texture2D(paintAtlas,airportUV);
 diffuseColor.rgb=mix(diffuseColor.rgb,inkMap.rgb,inkMap.a);
 float deckMask=1.;
#endif
vec2 apronTilt=vec2(0.);
float glossWater=0.;
vec2 footprint=max(fwidth(pad),vec2(.0001));
float span=max(footprint.x,footprint.y);
vec2 oblique=mat2(.8,.6,-.6,.8)*pad;
vec4 large=texture2D(paving,pad/2380.);
vec4 depthField=texture2D(paving,oblique/588.);
vec4 worn=texture2D(paving,pad/64.);
vec4 pitting=texture2D(paving,oblique/9.7);
vec4 grit=texture2D(paving,pad/1.68);
vec4 scuff=texture2D(paving,pad/vec2(21.6,870.));
float freshness=.48*large.r+.29*depthField.r+.23*worn.r;
float fadeNear=1.-smoothstep(.05,.49,span);
float roadPaint=smoothstep(.265,.53,max(diffuseColor.r,diffuseColor.g));
float blacktop=1.,verge=0.;
#ifdef SHIP_FLOOR
 // Keep marks on their own narrow strips, with a little exposed non-skid.
 vec2 divs=vec2(3.4,9.6);
 vec3 bare=vec3(.071,.087,.103);
 float weld=.019;
 float landing=1.-smoothstep(80.,119.,abs(pad.y-72.));
#else
 // The apron is poured in larger bays than the adjacent asphalt.
 blacktop=inkMap.a<.5||abs(pad.x)<34.?1.:0.;
 verge=(1.-blacktop)*(1.-smoothstep(.093,.151,diffuseColor.b))*(1.-roadPaint);
 vec2 divs=mix(vec2(6.),vec2(6.2422,7.2612),blacktop);
 vec3 bare=mix(vec3(.258,.249,.226),vec3(.141,.144,.15),blacktop);
 float weld=mix(.033,.019,blacktop);
 float landing=1.-smoothstep(65.,355.,abs(abs(pad.y-1665.)-859.));
#endif
vec2 jointCell=pad/divs;
#ifndef SHIP_FLOOR
 jointCell=mix(jointCell,(pad+vec2(34.,-510.))/divs,blacktop);
#endif
vec2 edge=(.5-abs(fract(jointCell)-.5))*divs;
edge+=vec2((worn.r-.5)*.014);
float expansion=max(sealCoverage(edge.x,weld,footprint.x),sealCoverage(edge.y,weld,footprint.y));
float jointRelief=max(sealCoverage(edge.x,.011,footprint.x),sealCoverage(edge.y,.011,footprint.y));
float offset=fract(dot(fract(floor(jointCell)*vec2(.3187,.8273)),vec2(4.187,2.739)))-.5;
float flaw=smoothstep(.11,.66,pitting.a)*smoothstep(.54,.77,.57*large.r+.43*depthField.r)*fadeNear;
#ifdef SHIP_FLOOR
 flaw=0.;
#endif
float polishLane=1.-smoothstep(.51,2.46,abs(abs(pad.x)-1.98));
float wheel=max(polishLane,.28*(1.-smoothstep(.11,.7,abs(pad.x))));
float rubber=wheel*(.051+.48*landing)*smoothstep(.24,.83,scuff.r+.23*(depthField.r-.5));
float oil=(1.-blacktop)*smoothstep(.72,.87,.42*depthField.r+.58*worn.r);
float wear=.34*grit.r+.41*pitting.r+.25*worn.r;
float chip=1.-smoothstep(.15+.19*rubber,.325+.19*rubber,wear);
float reveal=roadPaint*min(.86,chip*.85+expansion*.69+flaw*.61);
float scratches=abs(scuff.r-.5)*smoothstep(.62,.81,pitting.r)*fadeNear;
vec3 bed=mix(diffuseColor.rgb,bare,reveal);
bed*=1.+(.61*grit.r+.33*worn.r+.25*pitting.r+.47*freshness-.83)+offset*.092*(1.-smoothstep(.91,3.48,span));
bed+=vec3(.074,.071,.063)*smoothstep(.66,.89,grit.r)*(1.-roadPaint);
bed=mix(bed,vec3(.021,.024,.026),min(.93,.67*expansion+.26*jointRelief+.68*flaw));
bed*=1.-.65*rubber-.56*oil-.39*scratches;
float drain=smoothstep(1.5,29.,abs(pad.x));
float depth=.48*depthField.r+.35*large.r+.125*worn.r+.045*pitting.r-.66;
depth+=.055*jointRelief+.036*flaw-.024*roadPaint;
#ifdef SHIP_FLOOR
 depth+=.018*drain-.035;
#else
 depth+=mix(-.10,.042,drain)+.039*(1.-blacktop);
#endif
float damp=smoothstep(-.41,-.052,depth);
float soaked=smoothstep(-.094,.006,depth);
float pool=smoothstep(.002,.068,depth);
float coat=soaked*(1.-.56*roadPaint);
float surface=mix(.76,.44,damp)+.15*(grit.r-.5)+.14*(worn.r-.5);
surface-=.049*roadPaint+.071*rubber+.095*oil+.09*expansion;
surface=mix(surface,.168+.086*(pitting.r-.5),coat);
surface=mix(surface,.071,pool);
surface+=.11*smoothstep(.05,1.55,span)*soaked;
bed*=1.-(.33*damp+.20*soaked+.108*pool)*(1.-.73*roadPaint);
float micro=.21*(1.-.61*coat)*(1.-.58*roadPaint);
vec2 slope=micro*(grit.gb-.5)+.064*(pitting.gb-.5)+.021*(worn.gb-.5);
slope+=sign(fract(jointCell)-.5)*.044*(expansion-jointRelief);
vec2 windSlope=.011*(depthField.gb-.5);
#ifndef SHIP_FLOOR
 windSlope+=.008*(texture2D(paving,oblique*.071+apronTime*vec2(.004,.002)).gb-.5);
#endif
apronTilt=mix(slope,windSlope,pool)*deckMask*(1.-verge);
glossWater=max(pool,coat*.48)*deckMask*(1.-verge);
vec3 turf=vec3(.109,.143,.064)*(.37+1.19*freshness+.14*(grit.r-.5));
diffuseColor.rgb=mix(diffuseColor.rgb,mix(max(bed,vec3(.002)),turf,verge),deckMask);
float runwayRough=mix(clamp(surface,.067,.96),.88,verge);
`

export function applyPaving(mat,opt){
 const ship=!opt
 mat.customProgramCacheKey=()=>ship?'arrest-deck-11':'airfield-paving-11'
 mat.onBeforeCompile=sh=>{
   sh.uniforms.paving={value:aggregate()}
   if(!ship){
     sh.uniforms.paintAtlas={value:opt.overlay}
     sh.uniforms.fieldShade={value:opt.shadow}
     sh.uniforms.apronTime=opt.clock||{value:0}
   }
   const flags=ship?'#define SHIP_FLOOR\n':''
   sh.vertexShader=flags+'varying vec3 apronP;\n'+(ship?'varying float deckTop;\n':'')+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef SHIP_FLOOR
     apronP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
     deckTop=step(.99,normal.y)*step(17.995,apronP.y)*step(apronP.y,18.21);
    #else
     apronP=(modelMatrix*vec4(position,1.)).xyz;
    #endif`)
   sh.fragmentShader=flags+declarations+sh.fragmentShader
    .replace('#include <roughnessmap_fragment>',layers+`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,runwayRough,deckMask);`)
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,.014,glossWater);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*vec3(apronTilt.x,0.,apronTilt.y));`)
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      material.specularColor=mix(material.specularColor,vec3(.062),glossWater);`)
    .replace('#include <opaque_fragment>',`#include <opaque_fragment>
      gl_FragColor.a=1.-(.74*glossWater+.22*smoothstep(.06,.77,glossWater));`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(27.));
      #ifndef SHIP_FLOOR
       float shadeMask=texture2D(fieldShade,airportUV).r;
       reflectedLight.directDiffuse*=shadeMask;
       reflectedLight.directSpecular*=shadeMask;
       reflectedLight.indirectDiffuse*=mix(.81,1.,shadeMask);
      #endif`)
 }
}

// Hangar face relief and streaks follow the building axes. Rain collects
// on a roof, while vertical cladding carries a thinner, directional film.
export function structures(mat){
 mat.customProgramCacheKey=()=>'field-buildings-11'
 mat.onBeforeCompile=sh=>{
  sh.uniforms.paving={value:aggregate()}
  sh.vertexShader='varying vec3 apronP,wallN;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   apronP=(modelMatrix*vec4(position,1.)).xyz;wallN=normal;`)
  sh.fragmentShader='varying vec3 apronP,wallN;uniform sampler2D paving;\n'+sh.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 faceCoord=abs(wallN.x)>.6?apronP.zy:apronP.xy;
    if(abs(wallN.y)>.6)faceCoord=apronP.xz;
    vec4 run=texture2D(paving,faceCoord/vec2(102.,1640.));
    vec4 grime=texture2D(paving,faceCoord/331.);
    vec4 localWear=texture2D(paving,faceCoord/12.);
    float glazing=smoothstep(.046,.104,diffuseColor.b-diffuseColor.r);
    float roof=step(.65,wallN.y);
    float corrugation=faceCoord.x*20.;
    float streak=(run.r-.5)*.19+(grime.r-.5)*.23+(localWear.r-.5)*.15;
    float panels=sin(corrugation)*(1.-smoothstep(.056,.3,fwidth(faceCoord.x)))*(1.-glazing);
    diffuseColor.rgb*=1.+streak+.084*panels;
    diffuseColor.rgb*=mix(.52,1.,smoothstep(4.,8.5,apronP.y));
    roughnessFactor=mix(.68-.22*roof+streak,.175,glazing);
    diffuseColor.rgb*=1.-.16*roof*smoothstep(.51,.85,grime.r);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 alongSide=abs(wallN.x)>.6?vec3(0.,0.,1.):vec3(1.,0.,0.);
    normal=normalize(normal+mat3(viewMatrix)*alongSide*(.126*panels+.026*(localWear.b-.5)));`)
 }
}


// Quays and the central boulevard retain all painted markings and contact
// shadows in their albedo. Runoff and pores are evaluated in world metres.
export function wetSlab(material,street=false){
 material.customProgramCacheKey=()=>street?'boulevard11':'quays11'
 material.onBeforeCompile=s=>{
  s.uniforms.fines={value:aggregate()}
  s.vertexShader='varying vec3 slab;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   slab=(modelMatrix*vec4(position,1.)).xyz;`)
  s.fragmentShader='varying vec3 slab;uniform sampler2D fines;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 st=slab.xz;
    vec4 dust=texture2D(fines,st/3.2);
    vec4 tar=texture2D(fines,st/55.);
    vec4 rut=texture2D(fines,st/vec2(143.,752.));
    vec2 across=mat2(.8,.6,-.6,.8)*st;
    float depth=texture2D(fines,across/724.).r;
    float road=${street?'1.-smoothstep(14.,16.,abs(st.x-560.))':'1.'};
    float water=smoothstep(.454,.657,.61*depth+.29*rut.r+.10*tar.r)*(.25+.75*road);
    float puddle=smoothstep(.55,.96,water);
    diffuseColor.rgb*=(1.-.38*water)*(1.+.48*(dust.r-.5)+.32*(tar.r-.5)-.56*tar.a);
    roughnessFactor=mix(.76+.12*(tar.r-.5),.129,water)+.037*(dust.r-.5);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 nSlab=(.12*(dust.gb-.5)+.032*(tar.gb-.5))*(1.-.97*puddle)+.009*(rut.gb-.5);
    normal=normalize(normal+mat3(viewMatrix)*vec3(nSlab.x,0.,nSlab.y));`)
   .replace('#include <opaque_fragment>',`#include <opaque_fragment>
    gl_FragColor.a=1.-(.31*water+.53*puddle)*step(.93,dot(normal,viewMatrix[1].xyz));`)
 }
}
