// Measurements in metres. Preserve the colour, metalness, roughness,
// occlusion and tangent normal channels through Three's standard BRDF.
export const details=`
 uniform sampler2D renderMap;
 #ifdef DWELLING
  uniform sampler2D firedMap;
 #endif
 float bayRandom(vec2 cell,float seed){
   vec3 p=fract(vec3(cell,seed*91.37)*vec3(.1031,.1030,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }
 // Integral of a strip over a pixel. Narrow rails and sills lose contrast
 // continuously rather than growing to a full pixel when seen from above.
 float bandCover(float d,float halfWidth,float span){
   return clamp((halfWidth+.5*span-abs(d))/span,0.,min(1.,2.*halfWidth/span));
 }
 float boxCover(vec2 inside,vec2 span){
   vec2 coverage=clamp(inside/span+.5,vec2(0.),vec2(1.));
   return coverage.x*coverage.y;
 }
 vec2 groove(vec2 p,vec2 span,float width){
   vec2 w=max(span,vec2(width));
   return -sign(p)*clamp(1.-abs(abs(p)-width)/w,0.,1.)*min(vec2(1.),width/w);
 }
 // Clip the view ray against the five opaque faces of a virtual room.
 // A shade occupies its own plane just behind the glazing.
 vec3 roomLight(vec2 entry,vec2 extent,vec2 ray,vec2 span,float blind,float lamp,float seed){
   float depth=2.25+seed*2.53;
   vec2 endTime=(extent-sign(ray)*entry)/max(abs(ray),vec2(.0001));
   float t=max(0.,min(depth,min(endTime.x,endTime.y)));
   vec2 at=clamp((entry+t*ray)/extent,-1.,1.);
   float sideHit=smoothstep(.93,1.,abs(at.x));
   float ceiling=smoothstep(.91,1.,at.y);
   float floorHit=smoothstep(.91,1.,-at.y);
   vec3 tint=mix(vec3(.037,.055,.073),vec3(.142,.146,.14),seed);
   tint*=.72+.36*ceiling-.46*floorHit-.27*sideHit;
   float rim=max(abs(at.x),abs(at.y));
   tint*=mix(.72,1.,smoothstep(0.,.55,t/depth));
   float lightBar=ceiling*bandCover(t-1.18,.115,span.y+.06)*bandCover(at.x,.63,span.x+.04);
   float bench=bandCover(at.y+.52,.22,span.y+.035)*(1.-sideHit);
   float shadeHeight=entry.y+ray.y*.115;
   float shadePresent=smoothstep(-span.y,span.y,shadeHeight-extent.y*blind);
   float slats=1.-smoothstep(.012,.067,span.y);
   float textile=.87+.13*slats*cos(shadeHeight*132.);
   vec3 shade=mix(vec3(.126,.159,.167),vec3(.34,.309,.248),seed)*textile;
   vec3 emanation=vec3(1.,.658,.388)*lamp;
   tint*=1.-.37*bench;
   tint+=emanation*(.19+.13*at.y+.81*lightBar+.084*(1.-rim))*(1.-.56*bench);
   return mix(tint,shade+emanation*.19,shadePresent);
 }
`

