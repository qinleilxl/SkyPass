await click('switch1');await click('exhibit')
await p.waitForFunction(()=>document.querySelector('#standProgress').hidden,null,{timeout:24000})
const f=p.frames()[1]
await f.locator('#tabs').getByText('光刃',{exact:true}).click()
await f.locator('#strike').click()
for(const age of [1.75,2.35,3.65,3.81,5.44,6.4,3.65,0]){
 const max=await f.locator('#timeline').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'));return el.max},age)
 if(max!=='7.4')throw Error('pass length '+max)
 await shot('pass-'+age)
 console.log(age,await f.locator('#phase').textContent())
}
await f.locator('#reset').click();await shot('pass-reset');await click('standBack')
