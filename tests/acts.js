for(let i of [0,1])for(let j of [0,1,2,3,4,5,6]){
 const result=await p.evaluate(a=>act8(...a),[i,j]);console.log(JSON.stringify(result));if(result[0]!=='win')throw Error('episode '+j)
}
for(let [i,j,t] of [[1,0,.1],[0,0,7],[1,1,12],[0,6,19],[0,2,.7],[1,3,.1]]){await p.evaluate(a=>act8(...a),[i,j,t,true]);await shot('op'+j+'_'+i)}

for(let i of [0,1]){
 const r=await p.evaluate(i=>missedDeck(i),i)
 console.log('off-center',r);if(r[0]!=='fail')throw Error('missed deck')
}
