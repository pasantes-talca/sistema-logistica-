import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  server: {
    host: "127.0.0.1",
    proxy: {
      // Solo desarrollo; producción utiliza el proxy de deploy/Caddyfile.
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
});
