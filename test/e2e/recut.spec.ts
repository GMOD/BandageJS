import {
  MICB_DB,
  cut,
  expect,
  haplotypesMenu,
  linkSpec,
  openPage,
  spinnerLines,
  test,
  waitForDrawing,
} from './fixtures'

import type { Page } from '@playwright/test'

const MICB = cut(MICB_DB, 'chr6:31,500,000-31,501,000', {
  data: { reference: 'GRCh38' },
  layout: { mode: 'force' },
})

async function toggleStrip(page: Page) {
  await (
    await haplotypesMenu(page)
  )
    .getByRole('menuitemcheckbox', { name: /^Bars under the graph/ })
    .click()
  await page.keyboard.press('Escape')
}

test('turning walk rows on cuts a gbz window again for whole walks, keeping the lifted walk', async ({
  page,
}) => {
  await openPage(page, MICB)
  await waitForDrawing(page, /91 paths/)
  await (
    await haplotypesMenu(page)
  )
    .getByRole('menuitemcheckbox')
    .first()
    .click()
  await page.keyboard.press('Escape')
  const lifted = linkSpec(page).walks?.map(w => w.name)
  expect(lifted).toHaveLength(1)

  const said = await spinnerLines(page)
  await toggleStrip(page)
  await expect(page.locator('#walk-strip')).toBeVisible()
  await expect.poll(said).toContainEqual(expect.stringMatching(/^Cutting/))
  await waitForDrawing(page, /91 paths/)
  await expect(page.locator('#legends .walk-key')).toHaveCount(1)
  expect(linkSpec(page).walks?.map(w => w.name)).toEqual(lifted)

  // the strip off, a window cut to the edge is enough again
  const again = await spinnerLines(page)
  await toggleStrip(page)
  await expect(page.locator('#walk-strip')).toBeHidden()
  await expect.poll(again).toContainEqual(expect.stringMatching(/^Cutting/))
  await waitForDrawing(page, /91 paths/)
})
