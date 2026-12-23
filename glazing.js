// Glass reflects the common sky plus a height field of local buildings.
// The first few samples stay close to the pane for narrow streets. Distant
// silhouettes lose contrast as their angular footprint shrinks.
export const glazing=`
uniform sampler2D roofs;
uniform samplerCube reflectedSky;
vec3 districtRay(vec3 start,vec3 dir,float blur,float fade){
  vec3 sky=textureLod(reflectedSky,dir,2.1+blur*4.).rgb;
  vec3 tints=mix(vec3(.064,.086,.116),vec3(.31,.278,.23),smoothstep(-.21,.11,dir.y));
  sky=mix(tints,sky,smoothstep(-.23,.075,dir.y));
  float open=1.,weight=0.;
  vec3 bounced=vec3(0.);
  for(int i=0;i<12;i++){
    float j=float(i);
    float stride=3.7+4.8*j+1.21*j*j;
    vec3 q=start+stride*dir;
    if(q.y<3.)break;
    vec2 uv=(q.xz+vec2(2048.,6144.))/vec2(4096.,8192.);
    float top=textureLod(roofs,uv,0.).r*255.;
    float edge=2.5+stride*(.023+.14*blur);
    float w=smoothstep(-edge,edge,top-q.y)*smoothstep(1.,8.,top);
    if(w>.012){
      float apron=smoothstep(-edge,edge,max(0.,top-q.y)-edge*.7);
      float floorBand=cos((top-q.y)*1.83);
      float warmth=smoothstep(-.22,.92,-dot(dir,sunlight));
      float lightFacing=mix(.55,1.,warmth)*(.45+.55*smoothstep(4.,max(9.,top),q.y));
      vec3 block=mix(vec3(.037,.066,.098),vec3(.346,.288,.194),warmth);
      block*=lightFacing*(1.+.27*floorBand*(1.-blur));
      block=mix(vec3(.164,.171,.171),block,apron);
      bounced+=open*w*block;
      weight+=open*w;
      open*=1.-w;
      if(open<.06)break;
    }
  }
  return sky*(1.-fade*weight)+fade*bounced;
}
`
export const reflectGlass=`
 if(portPane>.012||roofFilm>.01){
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 V=normalize(mistRay);
    vec3 R=reflect(V,N);
    float viewCos=clamp(dot(N,-V),0.,1.);
    float rim=pow(1.-viewCos,4.);
    float fall=1.-smoothstep(420.,1160.,length(mistRay));
    float hazeR=clamp(roughnessFactor+.18*(1.-fall),.09,.92);
    vec3 at=cameraPosition+mistRay;
    vec3 env=fall>.002?districtRay(at+N*1.67,R,hazeR,fall):textureLod(reflectedSky,R,4.3).rgb;
    float amount=portPane*(.195+.53*rim)*(.71+.29*fall);
    amount+=roofFilm*(.052+.26*rim);
    vec3 coating=mix(vec3(.81,.95,1.),vec3(1.,.967,.866),phaseID);
    float incidence=clamp(dot(R,sunlight),0.,1.);
    float hot=pow(incidence,100.-47.*hazeR);
    env+=vec3(1.,.683,.38)*hot*.51*(1.-inShadow(at));
    outgoingLight=outgoingLight*(1.-.84*amount)+env*coating*amount*(.49+.51*portAO);
 }
`
