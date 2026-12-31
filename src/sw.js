// Keeps the app ready without a connection. The two lists are filled in by the build.
const CORE = __CORE__, REST = __REST__, NAME = "city-planner-__VERSION__";
// Some servers send "Vary: Origin", which would hide a stored file from the page that asks for it.
const ANY = { ignoreVary: true };
self.addEventListener("install", (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("city-planner-") && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// The buildings are larger, so they follow once the app has been open for a while.
self.addEventListener("message", (e) => { if (e.data === "rest") e.waitUntil(caches.open(NAME).then(async (c) => { for (const u of REST) if (!(await c.match(u, ANY))) await c.add(u).catch(() => {}); })); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url); if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // The page itself comes from the network when there is one, so updates arrive. Named files never change.
  if (e.request.mode === "navigate") { e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put("./", copy))); } return r; }).catch(() => caches.open(NAME).then((c) => c.match("./", ANY)))); return; }
  e.respondWith(caches.open(NAME).then(async (c) => { const hit = await c.match(e.request, ANY); if (hit) return hit; const r = await fetch(e.request); if (r.ok && url.pathname.includes("/assets/")) e.waitUntil(c.put(e.request, r.clone())); return r; }));
});
