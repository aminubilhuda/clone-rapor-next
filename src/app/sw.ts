/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const LEGACY_DYNAMIC_CACHES = new Set([
  "pages",
  "pages-rsc",
  "pages-rsc-prefetch",
  "apis",
  "others",
  "next-data",
]);

const STATIC_API_PREFIXES = [
  "/api/favicon",
  "/api/sekolah-logo",
  "/api/uploads/",
];

const DYNAMIC_PAGE_PREFIXES = [
  "/tu",
  "/guru",
  "/siswa",
  "/cetak",
  "/login",
];

const isDynamicAppPath = (pathname: string) =>
  pathname === "/" ||
  DYNAMIC_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

const isDynamicApiPath = (pathname: string) =>
  pathname.startsWith("/api/") &&
  !STATIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));

const noCacheDynamicRules: RuntimeCaching[] = [
  {
    matcher({ sameOrigin, url: { pathname } }) {
      return sameOrigin && isDynamicApiPath(pathname);
    },
    handler: new NetworkOnly(),
  },
  {
    matcher({ request, sameOrigin }) {
      return (
        sameOrigin &&
        (request.headers.get("RSC") === "1" ||
          request.headers.has("Next-Action") ||
          request.headers.get("Next-Router-Prefetch") === "1")
      );
    },
    handler: new NetworkOnly(),
  },
  {
    matcher({ request, sameOrigin, url: { pathname } }) {
      return (
        sameOrigin &&
        (request.mode === "navigate" || isDynamicAppPath(pathname))
      );
    },
    handler: new NetworkOnly(),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [...noCacheDynamicRules, ...defaultCache],
  fallbacks: {
    entries: [
      {
        url: "/offline.html",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

// Purge stale HTML/RSC/API caches from older service worker versions on activation.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => LEGACY_DYNAMIC_CACHES.has(key))
          .map((key) => caches.delete(key)),
      ),
    ),
  );
});

serwist.addEventListeners();
