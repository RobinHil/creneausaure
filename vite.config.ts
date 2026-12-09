/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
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

// Tout (JS, CSS, données) finit dans index.html pour que StaticCrypt chiffre
// l'ensemble (D002); seuls les fichiers de public/ restent en clair.
export default defineConfig({
  base: "./",
  plugins: [snapshot(), react(), tailwindcss(), viteSingleFile()],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
  },
});
