const sample=async(label)=>{
 const result=await p.evaluate(async()=>{
  let frames=[]
  for(let i=0;i<144;i++){
   let t=await new Promise(requestAnimationFrame);frames.push(t)
  }
  let data=frames.map((v,i)=>v-frames[i-1]).slice(16).sort((a,b)=>a-b)
  return [data[64].toFixed(1),data[121].toFixed(1),qa.stats().phase,document.querySelector('#view').width]
 })
 console.log(label,result)
}
await sample('menu')
await click('campaign');await p.locator('#episodes button').nth(2).click()
await sample('city')
await tap('c');await sample('cockpit')
await tap('Escape');await click('back')
await click('campaign');await p.locator('#episodes button').nth(6).click()
await sample('carrier')
await tap('Escape');await click('review');await sample('replay')
await tap('Escape');await click('back')
await click('campaign');await p.locator('#episodes button').nth(0).click()
await p.keyboard.down('Shift');await p.waitForFunction(()=>qa.stats().stage==='air')
await p.keyboard.up('Shift');await tap('g')
await p.waitForFunction(()=>qa.stats().phase==='win',null,{timeout:30000});await shot('medal8')
await click('advance');if((await state()).operation!=='canyon')throw Error('mission continuation')
console.log('PASS entry and continuation')
