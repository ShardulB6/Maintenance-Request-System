import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { varlockVitePlugin } from "@varlock/vite-integration";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const tunnelUrl = process.env.MAINTENANCE_TUNNEL_URL;

export default defineConfig({
  server: {
    port: tunnelUrl ? 3101 : 3001,
    ...(tunnelUrl
      ? {
          host: "127.0.0.1",
          strictPort: true,
          allowedHosts: [new URL(tunnelUrl).hostname],
          proxy: { "/api": { target: "http://127.0.0.1:3100" } },
        }
      : {}),
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    varlockVitePlugin({ ssrInjectMode: "auto-load" }),
    tailwindcss(),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
  ],
});
