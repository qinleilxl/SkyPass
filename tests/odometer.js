// Run after packing SkyPass.html with "node tests/check.cjs odometer 1280 720".
// Independent references are world-space endpoints and RAF timestamps.
// Deliberately hold one frame for 165 ms to catch the old 100 ms cutoff.
await tap('w')
for(const id of [0,1]){
 await click('switch'+id)
 await click('start')
 for(const boost of [false,true]){
  if(boost)await p.keyboard.down('Shift')
  const r=await p.evaluate(async boost=>{
   const read=()=>new Promise(resolve=>requestAnimationFrame(now=>{
    const {phase,mode,t,distance,trackSpeed}=qa.stats()
    resolve({phase,mode,t,distance,trackSpeed,now,xyz:qa.point().slice(0,3)})
   }))
   let a=await read(),b=a,integral=0,longest=0,kmSec=0
   if(!boost){
    const release=performance.now()+165
    while(performance.now()<release){}
   }
   while(boost?b.now-a.now<2850:!kmSec){
    if(b.now-a.now>6000)throw Error('1 km timeout')
    const c=await read()
    if(c.phase!=='play'||c.mode!==2)throw Error('Expected free flight, got '+c.phase+' '+c.mode)
    longest=Math.max(longest,c.now-b.now)
    integral+=Math.round(c.trackSpeed*3.6)*(c.t-b.t)/3.6
    const dz=a.xyz[2]-b.xyz[2],dn=a.xyz[2]-c.xyz[2]
    if(dz<1000&&dn>=1000)kmSec=.001*(b.now-a.now+(c.now-b.now)*(1000-dz)/(dn-dz))
    b=c
   }
   const metres=Math.hypot(...b.xyz.map((v,i)=>v-a.xyz[i]))
   const wall=(b.now-a.now)*.001
   return {metres,wall,kmSec,sim:b.t-a.t,odometer:b.distance-a.distance,integral,longest,
    meanKmh:metres/wall*3.6,endKmh:Math.round(b.trackSpeed*3.6)}
  },boost)
  if(boost)await p.keyboard.up('Shift')
  console.log({id,boost,...r})
  if(!Object.values(r).every(Number.isFinite)||Math.abs(r.wall-r.sim)>.025||
     Math.abs(r.metres-r.odometer)>.05||Math.abs(r.integral-r.metres)>.15*r.sim+.05||
     (!boost&&(Math.abs(r.kmSec-1000/[260,320][id])>.018||r.longest<110||Math.abs(r.meanKmh-[936,1152][id])>2))||
     (boost&&r.endKmh<[520,650][id]*3.6))throw Error('World / HUD speed regression')
 }
 await tap('Escape')
 await click('back')
}
