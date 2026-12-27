import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {build} from '../build.mjs'
const source=['languages','internet'].map(n=>readFileSync('public/'+n+'.js','utf8')).join('\n')
const {normalizedIP,describeRoute}=runInNewContext(source+'\n;({normalizedIP,describeRoute})',{URL,Intl,navigator:{language:'fr-FR'}})
test('aucune requête Internet possible depuis le livrable autonome',()=>{
  const html=build()
  assert.match(html,/connect-src 'none'/)
  assert.doesNotMatch(html,/stun:stun\.cloudflare|dnscheck\.tools|api\.ipify\.org|api\.ipquery\.io/)
})
test('formats IPv4 et IPv6 stricts et normalisation',()=>{
  for(const s of ['001.1.1.1','256.0.0.1','x','::1/a','::::',null,'https://127.0.0.1','192.0.2.1:42'])assert.equal(normalizedIP(s),null)
  assert.equal(normalizedIP('2001:0DB8::0001'),'2001:db8::1')
  assert.equal(normalizedIP('192.0.2.1'),'192.0.2.1')
})
test('un échec IP ne confirme ni blocage, ni protection',()=>{
  const states={}
  describeRoute((id,value,state)=>states[id]=state,Array(5).fill({failure:'HTTP 429'}),'')
  for(const id of [1,2,3,12,13,14,54,55,124])assert.equal(states[id],'unknown')
})
test('désaccord entre deux sorties, pas de déduction sur la cause',()=>{
  const rows={}
  const failure={failure:'indisponible'}
  describeRoute((id,value,state)=>rows[id]={value,state},[{ip:'192.0.2.1'},failure,{ip:'192.0.2.2'},failure,failure],'')
  assert.equal(rows[2].state,'unknown')
  assert.equal(rows[124].state,'visible')
  assert.match(rows[124].value,/différentes/)
  assert.equal(rows[14].state,'unknown')
})
test('une adresse et un opérateur ne suffisent pas à classer un réseau',()=>{
  const rows={}
  const failure={failure:'Connexion interrompue'}
  const ip='192.0.2.1'
  const geo={ip,data:{asn:'AS64500',company:'Exemple',country:'France',timezone:'Europe/Paris'}}
  describeRoute((id,value,state)=>rows[id]={value,state},[{ip},failure,{ip},failure,geo],'')
  assert.equal(rows[12].state,'info')
  assert.equal(rows[14].state,'unknown')
  assert.match(rows[14].value,/IPQuery · Connexion interrompue/)
  assert.match(rows[14].value,/ipapi.is · type non fourni/)
})
