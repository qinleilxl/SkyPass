// Linear-light FX. World-space quads share the aircraft's actual depth buffer.
// Flight and smoke are evaluated from the pose, including while scrubbing.
const dartIds=Array.from({length:6},(_,i)=>g.nodes.findIndex(n=>n.name==='Dart '+(i+1)));
const boreIds=['L','R'].map(s=>g.nodes.findIndex(n=>n.name==='Muzzle.'+s));
const shotKeys=dartIds.map((id,i)=>'shot'+(i+1));
const glowProgram=gl.createProgram();
function glowStage(type,source){
 const s=gl.createShader(type);gl.shaderSource(s,"#version 300 es\n"+source);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
 gl.attachShader(glowProgram,s);
}
glowStage(gl.VERTEX_SHADER,`
layout(location=0)in vec3 p;layout(location=1)in vec2 uv;
layout(location=2)in vec3 attr;
out vec2 st;out vec3 data;uniform mat4 matrix;
void main(){gl_Position=matrix*vec4(p,1.);st=uv;data=attr;}
`);
glowStage(gl.FRAGMENT_SHADER,`
precision highp float;
in vec2 st;in vec3 data;out vec4 frag;uniform float gain;uniform sampler2D randoms;
float noise(vec2 p){vec2 a=fract(p);return texture(randoms,(floor(p)+.5+a*a*(3.-2.*a))/256.).r;}
float field(vec2 p){
 mat2 m=mat2(1.78,1.36,-1.36,1.78);
 return .52*noise(p)+.269*noise(m*p)+.14*noise(m*m*p)+.071*noise(m*m*m*p);
}
void main(){
 float t=st.x, y=st.y, k=data.x,time=data.y,bright=data.z;
 vec3 rgb; float a;
 if(k<.5){
   // Translucent cooling wake with billowing edges and a thinner core.
   float j=field(vec2(10.*t-time*3.1,2.7*y+time*.71))-.5;
   float r=abs(y+j*(.24+t*.4))/(.13+.74*sqrt(t));
   float fog=field(vec2(28.*t-time*5.,5.*y+time*.51));
   float ex=exp(-4.*r*r)*(.64+1.75*j+.68*fog);
   a=clamp(ex*bright*smoothstep(0.,.08,t)*(1.-smoothstep(.19,1.,t)),0.,.83);
   rgb=vec3(.91,.924,.965)*(.74+fog*.54+1.48*j);
 }else if(k<1.5){
   float f=field(vec2(12.*t-time*16.,4.*y+.41*time))-.5;
   float j=field(vec2(4.*t-11.5*time,9.*y+time))-.5;
   float r=abs(y+.11*f*t)/(.225+.267*t+.32*f*t);
   float x=t*(1.34-.76*f-.47*j);
   float line=exp(-r*r*3.5)*max(0.,1.-x)*1.43;
   float plume=exp(-r*r*1.35)*(1.-smoothstep(.16,1.,t))*(.59+f*.68+j*.32);
   a=clamp((line+plume)*bright,0.,1.);
   rgb=mix(vec3(4.26,.505,.036),vec3(13.,7.51,2.467),smoothstep(.06,.86,line))*bright;
   rgb+=vec3(6.,9.,14.)*exp(-19.*t-1.81*r*r);
 }else if(k<2.5){
   // Unbroken white filament, cyan sheath and a soft optical bloom.
   float dy=max(.075,.51*fwidth(y));
   float beam=1.-smoothstep(.0,.183+dy,abs(y));
   float halo=exp(-7.6*y*y);
   a=bright*(.62*halo+.78*beam)*(1.-smoothstep(.93,1.,t));
   rgb=mix(vec3(.022,1.93,9.82),vec3(13.,21.,28.),beam*beam);
 }else if(k<3.5){
   float r2=dot(vec2((t-.5)*2.,y),vec2((t-.5)*2.,y));
   a=bright*exp(-6.*r2)*(1.-smoothstep(.46,1.,r2));
   rgb=vec3(7.,1.62,.169);
 }else if(k<4.5){
   float r2=dot(vec2(t*2.-1.,y),vec2(t*2.-1.,y));
   float c=exp(-82.*r2);
   a=bright*(.46*exp(-6.4*r2)+.98*c)*(1.-smoothstep(.68,1.,r2));
   rgb=mix(vec3(.019,2.03,10.7),vec3(13.,28.,33.),c);
 }else{
   vec2 p=vec2(t*2.-1.,y);float r=length(p);
   float f=field(p*3.+time*vec2(-1.7,.2));
   a=clamp((1.-smoothstep(.05,1.,r+f*.38-.19))*bright*f,0.,.83);
   rgb=vec3(.73,.745,.752)*(.33+.78*f);
 }
 if(a<.001)discard;
 frag=vec4(rgb*gain,clamp(a,0.,1.));
}`);
gl.linkProgram(glowProgram);
if(!gl.getProgramParameter(glowProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(glowProgram));
const gu=Object.fromEntries(['matrix','gain','randoms'].map(k=>[k,gl.getUniformLocation(glowProgram,k)]));
const gv=gl.createVertexArray(),gb=gl.createBuffer();
gl.bindVertexArray(gv);gl.bindBuffer(gl.ARRAY_BUFFER,gb);
for(const [idx,count,offset] of [[0,3,0],[1,2,12],[2,3,20]]){
 gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,count,gl.FLOAT,false,32,offset);
}
gl.bindVertexArray(null);
const loc13=m=>Array.from(m.subarray(12,15)), along13=m=>unit(Array.from(m.subarray(8,11)));
const shotGate=t=>clamp((t-.305)*22,0,1)*clamp((.983-t)*39,0,1);
function charge(j){
 const x=values.burst,open=j?values.opticR:values.opticL;
 return open>=.995&&x>0&&x<1?Math.sin(Math.PI*x)**.62:0
}
function flashStrength(j){
 return charge(j)?Math.max(0,-Math.cos(values.burst*6*Math.PI))**.44:0
}
function localLight13(){
 const data=new Float32Array(16);
 for(let i=0;i<2;i++){
   const m=world[boreIds[i]];
   data.set([...add(loc13(m),mul(along13(m),.043)),.22*charge(i)+.73*flashStrength(i)],4*i)
 }
 let j=8;
 for(let i=0;i<6&&j<16;i++){
   let t=values[shotKeys[i]];if(t<.304||t>.658)continue;
   const m=world[dartIds[i]];data.set([...add(loc13(m),mul(along13(m),-1.19)),.77*shotGate(t)*clamp((.658-t)*6,0,1)],j);j+=4
 }
 gl.uniform4fv(U.glints,data);
}
function actionLight(vp,D){
 const vapor=[],fire=[];
 function quad(a,b,v,k,t,e){
   let out=k===0||k===5?vapor:fire;
   for(let i of [0,1,2,2,1,3]){
     const d=i%2?1:-1;
     out.push(...add(i<2?a:b,mul(v,d)),i<2?0:1,d,k,t,e)
   }
 }
 function puff(p,r,k,t,e){
   const half=mul(side,r);quad(sub(p,half),add(p,half),mul(up,r),k,t,e)
 }
 function line(a,d,len,r,k,t,e){
   let normal=cross(d,D);if(Math.hypot(...normal)<.015)normal=side;
   quad(a,add(a,mul(d,len)),mul(unit(normal),r),k,t,e)
 }
 for(let i=0;i<6;i++){
   let t=values[shotKeys[i]],a=shotGate(t);if(!a)continue;
   const m=world[dartIds[i]],back=mul(along13(m),-1);
   const p=add(loc13(m),mul(back,1.09)),z=t*2.27+i*3.74;
   const length=Math.min(15,.83+35*Math.max(0,t-.31));
   line(p,back,length,Math.min(.98,.12+.083*length),0,z,.76*a);
   for(let n=1;n<19;n++){
     let u=n/19,b=add(p,mul(back,u*length));
     b=add(b,mul(up,Math.sin(n*9.3+z*5.7+i)*.035*u));
     puff(b,.096+.436*u,5,z+n,.216*a*(1-u));
   }
   line(p,back,(2.29+.22*Math.sin(77*z))*a,.327,1,z,a);
   puff(p,.301,3,z,.54*a);
 }
 for(let j=0;j<2;j++){
   const cold=charge(j); if(!cold)continue;
   const m=world[boreIds[j]],p=loc13(m),d=along13(m),t=values.burst,e=flashStrength(j);
   if(e)line(p,d,18.71,.094+.017*e,2,t,e);
   const eye=add(p,mul(d,.006));
   puff(eye,.089+.115*e,4,t,.76*cold+.47*e);
   if(e)quad(sub(eye,mul(side,.31)),add(eye,mul(side,.31)),mul(up,.017),4,t,.52*e)
 }
 if(!vapor.length&&!fire.length)return;
 gl.useProgram(glowProgram);gl.bindVertexArray(gv);
 gl.uniformMatrix4fv(gu.matrix,false,vp);gl.uniform1f(gu.gain,exposureScale);
 gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,skyNoise);gl.uniform1i(gu.randoms,7);
 gl.bindBuffer(gl.ARRAY_BUFFER,gb);
 const data=new Float32Array(vapor.concat(fire));
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 gl.drawArrays(gl.TRIANGLES,0,data.length/8);
 gl.activeTexture(gl.TEXTURE0);gl.bindVertexArray(null);gl.useProgram(prog)
}
