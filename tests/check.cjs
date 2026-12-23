const {chromium}=require('playwright')
const {pathToFileURL}=require('url')
const simulation=new Set([
 'acts','arc14','audio12','cutReel','dynamics','fight','gear','gunSeat','moves',
 'port','scale','slash14','spray','suite','surfaces','survey','sweep','tail13'
])
const [mode='home',w='1440',h='900']=process.argv.slice(2)
;(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-gpu','--use-angle=metal','--no-first-run','--disable-background-timer-throttling']})
try{
 if(simulation.has(mode))globalThis.fsForReel=require('node:fs')
 const p=await browser.newPage({viewport:{width:+w,height:+h}})
 const log=msg=>console.log(msg.slice(0,1400))
 let errors=0
 p.on('console',x=>{if(x.type()==='error')errors++;if(errors<4)log(x.text())})
 p.on('pageerror',e=>{if(++errors<5)log(e.stack)})
 const wait=n=>p.waitForTimeout(n)
 const shot=async(label)=>{await wait(190);await p.screenshot({path:'tests/'+label+'.jpg',quality:91})}
 const tap=async key=>p.keyboard.press(key)
 const click=async id=>p.locator('#'+id).click({timeout:id==='standFly'?12000:2500})
 const local=simulation.has(mode)?'/build/sim.html':'/SkyPass.html'
 const url=process.env.SITE_URL||pathToFileURL(process.cwd()+local).href
 await p.goto(url+'#qa',{timeout:120000})
 await p.waitForFunction(()=>window.qa||document.getElementById('loadInfo').innerText.includes('错误'),null,{timeout:process.env.SITE_URL?150000:26000})
 const state=()=>p.evaluate(()=>window.qa?.stats())
 await wait(500)
 console.log(await state())
 if(mode==='home'){await shot('home');await click('switch1');await wait(360);await shot('home1')}
 else await (new Function('p','wait','shot','tap','click','state','return (async()=>{'+require('fs').readFileSync('tests/'+mode+'.js','utf8')+'})()'))(p,wait,shot,tap,click,state)
 if(errors)throw Error('Browser errors '+errors)
}finally{await browser.close()}
})().catch(e=>{console.log(e.stack);process.exitCode=1})
