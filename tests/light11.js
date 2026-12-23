for(let k of [0,5,16,17,18,19,20,21,22,23]){
 const [data,...stats]=await p.evaluate(k=>portSurvey(k),k)
 globalThis.fsForReel.writeFileSync('tests/quay'+k+'.jpg',Buffer.from(data,'base64'))
 console.log(k,...stats)
 if(k===5)console.log(await p.evaluate(()=>towerAudit()))
}
