let cue13=null,pick13=0;
const slotButtons=[],rackNames=['前中','前左','前右','后中','后左','后右'];
function build13(pane){
 pane.id='stores';
 function buttons(cls,actions){
   const row=elem(pane,'div','presets '+cls);
   return actions.map(([text,fn,id])=>{
     const b=elem(row,'button','',text);b.onclick=fn;if(id)b.id=id;return b
   })
 }
 function slider(name,id,fn){
   const box=elem(pane,'div','control'),row=elem(box,'div','row');
   const label=elem(row,'label','',name);label.htmlFor=id;
   const btn=elem(row,'button','value'),input=elem(box,'input');
   Object.assign(input,{type:'range',min:0,max:1,step:.001,id,value:0});
   input.oninput=()=>fn(+input.value);btn.onclick=()=>fn(0);
   if(id!=='progress13')controls[id]={input,btn};
   else btn.id='chosenProgress'
 }
 const face=id=>{follow=false;view(id)};
 const resetPose=()=>Object.fromEntries(shotKeys.map(k=>[k,0]));
 function stow(bay){
   if(![51,52,60,61].includes(camID))face(51);
   for(const k of shotKeys)if(values[k]>0&&values[k]<1)values[k]=1;
   preset({bay,burst:0},6)
 }
 buttons('',[['开舱',()=>stow(1)],['关舱',()=>stow(0)],['复装',()=>{
   pick13=0;manual({...resetPose(),bay:1,burst:0});face(51)
 },'reload']]);
 slider('机腹舱门','bay',v=>{
   for(const k of shotKeys)if(values[k]>0&&values[k]<1)values[k]=1;
   inputValue('bay',v)
 });
 const tally=elem(pane,'div','row joint-title','挂舱');elem(tally,'span','unit').id='tally13';
 slotButtons.push(...buttons('',[1,0,2,4,3,5].map(j=>[rackNames[j],()=>{
    for(const k of shotKeys)if(values[k]>0&&values[k]<1)values[k]=1;
    pick13=j;manual({bay:1,burst:0});face(j<3?52:60)
 },'slot'+(j+1)])));
 for(const b of slotButtons)b.className='slot';
 buttons('actions',[['单发跟拍',()=>run13('one'),'single'],['连续发射',()=>run13('all'),'salvo']]);
 slider('分离与飞行','progress13',v=>{
   if(camID!==53)face(53);
   manual({bay:1,[shotKeys[pick13]]:v,burst:0});
   if(v===1)face(51)
 });
}
const opticViews=[39,55,56,62,63,64];
function resetLight(){
 if(cue13?.type==='laser'||values.burst>0)manual({opticL:0,opticR:0,burst:0})
}
function cycleLaser(){
 follow=false;
 const doors=[values.opticL,values.opticR];
 manual({burst:0,bank:0});
 if(!opticViews.includes(camID))view(56);
 cue13={type:'laser',at:performance.now(),doors};
 refresh();request()
}
function laserTick(now){
 const {doors,at}=cue13;
 const t=Math.max(0,(now-at)/1000);
 const rise=1.13*(1-Math.min(...doors)),dt=t-rise,fall=1.16;
 const u=rise?clamp(t/rise,0,1):1, v=clamp((dt-1.64)/fall,0,1);
 for(let j=0;j<2;j++){
   values[j?'opticR':'opticL']=(doors[j]+(1-doors[j])*u)*(1-v)
 }
 values.burst=dt>.09&&dt<1.54?(dt-.09)/1.45:0;
 $('phase').textContent=dt<0?'展开镜组':dt<1.64?'激光脉冲':'收回镜组';
 if(v===1){
   cue13=null;$('phase').textContent='手动'
 }
 refresh()
}
function refresh13(){
 const count=shotKeys.filter(k=>values[k]===0).length;
 $('tally13').textContent=count+' / 6　已挂载';
 for(const b of slotButtons){
   const j=+b.id.slice(4)-1;
   b.classList.toggle('empty',values[shotKeys[j]]>0);b.classList.toggle('on',j===pick13);
   b.setAttribute('aria-pressed',String(j===pick13));b.title=rackNames[j]+(values[shotKeys[j]]>0?' · 已分离':' · 在舱')
 }
 const t=values[shotKeys[pick13]],inp=$('progress13');inp.value=t;line(inp,t,0,1);
 $('chosenProgress').textContent=rackNames[pick13]+' · '+Math.round(100*t)+'%';
 $('fire').disabled=cue13?.type==='laser';
 $('single').disabled=$('salvo').disabled=!count||!!cue13;
}
function run13(type){
 follow=false;
 const pending=shotKeys.map((k,i)=>i).filter(i=>!values[shotKeys[i]]);
 if(!pending.length)return;
 const index=pending.includes(pick13)?pick13:pending[0];
 const seq=[index,...pending.filter(i=>i!==index)];
 const pose={burst:0,gear:0,canopy:0,bank:0};
 for(const k of shotKeys)if(values[k]>0&&values[k]<1)pose[k]=1;
 manual(pose);
 pick13=index;view(type==='one'?53:54)
 cue13={type,seq,at:performance.now(),door:values.bay};
 $('phase').textContent=type==='one'?'单发跟拍':'连续发射';
 refresh();request()
}
function step13(now){
 if(cue13.type==='laser')return laserTick(now);
 const {type,seq,at,door}=cue13;
 const duration=type==='one'?3.67:2.54;
 const elapsed=(now-at)*.001,fade=(1-door)*.84;
 let done=false;

   const u=fade===0?1:clamp(elapsed/fade,0,1);
   values.bay=door+(1-door)*u*u*(3-2*u);
   const count=type==='one'?1:seq.length;
   for(let k=0;k<count;k++){
     const t=clamp((elapsed-fade-k*.492)/duration,0,1);
     values[shotKeys[seq[k]]]=t;
     if(type==='all'&&t>0&&t<.24)pick13=seq[k];
     if(k===count-1&&t>=1)done=true
   }
 if(done){
    cue13=null;$('phase').textContent='手动';

       const fresh=shotKeys.findIndex(k=>!values[k]);
       if(fresh>=0)pick13=fresh;
       if(camID===53||camID===54)view(51)
 }
 refresh()
}
