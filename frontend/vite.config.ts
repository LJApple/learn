import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  css: {
    postcss: './postcss.config.js'
  },
  optimizeDeps: {
    include: ['react-syntax-highlighter'],
    exclude: ['refractor']
  },
  define: {
    global: 'globalThis'
  },
  build: {
    rollupOptions: {
      external: (id) => {
        return id.includes('refractor/lang/') || id.includes('refractor/lib/')
      }
    }
  }
})
