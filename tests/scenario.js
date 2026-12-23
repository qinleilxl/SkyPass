
// Compiled only for the local simulation test. Drive the same input channels as the keyboard.
window.trial=function(spec,game,style='pilot'){
 select(spec);mission(game);start();powerSwitch()
 const controls=()=>{keys={};stick=[0,0]}
 let ticks=0
 for(;ticks<26500&&phase==='play';ticks++){
   controls()
   const p=pilot
   if(p.stage==='park')powerSwitch()
   else if(p.stage==='hold'||p.stage==='roll'){keys.ShiftLeft=true;keys.KeyW=p.speed>69}
   else if(!airborne()||p.home){}
   else if(p.gearTarget)action('KeyG')
   else if(!p.sortie){}
   else if(style==='rtb')returnFlight()
   else if(style==='dive'){keys.KeyS=true}
   else if(style==='miss'){}
   else if(game===0){
     const dst=route[p.progress].clone().sub(pos),r=Math.hypot(dst.x,dst.z)
     const q=turn(Math.atan2(dst.x,-dst.z)-p.yaw)
     const pitch=Math.atan2(dst.y,r)
     const alpha=clamp(q*2.24-p.turn*.54,-1,1)
     stick=[alpha,clamp(pitch*1.32,-1,1)]
   }else if(game===1){
     if(focus){
      const dst=focus.pos.clone().sub(pos),r=Math.hypot(dst.x,dst.z)
      const q=turn(Math.atan2(dst.x,-dst.z)-p.yaw)
      stick=[clamp(q*2.42-p.turn*.62,-1,1),clamp(Math.atan2(dst.y,r)*1.3,-1,1)]
      if(p.lock===1&&p.cd===0)action('KeyF');keys.Space=true
      keys.KeyX=r<700
     }
   }
   step(1/90)
   if(style==='miss'&&respawns>0)break
 }
 return {point:pos.toArray().map(round),leg:pilot.leg,s:pilot.stage,spec,game,style,t:pilot.t,progress:pilot.progress,hp:pilot.hp,wave:pilot.wave,respawns,phase,cause:$('headline').textContent}
}
window._sky=scene
window.audit=(i,style)=>{
 select(i);mission(style==='blade'||style==='dart'?1:2);start();powerSwitch()
 let fired=false,trigger=0
 for(let j=0;j<3650&&phase==='play';j++){
   let p=pilot
   keys={}
   if(p.stage==='hold'||p.stage==='roll'){keys.ShiftLeft=true;keys.KeyW=p.speed>68}
   else if(airborne()&&p.gearTarget)action('KeyG')
   else if(p.sortie){
     if(!fired){
       if(style==='blade')action('KeyB')
       if(style==='turn'){keys.KeyQ=true;stunt()}
       if(style==='roll'){keys.KeyA=true;stunt()}
       if(style==='loop'){keys.KeyW=true;stunt()}
       fired=true;trigger=j
     }
     if(style==='blade'){keys.ShiftLeft=true;if(p.cuts||j-trigger>415)break}
     if(style==='dart'){if(!p.release&&p.spent===0&&p.lock===1)action('KeyF');if(p.progress||j-trigger>500)break}
     if(style==='loop'||style==='turn'||style==='roll')if(j-trigger>690)break
   }
   step(1/90)
 }
 return [i,style,phase,pilot.progress,pilot.spent,pilot.cuts||0,round(pilot.yaw*deg),round(pilot.pitch*deg),round(pos.y),round(pos.x),round(pos.z),pilot.hp]
}

// Fixed-clock, subpixel tracking test. A 10 mm lateral move at aircraft distance
// has effectively no parallax on the far breakwater or hangar roofs.
window.shimmer=()=>{
 phase='probe';view=0
 const w=renderer.domElement.width,h=renderer.domElement.height,gl=renderer.getContext(),reports=[]
 for(const plane of planes)plane.root.visible=false
 rings(-1,0);fx.clear();ord.clear();bots.forEach(b=>b.g.visible=false)
 for(const [name,x,y,z,tx,ty,tz] of [['coast',-40,220,850,-960,4,-2360],['apron',0,98,2850,-113,4,1230]]){
   const prev=new Uint8Array(w*h*4),next=prev.slice()
   let n=0,sum=0,high=0,peak=0
   camera.fov=36;camera.up.set(0,1,0);camera.updateProjectionMatrix()
   for(let i=0;i<=12;i++){
     camera.position.set(x+.011*i,y,z)
     camera.lookAt(tx+.011*i,ty,tz)
     land(24,camera,V(0,328,680),V(0,0,-1));present(camera,pilot,view)
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,next)
     if(i)for(let j=0;j<w*h*4;j+=4){
      const d=abs(next[j]-prev[j]);peak=max(peak,d);sum+=d;n++;if(d>24)high++
     }
     prev.set(next)
   }
   reports.push({name,high,peak,mad:sum/n})
 }
 return reports
}
window.gearPose=(i,tr,gear,side)=>{
 select(i);mission(2);start()
 const p=pilot
 p.gear=gear;p.gearTarget=gear;p.travel=tr;p.stage=side?'air':'taxi';p.axis=.32;p.canopy=0;p.power=1;p.speed=23
 view=3;t=22;dt=0;pos.y=side?73:wheelHeight();fly()
 land(t,camera,pos,dir,phase==='play'?pilot.trackSpeed??pilot.speed:0,phase==='play'?pilot:null,id,view);present(camera,pilot,view)
 phase='probe'
 const check=[]
 for(const ob of craft.root.children)if(ob.userData.hub){
    const {bind,axle,expected}=ob.userData.hub
    const hub=bind.clone().applyMatrix4(ob.matrix)
    check.push([ob.name,hub.distanceTo(axle),gear===1?hub.distanceTo(expected):0])
 }
 return check
}

