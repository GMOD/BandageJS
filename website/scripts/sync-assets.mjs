// Serves the figures under img/ at the paths astro.config.mjs rewrites them
// to. Files are overwritten in place, since a running dev server keeps serving
// the directory it read at boot.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..')

fs.cpSync(path.join(repoRoot, 'img'), path.join(here, '..', 'public', 'img'), {
  recursive: true,
  force: true,
})
