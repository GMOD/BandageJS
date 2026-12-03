import {
  MICB_DB,
  cut,
  expect,
  linkBeside,
  linkSpec,
  openPage,
  spinnerLines,
  test,
  waitForDrawing,
  withBubbles,
} from './fixtures'

import type { Page } from '@playwright/test'

function overlayPositions(page: Page) {
  return page.locator('#overlay-svg [data-halo]').evaluateAll(els =>
    els.map(e => {
      const r = e.getBoundingClientRect()
      return `${Math.round(r.x)},${Math.round(r.y)}`
    }),
  )
}

async function goTo(page: Page, text: string) {
  await page.locator('#locate').fill(text)
  await page.locator('#locate').press('Enter')
}

test.describe('in an rGFA with a window', () => {
  test.beforeEach(async ({ page }) => {
    await withBubbles(page)
    await openPage(page)
    await waitForDrawing(page, '58 nodes')
    await expect(page.locator('#overlay-svg [data-halo]').first()).toBeVisible()
  })

  test('the box shows the window, and a region in it is framed', async ({
    page,
  }) => {
    const locate = page.locator('#locate')
    await expect(locate).toHaveValue('chr6:160,525,001-160,655,000')
    const fitted = await overlayPositions(page)
    await goTo(page, 'chr6:160,600,000-160,601,000')
    await expect.poll(() => overlayPositions(page)).not.toEqual(fitted)
    await expect.poll(() => linkBeside(page, 'view')).not.toBeNull()
    await expect(page.locator('#toast')).toBeHidden()
  })

  test('one position selects the node under it', async ({ page }) => {
    await goTo(page, 'chr6:160,600,500')
    await expect(page.locator('#details')).toBeVisible()
    await expect(page.locator('#details')).toContainText('chr6:')
  })

  test('g focuses the box and a gene name frames the gene', async ({
    page,
  }) => {
    await expect(page.locator('#overlay-svg .gene').first()).toBeVisible({
      timeout: 20_000,
    })
    const fitted = await overlayPositions(page)
    await page.keyboard.press('g')
    await expect(page.locator('#locate')).toBeFocused()
    await page.keyboard.type('lpa')
    await page.keyboard.press('Enter')
    await expect.poll(() => overlayPositions(page)).not.toEqual(fitted)
    await expect(page.locator('#toast')).toBeHidden()
  })

  test('a region off the graph, or no region, says so', async ({ page }) => {
    await goTo(page, 'chr9:1-2')
    await expect(page.locator('#toast')).toContainText(
      'Nothing in the graph at chr9:1-2; it covers GRCh38#0#chr6:',
    )
    await goTo(page, 'nowhere')
    await expect(page.locator('#toast')).toContainText(
      'nowhere is not a region like',
    )
  })

  test('› steps half a window on', async ({ page }) => {
    await page.locator('#locate-forward').click()
    await expect(page.locator('#locate')).toHaveValue(
      'chr6:160,590,001-160,720,000',
    )
    await page.locator('#locate-back').click()
    await expect(page.locator('#locate')).toHaveValue(
      'chr6:160,525,001-160,655,000',
    )
  })
})

test.describe('in a window cut from a database', () => {
  const MICB = cut(MICB_DB, 'chr6:31,500,001-31,501,000', {
    data: { reference: 'GRCh38' },
    layout: { mode: 'force' },
  })

  test('a region inside the window is framed without a cut, one outside is cut', async ({
    page,
  }) => {
    await openPage(page, MICB)
    await waitForDrawing(page, /91 paths/)
    await expect(page.locator('#locate')).toHaveValue(
      'chr6:31,500,001-31,501,000',
    )
    const said = await spinnerLines(page)
    await goTo(page, 'chr6:31,500,200-31,500,400')
    await expect.poll(() => linkBeside(page, 'view')).not.toBeNull()
    expect(await said()).toEqual([])
    expect(linkSpec(page).data?.region).toBe('chr6:31,500,001-31,501,000')

    await goTo(page, 'chr6:31,500,501-31,501,500')
    await expect.poll(said).toContainEqual(expect.stringMatching(/^Cutting/))
    await waitForDrawing(page, /paths/)
    expect(linkSpec(page).data?.region).toBe('chr6:31,500,501-31,501,500')
    await expect(page.locator('#locate')).toHaveValue(
      'chr6:31,500,501-31,501,500',
    )

    // › steps from the window on screen, and so cuts again
    const again = await spinnerLines(page)
    await page.locator('#locate-forward').click()
    await expect.poll(again).toContainEqual(expect.stringMatching(/^Cutting/))
    await waitForDrawing(page, /paths/)
    expect(linkSpec(page).data?.region).toBe('chr6:31,501,001-31,502,000')
  })
})
