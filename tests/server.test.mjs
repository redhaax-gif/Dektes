import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {request} from 'node:http'
import {readFileSync} from 'node:fs'
import {build,rows} from '../build.mjs'
import {application} from '../server.mjs'

const local=application(),hosted=application('https://scan.example')
for(const server of [local,hosted]){
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  after(()=>server.close())
}
function query(path,headers={},method='GET',server=local){
  return new Promise((resolve,reject)=>{
    request({hostname:'127.0.0.1',port:server.address().port,path,method,headers},res=>{
      let body=''
      res.on('data',d=>body+=d)
      res.on('end',()=>resolve({body,status:res.statusCode,headers:res.headers}))
    }).on('error',reject).end()
  })
}
const api='/api/observe', probe={'X-Dektes':'1'}
for(const [path,h,method,status] of [
  ['/',{},'GET',200],['/index.html',{},'GET',200],['/',{host:'evil.invalid'},'GET',403],
  ['/../LICENSE',{},'GET',404],['/.git/config',{},'GET',404],[api,{},'GET',403],
  [api,probe,'POST',405],[api,probe,'OPTIONS',405],[api,probe,'GET',200],
  [api,{...probe,origin:'https://evil.invalid'},'GET',403],
  [api,{...probe,'sec-fetch-site':'cross-site'},'GET',403]
])test(method+' '+path+' '+status+' '+Object.keys(h).join('/'),async()=>{
  const r=await query(path,h,method)
  assert.equal(r.status,status)
  assert.equal(r.headers['cache-control'],'no-store')
  assert.equal(r.headers['access-control-allow-origin'],undefined)
  assert.match(r.headers['content-security-policy'],/frame-ancestors 'none'/)
})
test('aucun secret ni IP déclarée par le client en local',async()=>{
  const {body}=await query(api,{...probe,cookie:'secret',authorization:'secret',referer:'https://secret.test/','X-Dektes-IP':'192.0.2.1','X-Forwarded-For':'secret','X-Dektes-TLS':'1.3'})
  assert.doesNotMatch(body,/secret|192\.0/)
  assert.equal(JSON.parse(body).address,null)
  assert.equal(JSON.parse(body).tls,null)
})
for(const [ip,family] of [['192.0.2.5',4],['2001:db8::1',6],['invalid',0]])
  test('adresse du frontal · famille '+family,async()=>{
    const r=await query(api,{...probe,host:'scan.example','x-dektes-ip':ip,'x-dektes-proto':'HTTP/2.0','x-dektes-tls':'tls1.3'},'GET',hosted)
    const result=JSON.parse(r.body)
    assert.equal(result.family,family)
    assert.equal(result.protocol,'HTTP/2.0')
    assert.equal(result.tls,'tls1.3')
  })
