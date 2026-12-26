import { defineConfig } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  define: { 'import.meta.env.PUBLIC_DEMO': JSON.stringify(process.env.RENDER === 'true') },
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://localhost:3000' } }
  },
})
