import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5000,
    proxy: {
      '/api': {
        target: 'https://localhost:9999',   /*Seems like this config is not used */
        changeOrigin: true,
        secure: false
      }
    }
  }
})
