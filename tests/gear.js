console.log(await p.evaluate(()=>window.shimmer()))
for(let i=0;i<2;i++){
 const audit=await p.evaluate(i=>{
  let error=0,n=0
  for(let j=0;j<=40;j++){
   const checks=window.gearPose(i,j*24.43,j/40,true)
   for(const [name,d,e] of checks){n++;error=Math.max(error,d,e)}
  }
  return {error,n}
 },i)
 if(audit.error>.0001||audit.n!==123)throw Error(JSON.stringify(audit))
 console.log(i,audit)
 for(let [tr,g,label] of [[0,1,'Wready'],[163.2,1,'Wup'],[410,.58,'Whalf'],[1127.456,1,'Wland']]){
  await p.evaluate(a=>window.gearPose(...a),[i,tr,g,label==='Wup'||g<1]);await shot(label+i)
 }
}
