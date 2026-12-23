import * as T from 'three'

// Two 2.56 m seamless material samples. Heights are millimetres at 5 mm
// spacing. Central differences give signed tangent normals. Pigment and
// ambient occlusion share the same stones, voids and recessed bed joints.
let plaster,brick
export function mineral(brickwork=false){
 if(brickwork?brick:plaster)return brickwork?brick:plaster
 const n=512,pixels=n*n,h=new Float32Array(pixels)
 const data=new Uint8Array(pixels*4),mask=n-1
 let seed=brickwork?13137:73571
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const clamp=v=>Math.min(1,Math.max(0,v))
 const smooth=v=>v*v*(3-2*v)
 const addr=(i,j)=>(i&mask)+n*(j&mask)
 const block=Float32Array.from({length:10*32},random)
 const trowel=Float32Array.from({length:33*33},random)
 function patch(x,y){
   const i=x|0,j=y|0,u=smooth(x-i),v=smooth(y-j)
   const j0=(j&31)*32,j1=((j+1)&31)*32,i0=i&31,i1=(i+1)&31
   return (1-v)*((1-u)*trowel[j0+i0]+u*trowel[j0+i1])+v*((1-u)*trowel[j1+i0]+u*trowel[j1+i1])
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const p=j*n+i
   const chalk=patch(i/16,j/16)-.5,grit=patch(i/4,j/4)-.5
   const speck=random()-.5
   const pit=clamp((.35*grit-speck-.41)*6)
   const rock=clamp((.72*grit+.28*speck-.233)*6)
   const coat=chalk*.59+grit*.76+.47*speck+rock*.51-pit*1.71
   let value=.52+chalk*.14+.15*grit+.123*speck+.11*rock-.17*pit
   let cavity=pit*.385
   h[p]=coat
   if(brickwork){
     // 256 × 80 mm running bond, approximately 10 mm flush-to-recessed mortar.
     const row=j>>4,u=(i+.5)*10/n+.5*(row&1),cell=u|0
     const tone=block[row*10+cell%10]-.5
     const d=Math.min((.5-Math.abs(u-cell-.5))*n/10,8-Math.abs((j&15)-7.5))
     const clay=smooth(clamp((d-.58+grit*.76+speck*.36)*.72))
     h[p]=coat*1.27+(5.2+2.1*tone)*clay
     value+=.24*tone*clay+.117*(1-clay)
     cavity+=.3*(1-clay)
   }
   data[p*4+2]=Math.round(clamp(value)*255)
   data[p*4+3]=Math.round(clamp(1-cavity)*255)
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const p=(j*n+i)*4
   const dx=(h[addr(i-1,j)]-h[addr(i+1,j)])*.1
   const dy=(h[addr(i,j-1)]-h[addr(i,j+1)])*.1
   data[p]=Math.round(clamp(.5+dx*.64)*255)
   data[p+1]=Math.round(clamp(.5+dy*.64)*255)
 }
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat)
 Object.assign(tex,{name:brickwork?'Fired clay and mortar':'Cast mineral finish',
   wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
   minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,
   generateMipmaps:true,anisotropy:4,needsUpdate:true})
 if(brickwork)brick=tex
 else plaster=tex
 return tex
}
