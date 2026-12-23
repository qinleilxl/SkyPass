const assert = (ok,txt)=>{if(!ok)throw Error(txt)}
await shot('menu14')
assert(await p.locator('#name').textContent()==='红隼','wrong aircraft')
await click('pro');assert(await p.locator('#pro').getAttribute('aria-pressed')==='true','stick');await click('pro')
await click('paint');assert(await p.locator('#paint span').textContent()==='潮汐蓝','swatch');await click('paint');await click('paint')
await click('switch1');await shot('m14')
await click('help');await shot('help14');await tap('Escape')
await click('campaign');await shot('war14');assert(await p.locator('#episodes button').count()===7,'missions');await tap('Escape')
await click('start');await wait(460);await shot('hud14')
await tap('t');await shot('book14');assert(await p.locator('#manual').isVisible(),'manual');await tap('Escape')
await tap('Escape');await shot('pause14');await click('back')
for(const [width,height] of [[390,844],[844,390],[768,1024],[1024,768],[910,600],[820,580],[1366,720],[640,360],[320,667]]){
 await p.setViewportSize({width,height});await wait(160)
 await click('switch'+(width%3===1?1:0));await shot('menu14-'+width)
 const issues=await p.evaluate(()=>{
 const els=[...document.querySelectorAll('#menu button')].map(el=>el.getBoundingClientRect()).filter(rect=>rect.width)
 return els.filter((r,i)=>r.x<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||els.some((other,j)=>i!==j&&other.left<r.right&&other.right>r.left&&other.top<r.bottom&&other.bottom>r.top))
 })
 if(issues.length)throw Error('overlap at '+width+JSON.stringify(issues))
}
console.log("HUD AND SELECTION OK")
