import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));
const workspaceReact = fileURLToPath(new URL("../node_modules/react/index.js", import.meta.url));
const workspaceReactJsxRuntime = fileURLToPath(new URL("../node_modules/react/jsx-runtime.js", import.meta.url));
const workspaceReactDom = fileURLToPath(new URL("../node_modules/react-dom/index.js", import.meta.url));
const workspaceReactDomClient = fileURLToPath(new URL("../node_modules/react-dom/client.js", import.meta.url));
const workspaceLucideReact = fileURLToPath(new URL("../node_modules/lucide-react/dist/esm/lucide-react.mjs", import.meta.url));

export default defineConfig({
  root,
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^react$/, replacement: workspaceReact },
      { find: /^react\/jsx-runtime$/, replacement: workspaceReactJsxRuntime },
      { find: /^react-dom$/, replacement: workspaceReactDom },
      { find: /^react-dom\/client$/, replacement: workspaceReactDomClient },
      { find: /^lucide-react$/, replacement: workspaceLucideReact }
    ],
    dedupe: ["react", "react-dom"]
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/App.tsx", "src/data.ts", "src/i18n.ts", "src/main.tsx"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/types.ts", "src/vite-env.d.ts"],
      reporter: ["text", "json-summary"],
      reportsDirectory: "coverage",
      thresholds: {
        statements: 95,
        branches: 90,
        functions: 95,
        lines: 95
      }
    }
  }
});
