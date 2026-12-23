for(let k=0;k<16;k++){
 const [data,...stats]=await p.evaluate(k=>portSurvey(k),k)
 globalThis.fsForReel.writeFileSync('tests/port'+k+'.jpg',Buffer.from(data,'base64'))
 console.log(k,...stats)
}

console.log(await p.evaluate(()=>coastReport()))
const report=await p.evaluate(()=>coastMetrics())
console.log(JSON.stringify(report))
if(report.checked!==(await p.evaluate(()=>coastReport())).buildings)throw Error('unverified footprints')
if(report.sky||report.water||report.checked<2500||report.access.some(x=>x.gap))throw Error('detached city elements')
