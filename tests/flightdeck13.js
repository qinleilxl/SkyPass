const fs=globalThis.fsForReel
fs.mkdirSync('build/panel13',{recursive:true})
let n=0
const chapters=[[0,240],[1,216],[2,144]]
const count=chapters.reduce((s,a)=>s+a[1],0)
await p.evaluate(n=>{
 window.moment=0;window.mix12=true
 window.AudioContext=class extends OfflineAudioContext{
   constructor(){super(2,n*800,48000);window.mixer=this}
   get currentTime(){return window.moment}
   resume(){return Promise.resolve()}
 }
},count)
for(const [scene,frames] of chapters){
 for(let j=0;j<frames;j++){
  const data=await p.evaluate(([k,f,t])=>{window.moment=t;return cabinFlight13(k,f)},[scene,j,n/60])
  fs.writeFileSync('build/panel13/'+String(n++).padStart(4,'0')+'.jpg',Buffer.from(data,'base64'))
 }
 console.log(scene,n)
}
const data=await p.evaluate(async()=>{
 const b=await mixer.startRendering(),x=b.getChannelData(0),y=b.getChannelData(1)
 const a=new Int16Array(2*x.length)
 for(let i=0;i<x.length;i++){a[i*2]=Math.max(-32000,Math.min(32000,x[i]*32000));a[i*2+1]=Math.max(-32000,Math.min(32000,y[i]*32000))}
 let s='',bytes=new Uint8Array(a.buffer)
 for(let j=0;j<bytes.length;j+=32768)s+=String.fromCharCode(...bytes.subarray(j,j+32768))
 return btoa(s)
})
fs.writeFileSync('build/panel13/sound.raw',Buffer.from(data,'base64'))
console.log('audio',data.length)
