/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, runnerImport, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { snapshotSource } from "./scripts/snapshot-source.ts";

const SNAPSHOT_MODULE = "virtual:snapshot";

// `import snapshot from "virtual:snapshot"` pointe vers snapshot.json ou vers la
// démonstration; le JSON est ensuite compilé dans le JS, donc dans index.html.
function snapshot(): Plugin {
  let root = process.cwd();
  return {
    name: "creneausaure-snapshot",
    configResolved(config) {
      root = config.root;
    },
    resolveId(source) {
      if (source !== SNAPSHOT_MODULE) return null;
      return snapshotSource(root, process.env.REQUIRE_SNAPSHOT === "1");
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
    async transformIndexHtml(html) {
      const { module } = await runnerImport<{ loadingScreenHtml: () => string }>(
        "/src/prerender.tsx",
        { root, configFile: false, logLevel: "warn" },
      );
      const empty = '<div id="root"></div>';
      if (!html.includes(empty)) throw new Error(`index.html: ${empty} introuvable`);
      // Fonction de remplacement: un "$" du HTML ne doit pas être lu comme un motif.
      return html.replace(empty, () => `<div id="root">${module.loadingScreenHtml()}</div>`);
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
