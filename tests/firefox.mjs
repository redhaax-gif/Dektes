import {makeCredentials} from '../temporary.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {application} from '../server.mjs'
const secure=!!process.env.CERTUTIL
const dir=mkdtempSync(join(tmpdir(),'dektes-'))
const hosted=process.env.HOSTED==='1'
if(hosted&&!secure)throw Error('Hosted test requires CERTUTIL')
const port=hosted?18479:0
const app=application(hosted?'https://127.0.0.1:'+port:'',[],secure?makeCredentials(dir,process.env.CERTUTIL):null,hosted?'https://localhost:'+port:'')
app.listen(port,'127.0.0.1')
await once(app,'listening')
const ff=spawn(process.env.FIREFOX||'/usr/lib/firefox/firefox',['--headless','--no-remote','--profile',dir,'--remote-debugging-port','0'],{stdio:['ignore','ignore','pipe']})
let socket
try{
  const addr=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Firefox inaccessible')),30000)
    ff.stderr.on('data',data=>{
      const match=data.toString().match(/ws:\/\/[^\s]+/)
      if(match){clearTimeout(timer);resolve(match[0])}
    })
  })
  socket=new WebSocket(addr+'/session')
  await once(socket,'open')
  let id=0
  async function send(method,params={}){
    socket.send(JSON.stringify({id:++id,method,params}))
    for(;;){
      const [m]=await once(socket,'message',{signal:AbortSignal.timeout(process.env.DEKTES_LIVE==='yes'?80000:30000)})
      const reply=JSON.parse(m.data)
      if(reply.id!==id)continue
      if(reply.error)throw Error(reply.message)
      return reply.result
    }
  }
  await send('session.new',{capabilities:{}})
  const {context}=await send('browsingContext.create',{type:'tab'})
  async function run(expression){
    const r=await send('script.evaluate',{expression,target:{context},awaitPromise:true,userActivation:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.text)
    return r.result.value
  }
  if(process.env.DEKTES_LIVE==='yes'){
    const url=(secure?'https':'http')+'://127.0.0.1:'+app.address().port+'/'
    await send('browsingContext.navigate',{context,url,wait:'complete'})
    assert.equal(await run("$('live').checked"),false)
    await run("$('live').click();scan()")
    for(let i=0;i<2;i++){
      console.log(await run("current[122].value"))
      console.log('Permission',await run("current[100].value"))
      assert.equal(await run("Object.values(current).some(v=>v.proof!==undefined)"),false)
      console.log(await run("JSON.stringify(catalogue.filter(x=>['skip','unknown'].includes(current[x.id].state)).map(x=>[x.id,current[x.id].state]))"))
      console.log(await run("JSON.stringify([1,2,3,4,5,6,10,11,12,13,14,54,55,124,125].map(id=>[id,current[id].state,current[id].state==='unknown'||[3,5,6,11,124,125].includes(id)?current[id].value:'']))"))
      assert.equal(await run("showIP && [1,2,4,10].every(id=>current[id].state!=='visible'||$('c'+id).querySelector('.value').textContent===current[id].value)"),true)
      if(await run("!!document.querySelector('.item button')")){
        await run("document.querySelector('.item button').click()")
        assert.equal(await run("!showIP && [1,2,4,10].every(id=>current[id].state!=='visible'||!document.body.textContent.includes(current[id].value))"),true)
        await run("document.querySelector('.item button').click()")
      }
      assert.equal(await run("reduced(current).states.every(valid)&&!JSON.stringify(reduced(current)).includes('.')"),true)
      if(!i)await run('scan()')
    }
    assert.equal(await run("Object.values(current).filter(x=>['skip','unknown'].includes(x.state)).length"),0)
    assert.equal(await run("[1,2,3,4,5,6,10,11,12,13,14,54,55,124].every(id=>current[id].state!=='skip'&&!current[id].proof)"),true)
    assert.equal(await run("current[1].state==='visible'||current[2].state==='visible'"),true)
    await run("$('reset').click()")
    assert.equal(await run("!current&&!base&&!$('live').checked"),true)
  }else{
  for(const url of [...(secure?[]:[new URL('../dist/index.html',import.meta.url).href]),(secure?'https':'http')+'://127.0.0.1:'+app.address().port+'/']){
    await send('browsingContext.navigate',{context,url,wait:'complete'})
    const http=url.startsWith('http')
    assert.equal(await run("document.querySelectorAll('.item').length"),127)
    assert.equal(await run("typeof current"),'undefined')
    for(const width of [1150,390]){
      await send('browsingContext.setViewport',{context,viewport:{width,height:840}})
      assert.equal(await run("document.documentElement.scrollWidth<=innerWidth"),true)
      if(process.env.PREVIEW&&!http)writeFileSync(process.env.PREVIEW+width+'.png',Buffer.from((await send('browsingContext.captureScreenshot',{context})).data,'base64'))
    }
    if(http){
      await run("$('ip').value='::::';scan()")
      assert.equal(await run("$('status').textContent.includes('IPv6')"),true)
      await run("$('ip').value=''")
    }
    await run('scan()')
    console.log(url.split(':')[0],await run("$('status').textContent"),await run("JSON.stringify(Object.keys(current).filter(i=>current[i].value==='Erreur ou délai dépassé'))"))
    const states=JSON.parse(await run("JSON.stringify(catalogue.map(x=>current[x.id].state))"))
    console.log('Non exécutés',states.flatMap((s,i)=>s==='skip'?[i+1]:[]).join(','))
    console.log('Incertains',states.flatMap((s,i)=>s==='unknown'?[i+1]:[]).join(','))
    if(http){
      for(const [id,allowed] of [[22,['visible','absent']],[70,['visible']],[116,['info']],[118,['info']]]){
        assert.ok(allowed.includes(states[id-1]),'Contrôle '+id+' · '+await run('current['+id+'].value'))
      }
    }
    assert.equal(states.length,127)
    const expectedSkips=http?[1,2,3,4,5,6,8,9,10,11,12,13,14,26,27,54,55,112,113,120,124]:
      [1,2,3,4,5,6,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,54,55,70,105,112,113,116,118,120,124]
    if(secure){
      for(const id of [26,27]){
        assert.equal(states[id-1],'info')
        console.log(await run('current['+id+'].value'))
        expectedSkips.splice(expectedSkips.indexOf(id),1)
      }
    }
    assert.deepEqual(states.flatMap((s,i)=>s==='skip'?[i+1]:[]),expectedSkips)
    assert.equal(await run("current[119].state"),'info')
    assert.equal(await run("current[126].state"),'info')
    assert.equal(await run("document.querySelectorAll('#reasons details').length>0"),true)
    assert.equal(await run("current[33].state"),'visible')
    assert.equal(await run("current[15].state"),http?'visible':'skip')
    assert.equal(await run("current[125].value.startsWith('0 ')"),true)
    assert.equal(await run("Object.values(current).some(v=>v.value==='Erreur ou délai dépassé')"),false)
    assert.equal(await run("Object.keys(localStorage).some(k=>k.startsWith('dektes_'))"),false)
    if(http){
      if(hosted){
        assert.equal(await run("localMode"),false)
        assert.equal(await run("$('lab').hidden"),true)
      }else{
      assert.equal(await run("$('labResults').children.length"),5)
      console.log(await run("$('labResults').innerText"))
      assert.equal(await run("$('labResults').innerText.includes('Datagramme de contrôle')"),true)
      assert.equal(await run("$('labResults').innerText.includes('Réponses A et AAAA')"),true)
      }
      assert.equal(await run("current[31].state"),'info')
      assert.equal(await run("current[127].state"),'info')
      assert.equal(await run("document.cookie.includes('dektes_')"),false)
      assert.equal(await run("caches.keys().then(keys=>keys.length)"),0)
    }
    assert.equal(await run("Object.keys(parseReport(JSON.stringify(reduced(current)))).length"),127)
    assert.equal(await run("JSON.stringify(reduced(current)).includes('Firefox')"),false)
    assert.equal(await run("(()=>{try{parseReport('{}');return false}catch{return true}})()"),true)
    await run("$('search').value='ecran';render()")
    assert.equal(await run("document.querySelectorAll('.item').length>0 && document.querySelectorAll('.item').length<127"),true)
    await send('browsingContext.setViewport',{context,viewport:{width:950,height:750}})
    await run("if(backend)$('full').click();else $('ice').checked=true")
    await run('scan()')
    assert.equal(await run("[8,9,11].every(id=>current[id].state!=='skip')"),true)
    console.log(await run('current[11].value'))
    if(http)assert.equal(await run("document.cookie.includes('dektes_visit=test')"),true)
    if(http){
      console.log(await run('current[112].value'))
      console.log('Étendu',await run('current[122].value'))
      console.log(await run("$('breakdown').textContent"))
      assert.equal(await run("parseInt($('proofTitle').textContent)===Object.values(current).filter(v=>!['skip','unknown'].includes(v.state)).length"),true)
      assert.equal(await run("$('proofTitle').textContent.startsWith('127 / 127')"),false)
      assert.equal(await run("catalogue.every(x=>current[x.id].state!=='skip'||!!current[x.id].proof)"),true)
      assert.equal(await run("catalogue.every(x=>current[x.id].value!=='Erreur ou délai dépassé')"),true)
      assert.equal(await run("JSON.stringify(reduced(current)).includes('192.0.2.')"),false)
      if(!hosted)assert.equal(await run("current[125].value.startsWith('0 ')"),true)
      assert.equal(await run("current[120].state"),'info')
      assert.ok(['visible','info'].includes(await run('current[112].state')))
      await run('scan()')
      console.log('Étendu après deuxième lecture',await run('current[122].value'))
      assert.equal(await run('current[113].state'),'info')
      assert.equal(await run("parseInt($('proofTitle').textContent)===Object.values(current).filter(v=>!['skip','unknown'].includes(v.state)).length"),true)
      assert.equal(await run("$('proofTitle').textContent.startsWith('127 / 127')"),false)
      assert.equal(await run("document.cookie.includes('dektes_visit')"),false)
      assert.deepEqual(JSON.parse(await run("JSON.stringify(catalogue.filter(x=>current[x.id].state==='skip').map(x=>x.id))")),[1,2,3,4,5,6,10,12,13,14,...(secure?[]:[26,27]),54,55,124])
    }
    await run("$('ice').checked=$('partition').checked=false")
    assert.equal(await run('changed.has(58)'),true)
    await run("$('filter').value='diff';render()")
    assert.equal(await run("document.querySelectorAll('.item').length===changed.size"),true)
    for(const filter of ['visible','absent','blocked','info','skip','unknown']){
      await run("$('filter').value='"+filter+"';render()")
      assert.equal(await run("document.querySelectorAll('.item').length===Object.values(current).filter(x=>x.state===$('filter').value).length"),true)
    }
    await send('browsingContext.setViewport',{context,viewport:{width:320,height:680}})
    await run("$('filter').value='';render();document.querySelectorAll('details').forEach(x=>x.open=true)")
    assert.equal(await run("document.documentElement.scrollWidth<=innerWidth"),true)
    const saved=await run('JSON.stringify(reduced(current))')
    const report=join(dir,'report.json')
    const input=(await send('script.evaluate',{expression:"$('file')",target:{context},awaitPromise:false})).result
    for(const text of ['{"version":1,"states":["<img>"]}',saved]){
      writeFileSync(report,text)
      await run("$('status').textContent=''")
      await send('input.setFiles',{context,element:{sharedId:input.sharedId},files:[report]})
      for(let i=0;i<60&&!await run("$('status').textContent");i++)await new Promise(r=>setTimeout(r,25))
      const status=await run("$('status').textContent")
      assert.ok(status.includes(text===saved?'Référence importée':'compatible'),status)
    }
    await run('scan()')
    assert.equal(await run('base[33].value===undefined'),true)
    assert.equal(await run("current[120].value.includes('États seuls')"),true)
    if(http){
      await run("$('persist').checked=true;scan()")
      await send('browsingContext.reload',{context,wait:'complete'})
      await run('scan()')
      assert.equal(await run("current[113].state"),'info')
      assert.equal(await run("document.cookie.includes('dektes_visit')"),false)
      await run("$('reset').click();$('full').click();scan()")
      console.log('Premier passage approfondi',await run("$('breakdown').textContent"))
      assert.equal(await run("parseInt($('proofTitle').textContent)===Object.values(current).filter(v=>!['skip','unknown'].includes(v.state)).length"),true)
      assert.equal(await run("$('proofTitle').textContent.startsWith('127 / 127')"),false)
      assert.equal(await run("current[113].state==='skip'&&!!current[113].proof&&!!current[120].proof"),true)
      assert.equal(await run("current[1].state==='skip'&&current[1].proof.includes('127.0.0.1')"),true)
      assert.equal(await run("current[12].proof.includes('fictif')"),true)
      assert.equal(await run("document.documentElement.scrollWidth<=innerWidth"),true)
      await new Promise(resolve=>app.close(resolve))
      await run('scan()')
      assert.equal(await run("$('proofTitle').textContent.startsWith('127 / 127')"),false)
      assert.equal(await run("current[15].state"),'unknown')
      assert.equal(await run("current[33].state"),'visible')
      assert.equal(await run("$('findings').textContent.includes('indisponible')"),true)
    }
    await run("$('reset').click()")
    assert.equal(await run("!current&&!base&&$('balance').hidden"),true)
  }
  }
  console.log('Firefox OK')
}finally{
  socket?.close()
  app.close()
  if(ff.exitCode===null){ff.kill();await once(ff,'exit')}
  rmSync(dir,{recursive:true,force:true})
}
