import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("node_modules/recharts") || id.includes("node_modules/d3")) return "vendor-charts";
          if (id.includes("node_modules/leaflet") || id.includes("node_modules/react-leaflet")) return "vendor-map";
          if (id.includes("node_modules/@xterm")) return "vendor-xterm";
          if (id.includes("node_modules/antd") || id.includes("node_modules/@ant-design")) return "vendor-antd";
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router")) return "vendor-react";
        },
      },
    },
  },
  server: { proxy: { "/api": "http://localhost:8787" } },
});
