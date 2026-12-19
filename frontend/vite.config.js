import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { env as nodeEnv } from "node:process";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");

  return {
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: nodeEnv.VITE_API_PROXY_TARGET || env.VITE_API_PROXY_TARGET || "http://backend:3000",
          changeOrigin: true,
        },
      },
    },
  };
});
