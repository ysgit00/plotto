import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 상대 경로: GitHub Pages 하위 경로(/plotto/)든 루트든 그대로 동작 (라우터 없음)
  base: './',
  plugins: [react()],
})
