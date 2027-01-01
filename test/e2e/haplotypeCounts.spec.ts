import { FOLDED_WALKS } from '../foldedWalks'
import { expect, gfa, openPage, test, waitForDrawing } from './fixtures'

test('on walks folded to threads a length says how many haplotypes have it and the key what that counts', async ({
  page,
}) => {
  await page.route('**/examples/folded.gfa', route =>
    route.fulfill({ body: FOLDED_WALKS }),
  )
  await openPage(
    page,
    gfa('folded.gfa', {
      layout: { mode: 'force' },
      transform: [{ type: 'fold', threshold: 100 }],
    }),
  )
  await waitForDrawing(page, /4 nodes/)
  await expect(
    page.locator('#overlay-html .size-label', {
      hasText: 'adds 3.1 kb, 1 hap.',
    }),
  ).toHaveCount(1)
  await expect(page.locator('#legends')).toContainText(
    'hap.: how many of the 4 haplotypes drawn have it',
  )
})
