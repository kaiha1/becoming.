import foodSearch from "./api/food-search";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import type { IncomingMessage, ServerResponse } from "node:http";
function serveSearch(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) {
  if (req.url?.split("?")[0] === "/api/food-search") void foodSearch(req, res);
  else next();
}
const localApi: Plugin = {
  name: "local-food-search",
  configureServer(server) {
    server.middlewares.use(serveSearch);
  },
  configurePreviewServer(server) {
    server.middlewares.use(serveSearch);
  },
};
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "USDA_");
  if (env.USDA_API_KEY) process.env.USDA_API_KEY = env.USDA_API_KEY;
  return {
    plugins: [
      localApi,
      react(),
      tailwind(),
      VitePWA({
        registerType: "autoUpdate",
        manifest: {
          name: "becoming. — Personal wellness journal",
          short_name: "becoming.",
          theme_color: "#183E2C",
          background_color: "#F7F8F4",
          display: "standalone",
          icons: [192, 512].map((size) => ({
            src: "/icons/icon-" + size + ".png",
            sizes: size + "x" + size,
            type: "image/png",
          })),
        },
        workbox: {
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ["**/*.{js,css,html,png,woff2}"],
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            charts: ["recharts"],
            database: ["@supabase/supabase-js"],
          },
        },
      },
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: [".preview.chatgpt.site"],
    },
    preview: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: [".preview.chatgpt.site"],
    },
  };
});
