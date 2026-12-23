const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const esbuild = require('esbuild')

const web = process.argv.includes('--pages')
const scenarios = !web && !!process.env.SCENARIOS
const file = name => fs.readFileSync(name, 'utf8')
const embedded = code => code.replace(/<\/script/gi, '<\\/script')
const names = ['swell', 'jet0.gz', 'jet1.gz', 'foil.gz', 'field.pcm']
const notice = file('LICENSE') + '\n' + file('ASSETS.md')
const credits = file('node_modules/three/LICENSE') + '\n' + file('AUDIO.md')
const icon = '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 60 40%22%3E%3Cpath fill=%22%23ff6337%22 d=%22M0 3 31 12 60 0 35 19 25 16Z M9 15 29 21 50 11 30 31Z%22/%3E%3C/svg%3E">'
const header = text => icon + '<!--\n' + text.replaceAll('--','−−') + '\n-->'
// A .bin extension leaves decompression to the game on any static host.
// Changing a single archive invalidates only that file in the HTTP cache.
function publish(name, bytes) {
  const key = createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const url = 'data/' + path.parse(name).name + '-' + key + '.bin'
  fs.writeFileSync('dist/' + url,bytes)
  return {url, length:bytes.length}
}
if (web) {
  fs.rmSync('dist',{recursive:true,force:true})
  fs.mkdirSync('dist/data',{recursive:true})
  for(const name of ['LICENSE','AUDIO.md','ASSETS.md']) fs.copyFileSync(name,'dist/'+name)
  fs.copyFileSync('stand/m11/THREE-LICENSE.txt','dist/THREE-LICENSE.txt')
}
require('./stand/build.cjs')(esbuild,['./node_modules'],web ? publish : null,header(notice))
const js = esbuild.buildSync({
  stdin:{contents:file('game.js') + (scenarios ? '\n'+file('tests/scenario.js') : ''),
    resolveDir:process.cwd(),sourcefile:'game.js',loader:'js'},
  minify:true, bundle:true, format:'iife', target:'es2021', write:false
}).outputFiles[0].text
const data = names.map(name=>{
  const bytes = fs.readFileSync('build/'+name)
  return web ? publish(name,bytes) : bytes.toString('base64')
})
const output = web ? 'dist/index.html' : scenarios ? 'build/sim.html' : 'SkyPass.html'
const html = file('layout.html')
  .replace('<head>',()=>'<head>'+header(notice+'\n'+credits))
  .replace('__CSS__',()=>file('style.css'))
  .replace('__CODE__',()=>'window.GAME_ASSETS='+JSON.stringify(data)+';\n'+embedded(js))
  .replace('__STAND_PATH__',scenarios ? '../Hangar14/' : 'Hangar14/')
fs.writeFileSync(output,html)
console.log(output,Buffer.byteLength(html))
if(web){
  for(const name of ['index.html','Hangar14/Kestrel.html','Hangar14/Manta.html']){
    const doc=file('dist/'+name)
    if(doc.includes('__STAND_PATH__')||!doc.includes('data/'))throw Error('Incomplete '+name)
  }
}