window.flight3=(i,alt=1090,spd=165)=>{
 select(i);mission(2);start()
 Object.assign(pilot,{stage:'air',sortie:true,power:1,speed:spd,gear:0,gearTarget:0,canopy:0,thrust:.84})
 pos.set(0,alt,-1140);t=21;dt=0;fly()
}
window.allFigures=()=>{
 let frameLimit=0,log=[],rejected=[],total=0,worst=0,stepAngle=0,low=10000,maxBank=0,maxCamera=0
 for(let i=0;i<2;i++)for(let f of figures)for(let sign of [-1,1]){
   window.flight3(i)
   let {path,message}=inspectMove(f.key,sign)
   if(!perform(f.key,sign)){rejected.push([i,f.key,sign,message]);continue}
   const p=pilot,start=pos.clone()
   let last=new T.Quaternion().setFromEuler(bodyAngles(p)),lastCam=camera.quaternion.clone()
   let j=0,end=0
   while(phase==='play'&&p.loop&&j++<1700){
     step(1/90)
     const q=new T.Quaternion().setFromEuler(bodyAngles(p))
     const da=q.angleTo(last)
     if(!Number.isFinite(da)||da>.15){log.push([i,f.key,sign,j,'angle',da]);break}
     stepAngle=max(stepAngle,da)
     last=q
     low=min(low,pos.y-terrain(pos.x,pos.z))
     if(j%3===0){
       rigcam.update(camera,p,pos,dir,view,i,1/30)
       maxCamera=max(maxCamera,lastCam.angleTo(camera.quaternion))
       camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
       for(const v of [V(0,0,11),V(0,0,-11),V(i?12.5:9.4,i?1.35:0,i?-10.2:-6.73),V(i?-12.5:-9.4,i?1.35:0,i?-10.2:-6.73)]){
         v.applyQuaternion(q).add(pos).project(camera)
         frameLimit=max(frameLimit,abs(v.x),abs(v.y))
       }
       lastCam.copy(camera.quaternion)
       const up=V(0,1,0).applyQuaternion(camera.quaternion)
       maxBank=max(maxBank,abs(up.x*cos(p.yaw)+up.z*sin(p.yaw)))
       if(!(up.y>.1)){log.push([i,f.key,sign,j,'camera',up.y]);break}
     }
   }
   end=pos.distanceTo(start.add(V(...path.at(-1).slice(0,3))))
   if(phase!=='play'||p.loop||p.bank||p.pitch||!(end<7)||!Number.isFinite(p.gLoad))log.push([i,f.key,sign,phase,round(end)])
   worst=max(end,worst)
   total++
 }
 phase='probe'
 return {log,rejected,total,worst,low,stepAngle,maxCamera,frameLimit}
}
window.fight3=(i,side=1,range=1000,lockedNow=false)=>{
 flight3(i,690,177)
 mission(1);deploy()
 const b=bots[0]
 b.pos.copy(pos).add(V(range*side*.24,0,-range))
 b.base=pos.y;b.heading=side*1.12;b.age=.6;b.vel.set(79*side,0,-17);b.wait=3
 bots[1].pos.copy(pos).add(V(1450,111,320))
 if(lockedNow){focus=b;pilot.lock=1;return}
 for(let j=0;j<120&&pilot.lock<1;j++)step(1/90)
}
window.cases3=()=>{
 const shots=[]
 for(const i of [0,1])for(const side of [-1,1])for(const which of (i?['Space','KeyF','KeyB','R']:['Space','KeyF'])){
   fight3(i,side,1280)
   const p=pilot
   if(p.lock<1)throw Error('no lock')
   const a=pos.distanceTo(bots[0].pos)
   if(which==='Space')keys.Space=true
   action(which==='R'?'KeyB':which)
   let elapsed=0
   for(let j=0;j<405&&phase==='play';j++){
     if(which==='R'&&j===12)action('KeyR')
     step(1/90)
     if(p.progress&&!elapsed)elapsed=p.t
     if(!p.dash&&elapsed||which==='R'&&j===84)break
   }
   if(!(which==='R'?(!p.cuts&&!p.progress&&!p.dash):which==='KeyB'?p.cuts===1&&!p.dash:p.progress===1)||phase!=='play')throw Error(JSON.stringify([i,side,which,p.progress,p.cuts,phase,p.lock,!!p.dash]))
   shots.push([i,side,which,round(a),round(elapsed*100)/100])
 }
 for(let r of [29,50,95,150,350,670,1240,1780])for(let side of [-1,1]){
   fight3(1,side,r,true)
   action('KeyB')
   for(let j=0;j<105;j++)step(1/90)
   if(pilot.cuts!==1||pilot.hp<90||pilot.dash||phase!=='play')throw Error(JSON.stringify(['blade sweep',r,side,pilot.progress,pilot.cuts,pilot.hp,phase,pos.distanceTo(bots[0].pos)]))
 }
 phase='probe';return shots
}
window.combatPic=(i,which,time)=>{
 window.fight3(i,1,1200)
 dt=1/60
 if(which==='Space')keys.Space=true
 if(which!=='none')action(which)
 for(let j=0;j<round(time*60);j++){t+=dt;fly()}
 land(t,camera,pos,dir,phase==='play'?pilot.trackSpeed??pilot.speed:0,phase==='play'?pilot:null,id,view);present(camera,pilot,view)
 phase='photo'
 return [pilot.lock,pilot.progress,pilot.cuts,pilot.flash,pilot.dash?.u,pilot.dash?.exit]
}

