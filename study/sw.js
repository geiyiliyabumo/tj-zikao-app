// Only the app shell is cached. Local study data never goes into HTTP requests.
const version='2.1.2'
const base=new URL(self.registration.scope)
const url=path=>new URL(path,base).href
const prefix='jkb-mobile:'+base.href+':'
const name=prefix+version
const entry=url('./')
const staticFiles=['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'].map(url)
const pages=new Set([entry,url('./index.html')])
const requestWithin=async(request,ms)=>{
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms)
  try{return await fetch(request,{cache:'no-store',signal:ctrl.signal})}
  finally{clearTimeout(timer)}
}
async function install(){
  const store=await caches.open(name)
  const response=await requestWithin(new Request(entry,{redirect:'error'}),20000)
  const html=await response.clone().text()
  if(!response.ok||response.redirected||!html.includes('name="jinkaoban-version" content="'+version+'"')||
    !html.includes('<!-- jkb-end-'+version+' -->'))throw Error('The study page is incomplete')
  await store.put(entry,response)
  await Promise.allSettled(staticFiles.map(async item=>{
    const r=await requestWithin(new Request(item,{redirect:'error'}),4500)
    if(r.ok&&!/html/.test(r.headers.get('Content-Type')||''))await store.put(item,r)
  }))
  await self.skipWaiting()
}
self.addEventListener('install',e=>e.waitUntil(install()))
self.addEventListener('message',e=>{
  if(e.data==='version')e.ports[0]?.postMessage({version})
})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const req=e.request
  if(req.method!=='GET'||!req.url.startsWith(base.href))return
  const target=new URL(req.url)
  if(req.mode==='navigate'&&pages.has(target.origin+target.pathname)&&
     [...target.searchParams.keys()].every(k=>k==='release')){
    e.respondWith((async()=>{
      try{
        const r=await requestWithin(req,target.searchParams.has('release')?16000:4000)
        if(r.status>=500)return await (await caches.open(name)).match(entry)||r
        return r
      }catch(err){
        const offline=await (await caches.open(name)).match(entry)
        if(offline)return offline
        throw err
      }
    })())
    return
  }
  if(staticFiles.includes(req.url)){
    e.respondWith((async()=>await (await caches.open(name)).match(req)||fetch(req))())
  }
})
