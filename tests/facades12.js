for(let k=0;k<20;k++){
 const data=await p.evaluate(k=>wallShots(k),k)
 globalThis.fsForReel.writeFileSync('tests/wall'+k+'.jpg',Buffer.from(data,'base64'))
}
