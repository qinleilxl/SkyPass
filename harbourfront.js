import {waterfrontMaterial} from './portMaterials'
import * as T from 'three'
// The waterfront park sits below the coastal road before the freight basin.
// Keep all wheel supports and the station on the landward side of the walk.
export function promenade(s,map,box,solid){
  if(s<0)return
  const x=320,z=-2000,y=57,r=46,c=0xddd9c5,steel=0x536776
  map.quad([[291,1946],[384,1946],[384,2054],[291,2054]],'#668859')
  for(const a of [299,341,377])map.line([[a,1944],[a,2056]],5,'#c7bba1')
  for(const a of [1972,2000,2028])map.line([[285,a],[385,a]],6.1,'#c7bba1')
  map.line([[308,2000],[335,2000]],33,'#9b9990')
  const strut=(X,Y,Z,U,V,W,t,col)=>{
    const l=Math.hypot(U-X,W-Z)
    box(.5*(X+U),.5*(Y+V),.5*(Z+W),Math.hypot(l,V-Y)+.12,t,t,col,Math.atan2(Z-W,U-X),Math.atan2(V-Y,l))
  }
  for(const i of [-1,1]){
    for(const k of [-1,1]){
      strut(x+i*14,5,z+k*22,x+i*4,y,z,1.82,c)
      box(x+i*14,5.9,z+k*22,4.1,2,5.2,steel)
    }
    for(let j=0;j<36;j++){
      const a=2*Math.PI*j/36,b=a+Math.PI/18
      const X=x+i*1.88
      for(const R of [r,r-2.3]){
        strut(X,y+R*Math.cos(a),z+R*Math.sin(a),X,y+R*Math.cos(b),z+R*Math.sin(b),R===r?.91:.52,c)
      }
      strut(X,y+(r-2.3)*Math.cos(a),z+(r-2.3)*Math.sin(a),X,y+r*Math.cos(b),z+r*Math.sin(b),.42,c)
      if(j%2===0)strut(x+i*4,y,z,X,y+r*Math.cos(a),z+r*Math.sin(a),.33,steel)
      if(i===1){
        const Y=y+r*Math.cos(a),Z=z+r*Math.sin(a)
        box(x,Y,Z,5.4,.73,1.35,c)
        box(x,Y-1.57,Z,5.1,2.73,3.1,0x29445a)
        box(x,Y-2.71,Z,5.19,.75,3.29,j%3===1?0xc27853:c)
        box(x,Y-.44,Z,5.28,.53,3.29,c)
      }
    }
  }
  box(x,y,z,11,5.2,5.2,c);box(x,6.44,z,20,3.2,20,steel)
  box(x+14,7.6,z,8,5.6,32,steel);box(x+14,10.45,z,9,.8,33,c)
  solid(x,55,z,8,101,96,'海滨观景轮')
  solid(x,21,z,29,35,46,'观景轮支座')
  for(let j=0;j<4;j++){
    const Z=z+35-j*23
    box(361,7,Z,21,4.3,14,steel)
    box(361,9.52,Z,23,1.23,15,c)
    solid(361,7.5,Z,23,5.5,15,'滨海餐厅')
  }
}
// Tapered and chamfered curtain walls. Each storey gets a floor band,
// panel divisions, tinted glass and analytic filtering in the distance.
export function glassTowers(scene,list){
 if(!list.length)return
 const mesh=new T.CylinderGeometry(.424,.5,1,24)
 const mat=waterfrontMaterial('round')
 const m=new T.InstancedMesh(mesh,mat,list.length)
 for(let [i,[x,y,z,w,h,d,color]] of list.entries()){
  m.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
  m.setColorAt(i,new T.Color(color))
 }
 m.computeBoundingSphere();m.userData.cityBlock=true;scene.add(m)
}
