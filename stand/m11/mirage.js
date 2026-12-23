import * as T from 'three'

// Refract only the two bounded wakes. The aircraft and the wave meshes have
// already been drawn into the real colour and depth buffers at this point.
export function makeMirage(renderer) {
 const layer=new T.Scene(), size=new T.Vector2(),clip=new T.Frustum(),pv=new T.Matrix4()
 const tex={value:null}, clock={value:0}, gain={value:0}, scale={value:0}
 const geo=new T.BoxGeometry(1.94,1.62,5.34)
 const planes=[], originPx=new T.Vector2(), screen=new T.Vector2()
 const corner=new T.Vector4()
 // Bound the readback by the projected distortion volumes, including the
 // maximum chromatic displacement. Reuse the same texture while orbiting.
 function crop(camera){
    renderer.getDrawingBufferSize(screen)
    const W=screen.x,H=screen.y
    let l=W,b=H,r=0,t=0
    clip.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const o of planes){
       o.updateMatrixWorld()
       o.visible=clip.intersectsObject(o)
       if(!o.visible)continue
       const p=o.position
       for(let i=0;i<8;i++){
          corner.set(p.x+(i&1?.97:-.97),p.y+(i&2?.81:-.81),p.z+(i&4?2.67:-2.67),1).applyMatrix4(pv)
          if(corner.w<=0){l=b=0;r=W;t=H;break}
          const x=(1+corner.x/corner.w)*W*.5,y=(1+corner.y/corner.w)*H*.5
          l=Math.min(l,x);b=Math.min(b,y);r=Math.max(r,x);t=Math.max(t,y)
       }
    }
    if(l>=r||b>=t)return false
    const pad=24
    const extent=(min,max,total,prev)=>{
      const span=Math.ceil(Math.min(total,max+pad)-Math.max(0,min-pad))+1
      if(prev<=total && span<=prev && prev<2.5*span+128)return prev
      return Math.min(total,Math.ceil((span+48)/128)*128)
    }
    size.set(extent(l,r,W,size.x),extent(b,t,H,size.y))
    originPx.set(Math.max(0,Math.min(W-size.x,Math.floor(l-pad))),Math.max(0,Math.min(H-size.y,Math.floor(b-pad))))
    return true
 }
 for(const d of [-1,1]){
    const origin=new T.Vector3(1.6*d,-.12832,-(547.35-345)*.032)
    const m=new T.ShaderMaterial({
      uniforms:{source:tex,originPx:{value:originPx},size:{value:size},time:clock,strength:gain,px:scale,origin:{value:origin}},
      transparent:false,blending:T.NoBlending,depthWrite:false,depthTest:true,toneMapped:false,
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 w;
        void main(){
          w=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
          #include <logdepthbuf_vertex>
        }
      `,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 w;
        uniform vec3 origin;
        uniform sampler2D source;
        uniform float strength,time,px;
        uniform vec2 size,originPx;
        float hash(vec2 p) {
          vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
          q+=dot(q,q.yzx+19.19);
          return fract((q.x+q.y)*q.z);
        }
        float noise(vec2 p) {
          vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
        }
        void main(){
          #include <logdepthbuf_fragment>
          vec2 uv=(gl_FragCoord.xy-originPx)/size;
          vec3 rd=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(w-cameraPosition);
          vec3 p=(w-origin)/.032;
          rd.z*=-1.;p.z*=-1.;
          // Closest point on the view ray to the engine axis, with an oblique near cut.
          float h=dot(rd.xy,rd.xy);
          float ray=max(0.,-dot(p.xy,rd.xy)/max(.00001,h));
          float lo=(-2.-p.z)/(rd.z+.000001),hi=(121.-p.z)/(rd.z+.000001);
          ray=clamp(ray,max(0.,min(lo,hi)),max(0.,max(lo,hi)));
          vec3 a=p+rd*ray;
          float z=a.z+clamp(a.y,-7.4,7.4)*2.16;
          float v=clamp(z/119.,0.,1.);
          vec2 q=a.xy/(vec2(11.,7.5)*(1.13+.67*v));
          float r=length(q);
          float mask=smoothstep(3.5,24.,z)*(1.-smoothstep(61.,119.,z))*(1.-smoothstep(.74,1.52,r));
          mask*=smoothstep(.003,.084,h)*(.625+.375*smoothstep(.26,1.15,r));
          if(mask<.002)discard;
          vec2 n=vec2(dot(a.xy,normalize(vec2(-rd.y,rd.x)+.000001))*.245,z*.106-time*4.61);
          float swirl=noise(n*.49+time*.27);
          n+=vec2(swirl*.91,noise(n.yx*.73)*1.26);
          vec2 flow=vec2(noise(n),noise(n.yx+17.13))-.5;
          flow+=.57*(vec2(noise(n*2.81),noise(n.yx*2.81+8.31))-.5);
          flow+=.24*(vec2(noise(n*6.41),noise(n.yx*6.41+9.12))-.5);
          vec2 offset=flow*mask*strength*px/size;
          vec3 c;
          c.r=texture2D(source,uv+offset*1.079).r;
          c.g=texture2D(source,uv+offset).g;
          c.b=texture2D(source,uv+offset*.917).b;
          c+=strength*mask*(.021*flow.x+.014*flow.y)*vec3(.68,.87,1.);
          gl_FragColor=vec4(c,1.);
        }
      `})
    const box=new T.Mesh(geo,m)
    box.position.copy(origin);box.position.z-=2.09
    box.layers.enable(1);layer.add(box);planes.push(box)
 }
 return function draw(scene,camera,level,seconds){
    renderer.render(scene,camera)
    if(level<=.004||!crop(camera))return
    if(!tex.value||size.x!==tex.value.image.width||size.y!==tex.value.image.height){
       tex.value?.dispose()
       tex.value=new T.FramebufferTexture(size.x,size.y)
       tex.value.minFilter=tex.value.magFilter=T.LinearFilter
    }
    gain.value=level;clock.value=seconds
    let dist=Math.min(...planes.map(b=>b.position.distanceTo(camera.position)))
    scale.value=Math.min(17.,(camera.isPerspectiveCamera?screen.y*camera.projectionMatrix.elements[5]/Math.max(.43,dist):screen.y*camera.projectionMatrix.elements[5])*.031)
    renderer.copyFramebufferToTexture(tex.value,originPx)
    renderer.autoClear=false
    renderer.render(layer,camera)
    renderer.autoClear=true
 }
}
