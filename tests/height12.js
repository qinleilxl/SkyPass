for(let i of [0,1]){
 for(let pro of [false,true])console.log(await p.evaluate(([i,pro])=>climbTest(i,pro),[i,pro]))
 console.log('loop',i,await p.evaluate(i=>highArc(i),i))
}
const sites=[[0,2200,110,900,-.09],[0,4670,180,2100,0],[0,6310,0,1100,-.21],[0,9250,-1000,4500,-.43],[0,14999,0,3500,0],[1,17999,2200,5900,-.89],[1,17999,0,-18600,0,true],[1,14500,-3800,1400,-1.23],[1,10400,600,2100,-.55,true],[1,316,40300,28540,.014]]
for(let [k,s]of sites.entries()){
 const data=await p.evaluate(s=>highShot(...s),s)
 globalThis.fsForReel.writeFileSync('tests/sky12-'+k+'.jpg',Buffer.from(data,'base64'))
}
