import {networkLookup,loadNetworks} from './networks.mjs'
import {fixtures} from './probes.mjs'
import {createServer} from 'node:http'
import {isIP} from 'node:net'
import {fileURLToPath} from 'node:url'
import {build} from './build.mjs'

export function application(origin='',networks=[]){
  const lookup=networkLookup(networks)
  if(origin && (!origin.startsWith('https://') || new URL(origin).origin!==origin)) throw Error('PUBLIC_ORIGIN doit être une origine HTTPS sans barre finale')
  const probe=fixtures()
  const page=build(true)
  return createServer((req,res)=>{
    const h=req.headers
    const host=h.host
    const allowed=origin ? host===new URL(origin).host : ['localhost','127.0.0.1'].some(n=>host===n+':'+req.socket.localPort)
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"frame-ancestors 'none'")
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    const fail=status=>{res.writeHead(status);res.end()}
    if(!allowed)return fail(403)
    if(probe(req,res,origin||'http://'+host))return
    if(req.method!=='GET')return fail(405)
    if(req.url==='/'||req.url==='/index.html'){
      res.setHeader('Content-Type','text/html; charset=utf-8')
      return res.end(page)
    }
    if(req.url!=='/api/observe')return fail(404)
    if(h['x-dektes']!=='1'||(h.origin && h.origin!==(origin||'http://'+host))||
      (h['sec-fetch-site'] && h['sec-fetch-site']!=='same-origin'))return fail(403)
    // Only the configured loopback reverse proxy may supply the client address.
    const address=origin && isIP(h['x-dektes-ip']) ? h['x-dektes-ip'] : null
    const conn=h['x-dektes-proto']
    const tls=h['x-dektes-tls']
    const cipher=h['x-dektes-cipher']
    res.setHeader('Accept-CH','Sec-CH-Prefers-Color-Scheme')
    const headers={}
    for(const key of ['user-agent','accept-language','accept','accept-encoding','sec-fetch-mode','sec-fetch-site','sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile','sec-gpc','dnt']){
      if(h[key])headers[key]=h[key].slice(0,512)
    }
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({headers,network:lookup(address),cipher:origin&&/^TLS_[A-Z0-9_]{3,90}$/.test(cipher)?cipher:null,address,family:isIP(address),referrer:!!h.referer,
      proxy:!!(h.forwarded||h['x-forwarded-for']||h.via),
      protocol:origin ? (/^HTTP\/[123](\.\d)?$/.test(conn)?conn:null) : 'HTTP/'+req.httpVersion,
      tls:origin && /^(tls)?1\.[23]$/i.test(tls)?tls:null}))
  })
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const server=application(process.env.PUBLIC_ORIGIN,loadNetworks(process.env.NETWORKS_FILE))
  server.listen(Number(process.env.PORT??8787),'127.0.0.1',()=>console.log('Dektès · '+(process.env.PUBLIC_ORIGIN||'http://127.0.0.1:'+server.address().port)))
}
