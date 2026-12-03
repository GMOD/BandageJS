// Every generated block in the repo's docs, in one run: `pnpm autogen` writes
// them, `pnpm autogen --check` names each stale one and writes nothing

import { runAutogen } from '@jbrowse/autogen'

runAutogen([
  {
    name: 'link reference',
    argv: [
      'node',
      '--import',
      '@jbrowse/autogen/register',
      'scripts/autogen/linkDoc.ts',
    ],
  },
])
