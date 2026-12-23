// Stock distribution with hardware key events. Keep the timing check
// independent of the accelerated climb and autopilot scenarios.
await tap('w');await click('switch1');await click('start')
await p.keyboard.down('Shift')
await p.keyboard.down('w')
await p.waitForFunction(()=>qa.point()[1]>3890,null,{timeout:24000})
const sample=async()=>p.evaluate(async()=>{
 const begin=qa.point(),frames=[]
 for(let i=0;i<151;i++)frames.push(await new Promise(requestAnimationFrame))
 let times=frames.map((v,i)=>v-frames[i-1]).slice(23).sort((a,b)=>a-b)
 return {from:Math.round(begin[1]),to:Math.round(qa.point()[1]),p50:times[64],p95:times[121],width:document.querySelector('#view').width,phase:qa.stats().phase}
})
console.log('cloud',await sample())
await p.waitForFunction(()=>qa.point()[1]>6100,null,{timeout:18000})
await p.keyboard.up('w');await p.keyboard.up('Shift');await wait(1800)
console.log('above',await sample())
await shot('camera12')
await tap('c')
await p.keyboard.down('s');await wait(720);await p.keyboard.up('s')
console.log('cockpit',await sample())
await shot('cameraC12')
if((await state()).phase!=='play'||(await state()).view!==1)throw Error('altitude, camera or flight state')
await tap('h')
if((await state()).stage!=='air')throw Error('return request')
console.log('live climb OK')
