const fs=globalThis.fsForReel
let invalid=0,count=0,minLit=Infinity
for(const id of [0,1]){
 let worst=0,failed=0,total=0,bestFrame=-1
 for(let i=0;i<48;i++){
   const power=Math.min(1,i/12,(47-i)/15)
   const {bad,lit,data}=await p.evaluate(a=>tail13(...a),[id,i,power,i===0||i>=12&&i<=27||i===39])
   if(data)fs.writeFileSync('tests/fade'+id+'-'+i+'.png',Buffer.from(data,'base64'))
   count++;minLit=Math.min(minLit,lit)
   total+=bad
   if(bad>0)failed++
   if(worst<bad){worst=bad;bestFrame=i}
 }
 console.log({id,worst,failed,total,bestFrame})
 invalid+=total
}
console.log({count,minLit,invalid})
if(!minLit||invalid)throw Error('exhaust regression')
