import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' makes asset paths relative, so the same build works inside the
// Android WebView and under a GitHub Pages sub-path.
export default defineConfig({
  base: './',
  plugins: [react()],
})
