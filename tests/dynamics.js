const rows=await p.evaluate(()=>window.dyn());console.log(JSON.stringify(rows))
if(rows[0][2]>=rows[3][2]||rows[1][2]<=rows[3][2]||rows[4][4]<.45||!rows[5][5]||rows.at(-1)[6]>=90)throw Error("dynamics")
for(let i of [0,1])for(let m of [0,1,2]){
 const s=await p.evaluate(a=>qaQuick(...a),[i,m])
 if(s.join()!=='air,true,0,0,play')throw Error('spawn '+s)
}
console.log('passed')
