const fs=require('node:fs'),path=require('node:path'),order=require('./order.cjs')
const file=x=>fs.readFileSync(path.join(__dirname,x),'utf8')
const output=process.argv.includes('--pages')?'dist/Hangar14':'Hangar14'
function interfaceFor(id,name){
 const manta=id==='m11'
 const tags={
   MARK:file(id+'/mark.svg'),CALLSIGN:name.toUpperCase(),NUMBER:manta?'11':'17',
   MAX:manta?'26':'647',STEP:manta?'.001':'.01',DURATION:manta?'26':'27',
   BEFORE:manta?'':file('k17/plate.html'),AFTER:manta?file('m11/tools.html'):''
 }
 const shell=file('exhibit.html').replace(/__([A-Z]+)__/g,(s,key)=>tags[key]??s)
 return {SHELL:shell+(manta?'<button id="expand">控制面板</button>':''),STYLE:file('exhibit.css')+(manta?file('m11/tools.css'):'')}
}
function exhibit(publish,notice,id,name,files,values){
 const destination=output+'/'+name+'.html'
 const input=files.map(x=>'build/gallery/'+x+'.gz')
 const dependencies=['LICENSE','ASSETS.md','stand/build.cjs','stand/order.cjs','stand/boot.js','stand/exhibit.html','stand/exhibit.css','build.cjs',...input,...fs.readdirSync('stand/'+id).map(x=>'stand/'+id+'/'+x)]
 if(!publish&&fs.existsSync(destination)&&dependencies.every(f=>fs.statSync(f).mtimeMs<fs.statSync(destination).mtimeMs))return
 let page=file(id+'/viewer.html').replace('<head>',()=>'<head>'+notice)
 for(const [k,v] of Object.entries({...interfaceFor(id,name),...values()}))page=page.replace('__'+k+'__',()=>v)
 const [before,after]=page.split('__HANGAR__')
 if(!after||/__[A-Z]+__/.test(before))throw Error('Exhibit template '+id)
 const stream=fs.openSync(destination+'.tmp','w')
 fs.writeFileSync(stream,before+'<script>\n'+order+'\n'+file('boot.js')+'\n</script>\n')
 for(const [i,path] of input.entries()){
   const bytes=fs.readFileSync(path),size=bytes.readUInt32LE(bytes.length-4)
   if(publish){
     // Size each immutable part for the ordinary HTTP cache. Browsers may
     // decline to retain the full 50-65 MiB binary as a single response.
     const block=2*1024*1024
     for(let pos=0;pos<bytes.length;pos+=block){
       const {url,length}=publish(path,bytes.subarray(pos,pos+block))
       fs.writeFileSync(stream,'<script type="application/octet-stream" data-archive="'+files[i]+'" data-url="../'+url+'" data-length="'+length+'" data-size="'+size+'"></script>\n')
     }
     continue
   }
   const chunk=1024*1024
   for(let j=0;j<bytes.length;j+=chunk){
     const s=bytes.subarray(j,j+chunk).toString('base64')
     fs.writeFileSync(stream,'<script type="application/octet-stream" data-archive="'+files[i]+'" data-size="'+size+'">'+s+'</script>\n')
   }
 }
 fs.writeFileSync(stream,after)
 fs.closeSync(stream)
 fs.renameSync(destination+'.tmp',destination)
 console.log(destination,fs.statSync(destination).size)
}
module.exports=function stands(esbuild,nodePaths,publish,notice){
 fs.mkdirSync(output,{recursive:true})
 exhibit(publish,notice,'k17','Kestrel',['kestrel','ao','agx'],()=>({AEROSOL:file('k17/effects13.js'),DISPLAY:file('k17/panel13.js'),RIG:file('k17/rig.json')}))
 exhibit(publish,notice,'m11','Manta',['manta','motion'],()=>({
   CTL:file('m11/controls.json'),COPY:file('m11/THREE-LICENSE.txt'),
   APP:esbuild.buildSync({entryPoints:['stand/m11/viewer.js'],nodePaths,format:'iife',bundle:true,minify:true,write:false}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
 }))
}
