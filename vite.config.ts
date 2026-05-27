import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    watch: {
      ignored: [
        "**/.git/**",
        "**/.tmp/**",
        "**/dist/**",
        "**/build/**",
        "**/node_modules/**",
        "**/Admin-Portal/**",
        "**/Merge-Portal/**",
        "**/wails/**"
      ]
    }
  },
  build: {
    outDir: "dist/renderer",
    emptyOutDir: true
  }
});