// Frame stepping for the local capture only. Each shot runs the game's
// normal flight integrator, camera, world, weapons and HUD together.
const composite=document.createElement('canvas')
window.dyn=()=>{
 const result=[]
 for(const id of [0,1]){
  for(const dir of ['w','s','d','n','x','up']){
    flight3(id,980,id?209:164);advanced=false
    if(dir==='w'||dir==='s'||dir==='d')keys['Key'+dir.toUpperCase()]=true
    if(dir==='x'){keys.KeyX=true;keys.KeyW=true}
    if(dir==='up')keys.ShiftLeft=true
    let peak=0,red=false
    for(let j=0;j<(dir==='up'?1180:dir==='x'?550:186);j++){
     step(1/90);peak=max(peak,pilot.stall);red||=pilot.overheat
     if(phase!=='play')break
    }
    if(phase!=='play')throw Error('wrong '+dir+phase)
    result.push([id,dir,round(pilot.speed),round(pos.y),+peak.toFixed(2),red,round(pilot.energy*100)])
  }
 }
 flight3(0)
 perform('roll',1)
 for(let j=0;j<68;j++)step(1/90)
 perform('loop',-1)
 for(let j=0;j<105;j++){keys.KeyD=true;step(1/90)}
 keys={};for(let j=0;j<751;j++)step(1/90)
 if(pilot.figures!==2||pilot.loop||abs(pos.x)<50||phase!=='play')throw Error('blend '+pilot.figures+' '+pos.x)
 phase='photo'
 return result
}
window.qaQuick=(i,m)=>{
 select(i);mission(m);start(false)
 return [pilot.stage,pilot.sortie,pilot.t,pilot.gear,phase]
}

window.survey=(x,y,z,bank=0)=>{
 flight3(0,y,184);pos.set(x,y,z);pilot.bank=bank;rigcam.reset()
 t=32;dt=.012;fly();land(t,camera,pos,dir,184,pilot,id,view);present(camera,pilot,view)
 const a=[phase,renderer.info.render.triangles,renderer.info.render.calls]
 phase='photo';return a
}
window.damageQA=()=>{
 const a=V(560,15,-1730),b=V(483,15,-1730)
 if(!blocksSight(a,b)||!hitStructure(a,b,150,fx)||blocksSight(a,b))throw Error('destruction')
 resetStructures()
 const s=V(0,23,-4020),e=V(0,23,-4150)
 if(!blocksSight(a,b)||blocksSight(s,e)||!blocksSight(s.setY(48),e.setY(48)))throw Error('collision')
 return true
}
window.act8=(id,j,cap=200,screenshot=false)=>{
 select(id);const op=stories[j];mission(op.mode);episode=op;start(false)
 const p=pilot
 for(let i=0;i<cap*90&&phase==='play';i++){
   keys={};stick=[0,0]
   if(j===0){keys.ShiftLeft=p.stage!=='air';if(airborne()&&p.gearTarget)action('KeyG')}
   else if(j===1){
     const dst=route[p.progress].clone().sub(pos)
     const r=Math.hypot(dst.x,dst.z),q=turn(atan2(dst.x,-dst.z)-p.yaw)
     stick=[clamp(q*2.24-p.turn*.54,-1,1),clamp(atan2(dst.y,r)*1.32,-1,1)]
   }else if(j===6&&i>140&&abs(p.trackOffset)>1)stick=[-Math.sign(p.trackOffset),0]
   else if(op.mode===1&&focus){
      const dst=focus.pos.clone().sub(pos),r=Math.hypot(dst.x,dst.z)
      const q=turn(Math.atan2(dst.x,-dst.z)-p.yaw)
      stick=[clamp(q*2.42-p.turn*.62,-1,1),clamp(Math.atan2(dst.y,r)*1.3,-1,1)]
      if(p.lock===1&&p.cd===0)action('KeyF');keys.Space=true
      keys.KeyX=r<700&&p.speed>121
   }
   step(1/90)
 }
 const result=[phase,id,j,p.progress,respawns,round(p.t),p.convoy?.hp,round(p.slotTime||0),pos.toArray().map(round),$('headline').textContent]
 if(screenshot&&phase==='play'){
   dt=0;t=p.t;rigcam.reset();fly();land(t,camera,pos,dir,p.speed,p,id,view);present(camera,pilot,view);phase='photo'
 }
 return result
}

