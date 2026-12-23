const fs=globalThis.fsForReel
for(const k of JSON.parse(process.env.SITES||'['+Array.from({length:40},(_,i)=>i)+']')){
 const [data,s]=await p.evaluate(k=>detail13(k),k)
 fs.writeFileSync('tests/'+(process.env.PREF||'look')+k+'.jpg',Buffer.from(data,'base64'))
 console.log(JSON.stringify(s))
}
