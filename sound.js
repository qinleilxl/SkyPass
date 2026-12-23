// Offline sample bank. All cut points and sources are documented in AUDIO.md.
import bins from './build/field.json'
let pcm,field={},engines=[],cannon=null,lastShot=-1e3,oneShots
export function recordings(bytes){pcm=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)}
function loadField(){
 for(const [key,[at,n]] of Object.entries(bins)){
   const b=ac.createBuffer(1,n,32000),a=b.getChannelData(0)
   for(let i=0;i<n;i++)a[i]=pcm[at+i]/32768
   field[key]=b
 }
 pcm=null
 engines=[layer(field.cruise,-.42,.18),layer(field.spool,.36,2.34),layer(field.burn,.05,1.4),layer(field.cabin,0,2.2)]

 oneShots=gain(bus,1)
}
function clip(key,level,rate,hz,side=0,tail=1,end=rate,delay=0,off=0){
 if(!ac||!on)return
 const b=field[key],src=ac.createBufferSource(),p=stereo(oneShots,side),g=gain(shape(p,hz))
 const now=ac.currentTime+delay,dur=(b.duration-off)*2/(rate+end)
 src.buffer=b;src.connect(g);src.playbackRate.setValueAtTime(rate,now)
 src.playbackRate.linearRampToValueAtTime(end,now+dur)
 p.pan.setTargetAtTime(side*.12,now+.025,dur*.28)
 g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(level,now+.006)
 g.gain.exponentialRampToValueAtTime(Math.max(.00001,level*tail),now+dur*.95)
 src.start(now,off)
}
export function missileAudio(side){
 if(!ac||!on)return
 const x=side*.47
 clip('rack',inside?.39:.52,1.2,inside?1650:5580,x,.16)
 clip('airshot',inside?.75:.41,1,inside?3300:5200,x*.64,.11,.95,.012)
 clip('launch',inside?.38:.87,1.32,inside?1310:9300,x*.82,.012,.82,.025)
 burst(sub,inside?.21:.37,1.44,.73,313,x,.03,.04,.61)
}
// Live sources exist only while a burst is in progress. Keep a continuous
// waveform between rounds and never feed the test range's decay back in.
function gunVoice(buffer,pan,rate,offset){
 const loc=stereo(oneShots,pan),f=shape(loc,5800),amp=gain(f)
 const src=ac.createBufferSource()
 src.buffer=buffer;src.loop=true;src.playbackRate.value=rate;src.connect(amp)
 src.start(ac.currentTime,offset)
 return {src,amp:amp.gain,hz:f.frequency,loc:loc.pan}
}
function guns(active,p){
 const firing=active&&on&&!model&&ac.currentTime-lastShot<.122
 if(!firing){
   if(cannon){
     for(const {src,amp} of cannon){
       target(amp,0,.008)
       src.stop(ac.currentTime+.058)
     }
     cannon=null
   }
   return
 }
 if(!cannon){
   const speed=.989+.049*randomEvent()
   const skip=Math.floor(randomEvent()*24)*.031
   cannon=[gunVoice(field.vulcan,0,speed,skip),gunVoice(field.internal,0,.975+.033*randomEvent(),.5*randomEvent())]
   clip('attack',inside?.21:.52,speed,inside?2010:11400,0,.39)
   burst(sub,inside?.19:.27,1.91,.089,310,0,0,.002,.71)
 }
 const [muzzle,cabin]=cannon
 const thin=sat(((p?.alt??0)-1000)/15500),speed=sat((p?.speed??250)/570)
 const az=inside?-.18*Math.sin(p?.headX??0):0
 target(muzzle.amp,(inside?.25:.745)*(1-.21*thin),.006)
 target(muzzle.hz,inside?1730:10800-2130*speed,.024)
 target(muzzle.loc,az,.042)
 target(cabin.amp,inside?.62:0,.009)
 target(cabin.hz,1170+390*speed,.04)
}
let ac,bus,master,bed,rotors,air,ground,flyBy,sub,fan,hiss
let seed=51436
const randomEvent=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
let on=true,inside=false,model=0,lastState=null,lastDanger=0,lastSide=0,warningAt=0
const sat=x=>Math.min(1,Math.max(0,x)),pan=x=>Math.min(1,Math.max(-1,x))
const target=(param,value,lag=.092)=>param.setTargetAtTime(value,ac.currentTime,lag)
function gain(output,amount=0){
 const g=ac.createGain();g.gain.value=amount;g.connect(output);return g
}
function stereo(output,x=0){
 const node=ac.createStereoPanner();node.pan.value=pan(x);node.connect(output);return node
}
function shape(output,hz,q=.56){
 const node=ac.createBiquadFilter();node.type='lowpass';node.frequency.value=hz
 node.Q.value=q;node.connect(output);return node
}
function spectrum(seed,bands){
 const rate=16000,size=44100,buffer=ac.createBuffer(1,size,rate),out=buffer.getChannelData(0)
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 for(const [lo,hi,count,weight] of bands){
  for(let j=0;j<count;j++){
   const hz=lo+(hi-lo)*(j+random())/count
   const step=2*Math.PI*Math.round(hz*size/rate)/size,phase=2*Math.PI*random()
   const k=2*Math.cos(step),amp=weight/Math.sqrt(count)
   let a=Math.sin(phase)*amp,b=Math.sin(phase-step)*amp
   for(let i=0;i<size;i++){out[i]+=a;const n=k*a-b;b=a;a=n}
  }
 }
 let peak=0
 for(let i=0;i<size;i++)peak=Math.max(peak,Math.abs(out[i]))
 for(let i=0;i<size;i++)out[i]/=peak
 return buffer
}
function layer(buffer,x,offset){
 const location=stereo(bed,x),volume=gain(location),filter=shape(volume,360)
 const source=ac.createBufferSource();source.buffer=buffer;source.loop=true
 source.connect(filter);source.start(0,offset)
 return (level,rate,cutoff,balance=x,lag=.18)=>{
  target(volume.gain,level,lag)
  target(filter.frequency,cutoff,lag)
  target(source.playbackRate,rate,lag)
  target(location.pan,pan(balance),.055)
 }
}
export function audioStart(){
 if(!window.AudioContext)return
 if(ac){if(ac.state==='suspended')ac.resume();return}
 ac=new AudioContext()
 master=gain(ac.destination,on?.79:0)
 const limiter=ac.createWaveShaper(),curve=new Float32Array(2049)
 for(let i=0;i<curve.length;i++)curve[i]=.93*Math.tanh((i/1024-1)*1.21)
 limiter.curve=curve;limiter.connect(master)
 bus=ac.createDynamicsCompressor()
 bus.threshold.value=-14;bus.knee.value=8;bus.ratio.value=5;bus.attack.value=.004;bus.release.value=.178
 bus.connect(limiter);bed=gain(bus)
 sub=spectrum(51,[[30,74,52,.94],[81,157,38,.62],[165,270,29,.27]])
 fan=spectrum(98,[[79,164,34,.46],[222,396,54,.56],[457,540,35,.3],[621,1160,67,.14]])
 hiss=spectrum(223,[[88,270,57,.65],[270,660,113,.72],[744,1930,149,.36],[1960,3600,71,.14]])
 rotors=[layer(sub,-.53,.12),layer(sub,.53,1.26),layer(fan,-.28,.9),layer(fan,.28,2.17)]
 air=[layer(hiss,-.74,.26),layer(hiss,.74,1.56)]
 loadField()
 ground=layer(sub,0,.68);flyBy=layer(field.spool,0,.41)
}
export function sound(enabled){
 on=enabled
 if(ac)target(master.gain,on?.79:0,.013)
}
function burst(buffer,level,rate,duration,cutoff,x,delay=0,attack=.009,endRate=rate,output=bus){
 if(!ac||!on)return
 const node=ac.createBufferSource(),vol=gain(shape(stereo(output,x),cutoff)),t=ac.currentTime+delay
 node.buffer=buffer;node.loop=true;node.connect(vol)
 node.playbackRate.setValueAtTime(rate,t);node.playbackRate.exponentialRampToValueAtTime(endRate,t+duration)
 vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(level,t+attack)
 vol.gain.exponentialRampToValueAtTime(.0001,t+duration)
 node.start(t,randomEvent()*2.3);node.stop(t+duration+.015)
}
function pitch(from,to,level,duration,x=0,delay=0,attack=.008,output=bus){
 if(!ac||!on)return
 const osc=ac.createOscillator(),vol=gain(stereo(output,x)),t=ac.currentTime+delay
 osc.connect(vol);osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration)
 vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(level,t+attack)
 vol.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.start(t);osc.stop(t+duration+.015)
}
// Sweep towards the engaged wing. Contact is voiced separately so a
// cancelled dash has a passing rush but no strike or low-end knock.
export function bladeRush(sign,duration){
 if(!ac||!on)return
 const t=duration*.55,side=-sign*.61
 for(const d of [-1,1]){
   burst(fan,inside?.125:.19,1.08,t+.13,inside?1150:3500,d*.68,.013,t*.56,3.2,oneShots)
   burst(hiss,inside?.045:.095,.77,.26,inside?1000:4100,d*.4+side*.43,t*.48,.061,2.3,oneShots)
 }
 pitch(81,423,.085,t+.065,side,.015,t*.46,oneShots)
}
export function bladeImpact(sign,combo){
 if(!ac||!on)return
 const side=-sign*.73,detune=1+.045*Math.min(4,combo-1)
 // A brief, pitched shear at contact. Keep the low end clear for the
 // subsequent rupture, which is fired on the simulation clock.
 burst(hiss,inside?.17:.31,3.93,.149,inside?1920:6680,side,0,.002,.84,oneShots)
 burst(fan,inside?.11:.21,3.6,.185,inside?860:2920,side*.49,.012,.007,1.29,oneShots)
 pitch(2170*detune,590,.067,.119,side,0,.002,oneShots)
 pitch(1015*detune,946,.036,.38,side,.018,.006,oneShots)
}
export function bladeBreak(sign,detonation){
 if(!ac||!on)return
 const side=-sign*.58
 if(!detonation){
   burst(hiss,inside?.07:.16,3.17,.071,inside?1610:6200,side,0,.002,1.32,oneShots)
   burst(hiss,inside?.04:.11,2.64,.061,inside?1210:3870,side*.53,.023,.001,1.14,oneShots)
   return
 }
 burst(sub,inside?.51:.83,2.33,.69,310,side*.28,0,.003,.51,oneShots)
 pitch(163,36,inside?.15:.245,.32,side*.18,.004,.002,oneShots)
 burst(hiss,inside?.11:.33,2.26,.29,inside?970:2670,side,.002,.003,.58,oneShots)
 burst(fan,inside?.18:.34,1.97,.47,inside?670:1520,side*.49,.019,.018,.49,oneShots)
 burst(sub,inside?.14:.27,1.08,.78,189,-side*.27,.057,.025,.51,oneShots)
}
function latch(x,level=.23,delay=0){
 burst(hiss,level,1.74,.098,2160,x,delay,.002,.73)
 burst(sub,level*1.21,1.51,.19,290,x,delay+.014,.004,.6)
}
function vicinity(pos,dir,bots,camera,p){
 const m=camera?.matrixWorld?.elements
 const rx=m?m[0]:-dir.z,ry=m?m[1]:0,rz=m?m[2]:dir.x
 let shortest=1300,side=0,approach=0,threat=0,threatPan=0
 for(const b of bots){
  if(!b.alive||p.home)continue
  const x=b.pos.x-pos.x,y=b.pos.y-pos.y,z=b.pos.z-pos.z,r=Math.max(1,Math.hypot(x,y,z))
  const pan=(x*rx+y*ry+z*rz)/r
  if(r<shortest){
   shortest=r;side=pan
   approach=((x*dir.x+y*dir.y+z*dir.z)*p.speed-(x*b.vel.x+y*b.vel.y+z*b.vel.z))/r
  }
  if(r<1560&&b.wait<=1.13&&b.mark!==null&&!b.coverFire){
   if(!threat||threat>b.wait){threat=b.wait;threatPan=pan}
  }
 }
 const near=sat(1-shortest/840)
 flyBy(near*near*(inside?.164:.33),1.47+pan(approach/320)*.53,inside?697:1590,side,.059)
 if(threat&&(!lastDanger||threat>lastDanger+.2)){
  burst(fan,.24,1.65,.33,1550,threatPan,0,.055,2.6)
  pitch(535,457,.052,.12,threatPan,.013)
  pitch(535,497,.047,.12,threatPan,.172)
 }
 lastDanger=threat;lastSide=threat?threatPan:side
}
export function engine(active,ship=0,flow=0,first=false,skim=0,power=1,taxi=0,p=null,pos,dir,bots,camera){
 if(!ac)return
 inside=first;model=ship
 target(bed.gain,active?power:0,active?.18:.04)
 target(oneShots.gain,active?1:0,.016)
 if(!active){lastShot=-1e3;guns(false);lastState=null;lastDanger=lastSide=warningAt=0;return}
 const thrust=p?.thrust??flow,speed=sat((p?.speed??flow*380)/370),boost=p?.boost??0
 const gear=p?.gear??0,stall=p?.stall??0,rain=p?.rain??0,stress=p?.stress??0
 const shell=Number(first)*(1-(p?.canopy??0)),turn=first?Math.sin(p?.headX??0):0
 const rush=sat((speed-.34)*1.52),attack=sat((p?.accel??0)/120)
 const powerMix=.53*thrust+.29*rush+.18*boost
 const tone=(ship?1.08:.97)*(.7+.25*powerMix+.086*attack)*(.59+.41*power)
 const occlude=1-.62*shell
 const lp=(1470+5500*powerMix)*(1-.79*shell)
 engines[0]((.114+.23*thrust+.044*rush)*occlude,tone,lp,-.36-.29*turn,.115)
 engines[1]((.035+.129*speed+.052*thrust)*occlude,tone*(ship?1.09:.985),lp*.92,.41-.29*turn,.141)
 engines[2]((.245*boost+.121*attack+.046*rush)*occlude,tone*1.045,lp*1.21,-.05-.26*turn,.11)
 engines[3](shell*(.074+.093*speed+.043*thrust),.942+.111*speed,1570+500*rush,-turn*.12,.14)
 guns(true,p)
 const load=(.027+.049*thrust+.029*boost+.046*attack)*(1-.41*shell)
 const rpm=(.66+.425*thrust+.194*boost+.092*rush)*(.45+.55*power),damp=1-.58*shell
 const swirl=.008*Math.sin(ac.currentTime*1.77)
 // Kestrel's two low-pressure spools and Manta's higher, smoother field.
 for(let i=0;i<2;i++){
  const s=i?1:-1
  rotors[i](load*(ship?.75:1),rpm*((ship?1.21:.952)+s*(.029+swirl)),137+239*damp+89*thrust,s*.51+.37*turn)
  rotors[i+2](load*(ship?.71:.365),rpm*((ship?1.53:1.12)+s*(ship?.063:.027)),(555+931*thrust)*damp,s*.325+.51*turn)
  const splash=s===p?.wetSide?p.wetWash:0
  air[i]((.006+.128*splash+.037*speed+.053*skim+.035*gear*speed+.047*rain)*(1-.39*shell),.72+.479*speed+s*.091,(265+speed*754+rain*251)*damp,s*.72-.23*turn,.12)
 }
 const rumble=.17*rush+.27*attack+sat(taxi/68)+.29*stress+.66*stall+.36*skim+.4*(p?.wetWash||0)
 ground(.234*rumble,.475+.225*sat(taxi/90)+swirl,117,0,.08)
 if(p&&pos&&dir&&bots)vicinity(pos,dir,bots,camera,p)
 else flyBy(0,1,1050)
 if(!p)return
 const prev=lastState
 if(prev){
  if((prev.gear>0&&gear===0)||(prev.gear<1&&gear===1))latch(-.31,.22)
  if(prev.canopy>0&&p.canopy===0)latch(.33,.28)
  if(prev.stage==='air'&&p.stage==='land')burst(sub,.51,1.35,.48,350,.08,0,.009,.52)
  if(prev.boost<.53&&boost>=.53){
   clip('pass',inside?.15:.255,1.08,inside?1280:6950,.18,.35,.94)
   burst(ship?fan:sub,.19,.71,1.26,798,-.13,0,.21,1.31)
  }
  if(prev.speed<343&&p.speed>=343&&p.boost>.4){
    burst(sub,.43,1.45,.42,245,.06,0,.016,.6)
    burst(sub,.21,.91,.34,166,-.16,.087,.02,.71)
  }
  if(prev.blade<.71&&p.blade>=.71)burst(fan,.18,.88,.81,1220,.42,0,.094,1.81)
  const high=stall>.51||p.overheat||stress>.79
  if(!prev.high&&high&&ac.currentTime>warningAt){
   warningAt=ac.currentTime+3.5
   pitch(stall>.51?428:341,258,.083,.26,-.22)
   burst(fan,.23,1.3,.31,820,.11,.07,.025,.55)
  }
 }
 lastState={speed:p.speed,gear,canopy:p.canopy,stage:p.stage,boost,blade:p.blade,high:stall>.51||p.overheat||stress>.79}
}
// Retain the game's event interface. The old frequency pairs identify source
// events; weapons, engines and mechanisms now excite separate envelopes.
export function beep(hz,end,time=.14,amount=.16,delay=0,type='sine'){
 if(!ac||!on)return
 const dry=inside?.68:1
 if(hz===618&&end===731)return // directional cue is emitted by vicinity
 if(end===128&&!model){
  lastShot=ac.currentTime
  return
 }
 if(end===128){
  const heavy=hz===510,x=model?0:(randomEvent()<.5?-.35:.35)
  burst(fan,dry*(heavy?.53:.237),model?2.42:1.93,heavy?.408:.113,inside?1190:2370,x,0,.003,.62)
  burst(sub,dry*(heavy?.78:.36),1.79,heavy?.72:.192,376,-x,.008,.004,.59)
  pitch(heavy?208:model?314:252,heavy?42:75,heavy?.163:.066,heavy?.35:.14,x)
  if(inside)latch(.57,.101)
 }else if(hz===196||hz===140||hz===83||hz===135||hz===86){
  if(end===332){
   burst(hiss,.225,2.18,.37,1410,lastSide,0,.025,.53)
   burst(fan,.19,1.21,.4,770,-lastSide,.074,.024,.69)
  }else{
   const x=hz===196?lastSide:hz===83?-.35:.13
   burst(sub,amount*1.64,1.33,time*1.66,284,x,delay,.006,.52)
   burst(hiss,amount*.81,1.3,time*1.17,1240,x,delay,.003,.43)
   pitch(hz*.83,end,.29*amount,time,x,delay)
  }
 }else if(hz===178||hz===705||hz===275||hz===122){
  latch(-.48,.22)
  const gear=hz===275
  burst(fan,gear?.15:.19,hz===705?1.38:.78,gear?1.88:1.56,830,-.12,.063,.29,hz===705?.53:1.69)
 }else if(hz===216||hz===164||hz===124||end===97||hz===199){
  burst(hiss,dry*.29,end===97?2.1:.78,time*1.92,1870,-.35,0,.043,end===97?.62:2.36)
  burst(sub,dry*.4,1.27,time*2.36,344,.34,.033,.062,.58)
  pitch(Math.min(hz,542),Math.min(end,710),.059,time,.13)
 }else{
  const level=Math.min(amount,.14)*.53
  pitch(hz*.846,end*.865,level,time,0,delay)
  pitch(hz*.42,end*.425,level*.71,time*1.36,0,delay+.012)
 }
}
