// Single shell, two optical interfaces. The moving canopy and fixed screen
// share a world-space reflection, even when their orientations diverge.
export function opticalPane(m,environment){
 m.envMap=environment
 m.envMapIntensity=.65
 m.opacity=.49
 m.roughness=.087
 m.metalness=.018
 m.ior=1.51
 m.clearcoat=.38
 m.clearcoatRoughness=.067
 m.customProgramCacheKey=()=>'quartz-11'
 m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     // The second, buried surface is attenuated by the tinted laminate.
     vec3 vGlass = geometryViewDir;
     float facing = clamp(dot(normal,vGlass),0.,1.);
     float edgeF = pow(1.-facing,4.6);
     float transmitCos = sqrt(.5614+.4386*facing*facing);
     float reflectF = .041 + .959 * edgeF;
     vec3 envDir = inverseTransformDirection(reflect(-vGlass,normal),viewMatrix);
     vec3 axisGlass=normalize(vec3(.224,.97,-.088));
     float stripV = dot(envDir,axisGlass);
     float stripLen = 1.-smoothstep(.59,.97,abs(envDir.z+.08));
     float fresnelStrip=(1.-smoothstep(.024,.049,abs(stripV-.649)))*stripLen;
     float liner=(1.-smoothstep(.004,.014,abs(stripV-.727)))*stripLen;
     float rim=(1.-smoothstep(.026,.11,abs(dot(envDir,normalize(vec3(-.4,.87,.18)))-.94)));
     vec3 source = vec3(.89,.95,1.)*(6.85*fresnelStrip+2.82*liner)+vec3(1.,.922,.798)*rim*1.72;
     // Absorption grows with the path length; the open shell keeps the
     // background visible. The grazing coat reflects the sky.
     float density=1.-exp(-.923/transmitCos);
     float opacityGlass=mix(density,.995,edgeF);
     vec3 ar=mix(vec3(.69,.84,1.),vec3(.93,.84,1.),pow(1.-facing,2.));
     vec3 flash=(source+vec3(.085,.151,.22)*max(0.,envDir.y))*reflectF*ar;
     vec3 spec=outgoingLight-totalDiffuse;
     outgoingLight = totalDiffuse*.447 + (spec*.84+flash)/max(.31,opacityGlass);
     if(!gl_FrontFacing) {
        outgoingLight *= vec3(.45,.55,.69);
        opacityGlass *= .68;
     }
     diffuseColor.a=opacityGlass;
     #include <opaque_fragment>
   `)
 }
}
