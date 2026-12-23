import * as T from 'three'

// Only the element arrays change with LOD. Keep the original vertex attributes,
// pivots, skin seams and morphs shared so a switch never reuploads the model.
export function bindDetail(data, offline, bytes) {
 const pool=new Map(), levels=[], bays={gear:[],survey:[]}
 for(let pos=0;pos<bytes.length;){
   const [mesh,prim,len,size]=new Uint32Array(bytes.buffer,pos,4)
   const Index=size===2?Uint16Array:Uint32Array
   const ids=new Index(bytes.buffer,pos+16,len)
   pool.set(mesh+':'+prim,new T.BufferAttribute(ids,1))
   pos+=16+Math.ceil(len*size/4)*4
 }
 data.scene.traverse(o=>{
    if(!o.isMesh)return
    const {meshes:id,primitives:k}=data.parser.associations.get(o)
    const name=data.parser.json.meshes[id].name

    const lite=pool.get(id+':'+k)
    if(lite)levels.push([o.geometry,o.geometry.index,lite])
    // Doors (G01, including the emitter hatch) always form part of the hull.
    if(/^G(?!01)/.test(name))bays.gear.push(o)
    if(/^R\d/.test(name))bays.survey.push(o)
 })
 if(levels.length!==pool.size)throw Error('LOD mesh binding '+levels.length+'/'+pool.size)
 let reduced=false
 const current={}
 return (motion,state)=>{
   let changed=motion!==reduced
   if(changed){
     reduced=motion
     for(const [geo,full,lite] of levels)geo.setIndex(reduced?lite:full)
   }
   for(const key in bays){
     const show=state[key]>0||offline
     if(current[key]===show)continue
     current[key]=show;changed=true
     for(const o of bays[key])o.visible=show
   }
   return changed
 }
}

// The camera and mechanism pose are fixed while the field is running.
// Save both colour and depth, so the wing and nacelle still occult the effect.
export function fieldCache(renderer,scene,model) {
 const size=new T.Vector2()
 const copyScene=new T.Scene()
 const map={value:null}, depth={value:null}
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{image:map,z:depth},depthFunc:T.AlwaysDepth,blending:T.NoBlending,toneMapped:false,
   vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`uniform sampler2D image,z;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      gl_FragColor=texelFetch(image,p,0);
      gl_FragDepth=texelFetch(z,p,0).x;
    }`
 }))
 quad.frustumCulled=false;copyScene.add(quad)
 const planeCam=new T.Camera()
 // Slots 0/1 carry the steady airframe and time-dependent meshes respectively.
 scene.traverse(o=>{
   if(o.isLight)o.layers.enable(1)
   if(o.isMesh||o.isSprite)o.layers.set(1)
 })
 const bladeBoxes=[]
 model.traverse(o=>{
   if(!o.isMesh)return
   const code=parseInt(o.material.name)
   if(o.geometry.attributes.lift){
     const g=o.geometry
     if(!g.boundingBox)g.computeBoundingBox()
     bladeBoxes.push(g.boundingBox.clone().applyMatrix4(o.matrixWorld).expandByScalar(.45))
   }else if(code!==70&&!o.material.isShaderMaterial)o.layers.set(0)
 })
 const exhaust=[-1,1].map(d=>new T.Box3().setFromCenterAndSize(
    new T.Vector3(1.6*d,-.128,-8.1),new T.Vector3(2,1.7,6.5)))
 const frustum=new T.Frustum(),vp=new T.Matrix4()
 const savedView=new T.Matrix4(),savedProjection=new T.Matrix4()
 let target,valid=false
 function inView(camera,state){
   if(state.dash>.001)return true
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   return state.engine>.001&&exhaust.some(b=>frustum.intersectsBox(b)) ||
          state.blade>.001&&bladeBoxes.some(b=>frustum.intersectsBox(b))
 }
 function draw(camera,refresh,render){
   renderer.getDrawingBufferSize(size)
   if(!target){
     // This is a display-referred target: use the canvas tone mapping and
     // colour transform exactly once. No colour conversion in the copy pass.
     target=new T.WebGLRenderTarget(size.x,size.y,{
       samples:4,depthTexture:new T.DepthTexture(size.x,size.y),
       internalFormat:'RGBA8',colorSpace:renderer.outputColorSpace
     })
     target.isXRRenderTarget=true
   }
   // The delayed fit after a viewport resize can move the camera without
   // an OrbitControls event. Never reuse depth from a different projection.
   if(!valid||refresh||!savedView.equals(camera.matrixWorldInverse)||
      !savedProjection.equals(camera.projectionMatrix)||target.width!==size.x||target.height!==size.y){
     target.setSize(size.x,size.y)
     camera.layers.set(0)
     renderer.setRenderTarget(target)
     renderer.render(scene,camera)
     renderer.setRenderTarget(null)
     map.value=target.texture;depth.value=target.depthTexture
     savedView.copy(camera.matrixWorldInverse)
     savedProjection.copy(camera.projectionMatrix)
     valid=true
   }
   renderer.render(copyScene,planeCam)
   const bg=scene.background
   scene.background=null;renderer.autoClear=false;camera.layers.set(1)
   render()
   camera.layers.enable(0);scene.background=bg;renderer.autoClear=true
 }
 return {inView,draw,reset(){valid=false}}
}
