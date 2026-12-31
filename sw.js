/* TrickyNest Service Worker — AppNest rules: per-file caching, network-first pages with a timeout,
   never an error page, clean copies of redirected pages (Cloudflare 308), and only the app itself is
   stored as the app (the privacy page has its own copy). */
const VERSION = 'trickynest-v4';
const PAGES = ['./', 'privacy_policy.html'];
const FILES = ["cast/av-01-happy.webp", "cast/av-01-think.webp", "cast/av-01-upset.webp", "cast/av-01.webp", "cast/av-02-happy.webp", "cast/av-02-think.webp", "cast/av-02-upset.webp", "cast/av-02-wow.webp", "cast/av-02.webp", "cast/av-03-happy.webp", "cast/av-03-think.webp", "cast/av-03-upset.webp", "cast/av-03-wow.webp", "cast/av-03.webp", "cast/av-04-happy.webp", "cast/av-04-think.webp", "cast/av-04-upset.webp", "cast/av-04.webp", "cast/av-05-happy.webp", "cast/av-05-think.webp", "cast/av-05-upset.webp", "cast/av-05.webp", "cast/av-06-happy.webp", "cast/av-06-think.webp", "cast/av-06-upset.webp", "cast/av-06.webp", "cast/av-07-happy.webp", "cast/av-07-think.webp", "cast/av-07-upset.webp", "cast/av-07.webp", "cast/av-08-happy.webp", "cast/av-08-think.webp", "cast/av-08-upset.webp", "cast/av-08.webp", "cast/av-09-happy.webp", "cast/av-09-think.webp", "cast/av-09-upset.webp", "cast/av-09.webp", "cast/av-10-happy.webp", "cast/av-10-think.webp", "cast/av-10-upset.webp", "cast/av-10.webp", "cast/av-11-happy.webp", "cast/av-11-think.webp", "cast/av-11-upset.webp", "cast/av-11-wow.webp", "cast/av-11.webp", "cast/av-12-happy.webp", "cast/av-12-think.webp", "cast/av-12-upset.webp", "cast/av-12.webp", "cast/face-k.webp", "cast/md-bold.webp", "cast/md-careful.webp", "cast/md-guard.webp", "fonts/f-rubik-ar.woff2", "fonts/f-rubik-cy.woff2", "fonts/f-rubik-he.woff2", "fonts/f-rubik-la.woff2", "fonts/f-secular-he.woff2", "fonts/f-secular-la.woff2", "fonts/fonts-license.txt", "icon-192.png", "icon-512.png", "img/bg-neon-l.webp", "img/bg-neon-p.webp", "img/bg-roof-l.webp", "img/bg-roof-p.webp", "img/hero-neon.webp", "img/hero-roof.webp", "img/table-neon-l.webp", "img/table-neon-p.webp", "img/table-roof-l.webp", "img/table-roof-p.webp", "manifest.json"];
const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TrickyNest</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(#3b2168,#0a0518);color:#fff;font-family:system-ui;text-align:center"><div><div style="font-size:64px">🃏</div><h2>אין חיבור לאינטרנט · You are offline</h2><p>האפליקציה תיטען כשהחיבור יחזור.</p><button onclick="location.reload()" style="font-size:18px;padding:12px 24px;border-radius:14px;border:0;background:#ffdc74;color:#4a1c00">נסה שוב · Retry</button></div>';
const HTML = { 'Content-Type': 'text/html; charset=utf-8' };
const clean = r => r.redirected ? r.blob().then(b => new Response(b, { status: 200, headers: { 'Content-Type': r.headers.get('Content-Type') || HTML['Content-Type'] } })) : Promise.resolve(r);
const store = (key, r) => caches.open(VERSION).then(c => c.put(key, r)).catch(() => {});
self.addEventListener('install', e => {
  e.waitUntil(Promise.allSettled(PAGES.concat(FILES).map(f => fetch(f, { cache: 'reload' }).then(r => { if (r.ok && (PAGES.includes(f) || !isHtml(r))) return clean(r).then(x => store(f, x)); }))).then(() => self.skipWaiting()));
});
const heal = () => caches.open(VERSION).then(c => c.keys().then(ks => Promise.all(ks.map(k => c.match(k).then(r => { if (r && isHtml(r) && !pageKey(new URL(k.url).pathname)) return c.delete(k); }))))).catch(() => {});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('trickynest-') && k !== VERSION).map(k => caches.delete(k)))).then(() => heal()).then(() => self.clients.claim()));
});
// Cloudflare answers a file that is still missing with the home page and code 200 — never keep that as a picture
const isHtml = r => /text\/html/i.test(r.headers.get('Content-Type') || '');
const timeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, x => { clearTimeout(t); rej(x); }); });
const ROOT = new URL('./', self.registration ? self.registration.scope : self.location).pathname;
// which stored page answers this address? null = a page we do not keep
function pageKey(path) { if (path === ROOT || path === ROOT + 'index.html' || path === ROOT + 'index') return './'; if (/\/privacy_policy(\.html)?$/.test(path)) return 'privacy_policy.html'; return null; }
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    const key = url.origin === location.origin ? pageKey(url.pathname) : null;
    e.respondWith(timeout(fetch(req.url, { credentials: 'same-origin', cache: 'no-cache' }), 4000).then(clean).then(r => { if (!r.ok) throw new Error(r.status); if (key) store(key, r.clone()); return r; })
      .catch(() => (key ? caches.match(key) : Promise.resolve(null)).then(r => r || new Response(OFFLINE, { headers: HTML }))));
    return;
  }
  if (/0\.peerjs\.com/.test(url.host)) return;                       // live connections are never cached
  const same = url.origin === location.origin;
  if (same || /cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com/.test(url.host)) {
    e.respondWith(caches.match(req, { ignoreSearch: same }).then(hit => hit && !(same && isHtml(hit)) ? hit : fetch(req).then(r => r && r.ok && same && isHtml(r) ? fetch(req.url, { cache: 'reload' }) : r).then(r => { if (r && r.ok && same && isHtml(r)) return new Response('', { status: 404 }); if (r && (r.ok || r.type === 'opaque')) store(req.url.split('?')[0], r.clone()); return r; }).catch(() => new Response('', { status: 504 }))));
  }
});
