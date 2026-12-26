/* Open Road: keeps the game's files on this device, so a second visit needs no download and solo play works without internet.
   Written by build.py. Do not edit by hand. To switch it off for everyone, publish build/sw-kill.js under the name sw.js. */
const BUILD = '045e4d0f2ff7';
const KEEP = ["assets/car.glb?v=4892a7d6b80948db","assets/car.glb.gz?v=56bc88ee4c0fb500","assets/car_lod.glb?v=ea605ffd7913043d","assets/car_lod.glb.gz?v=22e8b0fcf3317091","assets/city/brick_c.webp?v=9c8595f8d8d79e8a","assets/city/brick_m.webp?v=d5686556a578ecf7","assets/city/brick_n.webp?v=0f2edd7c62b76215","assets/city/fins_c.webp?v=f885b5ea7cb57a9c","assets/city/fins_m.webp?v=0008e8caa3292de9","assets/city/fins_n.webp?v=a80561baf0ad8567","assets/city/glass_c.webp?v=59dc4300a0083830","assets/city/glass_m.webp?v=961962f1309ea70c","assets/city/glass_n.webp?v=c658916f364aea3c","assets/city/office_c.webp?v=deeee272a66ba8a3","assets/city/office_m.webp?v=96935b456f27b311","assets/city/office_n.webp?v=3a330b7d98dc6d64","assets/city/stucco_c.webp?v=6e79a222a206a881","assets/engine.wav?v=69d74b106509037c","assets/hands/left.glb?v=5d0669404b376a95","assets/hands/left.glb.gz?v=fc07f671024afa56","assets/hands/right.glb?v=fd4771d333a66c9a","assets/hands/right.glb.gz?v=03acd242ade6f51c","assets/icons/icon-180.png?v=a022fd7e5e870bbd","assets/icons/icon-192.png?v=b0e0a982e07e4e7e","assets/icons/icon-512.png?v=8bc5b7950b6740a5","assets/sky_1k.bin?v=71b08cc95c1fcc39","assets/sky_2k.bin?v=739867a81501fc1f","assets/tex/asphalt_track_diff_1k.webp?v=f176628e5fe6f458","assets/tex/asphalt_track_diff_2k.webp?v=9272264d42dacb91","assets/tex/asphalt_track_nor_gl_1k.webp?v=f9026ad0847fc2f7","assets/tex/asphalt_track_rough_1k.webp?v=5620c03ba1cab25b","assets/tex/concrete_wall_008_diff_1k.webp?v=a3b2c9236b1c3a96","assets/tex/concrete_wall_008_nor_gl_1k.webp?v=0a26a9bf858c081a","assets/tex/concrete_wall_008_rough_1k.webp?v=41552474f9704809","assets/tex/sparse_grass_diff_1k.webp?v=ffda48006578f62c","assets/tex/sparse_grass_nor_gl_1k.webp?v=8b4734d149649954","assets/tex/sparse_grass_rough_1k.webp?v=79fb050770c8cee2","assets/trees.json?v=9c32db455b6ec0b2","assets/trees.webp?v=8fdae47b5024aca2","js/c-ASNLY33A.js","js/c-JBXLY5Q7.js","js/c-RXZCL2AG.js","js/c-VE4HPHNE.js","js/game-4DKRK5YS.js","manifest.webmanifest?v=45f1ffa2dbc2ed99"];
const CACHE = 'openroad-files-1';
const SCOPE = self.registration.scope;
const isPage = u => u.origin + u.pathname === SCOPE;
/* a file is kept only when its address names its contents: a ?v= fingerprint, or a bundle whose name is a fingerprint */
const isFile = u => u.origin === location.origin && u.href.startsWith(SCOPE) &&
  (/^\?v=[0-9a-f]{16}$/.test(u.search) || (!u.search && /\/js\/[\w-]+-[A-Z0-9]{8}\.js$/.test(u.pathname)));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('openroad-') && n !== CACHE) await caches.delete(n);
  const c = await caches.open(CACHE), note = SCOPE + '__keep';
  let was = null; try { const r = await c.match(note); if (r) was = await r.json(); } catch (err){}
  const prev = was && was.build !== BUILD ? { build:was.build, keep:was.keep } : (was && was.prev) || null;
  await c.put(note, new Response(JSON.stringify({ build:BUILD, keep:KEEP, prev }), { headers:{ 'content-type':'application/json' } }));
  // keep this release and the one before it (a tab still open on the older release keeps working); drop everything older
  const ok = new Set([SCOPE, note, ...KEEP.map(k => SCOPE + k), ...(prev && Array.isArray(prev.keep) ? prev.keep.map(k => SCOPE + k) : [])]);
  for (const req of await c.keys()) if (!ok.has(req.url)) await c.delete(req);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch (err){ return; }
  if (req.mode === 'navigate'){ if (isPage(u)) e.respondWith(page(e)); return; }
  if (isFile(u)) e.respondWith(file(e, u));
});

/* the page: ask the network first, so a new release shows up at once. If the network is down, or slower than 3 seconds, use the saved page. */
async function page(e){
  const c = await caches.open(CACHE), old = await c.match(SCOPE);
  const net = fetch(e.request).then(r => { if (r.status === 200 && r.type === 'basic') e.waitUntil(c.put(SCOPE, r.clone()).catch(() => {})); return r; });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  const r = await Promise.race([net.catch(() => null), new Promise(done => setTimeout(done, 3000, null))]);
  return r && r.ok ? r : old;
}
/* game files: use the saved copy when there is one. Otherwise fetch it, hand it to the game, and save it. */
async function file(e, u){
  const c = await caches.open(CACHE), hit = await c.match(u.href); if (hit) return hit;
  const r = await fetch(u.href);
  if (r.status === 200 && r.type === 'basic') e.waitUntil(save(c, u, r.clone()));
  return r;
}
async function save(c, u, r){
  try {
    const want = u.search.slice(3);
    if (want){   // the address names the contents: keep the file only if it really is that file (while a release rolls out, the old one can be served for a moment)
      const buf = await r.arrayBuffer(), d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
      let got = ''; for (let i = 0; i < 8; i++) got += d[i].toString(16).padStart(2, '0');
      if (got !== want) return;
      r = new Response(buf, { status:200, headers:r.headers });
    }
    await c.put(u.href, r);
  } catch (err){}
}
/* the page lists the files it fetched before this script was running; save those too */
self.addEventListener('message', e => {
  const d = e.data; if (!d || d.t !== 'warm' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    if (!(await c.match(SCOPE))){ try { const r = await fetch(SCOPE); if (r.status === 200 && r.type === 'basic' && !r.redirected) await c.put(SCOPE, r); } catch (err){} }
    for (const s of d.urls.slice(0, 200)){
      try { const u = new URL(String(s)); if (!isFile(u) || await c.match(u.href)) continue;
        const r = await fetch(u.href); if (r.status === 200 && r.type === 'basic') await save(c, u, r); } catch (err){}
    }
  })());
});
