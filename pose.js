const clamp=(a,l=-1,h=1)=>Math.max(l,Math.min(h,a))
const {abs,exp,sin,tanh,min,max}=Math
const servo=(v,d,k,rate,h)=>v+clamp((d-v)*(1-exp(-k*h)),-rate*h,rate*h)
export const channels=['servoRoll','servoPitch','servoYaw','servoCamber','servoAir','servoTip','servoFlex','servoBrake']
export function neutral(p){
 for(const key of channels)p[key]=0
 p.servoPrev=p.servoRate=0
}
// Signed body controls. The controller lives at physics frequency, not in
// the renderer: pause, low frame rates and tape scrubbing retain the pose.
export function controls(p,id,h,preview){
 const air=p.stage==='air',bank=p.bank+p.spin,brake=p.brake||0
 const q=clamp((p.speed-180)/285,0,1),dynamic=1-.18*q
 const speed=clamp(p.speed/76,0,1)
 const R=air?p.roll:0,accel=clamp((R-p.servoPrev)/h,-9,9)
 p.servoPrev=R
 p.servoRate=servo(p.servoRate,accel,17,95,h)
 const turn=clamp((p.turn||0)*1.55)
 const lateral=sin(bank)
 const lead=preview?preview.r:.93*clamp(p.axis*1.2-p.bank)*1.32
 const torque=air?tanh(1.42*R+.118*p.servoRate+1.13*lead+.15*turn):0
 const nz=air?clamp(((p.gLoad||1)-1)/7):0
 const pull=preview?preview.p:clamp(.97*p.lift+.22*(p.pitchRate||0))
 const positive=abs(p.alpha||0)
 const elevator=air?tanh(1.29*pull+.68*nz+.3*lateral*lateral+.31*(p.alpha||0)):p.lift*.58*speed
 const yaw=tanh(1.48*p.trim+.46*turn-.35*torque+1.1*(p.drift||0)+(air?0:.64*p.axis))
 const approach=(p.gear||0)*speed
 const camber=clamp(.48*approach+.46*max(0,elevator)+.37*max(0,nz)+.23*abs(lateral)+.71*positive+.45*brake,0,1)
 // A short difference in response times propagates the command along the
 // flying wing. In a sustained turn the ailerons unload, the tail and
 // inboard surfaces keep carrying the lift demand.
 p.servoRoll=servo(p.servoRoll,torque*dynamic,id?16:18,6.9,h)
 p.servoTip=servo(p.servoTip,p.servoRoll,13,6.2,h)
 p.servoPitch=servo(p.servoPitch,elevator*dynamic,13,5.6,h)
 p.servoYaw=servo(p.servoYaw,yaw,11,4.9,h)
 p.servoCamber=servo(p.servoCamber,camber,8,2.65,h)
 p.servoBrake=servo(p.servoBrake,brake,9,2.9,h)
 p.servoAir=servo(p.servoAir,air?abs(torque)*.86+.43*brake:brake*speed,12,4.9,h)
 // Load flex at the tip, in metres. No idle vibration or crease at the root.
 const flex=(air?.054:-.026)+(id?.365:.211)*nz+.025*abs(lateral)
 p.servoFlex=servo(p.servoFlex,flex,8,1.26,h)
}
export function pose(id,roll,pitch,yaw,camber,accel,state={}){
 const deg={},driven=Number.isFinite(state.servoRoll)
 if(driven){
   roll=state.servoRoll;pitch=state.servoPitch;yaw=state.servoYaw;camber=state.servoCamber
 }
 const tip=driven?state.servoTip:roll
 const brake=state.servoBrake||0,air=state.servoAir??abs(roll)
 for(const [s,tag] of [[1,'L'],[-1,'R']]){
   const differential=-s*roll
   if(!id){
     deg['aileron'+tag]=clamp(30*differential+12*pitch,-30,30)
     deg['flap'+tag]=clamp(4*pitch-14.6*camber+9*differential,-15,13)
     deg['canard'+tag]=clamp(-18.8*pitch+7*differential,-19,19)
     deg['rudder'+tag]=clamp(18*yaw+s*(5.4*pitch+8*brake),-19,19)
     deg['spoiler'+tag]=29*clamp(max(0,differential)*(.56+.61*air)+brake*.97,0,1)
   }else{
     deg['f0'+tag]=-12*camber
     deg['f1'+tag]=clamp(17.7*pitch+7.1*differential+7*brake,-18,18)
     deg['f2'+tag]=clamp(19*differential+11.5*pitch+6*brake,-19,19)
     deg['f3'+tag]=clamp(-s*(10*roll+7.3*tip)+7*pitch-5*brake+4*s*yaw,-17,17)
     deg['f4'+tag]=clamp(-14*s*tip+5*pitch+6*s*yaw+8*brake,-14,14)
     deg['slat'+tag]=14.8*camber*(1-clamp((state.blade||0)*4,0,1))
   }
 }
 return {roll,pitch,yaw,camber,deg}
}
