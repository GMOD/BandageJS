import { expect, test } from '@playwright/test'

import { staleFiles } from '../../scripts/autogen/lib.ts'
import { GENERATOR, linkDocBlocks } from '../../scripts/autogen/linkDoc.ts'

test('docs/links.md shows the link reader as it is: run pnpm autogen where it does not', () => {
  expect(staleFiles(linkDocBlocks(), GENERATOR)).toEqual([])
})
