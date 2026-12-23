console.log(JSON.stringify(await p.evaluate(()=>measureScale())))
const v=await p.evaluate(()=>qa.route[0][1]===175?8:9)
for(let j=0;j<5;j++){
 let base=await p.evaluate(j=>scaleScene(j),j)
 globalThis.fsForReel.writeFileSync('tests/size'+v+j+'.jpg',Buffer.from(base,'base64'))
}