test('origine invalide',()=>assert.throws(()=>application('http://insecure.example')))
test('catalogue complet',()=>{
  assert.equal(rows.length,127)
  assert.equal(new Set(rows.map(r=>r.group)).size,9)
  assert.equal(new Set(rows.map(r=>r.name)).size,127)
})
test('livrable autonome reproductible',()=>{
  const page=build()
  assert.equal(page,readFileSync('dist/index.html','utf8'))
  assert.doesNotMatch(page,/\bsrc=|innerHTML|\.getUserMedia\(|\.getCurrentPosition\(|\.sendBeacon\(/)
  assert.match(page,/default-src 'none'/)
  new Function(page.split('<script>')[1].split('</script>')[0])
})
test('100 requêtes concurrentes sans mélange des réponses',async()=>{
  await Promise.all(Array.from({length:100},async(_,i)=>{
    const r=await query(api,{...probe,'user-agent':'client-'+i})
    assert.equal(JSON.parse(r.body).headers['user-agent'],'client-'+i)
  }))
})
test('balise vide liée à une vérification préalable, sans rejeu',async()=>{
  const path='/probe/send/'+'f'.repeat(32)
  const receipt=path.replace('send','receipt')
  const h={'sec-fetch-site':'same-origin',origin:'null','content-length':'0'}
  assert.equal((await query(path,h,'POST')).status,403)
  assert.equal((await query(receipt,h)).status,403)
  assert.equal((await query(receipt,{...h,...probe})).status,404)
  assert.equal((await query(path,{...h,origin:'https://example.org'},'POST')).status,403)
  assert.equal((await query(path,{...h,'sec-fetch-site':'cross-site'},'POST')).status,403)
  assert.equal((await query(path,h,'POST')).status,204)
  assert.equal((await query(path,h,'POST')).status,403)
  assert.equal((await query(receipt,{...h,...probe})).status,204)
})
test('frontal HTTPS et demande de préférence',async()=>{
  const r=await query(api,{...probe,host:'scan.example','x-dektes-cipher':'TLS_AES_256_GCM_SHA384'},'GET',hosted)
  assert.equal(JSON.parse(r.body).cipher,'TLS_AES_256_GCM_SHA384')
  assert.equal(r.headers['accept-ch'],'Sec-CH-Prefers-Color-Scheme')
  const response=await query('/probe/hints',{...probe,'sec-ch-prefers-color-scheme':'dark'})
  assert.deepEqual(JSON.parse(response.body),{color:true})
})
import {networkLookup,loadNetworks} from '../networks.mjs'
test('règles locales datées, IPv4 et IPv6, préfixe le plus spécifique',()=>{
  const [sample]=loadNetworks('docs/networks.example.json')
  const lookup=networkLookup([sample,{...sample,cidr:'192.0.2.128/25',asn:64497},{...sample,cidr:'2001:db8::/32'}])
  assert.equal(lookup('192.0.2.1').asn,64496)
  assert.equal(lookup('192.0.2.129').asn,64497)
  assert.equal(lookup('2001:db8::1').asn,64496)
  assert.equal(lookup('127.0.0.1'),null)
  assert.equal(lookup(null),null)
  assert.throws(()=>networkLookup([{...sample,cidr:'192.0.2.0/33'}]))
  assert.throws(()=>networkLookup([{...sample,zone:'x/invalid'}]))
})
test('réseau configuré sur le frontal, aucun CIDR divulgué',async()=>{
  const front=application('https://scan.example',loadNetworks('docs/networks.example.json'))
  front.listen(0,'127.0.0.1')
  await once(front,'listening')
  try{
    const {body}=await query(api,{...probe,host:'scan.example','x-dektes-ip':'192.0.2.9'},'GET',front)
    assert.equal(JSON.parse(body).network.asn,64496)
    assert.doesNotMatch(body,/cidr/)
  }finally{front.close()}
})
test('laboratoire limité à la machine locale, refus sans en-tête ou derrière le frontal',async()=>{
  assert.equal((await query('/api/lab')).status,403)
  assert.equal((await query('/api/lab',{...probe,host:'scan.example'},'GET',hosted)).status,403)
  assert.equal((await query('/api/lab',{...probe,origin:'https://bad.example'})).status,403)
  const results=await Promise.all(Array.from({length:8},()=>query('/api/lab',probe)))
  assert.equal(new Set(results.map(r=>r.body)).size,1)
  const lab=JSON.parse(results[0].body)
  assert.equal(lab.dns,true)
  assert.equal(lab.udp,true)
  assert.equal(lab.ipv4,'IPv4')
  assert.ok(lab.ipv6==='IPv6'||lab.ipv6===null)
  assert.match(lab.tls.protocol,/^TLSv1\.[23]$/)
  assert.match(lab.tls.cipher,/^TLS_/)
})
test('partitionnement uniquement entre les deux noms de la boucle locale',async()=>{
  const r=await query('/partition')
  assert.equal(r.status,200)
  assert.equal(r.headers['content-security-policy'],"default-src 'none'; script-src 'unsafe-inline'; frame-ancestors http://localhost:"+local.address().port)
  assert.equal((await query('/partition',{host:'scan.example'},'GET',hosted)).status,404)
  assert.equal((await query('/partition',{host:'localhost.bad.example'})).status,403)
})
test('laboratoire hébergé · témoins fixes, sans destination paramétrable',async()=>{
  const path='/api/controls'
  const headers={host:'scan.example',...probe}
  assert.equal((await query(path,{host:'scan.example'},'GET',hosted)).status,403)
  assert.equal((await query(path, {...headers,origin:'https://autre.example'},'GET',hosted)).status,403)
  assert.equal((await query(path+'?host=example.com',headers,'GET',hosted)).status,404)
  const {body}=await query(path,headers,'GET',hosted)
  const {evidence}=JSON.parse(body)
  for(const id of [1,2,3,4,5,6,10,11,12,13,14,26,27,31,124])assert.ok(evidence[id],'témoin '+id)
  assert.match(evidence[12],/fictif/)
  assert.match(evidence[10],/STUN/)
  assert.match(evidence[5],/A et .* AAAA/)
})
test('le site secondaire ne sert que le témoin et bloque les autres routes',async()=>{
  assert.throws(()=>application('https://scan.example',[],null,'https://scan.example:9443'))
  assert.throws(()=>application('https://scan.example',[],null,'http://other.test'))
  const pair=application('https://scan.example',[],null,'https://other.test')
  pair.listen(0,'127.0.0.1')
  await once(pair,'listening')
  try{
    const h={host:'other.test'}
    assert.equal((await query('/',h,'GET',pair)).status,403)
    assert.equal((await query('/api/controls',{...h,...probe},'GET',pair)).status,403)
    const page=await query('/partition',h,'GET',pair)
    assert.equal(page.status,200)
    assert.match(page.headers['content-security-policy'],/frame-ancestors https:\/\/scan\.example$/)
  }finally{pair.close()}
})
