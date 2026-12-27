// Linux only. Trust exists inside this new Firefox profile for this run only.
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {makeCredentials} from './temporary.mjs'
import {application} from './server.mjs'

if(process.platform!=='linux')throw Error('Sur ce système utiliser node server.mjs')
const certutil=process.env.CERTUTIL||'certutil'
const firefox=process.env.FIREFOX||'firefox'
try{
  for(const bin of [certutil,firefox,'openssl'])execFileSync('/bin/sh',['-c','command -v "$1"','sh',bin],{stdio:'ignore'})
}catch{
  console.error('Firefox, OpenSSL et certutil (libnss3-tools) sont requis. Le mode simple reste disponible avec node server.mjs.')
  process.exit(1)
}
const dir=mkdtempSync(join(tmpdir(),'dektes-local-'))
let server,child
const stop=()=>{if(child?.exitCode===null&&!child.killed)child.kill()}
process.on('SIGINT',stop)
process.on('SIGTERM',stop)
try{
  const credentials=makeCredentials(dir,certutil)
  server=application('',[],credentials)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url='https://127.0.0.1:'+server.address().port+'/'
  console.log('Dektès · Profil temporaire · '+url)
  child=spawn(firefox,['--no-remote','--profile',dir,url],{stdio:'inherit'})
  const [code]=await once(child,'close')
  if(code)process.exitCode=code
}finally{
  server?.close()
  rmSync(dir,{recursive:true,force:true})
}
