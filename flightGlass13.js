import * as T from 'three'

// Keep numerals emissive and sharp. The reflected canopy lobe is driven by
// the same local sun vector as the shield, with a narrow occluded edge.
export function lcd(tex,sunKey){
 return new T.ShaderMaterial({
   uniforms:{unit:{value:tex},light:{value:sunKey.position}},
   vertexShader:`varying vec2 st;varying vec3 w,n;
    void main(){st=uv;w=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader:`uniform sampler2D unit;uniform vec3 light;varying vec2 st;varying vec3 w,n;
    void main(){
     vec2 uv=vec2(fract(st.x*3.),st.y);
     vec3 eye=normalize(w-cameraPosition),R=reflect(eye,normalize(n)),d=normalize(light);
     float dist=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
     float shadow=mix(.54,1.,smoothstep(0.,.034,dist));
     vec3 c=texture2D(unit,st).rgb;
     float f=1.-clamp(-dot(normalize(n),eye),.0,1.);
     float glint=pow(max(0.,dot(R,d)),24.);
     float sheen=.003+.025*f+.018*smoothstep(.38,.68,R.y)+.049*glint;
     gl_FragColor=vec4(shadow*(c+.78*sheen*vec3(.58,.77,1.)),1.);
     #include <colorspace_fragment>
    }`
 })
}
export function combiner(id,sunKey){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{light:{value:sunKey.position},tint:{value:new T.Color(id?0x77b6c8:0x92b9a3)}},
   vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader:`varying vec3 w;uniform vec3 light,tint;
    void main(){
      vec3 d=normalize(w-cameraPosition);
      float edge=smoothstep(.12,.36,abs(d.x));
      float sash=exp(-abs(d.y-.35*d.x-.14)*32.);
      float halo=pow(max(0.,dot(normalize(light),d)),12.);
      gl_FragColor=vec4(tint*(.26+.21*sash+.23*edge)+vec3(.67,.53,.39)*halo,.114+.061*edge+.063*sash+.12*halo);
      #include <colorspace_fragment>
    }`})
}
