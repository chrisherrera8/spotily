import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    env: { VITE_LYRICS_URL: 'http://lyrics.test/songLyrics' },
  },
  // Spotify only redirects to the exact URL registered in its dashboard,
  // so fail instead of moving to another port when 3000 is taken.
  server: {
    host: '127.0.0.1',
    port: 3000,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 3000,
    strictPort: true,
  },
  build: {
    outDir: 'build',
  },
})
