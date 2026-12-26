import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));

// GitHub Pages serves the site from a repository sub-path. The deploy
// workflow sets VITE_BASE=/<repo-name>/; local dev and previews fall back
// to "/" so nothing is hard-coded.
const base = process.env.VITE_BASE ?? "/";

// GitHub Pages has no SPA rewrite: deep links fall back to the 404 page.
// We copy index.html to 404.html so the app router takes over on any route.
function copy404(): { name: string; closeBundle: () => void } {
  return {
    name: "copy-404",
    closeBundle() {
      const from = `${here}dist/index.html`;
      const to = `${here}dist/404.html`;
      if (existsSync(from)) copyFileSync(from, to);
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), copy404()],
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
  },
});
