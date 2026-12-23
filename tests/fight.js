console.log(await p.evaluate(()=>window.cases3()))
for(let args of [[0,'Space',.47],[1,'Space',.47],[1,'KeyB',.4],[1,'KeyB',.65],[1,'KeyB',.74]]){
 console.log(await p.evaluate(a=>window.combatPic(...a),args))
 await shot('lock'+args.join(''))
}
await p.evaluate(()=>window.fight3(1,1,1390))
await tap('b');await wait(1040)
const s=await state()
console.log(s.cuts,s.hp,s.phase,s.dash)
if(!s.cuts||s.phase!=='play')throw Error('B binding')
