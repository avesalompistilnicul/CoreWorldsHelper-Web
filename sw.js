// Offline support: the app shell and images are cached on install; the rulebooks are cached the first time they open.
const VERSION = 'cw-v1';
const CORE = ['./', "css/app.css", "fonts/cinzel-700.woff2", "fonts/michroma.woff2", "img/AnatomyAdvancement.jpg", "img/AnatomyNemesis.jpg", "img/AnatomyPrime.jpg", "img/AnatomyTactic.jpg", "img/AnatomyUnit.jpg", "img/AnatomyWorld.jpg", "img/BadgeG.png", "img/BadgeGY.png", "img/BadgeGYR.png", "img/BadgeR.png", "img/BadgeYR.png", "img/BaseArt.jpg", "img/CardArtHeroic.jpg", "img/GalacticOrdersArt.jpg", "img/NemesisCardSample.jpg", "img/NemesisLogo.jpg", "img/PicActionMarker.jpg", "img/PicBonusEnergy.jpg", "img/PicCapitalCity.jpg", "img/PicCentralPlaque.jpg", "img/PicDestinyMarker.jpg", "img/PicEnergyMarker.jpg", "img/PicEnergyTokens.jpg", "img/PicEventCard.jpg", "img/PicExpansionDots.jpg", "img/PicExpansionMarks.jpg", "img/PicFactionTokens.jpg", "img/PicHomeWorld.jpg", "img/PicNewHomeWorld.jpg", "img/PicOrderCard.jpg", "img/PicOrderIcon.jpg", "img/PicPlayerBoard.jpg", "img/PicPrestige.jpg", "img/PicPrimeExample.jpg", "img/PicPrimeSetup.jpg", "img/PicRavenToken.jpg", "img/PicReminderTokens.jpg", "img/PicRevolutionTokens.jpg", "img/PicRoundMarker.jpg", "img/PicSectorCards.jpg", "img/PicSpecialIcons.jpg", "img/PicTokenChart.jpg", "img/RevolutionArt.jpg", "img/SymbolRevolution.png", "img/SymbolRevolutionExclusion.png", "img/ThumbAdvancement.jpg", "img/ThumbEvent.jpg", "img/ThumbHomeWorld.jpg", "img/ThumbOrderCard.jpg", "img/ThumbPrestige.jpg", "img/ThumbPrime.jpg", "img/ThumbTactic.jpg", "img/ThumbUnit.jpg", "img/ThumbWorld.jpg", "img/icon-180.png", "img/icon-192.png", "img/icon-512.png", "index.html", "js/app.js", "js/data/help.js", "js/data/model.js", "js/data/scoring.js", "js/data/setup.js", "js/data/turn.js", "js/icons.js", "js/rulebook.js", "js/store.js", "js/ui.js", "manifest.webmanifest", "vendor/pdfjs/pdf.min.mjs", "vendor/pdfjs/pdf.worker.min.mjs"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Network first, so updates show up; the cache keeps it working offline.
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
