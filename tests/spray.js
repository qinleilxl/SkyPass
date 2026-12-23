for(let [i,side,up,jpg] of await p.evaluate(()=>wetTest())){
 console.log({i,side,up})
 globalThis.fsForReel.writeFileSync('tests/wet'+i+'_'+side+'.jpg',Buffer.from(jpg,'base64'))
}
console.log('flight integration',await p.evaluate(()=>wetDynamics()))
