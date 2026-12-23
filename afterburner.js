import * as T from 'three'

// A short front-face proxy bounds just the part of the image occupied
// by a hot exhaust. Local -Z is downstream, one unit is one metre.
export function afterburner(uniforms,side){
 const g=new T.BoxGeometry(1.34,1.34,1)
 g.translate(0,0,-.5)
 uniforms.seed={value:side*1.174}
 return new T.Mesh(g,new T.ShaderMaterial({
   uniforms,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false,
   vertexShader:`
   uniform float power;
   varying vec3 entry,eyeLocal;
   varying float extent;
   void main(){
     extent=1.86+9.74*power;
     entry=vec3(position.xy,position.z*extent);
     eyeLocal=inverse(modelViewMatrix)[3].xyz;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(entry,1.);
   }`,fragmentShader:`
   uniform float time,power,seed;
   varying float extent;
   varying vec3 entry,eyeLocal;
   void main(){
     vec3 d=normalize(entry-eyeLocal);
     vec3 wall=mix(vec3(-.67,-.67,-extent),vec3(.67,.67,0.),step(vec3(0.),d));
     vec3 path=abs(wall-entry)/max(abs(d),vec3(1.e-6));
     float len=max(0.,min(min(path.x,path.y),path.z));
     if(len<.001)discard;
     float pitch=.95+.99*power;
     float ds=len/22.;
     vec3 light=vec3(0.);
     // Shock cells are anchored to the nozzle. Only the advected material
     // moves along the jet. The cross-section has no time-varying azimuth.
     for(int i=0;i<22;++i){
       vec3 p=entry+d*((float(i)+.5)*ds);
       float z=-p.z;
       float a=clamp(z/extent,0.,1.);
       float travel=z-time*(4.8+3.8*power);
       float filament=sin(travel*2.44+seed+4.*p.x)*.59
                    +sin(travel*4.01+seed*4.+p.y*8.)*.29
                    +sin(travel*6.2+9.*p.x-24.*p.y)*.12;
       float f=z*(1.+.123*a)/pitch;
       float cell=abs(fract(f+.046)-.5)*2.;
       float decay=1.-smoothstep(.34,1.,a);
       float base=.421*(1.-.53*a)*(1.+.059*filament+.052*(cell-.5)*decay);
       float r=length(p.xy)/base;
       if(r>1.64)continue;
       float beam=exp(-2.16*r*r);
       float shell=exp(-12.*(r-.83)*(r-.83));
       float squeeze=(r-.73*cell)/(.163+.38*a);
       float wave=exp(-squeeze*squeeze)*exp(-1.43*a)*(.12+.88*power);
       float node=exp(-14.*cell*cell-7.1*r*r)*power;
       float pulse=.77+.23*filament;
       float hot=exp(-3.4*z);
       vec3 gas=mix(vec3(.14,.26,.96),vec3(.90,.228,.048),smoothstep(.12,.82,a));
       vec3 col=gas*(.282*shell+.72*beam)*pulse;
       col+=vec3(1.,.317,.063)*(.53*beam+.17*shell)*(.70+.30*filament);
       col+=vec3(.51,.64,1.)*(wave*1.56+node*1.49)*pulse;
       float wick=exp(-10.2*r*r)*(.52+.48*sin(3.7*travel+seed))*(1.-a);
       col+=vec3(1.,.69,.38)*wick*power*1.27;
       col+=vec3(1.57,.56,.135)*hot*(beam+.62*shell);
       light+=col*decay*(1.-a*.77)*ds;
     }
     // Limit the optical path for an observer directly behind the jet.
     light*=(.31+power*2.22)/(1.+.37*len);
     gl_FragColor=vec4(min(light,vec3(5.4)),1.);
   }`
 }))
}
