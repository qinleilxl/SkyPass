import * as T from 'three'

// The display pass writes to the canvas itself, with renderer tone mapping off.
// Use the Three.js film operators at a fixed exposure after our local adaptation.
export const filmCurve=T.ShaderChunk.tonemapping_pars_fragment
 .replace('uniform float toneMappingExposure;', 'const float toneMappingExposure = 1.0;')+`
vec3 slAgx(vec3 c){return AgXToneMapping(max(vec3(0.),c));}
vec3 slAces(vec3 c){return ACESFilmicToneMapping(c*.78);}
vec3 toSRGB(vec3 c){return sRGBTransferOETF(vec4(c,1.)).rgb;}
`

// Render once into the same cube used for airframe and water reflections.
// The dynamic, fly-through clouds live in clouds12.js.
const highDeck=`
varying vec3 vDir;
uniform sampler2D tNoise;
uniform vec3 uSunDir, uHor, uHorAway, uZen, uSunCol;

float cirrus(vec2 uv){
 vec2 bend=texture2D(tNoise,(uv*.54+19.0)/256.).gb-.5;
 uv+=bend*.72;
 float field=0.;
 float gain=.49;
 for(int i=0;i<6;++i){
   field+=gain*texture2D(tNoise,uv/256.).r;
   uv=mat2(1.77,-.97,.97,1.77)*uv+vec2(3.,31.);
   gain*=.52;
 }
 return field;
}

void main(){
 vec3 ray=normalize(vDir);
 float up=max(0.,ray.y);
 float alignment=clamp(dot(ray,normalize(uSunDir)),0.,1.);
 float glow=exp(5.*(alignment-1.));
 float horizon=exp(-10.*up);
 float dust=exp(-4.4*up);
 vec3 blue=mix(uZen,vec3(.16,.25,.39),dust);
 vec3 haze=mix(uHorAway*1.25,uHor*1.58,glow);
 vec3 light=mix(blue,haze,horizon)+glow*dust*uSunCol*.47;
 vec2 st=vec2(1.5,2.6)*ray.xz/(up+.14)+vec2(54.,16.);
 float cloud=cirrus(st);
 float mask=smoothstep(.416,.685,cloud)*smoothstep(.04,.23,up);
 float rim=clamp(.52+4.*(cloud-cirrus(st+.17*uSunDir.xz)),0.,1.);
 vec3 cloudShade=mix(vec3(.14,.195,.275),vec3(.38,.42,.49),rim);
 cloudShade+=uSunCol*(.22+1.18*rim)*glow;
 light=mix(light,cloudShade,mask*(1.-.8*pow(alignment,72.)));
 float sun=pow(alignment,42.)*.52+pow(alignment,510.)*2.5+pow(alignment,7400.)*14.;
 light+=uSunCol*sun*(1.-.46*mask);
 vec3 reflected=vec3(.053,.073,.096)+.23*glow*uHor;
 light=mix(light,reflected,smoothstep(0.,.22,-ray.y));
 gl_FragColor=vec4(clamp(light,0.,6.),1.);
}`

export const sunColor=new T.Color(1,.72,.42)
export function captureSky(renderer,scene,sun){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const map=new T.WebGLCubeRenderTarget(512,{type:hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false})
 const eye=new T.CubeCamera(.5,50,map),world=new T.Scene()
 let seed=2654435769
 const noise=new T.DataTexture(Uint8Array.from({length:256*256*4},(_,i)=>i%4===3?255:((seed^=seed<<13,seed^=seed>>>17,seed^=seed<<5,seed>>>0)>>>24)),256,256)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const sky=new T.Mesh(new T.BoxGeometry(20,20,20),new T.ShaderMaterial({
  vertexShader:`varying vec3 vDir;
   void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:highDeck,side:T.BackSide,depthTest:false,depthWrite:false,
  uniforms:{tNoise:{value:noise},uSunDir:{value:sun},uSunCol:{value:sunColor},
    uHor:{value:new T.Vector3(.95,.55,.28)},uHorAway:{value:new T.Vector3(.16,.22,.3)},uZen:{value:new T.Vector3(.055,.085,.13)}}}))
 world.add(sky)
 eye.update(renderer,world)
 sky.geometry.dispose();sky.material.dispose();noise.dispose()
 if(hdr){
   const pm=new T.PMREMGenerator(renderer)
   const filtered=pm.fromCubemap(map.texture)
   scene.environment=filtered.texture;scene.environmentIntensity=.94
   pm.dispose()
 }
 return map.texture
}

// Static harbour shadow atlas. Its texels stay locked to the quay when the
// camera rolls. The original smaller moving shadow map still covers the jets.
export function cityShadow(renderer,scene,sun){
 const w=Math.min(renderer.capabilities.maxTextureSize,4096),h=w/2
 const depth=new T.DepthTexture(w,h,T.UnsignedIntType)
 const atlas=new T.WebGLRenderTarget(w,h,{depthTexture:depth,depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const ortho=new T.OrthographicCamera(-3950,3950,1950,-1950,5,17120)
 const aim=new T.Vector3(0,195,-1970)
 ortho.position.copy(aim).addScaledVector(sun,8490)
 ortho.lookAt(aim);ortho.updateMatrixWorld()
 const matrix=new T.Matrix4().multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse)
 const muted=[]
 const depthMat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const destinations=new Set(scene.children)
 function bake(){
   const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
   scene.traverse(m=>{
    if(m.visible&&((m.parent===scene&&!destinations.has(m))||m.isPoints||m.isSprite||m.isLine||m.isMesh&&
       (m.material.transparent||m.material.alphaTest>0||m.material.isShaderMaterial||m.geometry.attributes.coastline))){
      muted.push(m);m.visible=false
    }
   })
   scene.overrideMaterial=depthMat;renderer.shadowMap.enabled=false
   renderer.setRenderTarget(atlas);renderer.clear();renderer.render(scene,ortho)
   renderer.setRenderTarget(target);scene.overrideMaterial=null;renderer.shadowMap.enabled=shadows
   for(let m of muted)m.visible=true
   muted.length=0
 }
 bake()
 return {bake,uniforms:{cityDepth:{value:depth},cityProjection:{value:matrix}}}
}
export const occluders=`
 uniform sampler2D cityDepth;
 uniform mat4 cityProjection;
 vec3 lightSpace(vec3 p){return (cityProjection*vec4(p,1.)).xyz*.5+.5;}
 float regionMask(vec2 uv){
  vec2 p=abs(uv*2.-1.);
  return 1.-smoothstep(.91,.994,max(p.x,p.y));
 }
 float inShadow(vec3 p){
    vec3 t=lightSpace(p);
    float w=regionMask(t.xy);
    if(w<=.001)return 0.;
    vec2 pix=vec2(textureSize(cityDepth,0));
    vec2 cell=t.xy*pix-.5,uv=(floor(cell)+.5)/pix;
    vec4 block=vec4(texture(cityDepth,uv).r,textureOffset(cityDepth,uv,ivec2(1,0)).r,
     textureOffset(cityDepth,uv,ivec2(0,1)).r,textureOffset(cityDepth,uv,ivec2(1,1)).r);
    // At this light elevation a ground texel spans ~8 m. Bias to the
    // local receiver plane and soften the penumbra behind high occluders.
    vec4 d=(t.z-block)*17115.;
    vec4 mask=smoothstep(vec4(1.9),vec4(6.7),d);
    vec2 f=fract(cell);
    return w*mix(mix(mask.x,mask.y,f.x),mix(mask.z,mask.w,f.x),f.y);
 }
`
