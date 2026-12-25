// Package a static host build and a portable copy that runs directly from disk.
// Inline modules keep their lexical scope. All imports here are named and acyclic.
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for(const file of ['src','assets','index.html','game.css']) cpSync(file,'dist/'+file,{recursive:true})
const read=file=>readFileSync(file,'utf8')
const images=Object.fromEntries(['title','vale','clans','portraits','icons','wilds','soldiers','raiders','fleet'].map(k=>[k,'data:image/png;base64,'+readFileSync('assets/'+k+'.png').toString('base64')]))
const title=images.title
delete images.title
let js='const modules={},images='+JSON.stringify(images)+';\n'
const seen=new Set()
function pack(name){
  if(seen.has(name))return
  seen.add(name)
  const symbols=[]
  let code=read('src/'+name+'.js').replace(/import \{([^}]+)\} from '\.\/(\w+)\.js'/g,(_,imports,dep)=>{
    pack(dep)
    return 'const {'+imports+'}=modules.'+dep+';'
  }).replace(/export ((?:async )?function|const) ([\w$]+)/g,(_,type,key)=>{
    symbols.push(key)
    return type+' '+key
  })
  if(name==='data')symbols.push('TILE','tech')
  if(name==='render')symbols.push('mini')
  if(name==='art')code=code.replace("'assets/'+k+'.png'","images[k]")
  js+='modules.'+name+'=await (async()=>{\n'+code+'\nreturn {'+symbols.join(',')+'}})();\n'
}
pack('main')
const css=read('game.css')
writeFileSync('dist/Ironvale.html',read('index.html')
 .replace('assets/title.png',()=>title)
 .replace('<link rel="stylesheet" href="game.css">','<style>'+css+'</style>')
 .replace('<script type="module" src="src/main.js"></script>',()=>'<script type="module">'+js+'</script>'))
