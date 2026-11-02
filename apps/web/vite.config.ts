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
    {
      name: "tunnel-https-redirect",
      configureServer(server) {
        if (!tunnelUrl) return;
        const publicUrl = new URL(tunnelUrl);
        server.middlewares.use((request, response, next) => {
          // Cloudflare terminates TLS, so use the visitor's forwarded protocol.
          if (
            request.headers.host === publicUrl.host &&
            request.headers["x-forwarded-proto"] === "http"
          ) {
            response.writeHead(307, { Location: `${publicUrl.origin}${request.url ?? "/"}` });
            response.end();
            return;
          }
          next();
        });
      },
    },
    varlockVitePlugin({ ssrInjectMode: "auto-load" }),
    tailwindcss(),
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
  ],
});