window.missedDeck=i=>{
 act8(i,6,0)
 for(let j=0;j<3000&&phase==='play';j++)step(1/90)
 return [phase,$('headline').textContent,round(pos.x)]
}

window.measureScale=()=>{
 const sizes=[]
 for(let i=0;i<2;i++){
  select(i);mission(2);start(false)
  const b=new T.Box3(),q=craft.root
  craft.animate(0,0,0,0,0,0,pilot)
  q.updateMatrixWorld(true)
  for(let o of q.children)if(o.isMesh&&o.geometry.attributes.surface&&o.visible){
    const g=o.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    b.union(g.boundingBox.clone().applyMatrix4(o.matrix))
  }
  sizes.push([b.min.toArray(),b.max.toArray(),b.getSize(V()).toArray()].map(a=>a.map(x=>+x.toFixed(2))))
 }
 return sizes
}
window.scaleScene=k=>{
 select(0);mission(2);start(k===0||k===4);view=0
 if(k===0)pos.set(0,wheelHeight(),2584)
 if(k===1)pos.set(560,45,-1890)
 if(k===2)pos.set(0,42,-2200)
 if(k===3)pos.set(0,90,-3690)
 if(k===4)pos.set(0,wheelHeight(),1980)
 t=15;dt=1/60;quality=1;camera.up.set(0,1,0);rigcam.reset();fly()
 if(k===4){camera.position.copy(pos).add(V(13,4,20));camera.fov=57;camera.lookAt(pos.clone().add(V(-6,2,-5)));camera.updateProjectionMatrix();camera.updateMatrixWorld();ctx.clearRect(0,0,width,height)}
 land(t,camera,pos,dir,pilot.speed,pilot,id,view)
 present(camera,pilot,view)
 const a=composite.getContext('2d')
 composite.width=width;composite.height=height
 a.drawImage(renderer.domElement,0,0,width,height);a.drawImage($('hud'),0,0,width,height)
 phase='photo'
 return composite.toDataURL('image/jpeg',.95).split(',')[1]
}

window.surfaceCheck=()=>{
 const result=[]
 for(let i of [0,1])for(let sign of [1,-1]){
  window.flight3(i,570,212)
  const name=i?'f2':'aileron'
  let vals=[]
  for(let j=0;j<252;j++){
    keys[sign===1?'KeyD':'KeyA']=j<111
    step(1/90)
    const p=pilot
    craft.animate(p.t,p.roll,p.lift,p.trim,p.boost,p.brake,p)
    let d=['L','R'].map(tag=>{
      let m=craft.root.getObjectByName(name+tag+'_0'),g=m.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      let v=g.boundingBox.getCenter(V()),y=v.y
      return Math.round((v.applyMatrix4(m.matrix).y-y)*1000)
    })
    if(![...d,p.servoRoll,p.servoPitch,p.servoAir,p.servoCamber,p.servoFlex].every(Number.isFinite))throw Error('nonfinite')
    vals.push([j,...d,round(100*p.servoRoll),round(p.servoFlex*1000),round(p.bank*deg)])
  }
  result.push([i,sign,...[20,88,135,251].map(j=>vals[j])])
  if(sign*vals[20][3]<45||sign*(vals[20][2]-vals[20][1])<37||abs(vals[251][3])>6||sign*vals[135][3]>-45)throw Error(JSON.stringify(result))
 }
 return result
}
window.sweep9=()=>{
 const counts=[0,0],motions=[]
 for(let i of [0,1])for(let f of figures)for(let sign of [-1,1]){
  window.flight3(i,1090,165)
  if(!perform(f.key,sign))throw Error('rejected '+f.key)
  const names=i?['f0','f1','f2','f3','f4','slat']:['canard','aileron','flap','rudder','spoiler']
  const parts=names.flatMap(name=>['L','R'].map(tag=>{
    const m=craft.root.getObjectByName(name+tag+'_0')
    if(!m)throw Error(name+' missing')
    return m
  }))
  let peak=0,change=0,driven=new Set()
  const theta=parts.map(()=>0)
  for(let tick=0;pilot.loop&&tick<1800;tick++){
   step(1/90)
   if(tick%3)continue
   const p=pilot
   craft.animate(p.t,p.roll,p.lift,p.trim,p.boost,p.brake,p)
   for(let [j,m] of parts.entries()){
    const q=new T.Quaternion().setFromRotationMatrix(m.matrix).normalize()
    const angle=q.angleTo(new T.Quaternion())*deg
    if(!Number.isFinite(angle)||angle>31||!m.matrix.elements.every(Number.isFinite))throw Error(m.name+' '+angle)
    if(angle>.8)driven.add(m.name)
    peak=max(peak,angle);change=max(change,abs(angle-theta[j]))
    theta[j]=angle
   }
  }
  if(pilot.loop||phase!=='play'||peak<1||change>13)throw Error('figure '+f.key+' '+[peak,change])
  counts[i]++
  motions.push([i,f.key,sign,+peak.toFixed(2),+change.toFixed(2),driven.size])
 }
 return {counts,motions}
}
window.portSurvey=(k,env)=>{
 const sites=[
  [-350,1110,480,90,0,-2490,61],[-330,403,-1510,680,8,-2430,60],
  [-860,550,-3780,-190,4,-1840,72],[517,250,40,-101,0,-1010,69],
  [0,54,-1332,650,37,-2440,64],[560,55,-1980,560,24,-2410,68],
  [-46,78,-739,27,51,-1450,66],[820,880,-2940,0,0,1540,78],
  [-113,68,-2045,-339,12,-1650,55],[320,227,-4865,177,7,-3800,67],
  [0,2040,-2290,0,0,-2290.1,86],[423,177,-6780,-431,1,-7730,59],
  [131,185,-534,640,21,-1630,61],[0,69,-1992,0,29,-2900,68],
  [0,106,407,0,48,-717,59],[0,720,-4100,650,20,-5010,64],
  [-140,6.06,-283,-143,6.85,-333,68],[-150,6.3,-603,-161,7.7,-673,63],
  [143,7.4,-1126,130,9.85,-1155,66],[-117,7.3,-573,-128,9.7,-608,69],
  [-56,16.2,-322,-122,9.7,-476,70],[-140,6.7,-441,-157,7.2,-466,75],
  [559,7.1,-1962,558,8.4,-2230,69],[17,6.5,2539,-5,6.6,2487,69]
 ]
 if(!k){select(0);mission(2);start(false)}
 let [x,y,z,tx,ty,tz,f]=sites[k]
 phase='photo';craft.root.visible=false;pos.set(x,y,z);fx.clear()
 camera.position.set(x,y,z);camera.up.set(0,1,0);camera.lookAt(tx,ty,tz)
 camera.near=3;camera.fov=f;camera.updateProjectionMatrix();camera.updateMatrixWorld()
 land(37,camera,pos,dir,0);present(camera)
 return [renderer.domElement.toDataURL('image/jpeg',.945).split(',')[1],renderer.info.render.triangles,renderer.info.render.calls,terrain(x,z)]
}

