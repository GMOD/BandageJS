// docs/guide.md's link tables, from what the address reader takes (LINK_PARAMS)
// and what a visit leaves out of the spec it keeps (NOT_KEPT)

import { LINK_PARAMS } from '../../src/address.ts'
import { NOT_KEPT } from '../../src/settings.ts'
import {
  code,
  markdownTable,
  sourceHeader,
  writeBlocks,
} from '@jbrowse/autogen'

export const GENERATOR = 'scripts/autogen/linkDoc.ts'
const FILE = 'docs/guide.md'
const REPO = 'https://github.com/GMOD/BandageJS/blob/main'

const table = (
  what: string,
  path: string,
  header: readonly string[],
  rows: Readonly<Record<string, string>>,
) =>
  [
    sourceHeader({ what, path, url: `${REPO}/${path}` }),
    markdownTable(
      header,
      Object.entries(rows).map(([key, text]) => [code(key), text]),
    ),
  ].join('\n\n')

export const linkDocBlocks = () => [
  {
    file: FILE,
    name: 'params',
    content: table(
      '`LINK_PARAMS`',
      'src/address.ts',
      ['Param', 'Meaning'],
      LINK_PARAMS,
    ),
  },
  {
    file: FILE,
    name: 'not kept',
    content: table(
      '`NOT_KEPT`',
      'src/settings.ts',
      ['Key', 'Meaning'],
      NOT_KEPT,
    ),
  },
]

if (import.meta.main) {
  writeBlocks(linkDocBlocks(), GENERATOR)
}
