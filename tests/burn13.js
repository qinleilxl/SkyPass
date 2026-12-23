const fs=globalThis.fsForReel
for(const k of [0,1,2,3,4])for(let f=0;f<4;f++){
 const data=await p.evaluate(([k,f])=>burn13(k,f),[k,f])
 fs.writeFileSync('tests/plume'+k+'-'+f+'.jpg',Buffer.from(data,'base64'))
}