window.coastReport=()=>scene.userData.coastAudit

window.wetTest=()=>{
 const rows=[]
 for(let i of [0,1])for(let side of [-1,1]){
   flight3(i,12,i?320:260)
   const p=pilot
   const set=(depth)=>{
     p.bank=side*.79;p.pitch=p.alpha=p.spin=p.rollRate=p.trim=p.drift=0;p.servoFlex=0
     pos.set(0,0,-1590)
     const v=V(-side*(i?12.5:9.36),i?1.33:0,i?-10.18:-6.74).applyEuler(new T.Euler(-.016,PI,p.bank,'YXZ'))
     pos.y=-v.y-depth
   }
   set(.32)
   let speed=p.speed
   for(let j=0;j<11;j++){
    p.t+=1/90;pos.z-=p.speed/90
    if(checkHull(p,1/90))throw Error('lost during graze')
   }
   if(p.grazes!==1||p.speed>=speed||p.wetSide!==side)throw Error('side or drag')
   t=42;dt=0;rigcam.reset();fly()
   land(t,camera,pos,dir,p.speed,p,id,view)
   present(camera,pilot,view)
   const img=renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
   keys.KeyW=true
   for(let j=0;j<40;j++)step(1/90)
   keys={}
   if(phase!=='play'||p.wetLoad>0||pos.y<8)throw Error('failed recovery '+[phase,p.wetLoad,pos.y])
   const up=pos.y
   set(.1)
   let reason
   for(let k=0;k<90&&!reason;k++)reason=checkHull(p,1/90)
   if(reason!=='机翼持续入水')throw Error('no immersion fail '+reason)
   p.wetLoad=0;set(1.23)
   if(checkHull(p,1/90)!=='机翼入水过深')throw Error('no depth fail')
   set(0);pos.y=1
   if(checkHull(p,1/90)!=='机身触海')throw Error('no hull fail')
   set(0);pos.z=1550;pos.y+=3.9
   if(checkHull(p,1/90)!=='撞击地面')throw Error('no terrain fail')
   rows.push([i,side,up,img])
 }
 phase='photo';return rows
}

// Recheck the rendered instance matrices independently of the plot generator.
// Compare each lowest floor to the terrain at its corners and at the core.
// Some towers are stacked. Only their base touches the ground.
window.coastMetrics=()=>{
 let checked=0,sky=0,water=0,lowest=1e9,worst=-1e9
 const m=new T.Matrix4(),v=V()
 for(const mesh of scene.children){
   if(!mesh.userData.cityBlock)continue
   for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,m)
     const [x,y,z]=v.set(0,-.5,0).applyMatrix4(m).toArray()
     if(y>terrain(x,z)+3.9)continue
     checked++
     let diff=-1e6
     for(let [a,b] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[0,0]]){
       v.set(a,-.5,b).applyMatrix4(m)
       const ground=terrain(v.x,v.z)
       lowest=Math.min(lowest,ground)
       diff=Math.max(diff,v.y-ground)
       if(ground<=0)water++
     }
     worst=Math.max(worst,diff)
     if(diff>.04)sky++
   }
 }
 let access=[]
 for(let [x,z] of [[-265,2530],[-229,-635],[260,-1325],[-310,-1700],[-607,-2561],[720,-4660],[-1060,-5680],[738,-2200]]){
   let gap=0,height=1e6
   for(let i=0;i<=160;i++){
      let h=terrain(x+i*Math.sign(x),z)
      if(h<=0)gap++
      height=Math.min(height,h)
   }
   access.push({x,z,gap,height})
 }
 return {checked,water,sky,lowest,worst,access}
}

