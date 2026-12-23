for(let from of [1,0,2,3]){
 for(let f of (from===1?[0,5,11,20,31,41,47,54,58,62,70,84,94,100,108,121]:[0,26,59,124])){
  console.log(await p.evaluate(([f,from])=>arcRun(f,from,from===1?1:-1),[f,from]))
  if(from===1||f===59)await shot('arc-'+from+'-'+f)
 }
}
for(const f of [0,21,121])console.log(await p.evaluate(f=>arcRun(f,1,-1,true),f))
console.log('RESTORE AND LOCK OK')

// In particular, verify that the projectile effects are clocked from contact,
// and not from the beginning of the manoeuvre or a wall-clock timeout.
for(const [width,height] of [[390,844],[844,390]]){
 await p.setViewportSize({width,height})
 console.log(width,height,await p.evaluate(()=>{
   const timings=[]
   for(const f of [0,41,47,54,58,62,121]){
     const line=arcRun(f,1,1),state=qa.stats()
     const wreck=_sky.getObjectByName('Interceptor / delayed fracture')
     if(f===0&&wreck.visible)throw Error('stale wreck')
     if(!f||f>100)continue
     const age=state.t-state.sweep.hit.t
     const [left,right,blast,sparks]=wreck.children
     if(!wreck.visible||!left.visible||!right.visible||sparks.visible!==(age>=.09)||blast.visible!==(age>=.17))throw Error('rupture timing '+line)
     if(age>.17&&left.position.distanceTo(right.position)<.1)throw Error('halves overlap')
     timings.push([age.toFixed(3),sparks.visible,blast.visible])
   }
   return timings
 }))
}
