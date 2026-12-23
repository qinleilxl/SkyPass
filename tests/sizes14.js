const test=async(w,h,i)=>{
 await p.setViewportSize({width:w,height:h});await wait(310)
 const label='hangar-'+w+'-'
 if(!i){
   await shot(label+'home')
   const boxes=await p.evaluate(()=>['exhibit','paint','footer'].map(id=>{const {x,y,width:w,height:h}=document.getElementById(id).getBoundingClientRect();return [x,y,x+w,y+h].map(Math.round)}))
   console.log(w,boxes)
   await click('exhibit')
 }else await click('stand1')
 await p.waitForFunction(()=>document.querySelector('#standProgress').hidden,null,{timeout:16000})
 await shot(label+i)
 const f=p.frames()[1]
 const dims=await f.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,innerWidth,innerHeight,...['canvas','#play','aside','#views'].map(s=>{const {x,y,width:w,height:h}=document.querySelector(s).getBoundingClientRect();return [x,y,w,h].map(Math.round)})])
 console.log(w,i,dims)
 if(dims[0]>w||dims[5][1]+dims[5][3]>dims[3]||dims[4][3]<220)throw Error('exhibit overflow')
 if(i){
  await click('standBack')
  if((await state()).phase!=='menu')throw Error('return')
 }
}
for(const [w,h] of [[390,844],[844,390],[640,360]])for(let i=0;i<2;i++)await test(w,h,i)
for(const [width,height] of [[648,390],[320,667],[1024,576],[1280,720]]){
 await p.setViewportSize({width,height});await shot('hangar-'+width+'-home')
}
