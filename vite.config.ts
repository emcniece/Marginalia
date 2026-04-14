import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync, unlinkSync } from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Inline shared modules into background and content scripts for Firefox compatibility
function inlineSharedDependencies() {
  const distDir = resolve(__dirname, 'dist')
  const storageFile = resolve(distDir, 'storage.js')
  const backgroundFile = resolve(distDir, 'background.js')
  const contentFile = resolve(distDir, 'content.js')

  try {
    const storageContent = readFileSync(storageFile, 'utf-8')

    // Clean up storage content - remove export statements for inline use
    const cleanedStorageContent = storageContent.replace(/export\s*{[^}]*};?\n/gs, '')

    // Inline storage.js into background.js
    let backgroundContent = readFileSync(backgroundFile, 'utf-8')
    if (backgroundContent.includes('import') && backgroundContent.includes('from "./storage.js"')) {
      // Remove the import statement and export statements
      backgroundContent = backgroundContent.replace(/import.*from\s+["']\.\/storage\.js["'];?\n/g, '')
      backgroundContent = backgroundContent.replace(/export\s*{[^}]*};?\n/gs, '')
      // Add cleaned storage content at the beginning
      backgroundContent = cleanedStorageContent + '\n' + backgroundContent
      writeFileSync(backgroundFile, backgroundContent)
      console.log('✓ Inlined storage.js into background.js')
    }

    // Inline storage.js into content.js if needed
    let contentContent = readFileSync(contentFile, 'utf-8')
    if (contentContent.includes('import') && contentContent.includes('from "./storage.js"')) {
      contentContent = contentContent.replace(/import.*from\s+["']\.\/storage\.js["'];?\n/g, '')
      contentContent = contentContent.replace(/export\s*{[^}]*};?\n/gs, '')
      contentContent = cleanedStorageContent + '\n' + contentContent
      writeFileSync(contentFile, contentContent)
      console.log('✓ Inlined storage.js into content.js')
    }

    // Keep storage.js for UI pages (popup, sidebar, options) even though it's inlined in background/content
  } catch (error) {
    console.warn('Could not inline shared dependencies:', error)
  }
}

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

        // Inline storage.js into background.js and content.js for Firefox compatibility
        inlineSharedDependencies()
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
      manualChunks: (id) => {
        // Shared React stuff goes to client.js
        if (id.includes('node_modules/react') || id.includes('node_modules/@vitejs')) {
          return 'client'
        }
        // Shared utilities go to storage.js only if imported by UI
        if (id.includes('src/shared')) {
          return 'storage'
        }
      },
    },
  },
})
