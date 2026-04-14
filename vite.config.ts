import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { copyFileSync, mkdirSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'copy-manifest-and-icons',
      apply: 'build',
      writeBundle() {
        mkdirSync(resolve(__dirname, 'dist'), { recursive: true })
        const manifestSrc = resolve(__dirname, 'manifest.json')
        const manifestDest = resolve(__dirname, 'dist/manifest.json')
        copyFileSync(manifestSrc, manifestDest)

        // Copy icons if they exist
        try {
          mkdirSync(resolve(__dirname, 'dist/public/icons'), { recursive: true })
          const iconSizes = [16, 32, 48, 128]
          iconSizes.forEach((size) => {
            const src = resolve(__dirname, `public/icons/icon-${size}.png`)
            const dest = resolve(__dirname, `dist/public/icons/icon-${size}.png`)
            if (existsSync(src)) {
              copyFileSync(src, dest)
            }
          })
        } catch (e) {
          // Icons directory doesn't exist, skip
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    minify: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/index.html'),
        sidebar: resolve(__dirname, 'src/sidebar/index.html'),
        options: resolve(__dirname, 'src/options/index.html'),
        background: resolve(__dirname, 'src/background/index.ts'),
        content: resolve(__dirname, 'src/content/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
      },
    },
  },
})
