import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    // Musí se shodovat s názvem Workeru v Cloudflare.
    name: "vevit-software-studio",
    entrypoint: "./worker/index.js",
    compatibilityDate: "2026-12-31",
    assets: {
      // /cenik.html přesměruje na /cenik, stejně jako dřív na Vercelu.
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "none",
      runWorkerFirst: ["/api/*"],
    },
    // Stejné jako v dashboardu, jinak nasazení skončí na konfliktu.
    workersDev: false,
    previewUrls: false,
    observability: { enabled: false, logs: { enabled: false } },
    // Secret RESEND_API_KEY se zadává v dashboardu (viz README), nasazení ho nesmaže.
  },
});
