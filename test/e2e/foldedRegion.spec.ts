import {
  CHRM_WALKS,
  LONG_WALKS,
  cut,
  expect,
  haplotypesMenu,
  linkBeside,
  linkSpec,
  openMenu,
  openPage,
  test,
  waitForDrawing,
} from './fixtures'

import type { GraphSpec } from '@jbrowse/bandage-core'
import type { Page } from '@playwright/test'

// 210 haplotypes over 205 kb, more steps than the page cuts: H1 to H3 carry
// 6 kb of their own and H11 to H60 skip 8 kb
const AUTO = [{ type: 'fold', threshold: 'auto' }] as const
const region = (spec: GraphSpec = {}) =>
  cut(LONG_WALKS, 'chr1:0-205000', { layout: { mode: 'force' }, ...spec })

const FOLDED = /^5 nodes/
const TOO_LARGE =
  /^Open a region of about \d+ kb or smaller to see the graph\.$/

const notice = (page: Page) => page.locator('#toast-text')
const chooseFold = async (page: Page, name: RegExp | string) => {
  const popup = await openMenu(page, 'Layout', 'Fold variants')
  await popup.getByRole('menuitemradio', { name }).click()
}
const foldChosen = async (page: Page, name: RegExp | string) => {
  const popup = await openMenu(page, 'Layout', 'Fold variants')
  await expect(popup.getByRole('menuitemradio', { name })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
}

test('a region too large to cut is drawn where its variants are folded, with every haplotype to highlight and its own nodes to find', async ({
  page,
  consoleErrors,
}) => {
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  await expect(notice(page)).not.toHaveText(TOO_LARGE)
  await expect(page.locator('#caption')).toContainText('REF chr1:1-205,000')

  // H37 is drawn by the thread of the 50 that skip what it does
  const popup = await haplotypesMenu(page)
  await popup.getByRole('menuitemcheckbox', { name: /^H37\b/ }).click()
  await expect
    .poll(() => linkSpec(page).walks?.map(w => w.name))
    .toEqual(['H37#1#c'])
  await expect(page.locator('#legends')).toContainText('H37')
  await page.keyboard.press('Escape')

  // one box for the thread, ticked for the haplotype highlighted on it
  await page.locator('#find').fill('12801~20500')
  await page.locator('#find').press('Enter')
  await expect.poll(() => linkBeside(page, 'node')).toContain('12801~20500')
  const ticked = page.locator('#details input[data-walk]:checked')
  await expect(ticked).toHaveCount(1)
  await ticked.click()
  await expect.poll(() => linkSpec(page).walks).toBeUndefined()

  // the nodes a fold joined have no names to find, and none is guessed at
  await page.locator('#find').fill('2049')
  await page.locator('#find').press('Enter')
  await expect(notice(page)).toContainText('open a smaller one to find them')
  expect(consoleErrors).toEqual([])
})

test('a link to a haplotype of a region folded as it is read highlights it', async ({
  page,
}) => {
  await openPage(
    page,
    region({ transform: AUTO, walks: [{ name: 'H37#1#c' }] }),
  )
  await waitForDrawing(page, FOLDED)
  await expect(page.locator('#legends')).toContainText('H37')
})

test('a region too large to cut offers to fold its variants, which draws it', async ({
  page,
}) => {
  await openPage(page, region())
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 10_000 })
  await page.getByRole('button', { name: 'Fold variants' }).click()
  await waitForDrawing(page, FOLDED)
  await expect(notice(page)).not.toHaveText(TOO_LARGE)
  await expect.poll(() => linkSpec(page).transform).toEqual(AUTO)
})

test('haplotype rows of a region too large to cut are refused with no offer to fold, which would not draw them', async ({
  page,
}) => {
  await openPage(page, region({ layout: { mode: 'walkrows' } }))
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 10_000 })
  await expect(page.locator('#toast-actions button')).toHaveCount(0)
})

test('another fold of a region too large to cut is read again, and what only its cut draws is refused and the settings go back', async ({
  page,
}) => {
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  await chooseFold(page, 'Under 1 kb')
  const kb = [{ type: 'fold', threshold: 1000 }]
  await expect.poll(() => linkSpec(page).transform).toEqual(kb)
  await waitForDrawing(page, FOLDED)
  await expect(notice(page)).not.toHaveText(TOO_LARGE)

  await chooseFold(page, 'None')
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 10_000 })
  await expect.poll(() => linkSpec(page).transform).toEqual(kb)
  await foldChosen(page, 'Under 1 kb')
  await waitForDrawing(page, FOLDED)

  await page.locator('#toast-close').click()
  const popup = await haplotypesMenu(page)
  await popup
    .getByRole('menuitemcheckbox', { name: 'Bars under the graph' })
    .click()
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 10_000 })
  await expect.poll(() => linkSpec(page).rows?.show).toBeUndefined()
  await waitForDrawing(page, FOLDED)
})

