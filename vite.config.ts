import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages 배포 시 base를 저장소 이름으로 맞춘다.
// 안 하면 배포 후 에셋이 전부 404다 (scenario-guide-2.txt §10).
//   BASE=/NHN_GAME_AI_HACKATHON/ npm run build
export default defineConfig({
  base: process.env.BASE ?? "/",
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // 개발 중에는 Vite가 로컬 프록시로 넘긴다.
      // 배포 시에는 VITE_PROXY_URL로 Workers 주소를 지정한다.
      "/api": { target: "http://localhost:8787", changeOrigin: true },
    },
  },
  build: { target: "es2022", outDir: "dist" },
});