window.wetDynamics=()=>{
 const result=[]
 for(let i of [0,1])for(let side of [-1,1]){
   flight3(i, i?7.95:6.49,i?320:260)
   const p=pilot
   pos.z=-1692
   p.bank=side*.795;p.axis=side*.73;p.lift=.033
   let minY=999,count=0
   for(let tick=0;tick<105;tick++){
    stick=tick<21?[side*.73,.035]:[0,0];keys.KeyW=tick>=21&&tick<81
    step(1/90)
    if(phase!=='play')throw Error('flight interrupted '+[i,side,tick,phase,p.wetLoad,pos.y])
    minY=Math.min(minY,pos.y)
    if(p.grazeTime===p.t)count++
   }
   if(!count||p.wetLoad!==0||p.grazes!==1||p.wetSide!==side||pos.y<26)throw Error('unexpected graze or recovery '+[i,side,p.grazes,count,p.wetLoad,pos.y])
   result.push({i,side,count,minY,up:pos.y})
   keys={};stick=[0,0]
 }
 phase='photo';return result
}
window.micTake=async()=>{
 const seconds=9
 window.moment=0
 window.AudioContext=class extends OfflineAudioContext{
  constructor(){super(2,seconds*48000,48000);window.offline=this}
  get currentTime(){return window.moment}
  resume(){return Promise.resolve()}
 }
 select(0);mission(2);start(false)
 pos.set(0,327,70)
 const frames=[]
 for(let j=0;j<seconds*60;j++){
   window.moment=j/60
   view=j>=270?1:0
   const n=j%270
   keys.Space=n>=26&&n<=112||n>=148&&n<158||n>=185&&n<=215
   t=pilot.t;dt=1/60
   const old=pilot.gun
   fly()
   if(pilot.gun>old)frames.push(j)
   if(phase!=='play')throw Error('sound flight '+phase)
 }
 phase='photo'
 const b=await offline.startRendering(),x=b.getChannelData(0),y=b.getChannelData(1)
 const a=new Int16Array(2*x.length)
 let peak=0
 for(let i=0;i<x.length;i++){
   if(!Number.isFinite(x[i]+y[i]))throw Error('audio error')
   a[i*2]=x[i]*32767;a[i*2+1]=y[i]*32767
   peak=Math.max(peak,Math.abs(x[i]),Math.abs(y[i]))
 }
 let s='',bytes=new Uint8Array(a.buffer)
 for(let j=0;j<bytes.length;j+=32768)s+=String.fromCharCode(...bytes.subarray(j,j+32768))
 return [btoa(s),peak,frames]
}
// Check for spurious dark pixels on a neutral background.
window.tail13=(ship,frame,power,save)=>{
 if(!frame){
   select(ship);mission(2);start(false);phase='play';view=0;keys={}
   pilot.pitch=0;pilot.yaw=0;pilot.speed=403;pilot.thrust=1;pilot.t=26
   pos.set(0,1985,-15700);dt=0;t=26;fly();phase='photo'
 }
 t=26+frame/60
 pilot.boost=power;craft.animate(t,0,0,0,power,0,pilot)
 const q=craft.root.quaternion
 const offset=V(Math.sin(frame*.37)*.5,6.25,ship?-22.7:-24.65)
 camera.position.copy(pos).add(offset.applyQuaternion(q))
 camera.up.set(0,1,0)
 camera.lookAt(pos.clone().add(V(0,.25,ship?-12.7:-16.2).applyQuaternion(q)))
 camera.fov=35;camera.near=.71;camera.updateProjectionMatrix();camera.updateMatrixWorld()
 let data=''
 if(save){
   land(t,camera,pos,dir,pilot.speed,pilot,id,view);present(camera,pilot,view)
   data=renderer.domElement.toDataURL('image/png').split(',')[1]
 }
 const target=window.testTarget13??=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:4})
 const testScene=new T.Scene();testScene.background=new T.Color(.25,.25,.25)
 craft.root.updateMatrixWorld(true)
 craft.root.traverseVisible(o=>{
   if(o.isMesh&&o.material.uniforms?.power&&o.material.uniforms?.time){
     const b=new T.Mesh(o.geometry,o.material);b.matrixAutoUpdate=false;b.frustumCulled=false
     b.matrix.copy(o.matrixWorld);testScene.add(b)
   }
 })
 if(testScene.children.length!==2)throw Error('nozzles missing')
 renderer.setRenderTarget(target);renderer.render(testScene,camera);renderer.setRenderTarget(null)
 const screen=window.linear13??=new T.WebGLRenderTarget(width,height,{depthBuffer:false})
 const scan=window.scan13??=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{raw:{value:target.texture}},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D raw;void main(){
     vec3 c=texelFetch(raw,ivec2(gl_FragCoord.xy),0).rgb;
     bool err=any(isnan(c))||any(isinf(c))||any(lessThan(c,vec3(.248)));
     gl_FragColor=vec4(err?1.:0.,any(greaterThan(c,vec3(.256)))?1.:0.,0.,1.);
  }`
 }))
 scan.frustumCulled=false
 renderer.setRenderTarget(screen);renderer.render(scan,camera);renderer.setRenderTarget(null)
 const pixels=window.px13??=new Uint8Array(width*height*4)
 renderer.readRenderTargetPixels(screen,0,0,width,height,pixels)
 let bad=0,lit=0
 for(let j=0;j<pixels.length;j+=4){if(pixels[j])bad++;if(pixels[j+1])lit++}
 return {ship,frame,power,bad,lit,data}
}

window.gunSeat=({ship=0,v=1,alt=39,yaw=0,look=0,bank=0,boost=0,frame=0,target=false}={})=>{
 keys={};headDrag=null;stick=[0,0];select(ship);mission(target?1:2);start(false)
 view=v;noticeT=0;rigcam.reset()
 const p=pilot
 pos.y=alt
 if(target)pos.y=215
 if(boost){p.boost=1;p.speed=p.maxSpeed-4}
 keys.Space=true
 for(let j=0;j<140&&!p.flash;j++)step(1/90)
 for(let j=0;j<frame;j++)step(1/90)
 if(!p.flash)throw Error('did not fire')
 p.headX=yaw;p.headY=look;p.bank=bank
 dt=0;t=p.t;fly()
 if(phase!=='play')throw Error('interrupted')
 const marks=craft.hard.gun.map(a=>{
   const w=V(...a).applyQuaternion(craft.root.quaternion).add(pos)
   const d=-w.clone().applyMatrix4(camera.matrixWorldInverse).z
   return [d,screen(w).x,screen(w).y]
 })
 land(t,camera,pos,dir,p.speed,p,id,view);phase='photo';present(camera,p,view)
 if(view===1)deck(renderer,p,id,t,camera,mode,focus,pos,route)
 if(composite.width!==width||composite.height!==height){composite.width=width;composite.height=height}
 const a=composite.getContext('2d')
 a.drawImage(renderer.domElement,0,0,width,height)
 a.drawImage($('hud'),0,0,width,height)
 // Check the visible segment between the old cut and the coaming,
 // following the projected ray instead of hardcoding HUD coordinates.
 const impact=screen(p.impact)
 const cores=!ship&&v===1&&!look&&!yaw&&!target&&!bank?marks.map(([,x,y])=>{
   let lit=0
   for(let j=0;j<11;j++){
     const u=.5+.01*j
     const px=a.getImageData(round(impact.x+(x-impact.x)*u)-2,round(impact.y+(y-impact.y)*u)-2,5,5).data
     for(let k=0;k<px.length;k+=4)if(Math.min(px[k],px[k+1],px[k+2])>152){lit++;break}
   }
   return lit
 }):[]
 return {jpg:composite.toDataURL('image/jpeg',.975).split(',')[1],near:camera.near,marks,impact,cores,flash:p.flash,hit:p.tracer}
}

// Validate the transient light geometry at simulation and display cadences.
window.slash14=()=>{
 const mesh=scene.getObjectByName('M11 / blade persistence')
 const result=[]
 const check=(msg,ok)=>{if(!ok)throw Error(msg)}
 for(const fps of [15,30,60,120])for(const side of [-1,1]){
   fight3(1,side,1200)
   action('KeyB')
   let first=0,held=0,peak=0,gain=0
   for(let j=0;j<fps*1.6;j++){
     dt=1/fps;t+=dt
     const cost=fly()
     check('clock mismatch',cost>0&&cost<=dt&&phase==='play')
     if(mesh.visible){
       const g=mesh.geometry
       const count=g.drawRange.count
       check('index overflow',count<=g.index.count&&count>0)
       peak=Math.max(peak,count)
       if(j%3===0){
         const last=g.index.getX(count-1)
         for(const a of Object.values(g.attributes)){
           const coords=a.array.subarray(0,(last+1)*a.itemSize)
           check('nonfinite vertex '+j,coords.every(Number.isFinite))
         }
       }
       if(!pilot.cuts)first++
     }
     if(pilot.cutHold>0)held++
     gain+=dt-cost
   }
   check('cut did not finish '+JSON.stringify({fps,side,first,held,cuts:pilot.cuts,hp:pilot.hp,gain,dash:!!pilot.dash,mesh:mesh.visible,t:pilot.t}),first>1&&held>0&&pilot.cuts===1&&pilot.hp===90&&gain>.04&&gain<.111&&!pilot.dash&&!mesh.visible)
   result.push({fps,side,first,held,peak,gain})
 }
 fight3(1,-1,1290);action('KeyB')
 for(let j=0;j<100;j++){
   if(j===16)action('KeyR')
   dt=1/60;t+=dt;fly()
 }
 check('cancel',!pilot.cuts&&!pilot.flashCut&&!pilot.cutHold&&!mesh.visible)
 flight3(1,1200,320);keys.ShiftLeft=true
 for(let j=0;j<48;j++){dt=1/60;t+=dt;fly()}
 check('manual slash',mesh.visible&&pilot.slash>0&&!pilot.flashCut)
 flight3(0,1200,340)
 check('cleared on change',!mesh.visible)
 phase='photo'
 return result
}
window.bladeTape=()=>{
 fight3(1,1,1270)
 for(let j=0;j<130;j++){
   dt=1/60
   if(j===12)action('KeyB')
   t+=dt
   const use=fly()
   logbook.record(t,pilot,missile,id,use)
 }
 pause()
 $('review').click();$('rollTape').click()
 return phase
}


// Per-frame capture exercises actual B, steering and thrust controls, including
// hit slowdown. Render the same game audio graph on a synchronized offline clock.
window.cutCapture=async(j,n,fps)=>{
 if(!j){
   const stream=window.cutAudio=new OfflineAudioContext(2,Math.ceil(48000*n/fps),48000)
   const resume=stream.resume.bind(stream)
   const suspend=stream.suspend(0)
   stream.resume=()=>Promise.resolve()
   window.AudioContext=function(){return stream}
   window.cutResume=resume
   window.cutTrack=stream.startRendering()
   await suspend
 }
 phase='play'
 const frame=j%Math.round(fps*2.5),shot=Math.floor(j/(fps*2.5))
 if(!frame){
   if(shot===1){
     flight3(1,78,330)
     pos.set(460,78,-4300)
     pilot.bladeOn=true;pilot.blade=1
   }else{
     fight3(1,shot===0?1:-1,shot===0?1420:1130)
     if(shot===0)view=1
     if(shot===2){
        const dy=214-pos.y
        pos.y+=dy
        for(const b of bots){b.base+=dy;b.pos.y+=dy}
        pilot.trackPos.copy(pos);view=2
     }
   }
   t=24;rigcam.reset();quality=1
 }
 if(shot!==1&&frame===Math.floor(.51*fps)){
   if(pilot.lock<1)throw Error('lock in shot '+shot)
   action('KeyB')
 }
 if(shot===1){
   keys.ShiftLeft=frame<fps*2
   keys.KeyA=frame>=.15*fps&&frame<fps*.86
   keys.KeyD=frame>fps*1.31&&frame<fps*2.03
 }
 dt=1/fps;t+=dt
 const before=pilot.cuts
 fly()
 if(phase!=='play')throw Error('cut interrupted '+j+': '+$('headline').textContent)
 if(before!==pilot.cuts)console.log('cut',pilot.cutSide,j,j/fps)
 land(t,camera,pos,dir,pilot.trackSpeed??pilot.speed,pilot,id,view)
 present(camera,pilot,view)
 if(view===1)deck(renderer,pilot,id,t,camera,mode,focus,pos,route)
 if(composite.width!==width){composite.width=width;composite.height=height}
 const a=composite.getContext('2d')
 a.drawImage(renderer.domElement,0,0,width,height)
 a.drawImage($('hud'),0,0,width,height)
 phase='photo'
 const encoded=composite.toDataURL('image/jpeg',.955).split(',')[1]
 const pause=j===n-1?window.cutTrack:window.cutAudio.suspend((j+1)/fps)
 await window.cutResume()
 await pause
 return encoded
}
window.cutPCM=async()=>{
 const buf=await window.cutTrack
 const l=buf.getChannelData(0),r=buf.getChannelData(1)
 const a=new Int16Array(buf.length*2)
 for(let i=0;i<buf.length;i++){a[2*i]=l[i]*32767;a[2*i+1]=r[i]*32767}
 const b=new Uint8Array(a.buffer)
 let out=''
 for(let i=0;i<b.length;i+=2048)out+=String.fromCharCode(...b.subarray(i,i+2048))
 return btoa(out)
}


window.arcRun=(frame,from,side=1,abort=false)=>{
 if(!frame){
   fight3(1,side,1200,true)
   view=from;rigcam.reset()
   window.arcBase=pilot.t
   for(let k=0;k<6;k++){dt=1/60;t+=dt;fly()}
   window.arcBase=pilot.t
   window.arcFrame=0
 }else if(phase!=='photo')throw Error('unexpected phase '+phase)
 phase='play'
 while(window.arcFrame<frame){
   if(!arcFrame)action('KeyB')
   if(abort&&arcFrame===15)action('KeyR')
   t+=dt=1/60;fly();window.arcFrame++
   if(phase!=='play')throw Error('interrupted at '+arcFrame)
   if(pilot.sweep){
     if(view!==(from===1?0:from)||!$('perspective').disabled)throw Error('view not locked')
     const prev=view
     $('perspective').click()
     dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC'}))
     dispatchEvent(new KeyboardEvent('keyup',{code:'KeyC'}))
     if(view!==prev)throw Error('switched')
   }
 }
 land(t,camera,pos,dir,pilot.trackSpeed??pilot.speed,pilot,id,view)
 present(camera,pilot,view)
 if(view===1)deck(renderer,pilot,id,t,camera,mode,focus,pos,route)
 const ev=fx.cutState().at(-1)
 const age=ev?pilot.t-ev.t:-1
 const q=ev?screen(ev.pos.clone().addScaledVector(ev.vel,age)):null
 const jet=screen(pos)
 if(frame>114&&(view!==from||$('perspective').disabled||pilot.sweep||!!pilot.cuts===abort))throw Error('restore '+view+' '+pilot.cuts)
 if(ev&&age>=.17&&age<=.27&&!q.shown)throw Error('blast out of frame '+JSON.stringify(q))
 phase='photo'
 return [frame,view,pilot.sweep?.seat?.toFixed(2),age.toFixed(3),round(pos.distanceTo(camera.position)),jet.shown,q?.shown].join(' ')
}
