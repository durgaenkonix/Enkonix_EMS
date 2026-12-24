import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: true,
    proxy: {
      "/identitytoolkit.googleapis.com": {
        target: "http://127.0.0.1:9099",
        changeOrigin: true,
      },
      "/securetoken.googleapis.com": {
        target: "http://127.0.0.1:9099",
        changeOrigin: true,
      },
      "/emulator": {
        target: "http://127.0.0.1:9099",
        changeOrigin: true,
      },
      "/google.firestore.v1.Firestore": {
        target: "http://127.0.0.1:8082",
        changeOrigin: true,
        ws: true,
      },
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

