import {glazing,reflectGlass} from './glazing'
import * as T from 'three'
import {mineral} from './mineral'
import {details,cladding,pitched,pitchedProject} from './facade'

// A single repeatable data map, shared by walls, roofs and the cargo stacks.
// R: patchy deposits. G: long run-off. B: grit. A: clustered paint damage.
// Generate once with periodic lattices; hardware mips integrate all four.
let patina
function coastMap(){
 if(patina)return patina
 const size=256,n=size*size,rgba=new Uint8Array(4*n)
 let state=1933
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const ease=x=>x*x*(3-2*x)
 const pack=x=>Math.max(0,Math.min(255,Math.round(x*255)))
 function octave(w,h){
   const a=Float32Array.from({length:w*h},random)
   const v=new Float32Array(n)
   for(let y=0;y<size;y++){
     const b=y*h/size,j=b|0,t=ease(b-j),p=j*w,q=((j+1)%h)*w
     for(let x=0;x<size;x++){
       const u=x*w/size,i=u|0,k=(i+1)%w,r=ease(u-i)
       v[y*size+x]=(1-t)*((1-r)*a[p+i]+r*a[p+k])+t*((1-r)*a[q+i]+r*a[q+k])
     }
   }
   return v
 }
 const large=octave(5,5),flake=octave(47,39),iron=octave(97,105)
 const wash=octave(45,5),stain=octave(146,9)
 for(let i=0;i<n;i++){
   const grit=random()
   const dirt=.59*large[i]+.29*flake[i]+.12*iron[i]
   const scar=.5*iron[i]+.25*flake[i]+.13*large[i]+.12*grit
   rgba.set([pack(dirt),pack(.64*wash[i]+.36*stain[i]),pack(grit),pack(6*(scar-.658))],i*4)
 }
 // Local bare-metal scuffs and drips are sparse, with irregular endings.
 for(let j=0;j<180;j++){
   const x=random()*size,y=random()*size,len=3+random()*19
   const angle=(j%3?Math.PI/2:0)+random()*.31-.155
   for(let t=0;t<len;t++){
     const u=(x+Math.cos(angle)*t)&255,v=(y+Math.sin(angle)*t)&255
     const k=(u+v*size)*4+3
     rgba[k]=Math.max(rgba[k],pack((1-t/len)*(.39+.58*random())))
   }
 }
 patina=new T.DataTexture(rgba,size,size,T.RGBAFormat)
 Object.assign(patina,{name:'Coastal finishes',wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
  minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,anisotropy:2,generateMipmaps:true,needsUpdate:true})
 return patina
}

// Each instance carries dimensions in metres. Tangents are in view space like
// Three's normal, including the yaw of parcels along a curved street.
const vary=`
varying vec4 portUV,portFace;
varying vec3 portU,portV;
`
const project=`
 mat3 portBasis=mat3(instanceMatrix);
 vec3 portSize=max(vec3(length(portBasis[0]),length(portBasis[1]),length(portBasis[2])),vec3(.001));
 vec3 portLoc=(position+.5)*portSize;
 vec3 portAxis=abs(normal.x)>.5?portBasis[2]:portBasis[0];
 vec3 portUp=portBasis[1];
 portUV=abs(normal.x)>.5?vec4(portLoc.zy,portSize.zy):vec4(portLoc.xy,portSize.xy);
 #ifdef ROUND_TOWER
  float portLength=1.45*(portSize.x+portSize.z);
  portUV=vec4(uv.x*portLength,portLoc.y,portLength,portSize.y);
  portAxis=portBasis*vec3(normal.z,0.,-normal.x);
 #endif
 if(abs(normal.y)>.5){
   portUV=vec4(portLoc.xz,portSize.xz);
   portAxis=portBasis[0];portUp=portBasis[2];
 }
 portU=normalize(mat3(modelViewMatrix)*portAxis);
 portV=normalize(mat3(modelViewMatrix)*portUp);
 portFace=vec4(normal.y,normal.z,fract(dot(instanceMatrix[3].xyz,vec3(.07795,.1907,.08313))),(instanceMatrix*vec4(position,1.)).y);
`
const common=`
uniform sampler2D portMap;
float portHash(vec2 cell,float id){
 return fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))+id));
}
float portInset(float d,float width,float px){
 return smoothstep(width-.5*px,width+.5*px,d);
}
`

