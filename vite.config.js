import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cvUploadPlugin } from './vite/cvUploadPlugin.js'
import { projectUploadPlugin } from './vite/projectUploadPlugin.js'
import { contentUploadPlugin } from './vite/contentUploadPlugin.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cvUploadPlugin(), projectUploadPlugin(), contentUploadPlugin()],
})
