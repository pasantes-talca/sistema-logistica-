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
      // Solo desarrollo; en producción Django sirve React y /api en el mismo puerto.
      "/api": { target: process.env.TALCA_DEV_API_TARGET || "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
});
