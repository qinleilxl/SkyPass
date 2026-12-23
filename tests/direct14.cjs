const {chromium}=require('playwright')
const {pathToFileURL}=require('url')
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
 for(const name of ['Kestrel','Manta']){
 const p=await b.newPage({viewport:{width:1420,height:830}})
 p.on('console',m=>console.log(name,m.type(),m.text().slice(0,230)))
 p.on('pageerror',m=>console.log('ERROR',m.message,m.stack?.slice(0,260)))
 const st=Date.now()
 await p.goto(pathToFileURL(process.cwd()+'/Hangar14/'+name+'.html').href)
 await p.waitForFunction(()=>document.querySelector('#notice')?.hidden||window.inspector,null,{timeout:20000})
 console.log(name,Date.now()-st,await p.locator('#views').innerText())
 await p.waitForTimeout(600)
 await p.screenshot({path:'tests/raw'+name+'.jpg',quality:90})
 await p.close()
 }
 }finally{await b.close()}
})()
