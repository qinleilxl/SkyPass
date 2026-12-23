const cases=[{},{alt:3000,bank:.9,boost:1},{yaw:.35,look:-.15},{target:true},{frame:3},{alt:4},{yaw:-.25,look:.25},{ship:1},{v:0},{alt:2},{v:3},{yaw:-.45,look:-.22}]
for(const [j,o] of cases.entries()){
 const {jpg,...s}=await p.evaluate(o=>window.gunSeat(o),o)
 console.log(j,o,'near',s.near,'depth',s.marks.map(a=>a[0]),'cores',s.cores,'hit',s.hit)
 globalThis.fsForReel.writeFileSync('tests/'+(process.env.PREF||'gun-seat')+'-'+j+'.jpg',Buffer.from(jpg,'base64'))
 if(s.cores.some(n=>n!==11)||o.target&&s.hit==null)throw Error('shot continuity '+j)
 if(!j&&(s.near!==5.5||s.cores.length!==2||s.marks.some(m=>m[0]>=s.near)))throw Error('bad clipping setup')
}
