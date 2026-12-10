/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { insertPrerendered } from "./scripts/prerender.ts";
import { snapshotOptions, snapshotSource } from "./scripts/snapshot-source.ts";

const SNAPSHOT_MODULE = "virtual:snapshot";

// `import snapshot from "virtual:snapshot"` pointe vers snapshot.json ou vers la
// démonstration, forcée par DEMO_SNAPSHOT=1 (D024); le JSON est ensuite compilé dans le JS, donc dans index.html.
function snapshot(): Plugin {
  let root = process.cwd();
  return {
    name: "creneausaure-snapshot",
    configResolved(config) {
      root = config.root;
    },
    resolveId(source) {
      if (source !== SNAPSHOT_MODULE) return null;
      return snapshotSource(root, snapshotOptions(process.env));
    },
  };
}

// L'attente (src/components/LoadingScreen.tsx) est rendue en HTML dans #root: la page
// déchiffrée la peint avant que React, qui la remplace, ne soit monté.
function loadingScreen(): Plugin {
  let root = process.cwd();
  return {
    name: "creneausaure-loading-screen",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml(html) {
      return insertPrerendered(
        html,
        '<div id="root"></div>',
        (prerender) => `<div id="root">${prerender.loadingScreenHtml()}</div>`,
        { root, source: "index.html" },
      );
    },
  };
}

// Tout (JS, CSS, données) finit dans index.html pour que StaticCrypt chiffre
// l'ensemble (D002); seuls les fichiers de public/ restent en clair.
export default defineConfig({
  base: "./",
  plugins: [snapshot(), loadingScreen(), react(), tailwindcss(), viteSingleFile()],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
  },
});
