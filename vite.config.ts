import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `--mode app` : 서버 없이 file:// 로 열 수 있게 JS · CSS · 글꼴을 index.html 한 파일에 담는다 (exe 전 단계의 앱 창용)
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'app' ? [viteSingleFile()] : [])],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: mode === 'app' ? { target: 'es2022', outDir: 'dist-app', assetsInlineLimit: 100_000_000 } : { target: 'es2022' },
}));
