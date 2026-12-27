import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const read = path => readFileSync(new URL(path,import.meta.url),'utf8')
let group
export const rows=[]
for(const line of read('docs/observations.txt').trim().split(/\r?\n/)){
  if(line.startsWith('@')){group=line.slice(1);continue}
  const [sources,mode,priority,name,note]=line.split('|')
  if(!note || !group) throw Error(line)
  rows.push({id:rows.length+1,group,mode,priority,name,note})
}
export function build(server=false){
  const js=['browser','media','checks','app'].map(name=>read('public/'+name+'.js')).join('\n;\n')
  return read('public/index.html').replace('/*STYLE*/',()=>read('public/style.css'))
    .replace('/*APP*/',()=> 'const catalogue='+JSON.stringify(rows)+', backend='+server+';\n'+js)
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  mkdirSync('dist',{recursive:true})
  writeFileSync('dist/index.html',build())
}
