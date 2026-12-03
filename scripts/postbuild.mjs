// Strips files the Sites uploader refuses (hidden files and source maps)
// from the build output, so `deploy.json` can point straight at dist/.
// Because the maps are deleted, any `//# sourceMappingURL=` comment left in a
// bundle would make `wrangler deploy` fail with "Invalid source map path", so
// those comments are removed too.
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function stripMapComments(file) {
  const source = readFileSync(file, 'utf8')
  const stripped = source.replace(/^\/\/# sourceMappingURL=.*$/gm, '').replace(/^\/\*# sourceMappingURL=.*\*\/$/gm, '')
  if (stripped !== source) writeFileSync(file, stripped)
}

function clean(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
    else if (name.endsWith('.js')) stripMapComments(path)
  }
}

clean(new URL('../dist', import.meta.url).pathname)
