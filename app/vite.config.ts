import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The companion app is embedded under the portal at /app/ (and mirrored at
// website/public/app/), so every asset URL must be RELATIVE. Always build
// with base "./" - a hard-coded "/" breaks the GitHub Pages sub-path deploy.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    // Emit the static bundle straight into the portal's public/app folder so
    // `npm run build` produces exactly what the portal embeds.
    outDir: "../website/public/app",
    emptyOutDir: true,
    sourcemap: false,
  },
});
