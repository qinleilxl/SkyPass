const fs=globalThis.fsForReel,dir='build/blade14/'
fs.mkdirSync(dir,{recursive:true})
const fps=40,n=fps*7.5
for(let j=0;j<n;j++){
 const data=await p.evaluate(a=>cutCapture(...a),[j,n,fps])
 fs.writeFileSync(dir+String(j).padStart(4,'0')+'.jpg',Buffer.from(data,'base64'))
 if(j%40===0)console.log('captured',j,n)
}
const audio=await p.evaluate(()=>cutPCM())
fs.writeFileSync(dir+'game.pcm',Buffer.from(audio,'base64'))
console.log('done',n)
