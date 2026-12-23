const {chromium}=require('playwright')
const {pathToFileURL}=require('url')
const [mode='home',w='1440',h='900']=process.argv.slice(2)
;(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-gpu','--use-angle=metal','--no-first-run','--disable-background-timer-throttling']})
try{
 if(mode==='cutReel'||mode==='reel'||mode==='teaser'||mode==='velocity'||mode==='scale'||mode==='film9'||mode==='port'||mode==='spray'||mode==='bay'||mode==='amber'||mode==='light11'||['gunSeat','flightdeck13','seat13','tail13','clip13','burn13','detail13','height12','audio12','facades12','flight12'].includes(mode))globalThis.fsForReel=require('fs')
 const p=await browser.newPage({viewport:{width:+w,height:+h}})
 const log=msg=>console.log(msg.slice(0,1400))
 let errors=0
 p.on('console',x=>{if(x.type()==='error')errors++;if(errors<4)log(x.text())})
 p.on('pageerror',e=>{if(++errors<5)log(e.stack)})
 const wait=n=>p.waitForTimeout(n)
 const shot=async(label)=>{await wait(190);await p.screenshot({path:'tests/'+label+'.jpg',quality:91})}
 const tap=async key=>p.keyboard.press(key)
 const click=async id=>p.locator('#'+id).click({timeout:2500})
 await p.goto((process.env.SITE_URL||pathToFileURL(process.cwd()+(['arc14','slash14','cutReel','gunSeat','flightdeck13','seat13','tail13','clip13','burn13','detail13','height12','audio12','facades12','flight12','light11','amber','spray','bay','port','sweep','film9','surfaces','scale','velocity','teaser','acts','survey','dynamics','quick','story','replay4','ops','accept','suite','inspect','gear','baseline','moves','frames3','fight','reel'].includes(mode)?'/build/sim.html':'/SkyPass.html')).href)+'#qa',{timeout:120000})
 await p.waitForFunction(()=>window.qa||document.getElementById('loadInfo').innerText.includes('错误'),null,{timeout:process.env.SITE_URL?150000:26000})
 const state=()=>p.evaluate(()=>window.qa?.stats())
 await wait(500)
 console.log(await state())
 if(mode==='home'){await shot('home');await click('switch1');await wait(360);await shot('home1')}
 else await (new Function('p','wait','shot','tap','click','state','return (async()=>{'+require('fs').readFileSync('tests/'+mode+'.js','utf8')+'})()'))(p,wait,shot,tap,click,state)
 if(errors)throw Error('Browser errors '+errors)
}finally{await browser.close()}
})().catch(e=>{console.log(e.stack);process.exitCode=1})
