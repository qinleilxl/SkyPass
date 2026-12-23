for(let s of [1,0])for(let n of JSON.parse(process.env.SEATS||'[0,1,2,3,4,5,6,7,8]')){
 const [data,...stats]=await p.evaluate(([s,n])=>seat13(s,n),[s,n])
 console.log(s,n,...stats)
 globalThis.fsForReel.writeFileSync('tests/'+(process.env.PREF||'cabin')+s+'-'+n+'.jpg',Buffer.from(data,'base64'))
}
