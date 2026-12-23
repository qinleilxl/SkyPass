const arrow=async (age,name)=>{
 const result=await p.evaluate(age=>window.combatPic(1,'KeyB',age),age)
 console.log(name,age,result)
 await shot('blade-'+name)
}
await arrow(.4,'dash')
await arrow(.75,'hit')
await arrow(.986,'exit')
await arrow(1.76,'off')
console.log(await p.evaluate(()=>cases3()))
console.log('sweep',await p.evaluate(()=>slash14()))
await p.evaluate(()=>bladeTape())
for(const stamp of [.54,1.76,.54,.01]){
 const x=await p.evaluate(async n=>{
  const bar=document.querySelector('#scrub')
  bar.value=n;bar.oninput()
  await new Promise(requestAnimationFrame)
  const mesh=window._sky.getObjectByName('M11 / blade persistence')
  return [bar.value,mesh.visible,mesh.geometry.drawRange.count]
 },stamp)
 console.log(stamp,x)
 if((stamp===.54)!==x[1])throw Error('scrub')
 if(stamp===.54)await shot('blade-replay')
}
await tap('Escape')