export const cladding=`
 vec4 substrate=texture2D(renderMap,mPos/2.56+drift);
 #ifdef DWELLING
   vec4 fired=texture2D(firedMap,mPos/2.56);
 #endif
 float footprint=max(px.x,px.y);
 float detailing=1.-smoothstep(.14,.73,footprint);
 float granules=1.-smoothstep(.026,.123,footprint);
 vec2 pores=(substrate.rg-.5)*1.55*granules;
 float age=clamp(.19+phaseID*.53+.51*runoff,0.,1.);
 float driftDirt=.57*grime+.43*runoff;
 if(lid){
   // Coated metal coping and a draining perimeter around a rolled roof.
   float border=min(nearEdge.x,nearEdge.y);
   #ifdef ROUND_TOWER
     border=(.424-length(mPos/mSize-.5))*min(mSize.x,mSize.y);
   #endif
   vec2 across=fract(mPos/vec2(1.,4.5)+.5)-.5;
   vec2 line=across*vec2(1.,4.5);
   float lap=max(bandCover(line.x,.021,px.x),bandCover(line.y,.025,px.y))*detailing;
   float coping=1.-portInset(border,.24,footprint);
   float chase=bandCover(border-.315,.062,footprint);
   float drip=1.-smoothstep(.08,1.03,border);
   float wetRoof=smoothstep(.465,.685,wash.r+.093*drip+.102*grain.r+.04*(substrate.b-.5));
   roofFilm=wetRoof*(1.-coping)*smoothstep(3.2,5.9,min(mSize.x,mSize.y));
   vec2 ripples=(wash.bg-.5)*.074+(grain.rg-.5)*.053;
   vec3 asphalt=mix(vec3(.067,.076,.088),vec3(.234,.215,.185),phaseID);
   asphalt*=.87+.28*substrate.b+.37*(wash.r-.5)-.20*lap-.22*age*drip;
   portTint=mix(asphalt*(1.-.32*wetRoof),portTint*.77,coping)*(1.-.47*chase);
   portRelief=pores*(1.-.76*wetRoof)+ripples+groove(line,px,.022)*.41;
   portM=.023+.39*coping;
   portR=.78-.527*wetRoof-.12*coping;
   portAO=(.81+.19*smoothstep(.05,1.66,border))*(1.-.38*chase);
   // Low utility blocks over the main roof have cooling fans with radial
   // blades below a separate protective grille. Boxes are dimension-tested
   // so no grille overlaps a parapet or repeats on a narrow trim piece.
   #ifndef ROUND_TOWER
   if(mSize.x>3.1&&mSize.y>3.1&&min(mSize.x,mSize.y)<12.&&portFace.x>.5){
     vec2 fanPitch=mSize/max(vec2(1.),floor(mSize/3.15+.4));
     vec2 local=(fract(mPos/fanPitch)-.5)*fanPitch;
     float radius=min(1.10,.335*min(fanPitch.x,fanPitch.y));
     float radial=length(local);
     float ring=bandCover(radial-radius,.092,footprint);
     float duct=1.-portInset(radial,radius-.041,footprint);
     float angleFan=atan(local.y,local.x+.0001);
     float blade=.5+.5*cos(9.*angleFan+radial*2.9);
     float hub=1.-portInset(radial,.23*radius,footprint);
     float grille=bandCover(fract(local.y/.115)*.115-.0575,.012,px.y);
     float caging=bandCover(local.x,.035,px.x);
     vec3 vent=mix(vec3(.016,.018,.019),vec3(.092,.107,.124),blade*detailing);
     vent=mix(vent,vec3(.235,.256,.28),max(hub,max(grille,caging)));
     portTint=mix(portTint,vent,duct);
     portTint=mix(portTint,vec3(.38,.4,.42),ring);
     portRelief+=ring*local/max(.1,radial)*sign(radial-radius)*.43*detailing;
     portAO*=1.-.43*duct;portM+=.27*ring;
   }
   #endif
 }else if(mSize.y<5.||mSize.x<2.7){
   float grille=1.-portInset(abs(fract(mPos.y/.16)-.5),.26,px.y/.16);
   float surround=boxCover(nearEdge-vec2(.18),px)*step(1.21,mSize.y)*step(1.4,mSize.x);
   float serrations=surround*(1.-smoothstep(.035,.22,px.y));
   float fin=bandCover((fract(mPos.x/1.84)-.5)*1.84,.042,px.x);
   portTint*=.87-.46*surround+.23*(grille-.5)*serrations+.31*surround*fin;
   portRelief=pores*.35+vec2(0.,(grille-.5)*.91*serrations);
   portM=.32;portR=.45-.13*coatWet;
   portAO=.9-.15*surround;
 }else{
   // Solar-control glass, precast concrete, ribbon windows and deep
   // masonry openings use different bay widths and reveal depths.
   float styleID=floor(phaseID*4.);
   #ifdef DWELLING
    float widthM=styleID==1.?2.88:3.51,levelM=3.16,lobby=0.;
    vec2 trim=styleID==2.?vec2(.154,.19):vec2(.223,.227);
    float depthM=.177;
    vec3 glass=mix(vec3(.04,.071,.089),vec3(.103,.158,.175),phaseID);
   #elif defined(ROUND_TOWER)
    float widthM=1.67,levelM=3.55,lobby=0.;
    vec2 trim=vec2(.032,.079);
    float depthM=.064;
    vec3 glass=mix(vec3(.034,.061,.082),vec3(.104,.17,.188),phaseID);
   #else
    float widthM=styleID==1.?1.83:1.57,levelM=3.45,lobby=4.2;
    vec2 trim=vec2(styleID==0.?.126:.041,styleID==2.?.189:styleID==1.?.07:.108);
    float depthM=styleID==0.?.16:.083;
    vec3 glass=mix(vec3(.043,.079,.105),vec3(.134,.169,.16),phaseID);
   #endif
   float entrance=step(mPos.y,lobby)*step(.01,lobby);
   trim=mix(trim,vec2(.055,.073),entrance);
   vec2 sizeAbove=vec2(mSize.x,max(mSize.y-lobby,1.));
   vec2 nc=max(vec2(1.),floor(sizeAbove/vec2(widthM,levelM)+.5));
   vec2 bay=sizeAbove/nc;
   bay.y=mix(bay.y,lobby,entrance);
   vec2 cell=(mPos-vec2(0.,lobby))/bay;
   vec2 section=floor(cell);
   vec2 loc=(fract(cell)-.5)*bay;
   vec2 pitch=px/bay;
   float lod=(1.-smoothstep(.23,.79,max(pitch.x,pitch.y)))*(1.-smoothstep(795.,1550.,length(mistRay)));
   float cap=1.-portInset(nearEdge.y,.37,px.y);
   vec2 aperture=bay*(.5-trim);
   float coverage=(1.-2.*trim.x)*(1.-2.*trim.y);
   float darkBase=smoothstep(2.,39.,portFace.w);
   vec3 wall=portTint*(.93+.176*(wash.r-.5)-.15*grime-.16*runoff);
   portRelief=pores;
   portAO=(.69+.31*darkBase)*substrate.a;
   portR=.745-.21*coatWet;
   #ifdef DWELLING
     float clay=step(.708,phaseID);
     vec3 brickColor=mix(vec3(.287,.126,.078),vec3(.452,.285,.163),phaseID);
     wall=mix(wall*(.77+.43*substrate.b),brickColor*(.46+fired.b)-.036*grime,clay);
     wall=mix(wall,vec3(.21,.16,.128),clay*smoothstep(3.,6.,portFace.w)*.13);
     portRelief=mix(portRelief,(fired.rg-.5)*1.55,clay);
     portAO*=mix(1.,fired.a,clay);
   #else
     wall*=mix(.55,.99,step(1.5,styleID));
     portM=.22;portR=.5-.115*coatWet;
   #endif
   vec3 interior=glass;
   portPane=coverage;
   if(lod>.002){
     vec3 V=normalize(vViewPosition);
     vec2 ray=-vec2(dot(V,portU),dot(V,portV))/max(.13,abs(dot(V,normalize(vNormal))));
     vec2 outside=aperture-abs(loc);
     float hole=boxCover(outside,px);
     float opening=boxCover(outside+.049,px);
     // The plaster return and the window frame occupy different planes.
     vec2 panePos=loc+ray*depthM;
     vec2 inside=aperture-abs(panePos);
     float jamb=hole*(1.-boxCover(inside,px));
     float casing=hole*boxCover(inside,px);
     float pane=hole*boxCover(inside-.066,px);
     float bead=hole*(boxCover(inside-.055,px)-boxCover(inside-.081,px));
     float frame=casing-pane;
     vec2 framePlane=loc+ray*(depthM-.036);
     float post=bandCover(framePlane.x,.028,px.x);
     float rail=bandCover(framePlane.y-aperture.y*.58,.033,px.y);
     float windowID=bayRandom(section,phaseID);
     float groupID=bayRandom(vec2(floor(section.x*.34),section.y),phaseID*.633+.091);
     float blindID=bayRandom(section.yx+vec2(5.,15.),phaseID);
     float horizontal=step(inside.y,inside.x);
     vec2 toward=-sign(panePos)*vec2(1.-horizontal,horizontal);
     vec2 joint=vec2(0.);
     float seamShade=0.;
     float frameDark=0.;
     vec2 faceD=bay*.5-abs(loc);
     vec2 distanceGrid=-sign(loc)*faceD;
     #ifdef DWELLING
       // Window sills cast a narrow occlusion stripe. Water drains down
       // the reveal corners as streaks rather than coating every pane.
       float edgeX=1.-portInset(abs(loc.x),aperture.x+.088,px.x);
       float sill=bandCover(loc.y+aperture.y+.066,.056,px.y)*edgeX;
       float fall=1.-smoothstep(.01,.56,-loc.y-aperture.y);
       float under=step(loc.y,-aperture.y)*edgeX*fall;
       float stains=bandCover(outside.x,.093,px.x)*under*runoff;
       wall=mix(wall*(1.-.39*under-.46*stains),vec3(.48,.453,.397),sill);
       portRelief.y+=edgeX*.41*groove(vec2(0.,loc.y+aperture.y+.066),px,.056).y;
       float apronLine=bandCover(faceD.y,.073,px.y);
       wall*=1.-.15*apronLine;
       seamShade=apronLine;
       joint=vec2(0.,groove(distanceGrid,px,.049).y);
       rail*=step(.655,phaseID);
       frameDark=step(.4,phaseID);
     #else
       float beam=bandCover(faceD.y,.032,px.y);
       float pier=bandCover(faceD.x,.024,px.x);
       float strip=step(.5,styleID)*step(styleID,1.5);
       float spine=step(2.5,styleID)*step(mod(section.x,6.),.1);
       float lidBand=bandCover(faceD.y,bay.y*trim.y*.68,px.y);
       wall=mix(wall,wall*vec3(.46,.56,.61),lidBand*(.48+.49*strip));
       wall*=1.-.38*beam-.34*pier;
       joint=groove(distanceGrid,px,.026);
       seamShade=max(beam,pier);
       post*=max(spine,.08);
       rail*=.4+.6*entrance;
       frameDark=.65;
       #ifndef ROUND_TOWER
         // A wider precast pier every six bays on office masonry fronts.
         float pilaster=spine*(1.-portInset(abs(loc.x),.234,px.x));
         pane*=1.-pilaster;
         wall=mix(wall,portTint*.82,pilaster);
         frame+=pilaster;
       #endif
     #endif
     float innerBars=max(post,rail);
     float bars=innerBars*pane;
     pane*=1.-innerBars;
     vec3 anodized=mix(vec3(.349,.346,.327),vec3(.083,.092,.104),frameDark);
     vec3 frameColor=mix(anodized,vec3(.017,.023,.026),bead);
     wall=mix(wall,anodized,.47*(opening-hole));
     wall=mix(wall,wall*.51,jamb);
     wall=mix(wall,frameColor,min(1.,frame+bars));
     float innerDistance=min(inside.x,inside.y);
     float recessAO=.43+.57*smoothstep(.0,.195,innerDistance);
     portAO*=mix(1.,1.-.24*seamShade-.38*jamb-.21*bead,lod);
     portAO*=mix(1.,recessAO,lod*pane);
     portM=mix(portM,.47,min(1.,frame+bars));
     portR=mix(portR,.33+.08*grime,min(1.,frame+bars));
     vec2 outerGradient=-sign(loc)*vec2(1.-step(outside.y,outside.x),step(outside.y,outside.x));
     vec2 edgeBevel=(opening-hole)*outerGradient*.71;
     vec2 frameBevel=groove(vec2(framePlane.x,framePlane.y-aperture.y*.58),px,.028)*bars;
     portRelief+=lod*(.32*joint+edgeBevel+jamb*toward*1.25+frameBevel*.86+bead*toward*.39);
     float heat=smoothstep(.821,.936,groupID)*smoothstep(.14,.68,windowID);
     float blind=1.13-1.82*smoothstep(.38,.975,blindID);
     vec3 room=roomLight(panePos,aperture,ray,px,blind,heat,windowID);
     float foreground=1.-smoothstep(.08,.49,footprint);
     vec3 behind=mix(glass*(.46+.61*windowID),room,foreground*.69);
     interior=mix(interior,behind,lod);
     totalEmissiveRadiance+=(vec3(.012,.017,.023)+heat*vec3(.177,.098,.044))*lod*pane;
     // The low-frequency bend belongs to individual glass units. Only
     // small changes to the reflection normal are needed on each pane.
     vec2 glazing=vec2(windowID-.5,blindID-.5)*.019+.011*panePos/aperture;
     glazing+=vec2(wash.r-.5,wash.g-.5)*.022;
     portRelief=mix(portRelief,glazing,lod*pane);
     portPane=mix(coverage,pane,lod);
   }
   portPane*=1.-cap;
   portTint=mix(wall,interior,portPane);
   portM=mix(portM,.018,portPane);
   portR=mix(portR,.124+.052*runoff+.24*(1.-lod),portPane);
 }
 portTint*=1.-.066*grime-.081*coatWet;
 portR+=.121*(grain.r-.5)+.071*grime;
`


