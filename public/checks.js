const labels={visible:'Exposé',blocked:'Refusé',absent:'Absent',info:'Constat',unknown:'Indéterminé',skip:'Non testé'}
const skipped=id=>{
  if([4,5,6].includes(id))return 'Nécessite une zone DNS témoin et un résolveur de référence.'
  if([8,9,10,11].includes(id))return 'Aucune négociation ICE ni requête STUN lancée.'
  if([12,13,14,54,55].includes(id))return 'Base de géolocalisation et de réseaux non configurée.'
  if(id<=32)return backend?'Non observable sur cette requête.':'Ouvrir la version serveur de Dektès.'
  return ({70:'Nécessite une visite sans JavaScript.',112:'Nécessite deux origines distinctes.',113:'Nécessite un témoin conservé entre sessions.',116:'Aucune ressource publicitaire de référence chargée.',118:'Aucune balise envoyée.',124:'Indiquer une IP attendue et utiliser un serveur distant.'})[id]||'Exécuter deux analyses comparables.'
}
async function scanNetwork(put,expected){
  const rtc=typeof RTCPeerConnection==='function'
  put(7,rtc?'API disponible':'API absente',rtc?'visible':'absent')
  if(!backend)return
  const started=performance.now()
  let data
  try{
    const r=await fetch('/api/observe',{credentials:'omit',cache:'no-store',redirect:'error',headers:{'X-Dektes':'1'},signal:AbortSignal.timeout(3500)})
    if(!r.ok)throw Error()
    data=await r.json()
  }catch{
    for(const id of [1,2,15,16,17,18,19,20,21,23,24,25,28])put(id,'Serveur injoignable','unknown')
    return
  }
  put(32,Math.round(performance.now()-started)+' ms pour la requête HTTP complète, traitement compris','info')
  const {headers:h,address,family,protocol,tls}=data
  if(address){
    put(family===4?1:2,address,'visible')
    if(expected){
      const normalize=x=>x.includes(':')?new URL('http://['+x+']/').hostname:x
      try{
        const match=normalize(address)===normalize(expected)
        put(124,match?'Adresse conforme':'Adresse différente de celle attendue',match?'info':'visible')
      }catch{put(124,'Adresse invalide','unknown')}
    }
  }
  for(const [id,key] of [[15,'user-agent'],[16,'accept-language'],[17,'accept'],[18,'accept-encoding'],[23,'sec-gpc'],[24,'dnt']])
    put(id,h[key]||'Non reçu',h[key]?'visible':'absent')
  put(19,data.referrer?'Présent, valeur ignorée':'Absent sur la sonde',data.referrer?'visible':'absent')
  put(20,[h['sec-fetch-site'],h['sec-fetch-mode']].filter(Boolean).join(' · ')||'En-têtes absents','info')
  const hints=Object.keys(h).filter(k=>k.startsWith('sec-ch-')).map(k=>h[k])
  put(21,hints.join(' · ')||'Non reçus',hints.length?'visible':'absent')
  put(25,data.proxy?'En-tête de relais présent':'Aucun en-tête de relais reçu','info')
  if(tls)put(26,tls,'info')
  if(protocol){
    put(28,protocol,'info')
    put(29,protocol.startsWith('HTTP/2')?'HTTP/2 utilisé, paramètres non mesurés':'HTTP/2 non observé sur cette requête','info')
    put(30,protocol.startsWith('HTTP/3')?'HTTP/3 utilisé':'HTTP/3 non observé sur cette requête','info')
  }
}
const requestDone=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
  req.onblocked=()=>reject(Error())
})
async function scanStorage(put){
  const key='dektes_'+crypto.getRandomValues(new Uint32Array(4)).join('_')
  let cleaned=0,errors=0
  async function check(id,read,clear){
    try{
      const value=await read()
      put(id,value||'Non vérifié',value?'visible':'unknown')
    }catch(e){
      const refused=['SecurityError','NotAllowedError'].includes(e.name)
      put(id,refused?'Accès refusé':'Opération impossible',refused?'blocked':'unknown')
    }finally{
      if(clear)try{if(await clear())cleaned++;else errors++}catch{errors++}
    }
  }
  const api=(id,value)=>put(id,value?'Disponible':'Indisponible',value?'visible':'absent')
  api(104,navigator.cookieEnabled)
  api(110,'serviceWorker' in navigator)
  api(117,!!navigator.sendBeacon)
  for(const [id,k] of [[114,'globalPrivacyControl'],[115,'doNotTrack']])
    put(id,String(navigator[k]??'Non déclaré'),navigator[k]==null?'absent':'info')
  const jobs=[]
  if(location.protocol!=='file:'){
    const exists=()=>document.cookie.split(';').some(c=>c.trim()===key+'=1')
    jobs.push(check(105,()=>{document.cookie=key+'=1; SameSite=Strict; Max-Age=30';return exists()&&'Écriture et lecture'},()=>{
      document.cookie=key+'=; SameSite=Strict; Max-Age=0';return !exists()
    }))
  }else put(105,'Fichier hors ligne','skip')
  for(const [id,k] of [[106,'localStorage'],[107,'sessionStorage']])
    jobs.push(check(id,()=>{window[k].setItem(key,'1');return window[k].getItem(key)==='1'&&'Écriture et lecture'},()=>{
      window[k].removeItem(key);return window[k].getItem(key)===null
    }))
  if('indexedDB' in window)jobs.push(check(108,async()=>{
    const db=await requestDone(indexedDB.open(key))
    db.close()
    return 'Création réussie'
  },async()=>{await requestDone(indexedDB.deleteDatabase(key));return true}))
  else api(108,false)
  if('caches' in window)jobs.push(check(109,async()=>{await caches.open(key);return 'Création réussie'},async()=>{
    await caches.delete(key);return !(await caches.has(key))
  }))
  else api(109,false)
  if(navigator.storage?.estimate)jobs.push(check(111,async()=>{
    const {quota}=await navigator.storage.estimate()
    return Number.isFinite(quota)&&Math.round(quota/1048576)+' Mio annoncés'
  }))
  else api(111,false)
  await Promise.all(jobs)
  put(127,cleaned+' suppressions vérifiées'+(errors?' · '+errors+' non confirmées':''),errors?'unknown':'info')
}
