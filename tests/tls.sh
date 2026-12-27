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
PUBLIC_ORIGIN=https://localhost:9443 node "$root/server.mjs" >node.log 2>&1 &
back=$!
caddy run --config "$root/docs/Caddyfile" >caddy.log 2>&1 &
front=$!
sleep 1
if ! kill -0 "$back" || ! kill -0 "$front"; then cat node.log caddy.log;exit 1;fi
curl -fsS --noproxy '*' --cacert cert.pem --resolve localhost:9443:127.0.0.1 https://localhost:9443/api/observe -H 'X-Dektes: 1' -H 'X-Dektes-IP: 192.0.2.3' -H 'Cookie: secret' >response.json
node -e '
const result=require("./response.json"),assert=require("node:assert/strict")
assert.equal(result.address,"127.0.0.1")
assert.ok(result.tls)
assert.ok(result.protocol)
assert.ok(!JSON.stringify(result).includes("secret"))
console.log("HTTPS OK",result.tls,result.protocol)'