// Square hips use per-face tangents along the eave and upslope. The colour
// palette already distinguishes clay and sheet-metal roofs in the city.
export const pitchedProject=`
 if(normal.y>0.){
   bool alongZ=abs(normal.x)>.5;
   vec3 rise=portBasis*vec3(-sign(normal.x)*.5,1.,-sign(normal.z)*.5);
   float width=alongZ?portSize.z:portSize.x;
   float slopeLength=length(rise);
   portUV=vec4(alongZ?portLoc.z:portLoc.x,(position.y+.5)*slopeLength,width,slopeLength);
   portV=normalize(mat3(modelViewMatrix)*rise);
 }
`

export const pitched=`
 if(portFace.x<0.){
    portTint*=.31;portAO=.76;
 }else{
   vec4 grit=texture2D(renderMap,mPos/2.56+drift);
   float along=1.-smoothstep(.052,.28,px.x);
   float vertical=1.-smoothstep(.061,.36,px.y);
   float clay=smoothstep(.024,.116,portTint.r-portTint.g);
   vec2 moduleM=mix(vec2(.53,2.45),vec2(.267,.355),clay);
   vec2 edge=(fract(mPos/moduleM+.5)-.5)*moduleM;
   float phaseX=6.2831853*mPos.x/moduleM.x;
   float tone=bayRandom(floor(mPos/moduleM),phaseID)-.5;
   float overlap=bandCover(edge.y,.018,px.y)*vertical;
   float upright=bandCover(edge.x,.014,px.x)*along;
   float ridge=nearEdge.x-.5*mSize.x*mPos.y/mSize.y;
   float hip=1.-portInset(ridge,.174,max(px.x,px.y));
   float drip=1.-portInset(mPos.y,.12,px.y);
   float wavy=sin(phaseX)*along;
   vec2 ribs=groove(edge,px,.014);
   portRelief=(grit.rg-.5)*.11+ribs*vec2(-.78*along,.32*vertical);
   portRelief.x+=clay*.37*wavy;
   portRelief.y+=clay*.087*vertical;
   portRelief=mix(portRelief,vec2(.45*sign(mPos.x-.5*mSize.x),-.12),hip*along);
   float value=.91+.14*grit.b+.26*(wash.r-.5)+tone*.244*min(along,vertical);
   portTint*=value*(1.-.26*overlap-.112*clay*upright-.18*drip-.21*runoff);
   portTint*=1.+.24*hip+.07*clay*wavy;
   portAO=1.-.37*overlap-.14*upright*clay;
   portM=mix(.42,.017,clay);
   portR=mix(.46,.702,clay)-.23*coatWet+.126*(grain.r-.5);
   roofFilm=coatWet*(.54-.29*clay)*(1.-.63*hip);
 }
`
