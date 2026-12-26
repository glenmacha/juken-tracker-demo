/* オフライン対応用 Service Worker
   - アプリ本体（同じサイト内のファイル）は「ネットワーク優先・失敗時はキャッシュ」
     → オンラインなら常に最新版、オフラインでも前回の版で起動できる
   - 外部サイト（Google など）への通信には一切手を出さない */
const CACHE = "juken-demo-v8";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function timeout(ms) {
  return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 外部通信は素通し

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // cache:"no-cache"：ブラウザのキャッシュを使わず、毎回サーバーに更新を確認する（変更がなければ軽い確認だけで済む）
      const res = await Promise.race([fetch(req, { cache: "no-cache" }), timeout(5000)]);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const page = await cache.match("./index.html") || await cache.match("./");
        if (page) return page;
      }
      throw err;
    }
  })());
});
