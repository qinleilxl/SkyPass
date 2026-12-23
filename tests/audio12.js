const [data,peak,frames]=await p.evaluate(()=>micTake())
console.log({peak,frames})
if(peak>.94||peak<.1||frames.length<21)throw Error('levels or timing')
globalThis.fsForReel.writeFileSync('build/audio12.raw',Buffer.from(data,'base64'))
