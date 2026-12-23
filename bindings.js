import * as T from 'three'
const rad=Math.PI/180
const clamp=(a,l=-1,h=1)=>Math.max(l,Math.min(h,a))
const {tanh,abs,cos,sin}=Math
function bindings(asset,clipName) {
 const clip=asset.animations.find(x=>x.name===clipName)
 if(!clip)throw Error('Missing clip '+clipName)
 return clip.tracks.map(track=>{
    const i=track.name.lastIndexOf('.')
    const o=asset.scene.getObjectByName(track.name.slice(0,i))
    if(!o)throw Error('Missing rig node '+track.name)
    const value=o[track.name.slice(i+1)],interp=track.createInterpolant()
    return {o, name:o.userData.name||o.name, apply:u=>value.fromArray(interp.evaluate(clip.duration*u))}
 })
}
function stroke(x){
 // Inverse smoothstep for the first half of the brake open/close clip.
 return .25-.5*Math.sin(Math.asin(1-2*clamp(x,0,1))/3)
}
export function buildControls(asset,id,at,bankAt){
 const moves=[],surface=new Map()
 if(id===0){
    // Read the actual local hinge transforms, not the unrotated mesh axes.
    const joints={Aileron:'aileron',Flap:'flap',Canard:'canard',Rudder:'rudder'}
    for(const {name,o} of bindings(asset,'Bank Right')){
      const m=name.match(/(Aileron|Canard|Flap|Rudder)\.([LR])$/)
      if(!m)continue
      const key=joints[m[1]]+m[2]
      const direction=(m[1]==='Rudder'||m[2]==='L')?1:-1
      surface.set(key,o)
      moves.push(d=>o.quaternion.setFromAxisAngle(new T.Vector3(1,0,0),rad*direction*d[key]))
    }
    for(const {name,apply,o} of bindings(asset,'Airbrakes')){
      if(!/(Spoiler|Servo)/.test(name))continue
      const key='spoiler'+name.match(/\.([LR])\b/)[1]
      if(name.includes('Spoiler'))surface.set(key,o)
      moves.push(d=>apply(stroke(d[key]/48)))
    }
 }else{
    // These tracks contain translation as well as rotation around each
    // swept hinge. Signed tracks have neutral at 50%, not frame zero.
    for(const clip of ['flap','pitch','rollL','rollR','tipL','tipR','slat']){
      for(const {o,name,apply} of bindings(asset,clip)){
        const side=name.at(-1), section=Number(name[1]),isSlat=clip==='slat'
        const key=isSlat?'slat'+side:'f'+section+side
        const full=isSlat?16:[-27,18,19,17,14][section]
        surface.set(isSlat?key+section:key,o)
        const signed=!isSlat&&section!==0
        moves.push(d=>apply(signed?.5+.5*d[key]/full:d[key]/full))
      }
    }
 }
 if(surface.size!==(id?14:10)||moves.length!==(id?28:26))
   throw Error('Unexpected rig '+id+' '+JSON.stringify([...surface.keys()])+' '+moves.length)
 console.log('Live hinges',id,[...surface.keys()].join(','),moves.length)
 return deg=>{for(const mv of moves)mv(deg)}
}
