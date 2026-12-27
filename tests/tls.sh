#!/bin/bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
cd "$tmp"
export HOME="$tmp"
cleanup(){
  if test -n "${front:-}"; then kill "$front" 2>/dev/null || true; fi
  if test -n "${back:-}"; then kill "$back" 2>/dev/null || true; fi
  wait || true
  rm -rf "$tmp"
}
trap cleanup EXIT
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -keyout key.pem -out cert.pem -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost' 2>/dev/null
read -r backend frontend < <(node -e '
const net=require("node:net"),a=net.createServer(),b=net.createServer()
a.listen(0,"127.0.0.1",()=>b.listen(0,"127.0.0.1",()=>{
  console.log(a.address().port,b.address().port)
  a.close();b.close()
}))')
sed "s/9443/$frontend/g;s/8787/$backend/g" "$root/docs/Caddyfile" > Caddyfile
PORT="$backend" PUBLIC_ORIGIN="https://localhost:$frontend" node "$root/server.mjs" >node.log 2>&1 &
back=$!
caddy run --config Caddyfile >caddy.log 2>&1 &
front=$!
for attempt in {1..50}; do
  if grep -q 'Dektès' node.log && grep -q 'serving initial configuration' caddy.log; then break; fi
  sleep 0.2
done
if ! kill -0 "$back" || ! kill -0 "$front"; then cat node.log caddy.log;exit 1;fi
curl -fsS --noproxy '*' --cacert cert.pem --resolve "localhost:$frontend:127.0.0.1" "https://localhost:$frontend/api/observe" -H 'X-Dektes: 1' -H 'X-Dektes-IP: 192.0.2.3' -H 'Cookie: secret' >response.json
node -e '
const result=require("./response.json"),assert=require("node:assert/strict")
assert.equal(result.address,"127.0.0.1")
assert.ok(result.tls)
assert.ok(result.cipher)
assert.ok(result.protocol)
assert.ok(!JSON.stringify(result).includes("secret"))
console.log("HTTPS OK",result.tls,result.protocol)'
ROOT="$root" node --input-type=module <<'JS'
import {readFileSync} from 'node:fs'
import {get} from 'node:https'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
const {application}=await import(pathToFileURL(process.env.ROOT+'/server.mjs'))
const cert=readFileSync('cert.pem')
const server=application('',[],{key:readFileSync('key.pem'),cert})
server.listen(0,'127.0.0.1')
await once(server,'listening')
try{
  const result=await new Promise((resolve,reject)=>{
    get({host:'127.0.0.1',port:server.address().port,path:'/api/observe',servername:'localhost',ca:cert,
      headers:{'X-Dektes':'1','X-Dektes-IP':'192.0.2.3','X-Dektes-TLS':'1.1','X-Dektes-Cipher':'TLS_FAKE'}},r=>{
        let data=''
        r.on('data',d=>data+=d)
        r.on('end',()=>resolve(JSON.parse(data)))
      }).on('error',reject)
  })
  assert.equal(result.address,'127.0.0.1')
  assert.match(result.tls,/^TLSv1\.[23]$/)
  assert.match(result.cipher,/^TLS_/)
  assert.notEqual(result.cipher,'TLS_FAKE')
  assert.equal(result.tcp,true)
  console.log('HTTPS natif OK',result.tls,result.cipher)
}finally{server.close()}
JS
