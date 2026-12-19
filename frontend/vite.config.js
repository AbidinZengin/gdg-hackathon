import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Varsayılan: bu repodaki yerel backend. Ortak sunucu için VITE_BACKEND ortam değişkenine adresini yaz.
const backend = process.env.VITE_BACKEND || "http://localhost:8080";
// Tarayıcı yalnızca bu sunucuyla konuşur; arayüz hangi portta açılırsa açılsın CORS'a takılmaz.
const proxy = { target: backend, changeOrigin: true, headers: { origin: backend } };

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": proxy,
      "/ws": { ...proxy, ws: true },
    },
  },
});
