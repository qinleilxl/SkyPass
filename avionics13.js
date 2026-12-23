import {inletChart} from './estuary'
import {clamp,islands,terrain} from './world'
import {carrierZ} from './habitat'

const {PI,cos,sin,round,abs,min,max,hypot,atan2}=Math
const rad=PI/180
const heading=v=>String((round(v/rad)%360+360)%360).padStart(3,'0')+'°'
const signed=n=>(n>0?'+':'')+n
const white='#e3eeed',grey='#a2b4bd',line='#557379',dim='#233b42',dark='#060e13'
const gold='#ffc261',red='#ff755c',green='#86f393',routeColour='#ebbaff'
const strip={x:0,z:1665},carrier={x:0,z:carrierZ}

// Build shared, chart-scale hypsometric outlines once per visible island.
// Radial probes are for cartography only. Flight and collision use the
// original terrain at full resolution. The inlet itself has surveyed edges.
const contours=new WeakMap()
function section(island){
 if(contours.has(island))return contours.get(island)
 const [x,z,w,d,h]=island,paths=[new Path2D(),new Path2D(),new Path2D()]
 for(let j=0;j<24;j++){
   const u=w*cos(j*PI/12),v=d*sin(j*PI/12)
   const radii=[0,0,0]
   for(let k=1;k<=10;k++){
     const q=k*.1,y=terrain(x+u*q,z+v*q)
     if(y>1)radii[0]=q
     if(y>.24*h)radii[1]=q
     if(y>.51*h)radii[2]=q
   }
   for(let i=0;i<3;i++)paths[i].lineTo(x+u*radii[i],z+v*radii[i])
 }
 for(const p of paths)p.closePath()
 contours.set(island,paths)
 return paths
}

