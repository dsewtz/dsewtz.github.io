const CACHE_NAME = 'sks-fragen-elwis-v02';

const CORE_ASSETS = [
  '/sks/',
  '/sks/index.html',
  '/sks/flashcards5.css',
  '/sks/flashcards5.js',
  '/sks/manifest.json',
  '/sks/icon.svg',
  '/sks/css/bootstrap.min.css'
];

const CHAPTER_IMAGES = [
  '/sks/ELWIS%20-%20Navigation_files/icon_feedback_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/icon_gebaerdensprache_T_Va.svg',
  '/sks/ELWIS%20-%20Navigation_files/icon_leichtesprache_T_Va.svg',
  '/sks/ELWIS%20-%20Navigation_files/icon_login_T_Va.svg',
  '/sks/ELWIS%20-%20Navigation_files/kartenansicht_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/logo_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/Servicesuche_Submit_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/share_facebook_inactive.png_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/share_gplus_inactive_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/share_twitter_inactive_T_Va.png',
  '/sks/ELWIS%20-%20Navigation_files/wsvlogo_T_Va.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/icon_feedback_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/icon_gebaerdensprache_p7Se.svg',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/icon_leichtesprache_p7Se.svg',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/icon_login_p7Se.svg',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/kartenansicht_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/lang-kurz-kurz-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/lang-kurz-kurz-kurz-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-21-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-22-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-23-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-49-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-51-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-77-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Lichterfuehrung-78-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/logo_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Servicesuche_Submit_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/share_facebook_inactive.png_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/share_gplus_inactive_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/share_twitter_inactive_p7Se.png',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/Signal-82-gif_p7Se.gif',
  '/sks/ELWIS%20-%20Schifffahrtsrecht_files/wsvlogo_p7Se.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/icon_feedback_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/icon_gebaerdensprache_LJp5.svg',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/icon_leichtesprache_LJp5.svg',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/icon_login_LJp5.svg',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/kartenansicht_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/logo_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Servicesuche_Submit_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/share_facebook_inactive.png_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/share_gplus_inactive_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/share_twitter_inactive_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/wsvlogo_LJp5.png',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-104-01-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-104-02-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-41-bei-Einfall-der-Boe-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-41-vor-Einfall-der-Boe-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-78-01-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-78-02-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-79-01-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20I_files/Zeichnung-79-02-gif_LJp5.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/icon_feedback_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/icon_gebaerdensprache_QzsU.svg',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/icon_leichtesprache_QzsU.svg',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/icon_login_QzsU.svg',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/kartenansicht_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/logo_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/Servicesuche_Submit_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/share_facebook_inactive.png_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/share_gplus_inactive_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/share_twitter_inactive_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/wsvlogo_QzsU.png',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/Zeichnung-64-01-gif_QzsU.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/Zeichnung-64-02-gif_QzsU.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/Zeichnung-65-01-gif_QzsU.gif',
  '/sks/ELWIS%20-%20Seemannschaft%20II_files/Zeichnung-65-02-gif_QzsU.gif',
  '/sks/ELWIS%20-%20Wetterkunde_files/Abbildung-33-gif_UKiH.gif',
  '/sks/ELWIS%20-%20Wetterkunde_files/Abbildung-34-gif_UKiH.gif',
  '/sks/ELWIS%20-%20Wetterkunde_files/icon_feedback_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/icon_gebaerdensprache_UKiH.svg',
  '/sks/ELWIS%20-%20Wetterkunde_files/icon_leichtesprache_UKiH.svg',
  '/sks/ELWIS%20-%20Wetterkunde_files/icon_login_UKiH.svg',
  '/sks/ELWIS%20-%20Wetterkunde_files/kartenansicht_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/logo_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/Servicesuche_Submit_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/share_facebook_inactive.png_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/share_gplus_inactive_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/share_twitter_inactive_UKiH.png',
  '/sks/ELWIS%20-%20Wetterkunde_files/wsvlogo_UKiH.png',
];

const ALL_ASSETS = [...CORE_ASSETS, ...CHAPTER_FILES, ...CHAPTER_IMAGES];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ALL_ASSETS))
  );
  self.skipWaiting();
});


self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();

      // Alle verbundenen Tabs informieren, dass der Offline-Cache fertig ist
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => client.postMessage({ type: 'CACHE_READY' }));
    })()
  );
});


self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});