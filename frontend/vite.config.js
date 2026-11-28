import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { staticSeo } from "./scripts/static-seo.js";

export default defineConfig({
  root: import.meta.dirname,
  envDir: import.meta.dirname,
  plugins: [react(), staticSeo()],
  publicDir: "public",
  build: { outDir: "dist", emptyOutDir: true },
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