test('a region folded as it is read stays as it is where the pane takes another width', async ({
  page,
}) => {
  const reads: string[] = []
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  page.on('request', request => reads.push(request.url()))
  await page.setViewportSize({ width: 700, height: 700 })
  await page.waitForTimeout(600)
  await waitForDrawing(page, FOLDED)
  expect(reads.filter(url => url.includes('long.REF'))).toEqual([])
})

// Picks two folds one right after the other, the second while the first reads
const chooseFolds = async (page: Page, names: string[]) => {
  const popup = await openMenu(page, 'Layout', 'Fold variants')
  await popup.evaluate((menu, wanted) => {
    // the menu is drawn again after each choice
    for (const name of wanted) {
      const item = [
        ...menu.querySelectorAll<HTMLElement>('[role=menuitemradio]'),
      ].find(i => i.textContent.includes(name))
      item!.click()
    }
  }, names)
}

test('a fold chosen while another is read is the one drawn, also where the first is refused', async ({
  page,
}) => {
  const kb = [{ type: 'fold', threshold: 1000 }]
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  await chooseFolds(page, ['None', 'Under 1 kb'])
  await expect.poll(() => linkSpec(page).transform).toEqual(kb)
  await waitForDrawing(page, FOLDED)
  await foldChosen(page, 'Under 1 kb')
  await expect(notice(page)).not.toHaveText(TOO_LARGE)
})

test('a refused setting takes nothing else back: the layout and labels chosen since stay', async ({
  page,
}) => {
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  const layout = await openMenu(page, 'Layout')
  await layout.getByRole('menuitemradio', { name: /^Anchored/ }).click()
  await expect.poll(() => linkSpec(page).layout?.mode).toBe('anchored')
  await waitForDrawing(page, FOLDED)
  await chooseFold(page, 'None')
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 10_000 })
  await expect.poll(() => linkSpec(page).transform).toEqual(AUTO)
  expect(linkSpec(page).layout?.mode).toBe('anchored')
})

test('a link that folds nothing offers to fold where a folded region is on screen, and keeps its reference sample', async ({
  page,
}) => {
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  await page.goto('about:blank')
  await openPage(
    page,
    region({
      data: {
        url: LONG_WALKS,
        format: { type: 'walks' },
        region: 'chr1:0-204990',
        reference: 'REF',
      },
    }),
  )
  await page.getByRole('button', { name: 'Fold variants' }).click()
  await waitForDrawing(page, FOLDED)
  expect(linkSpec(page).data?.reference).toBe('REF')
})

test('links between the nodes shown are refused with no offer to fold, which has none', async ({
  page,
}) => {
  await openPage(
    page,
    region({
      data: {
        url: LONG_WALKS,
        format: { type: 'walks' },
        region: 'chr1:0-205000',
        links: 'between',
      },
    }),
  )
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 10_000 })
  await expect(page.locator('#toast-actions button')).toHaveCount(0)
})

test('an exported figure of a fold names the haplotype highlighted, not the one its thread is named for', async ({
  page,
}) => {
  await openPage(
    page,
    region({ transform: AUTO, walks: [{ name: 'H37#1#c' }] }),
  )
  await waitForDrawing(page, FOLDED)
  const popup = await openMenu(page, 'File')
  const download = page.waitForEvent('download')
  await popup.getByRole('menuitem', { name: /^Export SVG/ }).click()
  const svg = (
    await (await (await download).createReadStream()).toArray()
  ).join('')
  expect(svg).toContain('H37#1')
  expect(svg).not.toContain('H11#1')
})

test('a graph over the node limit opened by a link beside a folded region can still be drawn', async ({
  page,
}) => {
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  await openPage(
    page,
    cut(CHRM_WALKS, 'chrM:7999-8300', {
      data: {
        url: CHRM_WALKS,
        format: { type: 'walks' },
        region: 'chrM:7999-8300',
        limits: { nodes: 2 },
      },
      layout: { mode: 'force' },
    }),
  )
  const anyway = page.getByRole('button', { name: 'Draw anyway' })
  await expect(anyway).toBeVisible({ timeout: 10_000 })
  await page.waitForTimeout(1500)
  await anyway.click()
  await waitForDrawing(page, /44 paths/)
})

test('a layout a fold lacks, chosen while another fold is read, goes back in the picture and the menu', async ({
  page,
}) => {
  await openPage(page, region({ transform: AUTO }))
  await waitForDrawing(page, FOLDED)
  const fold = await openMenu(page, 'Layout', 'Fold variants')
  await fold.evaluate(menu => {
    const pick = (name: RegExp) => {
      const item = [
        ...menu.querySelectorAll<HTMLElement>('[role=menuitemradio]'),
      ].find(i => name.test(i.textContent))
      item!.click()
    }
    pick(/Under 1 kb/)
    pick(/^\W*Tube map/)
  })
  await expect(notice(page)).toHaveText(TOO_LARGE, { timeout: 15_000 })
  await waitForDrawing(page, FOLDED)
  await expect(page.locator('#stats')).toContainText('Force-directed')
  expect(linkSpec(page).layout?.mode ?? 'force').toBe('force')
})
