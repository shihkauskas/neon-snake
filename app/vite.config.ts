import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // для GitHub Pages в подпапке /<repo-name>/
  base: process.env.GITHUB_ACTIONS ? '/neon-snake/' : '/',
})