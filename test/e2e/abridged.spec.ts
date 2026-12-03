import {
  ABRIDGED_WALKS,
  cut,
  expect,
  haplotypesMenu,
  linkSpec,
  openPage,
  test,
  waitForDrawing,
} from './fixtures'

import type { GraphSpec } from '@jbrowse/bandage-core'
import type { Page } from '@playwright/test'

const cutOf = (spec: GraphSpec = {}) =>
  cut(ABRIDGED_WALKS, 'K12#1#chr:1004501-1004961', {
    layout: { mode: 'force' },
    ...spec,
  })
const IAI39 = 'IAI39: 11 bp off the reference not loaded'
const SAKAI = 'Sakai: 6 bp off the reference not loaded'
const NOT_SHOWN = 'nodes not shown'

const expanded = (page: Page) => linkSpec(page).data?.expand

async function blocks(page: Page) {
  return (await haplotypesMenu(page)).getByRole('menuitem', {
    name: / off the reference not loaded/,
  })
}

test('an abridged walk shows as a block that loads its steps', async ({
  page,
  consoleErrors,
}) => {
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  const items = await blocks(page)
  await expect(items).toHaveText([IAI39, SAKAI])
  await items.filter({ hasText: SAKAI }).click()
  await expect.poll(() => expanded(page)).toEqual(['Sakai#1#chr'])
  await waitForDrawing(page, /5 paths/)
  await expect(await blocks(page)).toHaveText([IAI39])
  expect(consoleErrors).toEqual([])
})

test("the key names the stretches whose nodes the cut didn't load, while nodes draw them", async ({
  page,
}) => {
  const key = page.locator('#legends')
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  await expect(key).toContainText(NOT_SHOWN)
  await openPage(
    page,
    cutOf({ data: { expand: ['IAI39#1#chr', 'Sakai#1#chr'] } }),
  )
  await waitForDrawing(page, /5 paths/)
  await expect(key).not.toContainText(NOT_SHOWN)
  await openPage(page, cutOf({ layout: { mode: 'walkrows' } }))
  await waitForDrawing(page, /5 paths/)
  await expect(key).not.toContainText(NOT_SHOWN)
})

test("a link's lifted walk is read in full, and its expanded walks stay so", async ({
  page,
}) => {
  await openPage(
    page,
    cutOf({
      walks: [{ name: 'IAI39#1#chr' }],
      data: { expand: ['Sakai#1#chr'] },
    }),
  )
  await waitForDrawing(page, /5 paths/)
  await expect
    .poll(() => expanded(page))
    .toEqual(['IAI39#1#chr', 'Sakai#1#chr'])
  await expect(await blocks(page)).toHaveCount(0)
})

test('lifting an abridged walk reads it in full', async ({ page }) => {
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  const popup = await haplotypesMenu(page)
  await popup.getByRole('menuitemcheckbox', { name: 'IAI39' }).click()
  await expect.poll(() => expanded(page)).toEqual(['IAI39#1#chr'])
  await waitForDrawing(page, /5 paths/)
  expect(linkSpec(page).walks?.map(w => w.name)).toEqual(['IAI39#1#chr'])
  await expect(await blocks(page)).toHaveText([SAKAI])
})

test("a selected walk row offers to load an abridged walk's steps", async ({
  page,
}) => {
  await openPage(page, cutOf({ layout: { mode: 'walkrows' } }))
  await waitForDrawing(page, /Walk rows/)
  const sakai = page.locator('#overlay-html .row-label', { hasText: 'Sakai' })
  const label = (await sakai.boundingBox())!
  await page.mouse.click(600, label.y + label.height / 2)
  const info = page.locator('#info')
  await expect(info).toContainText(SAKAI)
  await info.getByRole('button', { name: 'Load its steps' }).click()
  await expect.poll(() => expanded(page)).toEqual(['Sakai#1#chr'])
})
