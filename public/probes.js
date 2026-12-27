async function scanProbes(put){
  const get=path=>fetch(path,{headers:{'X-Dektes':'1'},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(2400)})
  async function check(id,fn){
    try{await fn()}catch{put(id,'Témoin indisponible ou délai dépassé','unknown')}
  }
  await Promise.all([
    check(70,async()=>{
      const frame=document.createElement('iframe')
      frame.style.cssText='position:fixed;left:-2000px;top:0;width:8px;height:8px;border:0;pointer-events:none'
      frame.tabIndex=-1
      frame.setAttribute('aria-hidden','true')
      frame.setAttribute('sandbox','allow-same-origin')
      frame.src='/probe/css'
      let timer
      try{
        await new Promise((resolve,reject)=>{
          timer=setTimeout(reject,3000)
          frame.onload=resolve
          document.body.append(frame)
        })
        const style=frame.contentWindow.getComputedStyle(frame.contentDocument.documentElement)
        if(style.getPropertyValue('--loaded').trim()!=='yes')throw Error()
        const dark=style.getPropertyValue('--dark').trim()==='yes'
        put(70,'CSS chargé sans script · préférence sombre '+(dark?'active':'non détectée'),'visible')
      }finally{clearTimeout(timer);frame.remove()}
    }),
    check(116,async()=>{
      const control=await get('/probe/control.js')
      if(!control.ok)throw Error()
      try{
        const ad=await get('/ads/advertisement.js')
        if(!ad.ok)throw Error()
        put(116,'Témoin et ressource publicitaire fictive chargés','info')
      }catch{put(116,'Témoin reçu seul · filtrage possible, cause à vérifier','unknown')}
    }),
    check(118,async()=>{
      if(!navigator.sendBeacon)return put(118,'API absente','absent')
      const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
      const path='/probe/receipt/'+id
      if((await get(path)).status!==404)throw Error()
      if(!navigator.sendBeacon('/probe/send/'+id))throw Error()
      for(const ms of [50,180,550,1000]){
        await new Promise(resolve=>setTimeout(resolve,ms))
        if((await get(path)).status===204)return put(118,'Balise vide reçue par ce serveur','info')
      }
      put(118,'Envoi accepté mais réception non confirmée','unknown')
    })
  ])
}
async function scanHints(put){
  try{
    const r=await fetch('/probe/hints',{headers:{'X-Dektes':'1'},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(2200)})
    if(!r.ok)throw Error()
    const {color}=await r.json()
    put(22,color?'Préférence de thème reçue sur demande':'Préférence de thème non reçue sur demande',color?'visible':'absent')
  }catch{put(22,'Seconde requête impossible','unknown')}
}

async function localTests(){
  const output=$('labResults')
  $('lab').hidden=false
  output.replaceChildren()
  try{
    const r=await fetch('/api/lab',{credentials:'omit',cache:'no-store',redirect:'error',headers:{'X-Dektes':'1'},signal:AbortSignal.timeout(4200)})
    if(!r.ok)throw Error()
    const {ipv4,ipv6,dns,udp,tls}=await r.json()
    const tests=[
      ['TCP IPv4',ipv4==='IPv4'&&'Connexion reçue sur 127.0.0.1'],
      ['TCP IPv6',ipv6==='IPv6'&&'Connexion reçue sur ::1'],
      ['DNS',dns&&'Réponses A et AAAA du témoin local vérifiées'],
      ['UDP',udp&&'Datagramme de contrôle reçu et vérifié'],
      ['TLS',tls&&tls.protocol+' · '+tls.cipher]
    ]
    for(const [name,value] of tests){
      const line=el('div')
      line.append(el('b',name),el('span',value||'Non confirmé'+(name==='TLS'?' · OpenSSL requis':'')))
      output.append(line)
    }
  }catch{output.textContent='Tests de boucle locale indisponibles.'}
}
function scanPartition(put){
  if(!$('partition').checked||$('partitionOption').hidden)return
  const other=location.protocol+'//'+(location.hostname==='localhost'?'127.0.0.1':'localhost')+':'+location.port
  const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
  const url=other+'/partition#'+token
  return new Promise(resolve=>{
    const popup=window.open(url,'_blank','popup,width=400,height=180')
    if(!popup){
      put(112,'Fenêtre témoin bloquée par le navigateur','unknown')
      return resolve()
    }
    const frame=document.createElement('iframe')
    const timer=setTimeout(()=>finish('Délai dépassé · vérifier les deux noms locaux'),4800)
    function finish(value,state='unknown'){
      clearTimeout(timer)
      window.removeEventListener('message',onMessage)
      frame.remove()
      put(112,value,state)
      popup.postMessage(token,other)
      resolve()
    }
    function onMessage(e){
      if(e.origin!==other||e.data?.token!==token)return
      if(e.source===popup){
        if(e.data.state!=='ready')return finish('Témoin de stockage inaccessible')
        frame.hidden=true
        frame.src=url
        document.body.append(frame)
      }else if(frame.contentWindow&&e.source===frame.contentWindow){
        if(e.data.state==='split')finish('Deux espaces distincts vérifiés entre localhost et 127.0.0.1','info')
        else if(e.data.state==='shared')finish('Même témoin lisible dans les deux contextes locaux','visible')
        else finish('Stockage intégré inaccessible')
      }
    }
    window.addEventListener('message',onMessage)
  })
}
