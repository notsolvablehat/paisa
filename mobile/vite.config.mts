import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** The newest live-update bundle released on the website (public/app-updates/latest.json); 0 before the first. */
function latestBundle(): number {
  try {
    return Number(JSON.parse(readFileSync(here("../public/app-updates/latest.json"), "utf8")).bundle) || 0;
  } catch {
    return 0;
  }
}

/**
 * Builds the Android app's web bundle from paisa's own components (code/src). A few modules are
 * swapped for app versions: data access and writes (phone database or the paisa API), the auth
 * client, and the Next.js-only imports (link, navigation, image).
 */
export default defineConfig(({ mode }) => ({
  root: here("."),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@\/server\/actions$/, replacement: here("./src/data/actions.ts") },
      { find: /^@\/data\/client$/, replacement: here("./src/data/client.ts") },
      { find: /^@\/data\/app-extras$/, replacement: here("./src/data/app-extras.tsx") },
      { find: /^@\/lib\/auth-client$/, replacement: here("./src/data/auth-client.ts") },
      { find: /^next\/link$/, replacement: here("./src/shims/link.tsx") },
      { find: /^next\/navigation$/, replacement: here("./src/shims/navigation.ts") },
      { find: /^next\/image$/, replacement: here("./src/shims/image.tsx") },
      { find: /^server-only$/, replacement: here("./src/shims/server-only.ts") },
      { find: /^@\//, replacement: `${here("../src")}/` },
    ],
  },
  define: {
    // Shared code reads a few env vars (site URL, NODE_ENV); none of them exist in the app.
    "process.env.NODE_ENV": JSON.stringify(mode === "production" ? "production" : "development"),
    "process.env": "{}",
    // Which live-update bundle this build is (mobile/src/updates.tsx): the release script sets it, and an
    // Android build takes the latest released one, so a fresh install doesn't download what it already has.
    "import.meta.env.VITE_APP_BUNDLE": JSON.stringify(process.env.APP_BUNDLE ?? String(latestBundle())),
  },
  // PGlite ships its own WebAssembly and data files; Vite must not pre-bundle it.
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  build: { outDir: here("./dist"), emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 4000 },
  server: { port: 5173, strictPort: true },
}));
