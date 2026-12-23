// World X/Z are metres. Distance inland is measured from each surveyed
// cross-section of the fictional inlet. North is -Z, towards the carrier.
const {abs,min,max,sin,cos,floor}=Math
const saturate=x=>min(1,max(0,x))
const mix=(a,b,x)=>a+(b-a)*x
export const fade=(a,b,x)=>{let f=saturate((x-a)/(b-a));return f*f*(3-2*f)}
const east=[
 [-4450,2780],[-3500,1950],[-2910,1190],[-2430,1080],[-1900,1340],[-1210,945],[-980,904],[-650,655],[-320,709],[120,455],[390,400],[780,245],[968,295],[1100,218],[1300,218],[1540,215],[1680,245],[1890,173],[2130,202],[2530,242],[2860,190],[3030,167],[3230,188],[3570,311],[3810,500],[4070,586],[4230,685],[4460,648],[4800,612],[5100,466],[5340,328],[5660,505],[5880,675],[6200,710],[6800,1260],[7550,2440],[8350,2930]]
const west=[
 [-4570,2570],[-3990,1510],[-3710,1340],[-3450,610],[-3300,416],[-3160,0],[-2910,-209],[-2630,-270],[-2170,-222],[-1460,-254],[-910,-275],[-475,-224],[-346,-74],[-265,145],[-80,265],[110,240],[245,183],[480,189],[915,190],[1050,175],[1170,234],[1296,311],[2104,311],[2230,466],[2340,519],[2780,521],[2980,647],[3250,454],[3590,359],[3790,462],[4050,560],[4470,619],[4680,578],[5000,650],[5300,813],[5500,942],[5910,988],[6230,889],[6690,1230],[7310,1720],[7830,2725],[8190,3010]]
const start=-4640,stop=8384,dz=8
function profile(points,s){
 let a=new Float32Array((stop-start)/dz+1),j=1
 for(let i=0;i<a.length;i++){
  let n=start+i*dz
  while(j<points.length-1&&n>points[j][0])j++
  const p=points[j-1],q=points[j],l=points[max(0,j-2)],r=points[min(points.length-1,j+1)]
  const h=q[0]-p[0],f=saturate((n-p[0])/h)
  const flat=p[1]===q[1]
  const v=flat?p[1]:mix(p[1],q[1],f*f*(3-2*f))+f*(1-f)*h*((1-f)*(q[1]-l[1])/(q[0]-l[0])-f*(r[1]-p[1])/(r[0]-p[0]))
  const built=s<0?n>110&&n<2940:n>880&&n<1780||n>4370&&n<5040
  const variation=built?0:(sin(n*.021+s)*5+sin(n*.041-.41*s)*2.68+sin(n*.072)*1.71+sin(n*.159)*.64)
  a[i]=v+variation
 }
 return a
}
const tables=[profile(west,-1),profile(east,1)]
export function shore(side,n){
 const a=tables[side>0?1:0],u=min(a.length-1.00001,max(0,(n-start)/dz)),i=floor(u)
 return mix(a[i],a[i+1],u-i)
}
export const platform=(s,n)=>s<0?3.77+.28*fade(1080,1300,n)-.27*fade(4750,5250,n):3.81+1.13*fade(1590,1670,n)-1.08*fade(3530,4060,n)
export function width(s,n){
 if(s<0&&n>1270&&n<2130)return 1.5
 return 13+19*(.5+.5*cos(.0061*n+s)) + (s===1?fade(1720,2020,n)*fade(3730,3500,n)*17:0)
}
export function grade(s,n,r,startAt=shore(s,n)){
 const inland=r-startAt
 if(inland< -6||r>3050||n>stop||n<start)return -6
 const lift=fade(1340,2190,r)*(.6+.4*sin(.0028*n+1.4*s))*110*fade(125,405,abs(n-4060))
 let y=platform(s,n)*Math.min(1,inland/width(s,n))+lift*fade(20,350,inland)
 const ends=fade(start+100,start+1130,n)*fade(stop-120,stop-1040,n)*fade(3030,2420,r)
 return mix(-6,y,ends)
}
// Concrete on top of the waterline also belongs to the collision
// surface. The same outline creates the rendered quay in habitat.js.
export const quay=[-311.5,1.95,-1700,5.6,4.3,810]
export function lowland(x,z){
 if(abs(x-quay[0])<=quay[3]/2&&abs(z-quay[2])<=quay[5]/2)return quay[1]+quay[4]/2
 if(z>4640||z< -8384||abs(x)>3050)return 0
 const s=x<0?-1:1
 let y=grade(s,-z,abs(x))
 if(x>=0&&z>215&&z<3270&&x<324)y=max(y,grade(-1,-z,-x))
 return max(0,y)
}
export function inletChart(c,x,z,k,color){
 c.fillStyle=color
 for(let s of [-1,1]){
   c.beginPath()
   for(let n=-3850;n<7201;n+=105)c.lineTo((s*shore(s,n)-x)*k,(-n-z)*k)
   for(let n=7200;n>=-3850;n-=140)c.lineTo((s*(2430+290*sin(n*.0023))-x)*k,(-n-z)*k)
   c.closePath();c.fill()
 }
}
