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
