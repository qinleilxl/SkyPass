import {afterburner} from './afterburner'
import {interceptor} from './lightfoil'
import armK from './build/hard0.json'
import armM from './build/hard1.json'
import * as T from 'three'
import {pose} from './pose'
import {clamp} from './world'
import edge from './build/edge.json'
import ka from './build/meta0.json'
import ma from './build/meta1.json'
const V=(...a)=>new T.Vector3(...a)
const sat=T.AdditiveBlending
export function bytes(s){
 if(s instanceof Uint8Array)return s
 const txt=atob(s),u=new Uint8Array(txt.length)
 for(let j=0;j<txt.length;j++)u[j]=txt.charCodeAt(j)
 return u
}
let corona
export function glow(color,r,power=.6){
 if(!corona){
  const pix=new Uint8Array(128*128*4)
  for(let i=0;i<128*128;i++){
   const d=((i%128-63.5)**2+((i>>7)-63.5)**2)/4096
   pix.set([255,255,255,Math.min(255,255*(Math.exp(-d*6)*.45+Math.exp(-d*51)))],i*4)
  }
  corona=new T.DataTexture(pix,128,128);corona.magFilter=T.LinearFilter;corona.needsUpdate=true
 }
 const m=new T.Sprite(new T.SpriteMaterial({map:corona,blending:sat,color,depthWrite:false,transparent:true,opacity:power}))
 m.scale.setScalar(r);return m
}
function exhaust(root,id){
 const all=[]
 for(const s of [-1,1]){
  const port=new T.Group()
  port.position.set(s*(id?1.6:1.143),id?-.128:.302,id?-6.94:-9.22)
  root.add(port)
  const lamp=glow(id?0x32cfff:0xff8d32,2.92,.77)
  lamp.position.z=-.55;port.add(lamp)
  const uniforms={time:{value:0},power:{value:0}}
  if(!id){
    const jet=afterburner(uniforms,s)
    jet.frustumCulled=false;port.add(jet);all.push([lamp,uniforms]);continue
  }
  const pts=[],uvs=[],faces=[]
  for(let j=0;j<=48;j++)for(let i=0;i<=32;i++){
   let v=j/48,t=i/32*6.2831853
   let fn=x=>id?Math.sign(x)*Math.pow(Math.abs(x),.46):x
   pts.push(fn(Math.cos(t))*(id?.36:.422),fn(Math.sin(t))*(id?.233:.422),-v)
   uvs.push(i/32,v)
   const k=pts.length/3-1
   if(i*j)faces.push(k-34,k-33,k,k-34,k,k-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(faces)

  const effect=new T.Mesh(geo,new T.ShaderMaterial({uniforms,blending:sat,side:T.DoubleSide,depthWrite:false,transparent:true,vertexShader:`
    varying vec2 v;uniform float power,time;
    void main(){
    v=uv;vec3 p=position;
    float h=v.y;
    p.xy*=1.+h*.44;p.z=p.z*(3.5+power*4.)+p.y*1.86;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,fragmentShader:`
    varying vec2 v;uniform float time,power;
    void main(){
     float a=clamp(v.y,0.,1.),phase=6.283185*(9.*a-time*3.2+.047*sin(25.*v.x+time*4.));
     float w=abs(sin(.5*phase));
      float q=exp(-w*w*34.)+.26*exp(-w*3.)+.027;
      gl_FragColor=vec4(.21,.77,1.,q*pow(max(0.,1.-a),1.3)*(.55+.53*power));
    }`}))
  effect.frustumCulled=false;port.add(effect);all.push([lamp,uniforms])
 }
 return (t,power,thrust)=>{for(const [lamp,u] of all){lamp.parent.visible=thrust>.01;lamp.parent.scale.z=.15+.85*thrust;lamp.material.opacity=.41+.53*power+.057*Math.sin(t*71);u.time.value=t;u.power.value=power}}
}
export async function loadPlane(id,raw,tex,foil){
 const bin=await new Response(new Blob([bytes(raw)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const root=new T.Group(),moves=[],flex={value:0},livery={value:0},scars={value:0}
 const contact={value:new T.Vector4(0,0,0,0)},local=V(),inverse=new T.Quaternion()
 let off=0; const hard=id?armM:armK
 const skin=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5,metalness:.12})
 if(id)skin.defines.MANTA_WING=1
 skin.onBeforeCompile=sh=>{
   sh.uniforms.livery=livery;sh.uniforms.scars=scars;sh.uniforms.flection=flex
   sh.uniforms.cutLight=contact
   sh.vertexShader='attribute vec4 surface;varying vec4 paint;varying vec3 bodyP;uniform float flection;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    paint=surface;bodyP=position;
    float outboard=max(0.,abs(position.x)-2.5);
    transformed.y+=outboard*outboard*flection;
   `)
   sh.fragmentShader='uniform float livery,scars;uniform vec4 cutLight;varying vec4 paint;varying vec3 bodyP;\n'+sh.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float grain=fract(sin(dot(floor(bodyP*217.),vec3(5.78,17.17,38.46)))*13271.);
    roughnessFactor=clamp(paint.y*.86+grain*.058,.15,.78);
    diffuseColor.rgb*=.969+grain*.044;
    if(livery>.5&&paint.x<.77){
     float enamel=smoothstep(.22,.48,diffuseColor.g);
     float red=smoothstep(.06,.2,diffuseColor.r-diffuseColor.g);
     float band=abs(bodyP.z+.41*abs(bodyP.x)-1.8);
     float chevron=step(2.1,abs(bodyP.x))*(1.-smoothstep(.38,.407,abs(band-.9)));
     vec3 base=livery>1.5?vec3(.102,.145,.196):vec3(.484,.744,.81);
     vec3 accent=livery>1.5?vec3(.95,.45,.056):vec3(.016,.176,.248);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*base,enamel);
     diffuseColor.rgb=mix(diffuseColor.rgb,accent,max(chevron*enamel,red));
    }
    if(scars>.0){
     vec2 zone=bodyP.xz-vec2(-2.3,-3.4);
     float scorch=exp(-dot(zone,zone)*.32)+exp(-length(bodyP.xz-vec2(4.2,-2.4)));
     diffuseColor.rgb*=1.-clamp(scorch*scars*(grain+.68),0.,.91);
    }
    `).replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    metalnessFactor=.76*paint.x;
    `).replace('#include <opaque_fragment>',`
     if(abs(paint.z*255.-59.)<.4)discard;
     // Sky irradiance on the top skin and light returned by the water below.
     vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
     vec3 bounce=mix(vec3(.038,.068,.083),vec3(.17,.20,.245),smoothstep(-.5,.89,nWorld.y));
     outgoingLight+=diffuseColor.rgb*bounce*(1.-metalnessFactor)*paint.w;
     #ifdef MANTA_WING
       if(cutLight.w>.001){
         vec3 r=cutLight.xyz-bodyP;
         float falloff=cutLight.w/(1.+.47*dot(r,r));
         outgoingLight+=vec3(2.55,.66,.105)*falloff*paint.w;
       }
     #endif
     #include <opaque_fragment>
    `)
 }
 const canopy=new T.ShaderMaterial({uniforms:{skyTex:{value:tex}},transparent:true,side:T.FrontSide,depthWrite:false,vertexShader:`
 varying vec3 n,p;
 void main(){n=mat3(modelMatrix)*normal;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`
 varying vec3 n,p;uniform samplerCube skyTex;
 void main(){
 vec3 v=normalize(p-cameraPosition),nn=normalize(n),d=reflect(v,nn);
 float F=pow(1.-abs(dot(nn,v)),3.);
 vec3 c=textureLod(skyTex,d,1.85).rgb;
 float glint=pow(max(0.,dot(normalize(vec3(-.46,.25,-.854)),d)),660.);
 vec3 tint=mix(vec3(.014,.031,.046),vec3(.12,.078,.044),F);
 gl_FragColor=vec4(tint+c*(.21+.6*F)+vec3(4.9,3.54,2.04)*glint,.66+.305*F);
 }`})
 for(const {key,track,n,k} of (id?ma:ka)){
   const g=new T.BufferGeometry(),arr=new Uint8Array(bin,off,n*16),short=new Int16Array(bin,off,n*8)
   const xyz=new Float32Array(n*3),normal=new Float32Array(n*3),rgb=new Float32Array(n*3),mat=new Uint8Array(n*4)
   for(let i=0;i<n;i++){
    for(let a=0;a<3;a++){
     xyz[i*3+a]=short[i*8+a]/2400;normal[i*3+a]=(arr[i*16+6+a]-128)/127
     rgb[i*3+a]=(arr[i*16+9+a]/255)**2
    }
    mat.set(arr.subarray(i*16+12,i*16+16),i*4)
   }
   off+=n*16
   const ix=new Uint32Array(bin,off,k);off+=k*4
   for(let j=1;j<k;j++)ix[j]+=ix[j-1]
   // In Manta the two skin cut ends and cockpit liner share z=5.760.
   // Keep only the inward graphite face of that bulkhead.
   if(id&&key==='airframe'){
    let l=0
    for(let j=0;j<k;j+=3){
     const code=mat[4*ix[j]+2]
     if((code===6||code===27)&&Math.abs(xyz[3*ix[j]+2]-5.76)<.0001&&Math.abs(xyz[3*ix[j+1]+2]-5.76)<.0001&&Math.abs(xyz[3*ix[j+2]+2]-5.76)<.0001)continue
     ix[l++]=ix[j];ix[l++]=ix[j+1];ix[l++]=ix[j+2]
    }
    g.setIndex(new T.BufferAttribute(ix.subarray(0,l),1))
   }else g.setIndex(new T.BufferAttribute(ix,1))
   for(const [attr,data] of [['position',xyz],['normal',normal],['color',rgb]])g.setAttribute(attr,new T.BufferAttribute(data,3))
   g.setAttribute('surface',new T.BufferAttribute(mat,4,true))
   const mesh=new T.Mesh(g,key.startsWith('glass')?canopy:skin)
   if(key.startsWith('glass'))mesh.castShadow=false
   else mesh.castShadow=mesh.receiveShadow=true
   root.add(mesh);mesh.name=key
   if(track){
    mesh.matrixAutoUpdate=false
    // Vertices were packed at gear=0. Invert the full extension transform once
    // to obtain the axle in that same bind space. Never replace the leg pose.
    const wheel=track.wheel==null?null:hard.wheels[track.wheel]
    let hub,rot,pivot,ry
    if(wheel){
     const expected=V(...wheel.center)
     const bind=expected.clone().applyMatrix4(new T.Matrix4().fromArray([...track.m.at(-1),1]).invert())
     hub=mesh.userData.hub={bind,expected,axle:V()}
     rot=new T.Matrix4();pivot=new T.Matrix4();ry=new T.Matrix4()
    }
    moves.push((d,state)=>{
     const f=clamp(((d[track.key]||0)/track.cap-track.frames[0])*(track.steps||4),0,track.m.length-1.000001)
     const j=Math.floor(f),t=f-j,m=mesh.matrix.elements
     for(let a=0;a<15;a++)m[a]=track.m[j][a]*(1-t)+track.m[j+1][a]*t
     if(wheel){
       const center=hub.axle.copy(hub.bind).applyMatrix4(mesh.matrix)
       const yaw=Math.abs(wheel.center[0])<.01&&state.gear>.999&&state.stage!=='air'?-.24*(state.axis+.65*state.trim):0
       const spin=((state.travel||0)/wheel.r)%(2*Math.PI)
       rot.makeRotationY(yaw).multiply(ry.makeRotationX(spin))
       const {x,y,z}=center
       rot.setPosition(center).multiply(pivot.makeTranslation(-x,-y,-z))
       mesh.matrix.premultiply(rot)
     }
     mesh.matrixWorldNeedsUpdate=true
    })
   }
 }
 const engine=exhaust(root,id)
 const charge=id?interceptor(root,JSON.parse(await new Response(new Blob([bytes(foil)]).stream().pipeThrough(new DecompressionStream('gzip'))).text()),edge,flex):null
 const racks=hard.racks.map((_,i)=>[root.getObjectByName('dart'+(i+1)),root.getObjectByName('rack'+(i+1))])
 return {root,hard,moves,livery,scars,animate(t,roll,pitch,yaw,boost,brake=0,state={}){
  const {deg}=pose(id,roll,pitch,yaw,clamp(.5*pitch+.13*Math.abs(roll)+brake+.48*(state.gear||0)),roll*.24,state)
  Object.assign(deg,{canopy:state.canopy,gear:state.gear,gun:state.deploy})
  const s=state.release
  for(let i=0;i<racks.length;i++){
    const [dart,rack]=racks[i],u=s&&s.i===i?s.time:0
    deg['bay'+(i+1)]=clamp(Math.min(u/.35,(1.25-u)/.42))
    dart.visible=i>=(state.spent||0)
    const a=clamp(u/.7)*39.999,b=Math.floor(a)
    const height=data=>data[b]+(a-b)*(data[b+1]-data[b])
    dart.position.y=height(hard.drop);rack.position.y=height(hard.carrier)
  }
  for(let fn of moves)fn(deg,state)
  engine(t,boost,state.power==null?1:state.power*(.34+.66*clamp(state.speed/116)))
  if(id){
    charge(state.blade||0,state.slash>0?1:boost*.55,t)
    contact.value.w=0
    if(state.flashCut>.4&&state.cutPoint){
      local.copy(state.cutPoint).sub(root.position).applyQuaternion(inverse.copy(root.quaternion).invert())
      contact.value.set(local.x,local.y,local.z,Math.exp(-(.61-state.flashCut)*28))
    }
  }
  flex.value=(state.servoFlex??.038)/(id?100:47.34)
 }}
}
