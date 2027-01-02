import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const port=Number(process.env.PORT||43185)
http.createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  const file=path==='/'?'/index.html':path
  const comparison=/^\/docs\/graphics\/(?:index\.html|[a-z]+-(?:before|after)\.jpg)$/.test(file)
  const preview=/^\/assets\/garage\/[a-z0-9]+-[a-z0-9]+\.webp$/.test(file)
  if(!comparison&&!preview&&(!/^\/(?:index\.html|style\.css|src\/[\w.-]+\.js|assets\/[\w.-]+\.(?:glb|jpg|woff2)|node_modules\/three\/(?:build|examples\/jsm)\/[\w./-]+\.js)$/.test(file)||file.includes('..'))){
    res.writeHead(404).end();return
  }
  try{
    const data=await readFile(new URL('.'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.glb':'model/gltf-binary','.html':'text/html','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'}[extname(file)],'Cache-Control':'no-cache'})
    res.end(data)
  }catch{res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('Torq at http://127.0.0.1:'+port))
