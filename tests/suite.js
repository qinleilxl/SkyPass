let pass=true
for(let i of [0,1])for(const [game,what] of [[0,'pilot'],[1,'pilot'],[0,'miss'],[2,'dive'],[2,'rtb']]){
 let log=await p.evaluate(args=>window.trial(...args),[i,game,what])
 if(((what==='rtb'||what==='pilot')&&log.phase!=='win')||what==='dive'&&log.phase!=='fail'||what==='miss'&&log.respawns!==1)pass=false
 console.log(...Object.values(log))
}
if(!pass)throw Error("scenario failed")
for(let i of [0,1])for(let s of ['turn','roll','loop',i?'blade':'dart']){
 const a=await p.evaluate(args=>window.audit(...args),[i,s])
 console.log(...a)
 if(a[2]!=='play'||s==='turn'&&Math.abs(a[6])<165||s==='blade'&&!a[5]||s==='dart'&&!a[3])throw Error('flight audit '+s)
}
