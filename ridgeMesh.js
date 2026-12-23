import * as T from 'three'

// Three index buffers share the surveyed positions and shading data. A
// coarse leaf can border a finer neighbour. Include all of that neighbour's
// edge vertices in the leaf fan, keeping both sides of the ridge watertight.
function simplify(p,n,step,tolerance,target,channel){
 const N=n+1,used=new Uint8Array(p.count),leaves=[],tri=[]
 function divide(i,s){
   const a=p.getY(i),b=p.getY(i+N*s),c=p.getY(i+N*s+s),d=p.getY(i+s)
   let lo=Infinity,hi=-Infinity,error=0
   for(let y=0;y<=s;y++)for(let x=0;x<=s;x++){
     const h=p.getY(i+y*N+x)
     lo=Math.min(lo,h);hi=Math.max(hi,h)
     const approx=(x+y<=s ? a*(s-x-y)+b*y+d*x : c*(x+y-s)+b*(s-x)+d*(s-y))/s
     error=Math.max(error,Math.abs(approx-h))
   }
   if(hi< -1)return
   if(s>1&&((lo<4&&hi> -1)||error>tolerance||hi-Math.max(a,b,c,d)>.48*tolerance)){
     const t=s>>1
     divide(i,t);divide(i+t,t);divide(i+N*t,t);divide(i+(N+1)*t,t)
   }else{
     used[i]=used[i+s]=used[i+N*s]=used[i+(N+1)*s]=1
     leaves.push(i,s)
   }
 }
 for(let z=0;z<n;z+=step)for(let x=0;x<n;x+=step){
   if(z+step<=n&&x+step<=n)divide(z*N+x,step)
   else for(let j=z;j<Math.min(n,z+step);j+=2)for(let k=x;k<Math.min(n,x+step);k+=2)divide(j*N+k,2)
 }
 function add(a,b,c){
   tri.push(a,b,c)
   if(Math.max(a,b,c)-Math.min(a,b,c)<=N+1)return
   // Project removed samples onto the receiving face before changing
   // indices. Use grid coordinates so the morph never moves a shoreline.
   const ax=a%N,ay=a/N|0,bx=b%N,by=b/N|0,cx=c%N,cy=c/N|0
   const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
   const left=Math.min(ax,bx,cx),right=Math.max(ax,bx,cx)
   const south=Math.max(ay,by,cy)
   for(let y=Math.min(ay,by,cy);y<=south;y++)for(let x=left;x<=right;x++){
     const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den
     const v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den
     if(u>=0&&v>=0&&u+v<=1)target[2*(y*N+x)+channel]=p.getY(a)*u+p.getY(b)*v+p.getY(c)*(1-u-v)
   }
 }
 const edge=[]
 for(let j=0;j<leaves.length;j+=2){
   const a=leaves[j],s=leaves[j+1],b=a+s*N,c=b+s,d=a+s
   if(s===1){tri.push(a,b,d,b,c,d);continue}
   edge.length=0
   for(let i=a;i<b;i+=N)if(used[i])edge.push(i)
   for(let i=b;i<c;i++)if(used[i])edge.push(i)
   for(let i=c;i>d;i-=N)if(used[i])edge.push(i)
   for(let i=d;i>a;i--)if(used[i])edge.push(i)
   if(edge.length===4){add(a,b,d);add(b,c,d)}
   else for(let k=0;k<edge.length;k++)add((a+c)>>1,edge[k],edge[(k+1)%edge.length])
 }
 return new T.Uint16BufferAttribute(tri,1)
}

export function ridgeMesh(geo,n,stats){
 const p=geo.attributes.position,index=geo.index,near=[],target=new Float32Array(2*p.count)
 for(let i=0;i<p.count;i++)target[i*2]=target[i*2+1]=p.getY(i)
 for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(Math.max(p.getY(a),p.getY(b),p.getY(c))>=-1)near.push(a,b,c)
 }
 const levels=[new T.Uint16BufferAttribute(near,1),simplify(p,n,2,16,target,0),simplify(p,n,4,46,target,1)]
 geo.setAttribute('ridgeHeights',new T.BufferAttribute(target,2))
 geo.setIndex(levels[0]);geo.computeBoundingSphere()
 const bounds=geo.boundingSphere
 for(let i=0;i<3;i++)stats.triangles[i]+=levels[i].count/3
 // Never use the simplified geometry to query terrain or to place trees.
 let level=0
 return camera=>{
   const range=bounds.distanceToPoint(camera.position)
   const next=range>13200?2:range>5450?1:0
   if(next!==level){geo.setIndex(levels[next]);level=next}
   stats.active[level]++
   stats.selected+=levels[level].count/3
 }
}
