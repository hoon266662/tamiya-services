'use strict';
const CACHE='tamiya-services-v8';
const CORE=['./','./index.html','./app.css','./app.js','./data.json','./manifest.webmanifest','./icon-192.png','./icon-512.png','./font-regular.woff','./font-bold.woff','./welcome.mp3','./banner.webp','./welcome.webp'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(CORE.map(p=>new Request(p,{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys()){if(k.startsWith('tamiya-services-')&&k!==CACHE)await caches.delete(k);}await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope)||url.pathname.includes('/platform/'))return;
 event.respondWith((async()=>{
  const c=await caches.open(CACHE);
  if(event.request.mode==='navigate')return (await c.match('./index.html'))||fetch(event.request);
  const hit=await c.match(event.request,{ignoreSearch:true});return hit||fetch(event.request);
 })());
});
