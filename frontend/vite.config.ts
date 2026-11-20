import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // 第3引数を '' にすると、VITE_ 以外の環境変数（API_URL など）も読める
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // API はバックエンド（Spring Boot）へ転送する。ブラウザからは同一オリジンに見える
      // 転送先は環境変数 API_URL で変えられる
      proxy: {
        '/api': env.API_URL || 'http://localhost:8080',
      },
    },
  }
})
