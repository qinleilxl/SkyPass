// Angles are in radians. Heading and pitch describe the velocity, while
// body attitude can depart from that tangent during a high-alpha figure.
const {PI:P,cos:C,sin:S,abs:A,min,max,atan2}=Math,tau=2*P
const sat=x=>min(1,max(x,0))
export const blend=x=>(x=sat(x),x*x*(3-2*x))
const ramp=(u,a,b)=>blend((u-a)/(b-a))
const bell=(u,a,b)=>S(P*sat((u-a)/(b-a)))**2
const pulse=(u,a,b,c,d)=>ramp(u,a,b)-ramp(u,c,d)
const bend=u=>u-.072*S(tau*u)
export const sections=['滚转与规避','垂直机动','航向与能量','高迎角机动','组合特技']
const list=[
 ['roll','轴向滚转','Z',2.16,'沿航向滚转一周，改出时保持原航向。'],
 ['barrel','桶滚','A / D + Z',4.45,'机头画圆，飞行轨迹绕前进轴形成螺旋。'],
 ['shift','侧移滚转','1',2.8,'滚转时横移一条航线，避开正前方。'],
 ['snap','快滚','',1.78,'短促拉杆和蹬舵，绕机身快速滚转。'],
 ['point','四点滚','',5.2,'在两个刀锋位和倒飞位依次停顿。'],
 ['inverted','倒飞','',5.5,'半滚后维持倒飞，随后回正。'],
 ['knife','刀锋飞行','',4.8,'侧立机翼，用方向舵保持航迹。'],
 ['corkscrew','双螺旋滚转','',7.7,'连续完成两圈带位移的螺旋。'],

 ['loop','垂直筋斗','W + Z',6.7,'沿竖直圆弧拉起，通过顶点后俯冲改平。'],
 ['immel','殷麦曼转弯','Q / E + Z',4.75,'上半筋斗接半滚，增高并反向。'],
 ['split','破 S','S + Z',4.95,'先倒飞，再向下拉半筋斗，降低高度反向。'],
 ['outside','外筋斗','',7.8,'前推形成向下的负载荷圆弧。'],
 ['wing','跃升转弯','2',5.4,'跃升至顶点后侧倒，反向俯冲。'],
 ['hammer','锤头转弯','',6.4,'陡直上升，顶端蹬舵，机头向下再拉平。'],
 ['square','方形筋斗','',9.8,'分四次拉起，直线段分隔四个圆角。'],
 ['halfCuban','半古巴八字','',5.9,'上拉五分之八圈，在斜下线半滚改平。'],

 ['break','急转脱离','3',3.8,'迅速压坡度完成九十度转向。'],
 ['reverse','水平反向','4',6.1,'保持高度大坡度转过一百八十度。'],
 ['high','高悠悠','5',5.7,'转向时先爬升减速，随后俯冲回到同一高度。'],
 ['low','低悠悠','6',5.35,'转弯中先俯冲增速，再拉起回到原高度。'],
 ['chandelle','急跃升转弯','',6.45,'持续爬升并转过一百八十度，顶点收坡度。'],
 ['scissor','水平剪刀','7',7.85,'连续左右换向，减慢向前闭合。'],
 ['rolling','滚转剪刀','8',8.5,'两轮交替跃升和滚转，反复交叉航线。'],
 ['spiral','俯冲螺旋','',9.5,'带坡度向下盘旋一周后拉平。'],

 ['cobra','眼镜蛇','X + Z',3.35,'机头快速拉过垂直，减速后俯仰改出。'],
 ['kulbit','库尔比特','Shift + Z',4.1,'机身近距翻转一周，速度方向只小幅抬升。'],
 ['bell','钟形机动','9',6.9,'竖直爬升至低速，短暂尾滑再压头俯冲。'],
 ['herbst','赫布斯特转弯','0',4.35,'高迎角减速，带滚转换向后重新加速。'],
 ['leaf','落叶飘','',7.7,'大迎角下交替摆翼，消耗速度和高度。'],
 ['pedal','蹬舵转向','',4.1,'机头先转，速度方向滞后跟入，横向改出。'],

 ['cuban','古巴八字','',11.8,'两次五分之八筋斗，中间沿斜线半滚。'],
 ['rcuban','反古巴八字','',11.8,'先斜向爬升并半滚，再完成两段下拉弧。'],
 ['eight','水平八字','',16.4,'连续完成两个方向相反的水平圆。'],
 ['lazy','懒八字','',11.9,'爬升、侧倾、下降相连的双向转弯。'],
 ['doubles','双筋斗','',12.7,'连续两圈纵向筋斗，第二圈回到原航向。'],
 ['victory','胜利滚转','',4.75,'斜向拉升，滚转一周后回到水平。']
]
const groups=[0,8,16,24,30,36]
export const figures=list.map(([key,name,hot,duration,info],i)=>({key,name,hot,duration,info,group:groups.findIndex(v=>v>i)-1}))
export const byKey=Object.fromEntries(figures.map(d=>[d.key,d]))
export function sample(key,u,s=1){
 const r=blend(u),a=tau*u,b=bell(u,0,1),c=S(a),q=bend(u)
 let y=0,t=0,bank=0,spin=0,alpha=0,drift=0,k=1,side=0,orbit=null,extra=0
 const curve=(range,tilt=1.25)=>{y=range*r;bank=tilt*pulse(u,0,.23,.77,1)}
 const four=(count)=>{let z=0;for(let j=0;j<count;j++)z+=ramp(u,j/count,(j+.68)/count);return z}
 const vertical=(total,sign=1)=>{t=total*q*sign;k=1-.14*sign*(1-C(t));side=.95*b;orbit=0}
 switch(key){
  case 'roll':spin=tau*r;break
  case 'barrel':case 'corkscrew':{
   const w=tau*(key==='barrel'?1:2)*r
   spin=w;t=.42*S(w)*S(P*u);y=-.39*C(w)*S(P*u);k=1-.17*(1-C(w))*.5
   side=.24*b;break
  }
  case 'shift':spin=tau*r;y=.39*b;t=.13*c;break
  case 'snap':spin=tau*ramp(u,.09,.88);alpha=.19*bell(u,.02,.66);drift=.18*c*b;t=.06*c;break
  case 'point':spin=.5*P*four(4);break
  case 'inverted':spin=P*(ramp(u,0,.24)+ramp(u,.76,1));alpha=-.046*pulse(u,.17,.27,.73,.83);break
  case 'knife':spin=.5*P*pulse(u,0,.24,.76,1);drift=-.093*b;break
  case 'loop':vertical(tau);break
  case 'doubles':vertical(2*tau);t=2*tau*u-.4*S(2*tau*u);k=1-.145*(1-C(t));break
  case 'outside':vertical(tau,-1);break
  case 'square':vertical(tau);t=.5*P*four(4);k=1-.13*(1-C(t));break
  case 'immel':
    t=P*bend(sat(u/.675));spin=P*ramp(u,.665,.982);k=1-.33*ramp(u,.08,.68)+.15*ramp(u,.68,1);orbit=P*r;break
  case 'split':
    spin=P*ramp(u,0,.286);t=-P*bend(sat((u-.288)/.712));k=1+.25*ramp(u,.29,.91);orbit=P*r;break
  case 'wing':case 'hammer':{
    const hammer=key==='hammer'
    y=P*ramp(u,hammer?.4:.24,hammer?.6:.76)
    t=hammer?P*.5*(ramp(u,0,.32)-2*ramp(u,.4,.6)+ramp(u,.68,1)):.99*c
    bank=(hammer?.2:1.48)*b;drift=hammer?.76*bell(u,.34,.59):.08*c;k=1-(hammer?.90:.56)*b;orbit=P*r;break
  }
  case 'halfCuban':
    t=1.25*P*bend(sat(u/.685))-.25*P*ramp(u,.86,1)
    spin=P*ramp(u,.69,.86);k=1-.14*(1-C(t))+.22*ramp(u,.67,1);orbit=P*r;break
  case 'break':curve(P*.5,1.34);k=1-.18*b;break
  case 'reverse':curve(P,1.36);k=1-.24*b;break
  case 'chandelle':curve(P,1.03);t=.63*b;k=1-.38*r;break
  case 'high':case 'low':{
    const f=key==='high'?1:-1
    curve(.65*P,1.05);t=f*.56*c;k=1-f*.31*b;bank*=.76+.24*b;break
  }
  case 'scissor':y=.91*S(2*a)*S(P*u);bank=1.31*C(2*a)*pulse(u,0,.096,.904,1);k=1-.29*b;break
  case 'rolling':spin=tau*(ramp(u,0,.5)-ramp(u,.5,1));y=.64*c;t=.49*S(2*a);k=1-.18*b-.07*(1-C(2*a));break
  case 'spiral':curve(tau,1.27);t=-.42*pulse(u,0,.24,.77,1);k=1+.22*b;break
  case 'cobra':alpha=2.03*pulse(u,.016,.338,.475,.902)-.093*bell(u,.9,1);k=1-.71*pulse(u,.105,.62,.71,1);t=.14*c;side=1.19*b;break
  case 'kulbit':alpha=tau*ramp(u,.07,.906);k=1-.78*b;t=.42*c;side=1.34*b;break
  case 'bell':{
    const v=ramp(u,.44,.696)
    t=P*.5*(ramp(u,0,.31)-2*v+ramp(u,.718,1))
    k=1-pulse(u,.013,.422,.54,.96)+.13*bell(u,.419,.552)
    alpha=.4*bell(u,.43,.612);extra=-.34*bell(u,.419,.552);side=1.24*b;orbit=0;break
  }
  case 'herbst':y=P*ramp(u,.28,.89);t=.34*c;alpha=1.42*b;bank=1.52*bell(u,.18,.87);drift=.84*bell(u,.24,.62);k=1-.75*b;orbit=P*r;break
  case 'leaf':t=-.72*b;alpha=1.13*b;bank=1.05*S(3*a)*b;drift=.55*C(3*a)*b;y=.26*S(3*a)*b;k=1-.73*b;side=.66*b;break
  case 'pedal':y=.5*P*ramp(u,.25,1);drift=1.33*bell(u,.07,.76);alpha=.44*b;bank=.35*c;k=1-.64*b;break
  case 'cuban':case 'rcuban':{
    const half=u>=.5?1:0,v=u*2-half,rev=key==='rcuban'
    // Stitch the two halves in the same Euler chart, through inverted flight.
    const x=rev?1-v:v
    const arc=1.25*P*bend(sat(x/.66))-.25*P*ramp(x,.843,1)
    t=half?P-(rev?P-arc:arc):rev?P-arc:arc
    if(rev)t=-t
    spin=P*(half+(rev?1-ramp(x,.656,.84):ramp(x,.656,.84)))
    orbit=P*(half?1-blend(v):blend(v));k=1-.12*(1-C(arc))+.24*blend(x);break
  }
  case 'eight':case 'lazy':{
    const w=key==='eight'?tau:P
    y=w*(ramp(u,0,.5)-ramp(u,.5,1));bank=(key==='eight'?1.31:.95)*Math.tanh(2.65*c)
    if(key==='lazy')t=.55*S(2*a)
    k=1-.16*(1-C(2*a));break
  }
  case 'victory':spin=tau*ramp(u,.21,.855);t=.62*b;y=.23*r;k=1-.23*b;break
 }
 return {yaw:y*s,pitch:t,bank:bank*s,spin:spin*s,alpha,drift:drift*s,k,extra,orbit:orbit==null?null:orbit*s,side:side*s}
}
