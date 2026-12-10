/**
 * Minimal installability worker. It deliberately does not cache application
 * responses: GatherOS is live operational data and must not serve stale screens.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {
  // Network only. The handler exists so the app can be installed as a PWA.
});
