import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  // postbuild.mjs deletes *.map files, so nothing may reference them. Wrangler
  // refuses to deploy a bundle whose sourceMappingURL points at a missing map.
  build: { sourcemap: false },
  server: { port: 5333, strictPort: false },
})
