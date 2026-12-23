// One field for the aircraft's condensation and the march through the free atmosphere.
export const cumulus=`
// Filter sub-step features along long grazing rays. Sample coordinates
// move with the weather, never with a screen-space dithering lattice.
float filteredCloud(vec3 p,float footprint) {
 vec3 q=vec3(p.x+clock*11.,p.z-clock*2.,p.y*1.49);
 // Shear each octave to avoid aligning flat faces in the volume.
 q.xy+=vec2(.31,-.19)*(p.y-4200.);
 float m=texture(vapor,q/199000.).r*.48;
 q.xy=mat2(.8,-.6,.6,.8)*q.xy;
 m+=texture(vapor,q/72700.).r*.27;
 q.yz=mat2(.6,.8,-.8,.6)*q.yz;
 float small=1.-smoothstep(148.,505.,footprint);
 float billow=1.-smoothstep(395.,980.,footprint);
 m+=.125+.18*billow*(textureLod(vapor,q/29200.,0.).r-.5);
 if(small>0.)m+=.117*small*(textureLod(vapor,q/11050.,0.).r-.5);
 m-=.22*smoothstep(4290.,5540.,p.y)+.18*(1.-smoothstep(3760.,4130.,p.y));
 return smoothstep(.536,.715,m)*smoothstep(3760.,3950.,p.y)*(1.-smoothstep(5200.,5580.,p.y));
}
float midCloud(vec3 p){return filteredCloud(p,0.);}
`
export const volume=`
 uniform highp sampler3D vapor;
 uniform float clock;
 ${cumulus}
 void main(){
   vec3 r=viewRay(uv0),d=basis*normalize(r);
   float z=distanceZ(uv0);
   float endZ=z<72.?75500.:min(z*length(r),75500.);
   float dy=abs(d.y)<.00001?.00001:d.y;
   vec2 extent=(vec2(3760.,5580.)-eye.y)/dy;
   float a=max(0.,min(extent.x,extent.y)),b=min(endZ,max(extent.x,extent.y));
   vec4 fog=vec4(0.);
   float phase=pow(max(0.,dot(d,sunDir)),6.);
   if(b>a){
     // Anchor the intervals to the near boundary. Spreading a fixed
     // number of samples between the two intersections changes the entire
     // lattice with pitch, aliasing small billows into horizontal bands.
     float reach=min(b-a,16800.);
     float cursor=0.;
     for(int i=0;i<30;++i){
       float off=cursor;
       if(off>=reach)break;
       float layer=max(0.,float(i)-6.);
       float ds=162.+2.83*layer*layer;
       float segment=min(ds,reach-off);
       cursor+=ds;
       float dist=a+off+segment*.5;
       vec3 q=eye+d*dist;
       float m=filteredCloud(q,ds*.82);
       if(m<.001)continue;
       float sub=filteredCloud(q+sunDir*388.,ds*.82+64.);
       float light=exp(-1.65*sub-.43*m);
       float h=smoothstep(3790.,5140.,q.y);
       vec3 tint=mix(vec3(.108,.162,.244),vec3(.54,.647,.77),h);
       tint+=vec3(1.19,.907,.628)*light*(.46+.71*h+phase*.57);
       float tau=m*segment*.0032*(1.-smoothstep(11500.,16800.,dist-a))*(1.-smoothstep(23900.,70400.,dist));
       float alpha=(1.-fog.a)*(1.-exp(-tau));
       fog+=vec4(tint,1.)*alpha;
       if(fog.a>.996)break;
     }
     float air=smoothstep(5400.,62600.,a);
     fog.rgb=mix(fog.rgb,fog.a*vec3(.284,.412,.586),air*.83);
   }
   // Distant continuation of the low 1 km bank once its near pass fades.
   if(eye.y>3760.&&d.y<-.02&&fog.a<.98){
     float k=(1000.-eye.y)/d.y;
     if(k>3700.&&k<49700.&&k<endZ+340.){
       vec3 at=eye+d*k;
       vec3 q=vec3(at.x+clock*9.,at.z,1530.);
       float m=texture(vapor,q/80800.).r*.64+texture(vapor,q/20800.).r*.26+texture(vapor,q/5900.).r*.10;
       float w=smoothstep(-340.,340.,endZ-k)*smoothstep(.49,.76,m)*smoothstep(3700.,6800.,k)*smoothstep(3760.,5200.,eye.y)*(1.-smoothstep(19000.,49700.,k));
       vec3 tint=mix(vec3(.38,.47,.56),vec3(.86,.81,.75),smoothstep(.52,.74,m));
       fog+=vec4(tint,1.)*((1.-fog.a)*.73*w);
     }
   }
   gl_FragColor=fog;
 }
`