const layers=`
 vec2 mPos=portUV.xy,mSize=portUV.zw;
 vec2 px=max(fwidth(mPos),vec2(.0003));
 vec2 nearEdge=min(mPos,mSize-mPos);
 float phaseID=portFace.z;
 bool lid=abs(portFace.x)>.5;
 vec2 drift=vec2(phaseID,fract(phaseID*8.3));
 vec4 wash=texture2D(portMap,mPos/vec2(19.,25.)+drift);
 vec4 grain=texture2D(portMap,mPos/vec2(4.5,5.7)-drift);
 float grime=smoothstep(.48,.83,.67*wash.r+.33*grain.r);
 float runoff=smoothstep(.51,.86,.55*wash.g+.45*grain.g);
 float wetFace=lid?smoothstep(.35,.73,wash.r+.16*grain.r):runoff;
 float coatWet=wetFace*smoothstep(-.4,.1,portFace.x);
 float fineWeight=1.-smoothstep(.055,.41,max(px.x,px.y));
 vec3 portTint=diffuseColor.rgb;
 float portAO=1.,portR=.69,portM=.03,portPane=0.,roofFilm=0.;
 vec2 portRelief=(grain.bg-.5)*.085*fineWeight;
`

const cargo=`
 // The ISO frame is painted over cold-formed steel, interrupted by corner
 // castings and ribs. Corrugations follow the short direction on the roof.
 bool doors=!lid&&abs(portFace.y)>.5;
 float rimX=1.-portInset(nearEdge.x,.095,px.x);
 float rimY=1.-portInset(nearEdge.y,.115,px.y);
 float rail=max(rimX,rimY);
 float corner=rimX*rimY;
 float across=lid?mPos.y:mPos.x;
 float widthPx=lid?px.y:px.x;
 float ridges=across/(doors?.36:.278);
 float falloff=1.-smoothstep(.052,.222,widthPx);
 float wave=sin(6.283185*ridges);
 float edgeWear=rail*.78+corner*.18+smoothstep(.55,.98,wave)*.23*falloff;
 float fade=.28+.72*phaseID;
 float bare=smoothstep(.25,.85,grain.a+.31*edgeWear+.13*grime)*fineWeight*fade;
 float oxide=smoothstep(.52,.85,grain.r+.25*runoff+.24*edgeWear)*fade;
 float soil=grime*.14+runoff*.13+.17*(1.-smoothstep(.0,.45,mPos.y));
 float crest=falloff*(1.-rail);
 float bars=0.,seal=0.;
 if(doors){
    float rodDistance=abs(fract(mPos.x*4./mSize.x)-.5)*(mSize.x*.25);
    bars=(1.-portInset(rodDistance,.025,px.x))*fineWeight*(1.-rail);
    seal=(1.-portInset(abs(mPos.x-.5*mSize.x),.026,px.x))*fineWeight;
    crest*=.28;
 }
 portTint*=1.-soil-.16*coatWet+.084*crest*wave;
 portTint=mix(portTint,vec3(.118,.046,.019),.68*oxide);
 portTint=mix(portTint,vec3(.27,.249,.214),bare);
 portTint=mix(portTint,vec3(.22,.235,.245),bars);
 portTint*=1.-.44*seal-.28*corner;
 portRelief.x+=lid?0.:crest*.39*cos(6.283185*ridges);
 portRelief.y+=lid?crest*.33*cos(6.283185*ridges):0.;
 portM=mix(.065,.71,max(bare,bars));
 portR=.49+.16*grime+.18*oxide-.22*coatWet-.19*bare;
 portAO=(.905+crest*.092*wave)*(lid?1.:.69+.31*smoothstep(0.,.47,mPos.y));
`

// PMREM and the directional light use the same view-space normal. Changing
// either automatically updates the coated panes as well as the cargo ribs.
export function waterfrontMaterial(kind){
 const material=new T.MeshStandardMaterial({roughness:.65,metalness:.04})
 const curved=kind==='round',cargoBox=kind==='freight',roof=kind==='tiles'
 if(curved)material.defines.ROUND_TOWER=1
 if(kind==='stucco')material.defines.DWELLING=1
 if(!cargoBox)material.userData.coating=kind
 material.customProgramCacheKey=()=>('port-v13-'+kind)
 material.onBeforeCompile=shader=>{
   shader.uniforms.portMap={value:coastMap()}
   if(!cargoBox)shader.uniforms.renderMap={value:mineral()}
   if(kind==='stucco')shader.uniforms.firedMap={value:mineral(true)}
   shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+project+(roof?pitchedProject:''))
   shader.fragmentShader=vary+common+(cargoBox?'':details+glazing)+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+layers+(cargoBox?cargo:roof?pitched:cladding)+'\ndiffuseColor.rgb=portTint;')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(portR,.11,.97);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=portM;')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 portN=portRelief.x*portU+portRelief.y*portV;
      normal=normalize(normal+portN-dot(normal,portN)*normal);`)
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
      material.specularColor=mix(material.specularColor,vec3(.049,.066,.076),portPane);
      material.diffuseColor*=1.-.12*portPane;`)
    .replace('#include <opaque_fragment>',(cargoBox?'':reflectGlass)+'\n#include <opaque_fragment>')
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      reflectedLight.indirectDiffuse*=portAO;
      reflectedLight.indirectSpecular*=mix(.43,1.,portAO);`)
 }
 return material
}
