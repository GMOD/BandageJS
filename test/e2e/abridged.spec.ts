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

const cutOf = ({ data, ...spec }: GraphSpec = {}) =>
  cut(ABRIDGED_WALKS, 'K12#1#chr:1004500-1004961', {
    layout: { mode: 'force' },
    ...spec,
    data: { unabridged: false, ...data },
  })
const IAI39 = 'IAI39: 11 bp not read yet'
const SAKAI = 'Sakai: 6 bp not read yet'
const LENGTH_ONLY = 'length only: sequence not read yet'
const LOAD_SAKAI = 'Load Sakai in full'

const unabridged = (page: Page) => linkSpec(page).data?.unabridged

async function blocks(page: Page) {
  return (await haplotypesMenu(page)).getByRole('menuitem', {
    name: / not read yet/,
  })
}

test('a cut reads every abridged walk in full by default, and keys no hollow mark', async ({
  page,
  consoleErrors,
}) => {
  await openPage(page, cutOf({ data: { unabridged: 'auto' } }))
  await waitForDrawing(page, /5 paths/)
  await expect(page.locator('#legends')).not.toContainText(LENGTH_ONLY)
  await expect(await blocks(page)).toHaveCount(0)
  expect(consoleErrors).toEqual([])
})

test('a walk left abridged shows as a block that loads it in full', async ({
  page,
  consoleErrors,
}) => {
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  const items = await blocks(page)
  await expect(items).toHaveText([IAI39, SAKAI])
  await items.filter({ hasText: SAKAI }).click()
  await expect.poll(() => unabridged(page)).toEqual(['Sakai#1#chr'])
  await waitForDrawing(page, /5 paths/)
  await expect(await blocks(page)).toHaveText([IAI39])
  expect(consoleErrors).toEqual([])
})

test('the key names the stretches read as lengths only, while nodes draw them', async ({
  page,
}) => {
  const key = page.locator('#legends')
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  await expect(key).toContainText(LENGTH_ONLY)
  await openPage(page, cutOf({ data: { unabridged: ['IAI39', 'Sakai#1'] } }))
  await waitForDrawing(page, /5 paths/)
  await expect(key).not.toContainText(LENGTH_ONLY)
  await openPage(page, cutOf({ data: { unabridged: true } }))
  await waitForDrawing(page, /5 paths/)
  await expect(key).not.toContainText(LENGTH_ONLY)
  await openPage(page, cutOf({ layout: { mode: 'walkrows' } }))
  await waitForDrawing(page, /5 paths/)
  await expect(key).not.toContainText(LENGTH_ONLY)
})

test("a link's lifted walk is read in full beside the walks it names", async ({
  page,
}) => {
  await openPage(
    page,
    cutOf({
      walks: [{ name: 'IAI39#1#chr' }],
      data: { unabridged: ['Sakai#1#chr'] },
    }),
  )
  await waitForDrawing(page, /5 paths/)
  await expect.poll(() => unabridged(page)).toEqual(['Sakai#1#chr'])
  await expect(await blocks(page)).toHaveCount(0)
})

test('lifting an abridged walk reads it in full', async ({ page }) => {
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  const popup = await haplotypesMenu(page)
  await popup.getByRole('menuitemcheckbox', { name: 'IAI39' }).click()
  await expect
    .poll(() => linkSpec(page).walks?.map(w => w.name))
    .toEqual(['IAI39#1#chr'])
  await waitForDrawing(page, /5 paths/)
  await expect(await blocks(page)).toHaveText([SAKAI])
  expect(unabridged(page)).toBe(false)
})

test('a selected hollow node says its sequence is not read yet and offers to load its walk in full', async ({
  page,
}) => {
  await openPage(page, cutOf())
  await waitForDrawing(page, /5 paths/)
  await page.locator('#find').fill('Sakai#1#chr:')
  const hollow = page.locator('#find-list option').first()
  await expect(hollow).toHaveAttribute('value', /^Sakai#1#chr:/)
  await page.locator('#find').fill((await hollow.getAttribute('value'))!)
  await page.locator('#find').press('Enter')
  const details = page.locator('#details')
  await expect(details).toContainText(/Sakai#1: \d+ bp here, not read yet/)
  await details.getByRole('button', { name: LOAD_SAKAI }).click()
  await expect.poll(() => unabridged(page)).toEqual(['Sakai#1#chr'])
  await waitForDrawing(page, /5 paths/)
  await expect(details.getByRole('button', { name: LOAD_SAKAI })).toHaveCount(0)
})

test('a selected walk row offers to load an abridged walk in full', async ({
  page,
}) => {
  await openPage(page, cutOf({ layout: { mode: 'walkrows' } }))
  await waitForDrawing(page, /Walk rows/)
  const sakai = page.locator('#overlay-html .row-label', { hasText: 'Sakai' })
  const label = (await sakai.boundingBox())!
  await page.mouse.click(600, label.y + label.height / 2)
  const info = page.locator('#info')
  await expect(info).toContainText(SAKAI)
  await info.getByRole('button', { name: LOAD_SAKAI }).click()
  await expect.poll(() => unabridged(page)).toEqual(['Sakai#1#chr'])
})