export function display(id,panel){
 const {m,a,fill,text,path,cir}=panel(1536,512)
 const cue=id?'#79e4ff':'#95f79a'
 const land=id?['#163940','#28515a','#446367']:['#203c33','#364f3c','#57664a']
 const sky=a.createLinearGradient(0,-220,0,0)
 sky.addColorStop(0,'#113962');sky.addColorStop(1,'#3175a0')
 const earth=a.createLinearGradient(0,0,0,185)
 earth.addColorStop(0,id?'#63513e':'#875736');earth.addColorStop(1,'#342a24')
 const stroke=(x,y,X,Y,c=line,w=2)=>{a.strokeStyle=c;a.lineWidth=w;a.beginPath();a.moveTo(x,y);a.lineTo(X,Y);a.stroke()}
 const shape=(pts,c,border,w=2)=>{
   a.beginPath();for(const pt of pts)a.lineTo(pt[0],pt[1]);a.closePath()
   a.fillStyle=c;a.fill()
   if(border){a.strokeStyle=border;a.lineWidth=w;a.stroke()}
 }
 function header(left,mid,right,c=white){
   stroke(14,47,498,47)
   text(17,28,left,22,cue,'left');text(256,28,mid,23);text(495,28,right,22,c,'right')
   stroke(14,454,498,454)
 }
 function map(p,mode,pos,focus,course){
   const target=!p.home&&focus?.alive?focus.pos:null
   const next=mode===0&&!p.home?course[p.progress]:null
   const ally=!p.home&&p.convoy?.pos
   const cv=!p.home&&p.operation==='trap'
   const fix=target||next||ally||(cv?carrier:strip)
   const type=target?'TGT':next?'WPT '+(1+p.progress):ally?'ALLY':cv?'CV':p.home?'RTB':'RWY 18'
   const dx=fix.x-pos.x,dz=fix.z-pos.z,rangeTo=hypot(dx,dz)
   const range=max(5,Math.ceil(max(rangeTo*1.15,p.alt*1.1)/5000)*5)
   const az=atan2(dx,-dz),k=.155/range
   const alert=target?(p.lock>=1?red:gold):next||p.home||cv?routeColour:cue
   header('HSI',heading(p.yaw),target?p.lock>=1?'LOCK':'TRK':p.home?'ILS 18':mode===1?'INT':'NAV',target?alert:cue)
   text(18,81,'RNG',18,grey,'left');text(18,107,range,26,cue,'left')
   text(18,132,'KM',17,grey,'left')
   text(493,81,'BRG',18,grey,'right');text(493,107,heading(az),23,alert,'right')
   a.save();a.translate(256,251)
   a.save();cir(0,0,155,line);a.clip()
   fill(-156,-156,312,312,'#0a1f28')
   a.rotate(-p.yaw)
   inletChart(a,pos.x,pos.z,k,land[0])
   a.save();a.scale(k,k);a.translate(-pos.x,-pos.z)
   for(const island of islands){
     if(abs(island[0]-pos.x)>1000*range+island[2]||abs(island[1]-pos.z)>1000*range+island[3])continue
     const paths=section(island)
     for(let i=0;i<3;i++){a.fillStyle=land[i];a.fill(paths[i])}
   }
   a.restore()
   // Fixed north/east grid at one quarter of the selected range.
   const step=155/4
   for(let i=-4;i<=4;i++){
     const u=step*i-pos.x*k%step,v=step*i-pos.z*k%step
     stroke(u,-156,u,156,'#87bac22a',1)
     stroke(-156,v,156,v,'#87bac22a',1)
   }
   const x0=-pos.x*k
   fill(x0-2.5,(510-pos.z)*k,5,max(6,2310*k),gold)
   fill(x0-3,(carrierZ-pos.z)*k-6,6,12,cue)
   if(next){
     a.beginPath();a.moveTo(0,0)
     for(let i=p.progress;i<course.length;i++)a.lineTo((course[i].x-pos.x)*k,(course[i].z-pos.z)*k)
     a.strokeStyle=routeColour;a.lineWidth=2.5;a.stroke()
     for(let i=p.progress;i<course.length;i++)cir((course[i].x-pos.x)*k,(course[i].z-pos.z)*k,5,routeColour,2)
   }
   if(ally){
     const x=(ally.x-pos.x)*k,y=(ally.z-pos.z)*k
     path([[x-9,y+7],[x,y-7],[x+9,y+7]],green,3)
   }
   if(target||p.home||cv){
     a.setLineDash([10,7]);stroke(0,0,dx*k,dz*k,alert,2);a.setLineDash([])
   }
   a.restore()
   a.setLineDash([5,6]);cir(0,0,77.5,'#9cc9cb99',1.5);a.setLineDash([])
   stroke(0,-155,0,-24,'#d1e7ea9e')
   for(let i=0;i<72;i++){
     const hr=i*PI/36-p.yaw,s=sin(hr),c=-cos(hr),r=i%6?i%2?161:165:169
     stroke(155*s,155*c,r*s,r*c,i%2?grey:white,i%6?1.6:3)
     if(i%6===0){
       const main=i%18===0
       text(s*180,c*180,main?'NESW'[i/18]:String(i/2).padStart(2,'0'),main?22:18,main?cue:white)
     }
   }
   const x=dx*k,y=dz*k,tx=cos(p.yaw)*x+sin(p.yaw)*y,ty=cos(p.yaw)*y-sin(p.yaw)*x
   if(target||next||ally||cv||p.home){
     if(target)cir(tx,ty,p.lock>=1?13:10,alert,3)
     else cir(tx,ty,9,alert,3)
     a.save();a.rotate(az-p.yaw)
     shape([[-8,-143],[0,-157],[8,-143]],alert)
     a.restore()
   }
   shape([[-8,-202],[8,-202],[0,-193]],white)
   const own=[[0,-20],[3,-7],[19,2],[19,6],[3,2],[3,11],[9,16],[9,18],[0,16],[-9,18],[-9,16],[-3,11],[-3,2],[-19,6],[-19,2],[-3,-7]]
   shape(own,white,dark)
   a.restore()
   text(18,481,type,22,alert,'left')
   text(256,481,(rangeTo*.001).toFixed(2)+' KM',24)
   text(494,481,target?'L '+round(p.lock*100)+'%':'HDG UP',19,target?alert:grey,'right')
 }

 // Continuous metric tapes. Both scroll about a fixed index, with a
 // protected numeric opening that fits the full five-digit altitude.
 function tape(right,value,interval,unit){
   a.save()
   a.translate(right?502:10,0)
   const s=right?-1:1
   text(51*s,86,unit,20,grey)
   fill(right?-98:0,108,98,260,'#0e1c23')
   stroke(97*s,108,97*s,368,grey)
   const base=Math.floor(value/interval)*interval
   for(let j=-5;j<=6;j++){
     const u=base+j*interval,y=238-(u-value)*27/interval
     if(u<0||y<116||y>360)continue
     const full=u%(interval*2)===0
     stroke(s*(full?77:87),y,s*97,y,full?white:grey)
     if(full)text(38*s,y,u,20,white)
   }
   shape([[s,214],[92*s,214],[106*s,238],[92*s,262],[s,262]],dark,cue,2.5)
   text(48*s,239,round(value),right?28:32,cue)
   a.restore()
 }
 function attitude(p){
   const v=p.trackSpeed??p.speed
   const pitch=p.pitch+(p.alpha||0),bank=p.bank+p.spin+(cos(pitch)<0?PI:0)
   const angle=Math.asin(sin(pitch))/rad
   header('PFD',id?'M–11':'K–17',p.home?'AUTO':p.advanced?'STICK':'MAN',cue)
   a.save();a.translate(256,238)
   a.save();cir(0,0,132,grey,3);a.clip()
   a.rotate(-bank);a.translate(0,angle*4.4)
   fill(-135,-540,270,540,sky);fill(-135,0,270,540,earth)
   stroke(-135,0,135,0,white,3)
   for(let k=-18;k<=18;k++){
     const y=-k*22
     if(!k||abs(y+angle*4.4)>131)continue
     const size=k%2?18:43
     stroke(-size,y,size,y,white,2)
     if(k%2===0){
       text(-64,y,abs(k*5),17);text(64,y,abs(k*5),17)
     }
   }
   a.restore()
   for(const deg of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){
     const h=deg*rad,r=deg%30?145:153
     stroke(136*sin(h),-136*cos(h),r*sin(h),-r*cos(h),white,3)
   }
   a.save();a.rotate(-bank)
   shape([[-8,-119],[0,-132],[8,-119]],gold,dark,1)
   a.restore()
   const reticle=[[-103,0],[-46,0],[-46,12],[-35,12],[-35,0],[-18,0]]
   for(let j=0;j<2;j++){path(reticle,dark,10);path(reticle,gold,5);a.scale(-1,1)}
   shape([[-10,0],[0,-7],[10,0],[0,7]],gold,dark)
   // Flight path relative to boresight, displaced by angle of attack
   // and sideslip. Keep it inside the instrument in post-stall moves.
   const vx=clamp((p.drift||0)/rad*4.4,-87,87),vy=clamp((p.alpha||0)/rad*4.4,-89,89)
   if(p.stage==='air'&&hypot(vx,vy)>13){
     cir(vx,vy,7,cue,2);stroke(vx-17,vy,vx-7,vy,cue);stroke(vx+7,vy,vx+17,vy,cue);stroke(vx,vy-14,vx,vy-7,cue)
   }
   a.restore()
   tape(false,v*3.6,50,'KM/H')
   tape(true,p.alt,100,'ALT M')
   text(256,73,'AOA '+((p.alpha||0)/rad).toFixed(1)+'°',19,grey)
   text(18,412,'M '+(v/343).toFixed(2),24,cue,'left')
   text(256,412,'G '+p.gLoad.toFixed(1),24,p.stress>.64?gold:white)
   text(494,412,'V/S',19,grey,'right')
   text(437,412,signed(round(p.verticalSpeed??p.speed*sin(p.pitch))),24,white,'right')
   const stage=p.stall>.47?'STALL':p.stress>.64?'G LIMIT':p.recover?'LEVEL':p.loop?p.loop.which.toUpperCase().slice(0,7):p.stage.toUpperCase()
   text(18,481,stage,22,p.stall>.47?red:cue,'left')
   text(256,481,'P '+signed(round(angle))+'°',22)
   text(494,481,'B '+signed(round(atan2(sin(bank),cos(bank))/rad))+'°',22,white,'right')
 }
 function gauge(x,name,value,warning,low=false){
   const f=clamp(value),start=.76*PI,arc=1.48*PI
   const paint=warning?gold:cue
   a.save();a.translate(x,151)
   cir(0,0,72,dim,9,start,start+arc)
   if(f>0)cir(0,0,72,paint,7,start,start+arc*f)
   cir(0,0,87,low?gold:red,3,start+arc*(low?0:.92),start+arc*(low?.23:1))
   for(let i=0;i<=20;i++){
     const h=start+arc*i/20,x=cos(h),y=sin(h),r=i%5?i%2?80:84:90
     stroke(76*x,76*y,r*x,r*y,i%2?grey:white,i%5?1.5:3)
   }
   a.save();a.rotate(start+arc*f)
   shape([[55,-5],[76,0],[55,5]],white)
   a.restore()
   text(0,-12,round(f*100)+'%',31,paint)
   text(0,23,name,21,white)
   text(-63,71,'0',16,grey);text(68,71,'100',16,grey)
   a.restore()
 }
 function systems(p){
   header(id?'GRAV':'ENG',p.overheat?'OVHT':p.boost>.5?'MAX':'SYS',round(p.hp)+' HP',p.hp<35?red:cue)
   gauge(134,'THR',p.thrust,p.thrust>.94)
   if(id)gauge(378,'FIELD',p.energy,p.energy<.23,true)
   else gauge(378,'RPM',p.power*(.61+.39*p.thrust),p.thrust>.91)
   const c=p.overheat?red:p.heat>.75?gold:cue
   text(17,254,'HEAT',21,white,'left')
   fill(93,249,305,10,dim)
   fill(93,249,305*clamp(p.heat),10,c)
   for(let j=0;j<=10;j++)fill(92+j*30.5,241,2,j%5?5:8,grey)
   fill(321,246,3,16,gold)
   text(495,254,round(p.heat*100)+'%',23,c,'right')
   stroke(14,280,498,280)
   const flag=(x,y,name,on,busy=false)=>{
      const colour=busy?gold:on?green:grey
      a.lineWidth=2;a.strokeStyle=on||busy?colour:line;a.strokeRect(x,y-7,13,13)
      if(on||busy)fill(x+3,y-4,7,7,colour)
      text(x+26,y,name,21,colour,'left')
   }
   flag(24,308,'GEAR',p.gear>.998,p.gear>.002&&p.gear<.998)
   flag(183,308,'BRAKE',p.brake>.25||p.stage==='hold'||p.stage==='park')
   flag(348,308,'SEAL',p.canopy<.001,p.canopy>.001&&p.canopy<.999)
   flag(24,346,id?'PULSE':'LASER',p.deploy>.93,p.deploy>.01&&p.deploy<=.93)
   flag(183,346,id?'BLADE':'BAY',id?p.blade>.96:p.release,id&&p.blade>.01&&p.blade<=.96)
   flag(348,346,'LOCK',p.lock>=1,p.lock>0&&p.lock<1)
   stroke(14,374,498,374)
   if(id){
      text(20,412,'DASH',20,white,'left')
      text(99,412,p.slash?'CUT':p.reload>0?p.reload.toFixed(1)+' S':'RDY',23,p.reload>0?gold:cue,'left')
   }else{
      text(20,412,'DART',20,white,'left')
      text(94,412,max(0,6-p.spent),25,gold)
      for(let j=0;j<6;j++){
         const u=120+j*14
         shape([[u,423],[u,405],[u+4,399],[u+8,405],[u+8,423]],j<p.spent?dim:gold)
      }
   }
   text(260,412,id?'PULSE':'NEXT',20,white,'left')
   text(494,412,p.cd>0?p.cd.toFixed(1)+' S':!id&&p.spent>=6?'EMPTY':'RDY',23,p.cd>0||!id&&p.spent>=6?gold:cue,'right')
   // Servo outputs follow the loaded flight controls, including the
   // automatic corrections applied during a manoeuvre. Units are percent.
   text(17,481,'FCS %',19,grey,'left')
   for(let i=0;i<3;i++){
     const value=[p.servoRoll??p.axis,p.servoPitch??p.lift,p.servoYaw??p.trim][i]
     text(148+140*i,481,['A','E','R'][i]+' '+signed(round(value*100)),21,cue)
   }
 }
 return {m,draw(p,mode,pos,focus,t,course){
   fill(0,0,1536,512,dark)
   if(p.power>=.91){
     map(p,mode,pos,focus,course)
     a.save();a.translate(512,0);attitude(p);a.translate(512,0);systems(p);a.restore()
   }else if(p.power>.09){
     for(let j=0;j<3;j++){
       const x=512*j+256
       text(x,183,id?'M–11':'K–17',23,grey)
       text(x,238,['INS ALIGN','FLIGHT TEST','BUS SYNC'][j],28,cue)
       for(let i=0;i<22;i++)fill(x-165+i*15,279,11,10,i<22*(p.power-.09)/.82?cue:dim)
       text(x,327,round(100*(p.power-.09)/.82)+'%',21,white)
     }
   }
   m.needsUpdate=true
 }}
}
