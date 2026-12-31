import {
  MICB_DB,
  cut,
  expect,
  gfa,
  haplotypesMenu,
  linkSpec,
  menuButton,
  openPage,
  savedSpec,
  test,
  waitForDrawing,
} from './fixtures'

import type { Page } from '@playwright/test'

const PLAIN = { sort: 'shared', ribbons: { show: true } } as const
const ROWS = { ...PLAIN, align: 'shared' } as const
const PGGB = 'ecoli_pggb_subgraph.gfa'
const HAPLOTYPE_ROWS = gfa(PGGB, { layout: { mode: 'walkrows' }, rows: ROWS })

const ribbons = (page: Page) =>
  page.locator('#walk-rows .walk-row-ribbons polygon')

const ribbonSwitch = async (page: Page) =>
  (await haplotypesMenu(page)).getByRole('menuitemcheckbox', {
    name: /^Ribbons between rows/,
  })

async function pickLayout(page: Page, name: RegExp) {
  await menuButton(page, 'Layout').click()
  await page.locator('#menu-popup').getByRole('menuitemradio', { name }).click()
  await page.keyboard.press('Escape')
}

const tops = (page: Page) =>
  page
    .locator('#overlay-html .row-label')
    .evaluateAll(labels => labels.map(l => l.getBoundingClientRect().top))

test('picking haplotype rows joins them by ribbons, keyed, and another layout drops both from the link', async ({
  page,
}) => {
  await openPage(page, gfa(PGGB, { layout: { mode: 'force' } }))
  await waitForDrawing(page, /Force/)
  await pickLayout(page, /^Haplotype rows/)
  await waitForDrawing(page, /Haplotype rows/)
  await expect(ribbons(page)).not.toHaveCount(0)
  await expect(page.locator('#legends')).toContainText(
    'same stretch as the row above',
  )
  await expect.poll(() => linkSpec(page).rows).toEqual(ROWS)
  await pickLayout(page, /^Ordered/)
  await waitForDrawing(page, /Ordered/)
  await expect.poll(() => linkSpec(page).rows).toBeUndefined()
})

test('ribbons switched off stay off in the link and for the next visit', async ({
  page,
}) => {
  await openPage(page, HAPLOTYPE_ROWS)
  await waitForDrawing(page, /Haplotype rows/)
  const joined = await tops(page)
  await (await ribbonSwitch(page)).click()
  await expect(ribbons(page)).toHaveCount(0)
  await expect(page.locator('#legends')).not.toContainText('same stretch')
  const plain = await tops(page)
  expect(plain[1]! - plain[0]!).toBeLessThan(joined[1]! - joined[0]!)
  await expect
    .poll(() => linkSpec(page).rows)
    .toEqual({ sort: 'shared', align: 'shared' })
  expect((await savedSpec(page)).rows).toEqual({
    sort: 'shared',
    align: 'shared',
  })
  await page.reload()
  await waitForDrawing(page, /Haplotype rows/)
  await expect(ribbons(page)).toHaveCount(0)
})

test('a link made before ribbons draws plain rows', async ({ page }) => {
  await openPage(page, gfa(PGGB, { layout: { mode: 'walkrows' } }))
  await waitForDrawing(page, /Haplotype rows/)
  await expect(page.locator('#overlay-html .row-label')).toHaveCount(5)
  await expect(ribbons(page)).toHaveCount(0)
})

test('the last row clears the zoom buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 560 })
  await openPage(page, HAPLOTYPE_ROWS)
  await waitForDrawing(page, /Haplotype rows/)
  const last = await page
    .locator('#overlay-html .row-label')
    .last()
    .boundingBox()
  const buttons = await page.locator('.zoom').boundingBox()
  expect(last!.y + last!.height).toBeLessThan(buttons!.y)
})

test('pointing at a bar between ribbons names the node under it', async ({
  page,
}) => {
  await openPage(page, HAPLOTYPE_ROWS)
  await waitForDrawing(page, /Haplotype rows/)
  const labels = page.locator('#overlay-html .row-label')
  const info = page.locator('#info')
  for (const i of [0, 4]) {
    const box = await labels.nth(i).boundingBox()
    await page.mouse.move(400, box!.y + box!.height / 2)
    await expect(info).toContainText(/— [\d,–]+ bp/)
  }
})

test('Export SVG draws the ribbons at the spacing on screen', async ({
  page,
}) => {
  await openPage(page, HAPLOTYPE_ROWS)
  await waitForDrawing(page, /Haplotype rows/)
  const onScreen = await ribbons(page).count()
  const [first, second] = await tops(page)
  await menuButton(page, 'File').click()
  const download = page.waitForEvent('download')
  await page
    .locator('#menu-popup')
    .getByRole('menuitem', { name: /^Export SVG/ })
    .click()
  const file = await (await download).createReadStream()
  const svg = (await file.toArray()).join('')
  const drawn = svg.slice(svg.indexOf('walk-row-ribbons'))
  const polygons = [
    ...drawn
      .slice(0, drawn.indexOf('</g>'))
      .matchAll(/points="[^,]+,([\d.]+) [^ ]+ [^,]+,([\d.]+)/g),
  ]
  expect(polygons).toHaveLength(onScreen)
  const [, top, bottom] = polygons[0]!
  // a ribbon spans the pitch less one bar
  expect(Number(bottom) - Number(top)).toBeCloseTo(second! - first! - 12, 0)
  expect(svg).toContain('same stretch as the row above')
})

test('too many rows draw plain, and the switch says why', async ({ page }) => {
  await openPage(
    page,
    cut(MICB_DB, 'chr6:31499999-31501000', {
      data: { reference: 'GRCh38' },
      layout: { mode: 'walkrows' },
      rows: ROWS,
    }),
  )
  await waitForDrawing(page, /Haplotype rows/)
  await expect(ribbons(page)).toHaveCount(0)
  const item = await ribbonSwitch(page)
  await expect(item).toBeDisabled()
  await expect(item).toContainText('up to 24')
})

// HAP has 30 kb the reference lacks between nodes 1 and 2
const EXTRA = [
  'H\tVN:Z:1.1',
  'S\t1\t*\tLN:i:20000',
  'S\t2\t*\tLN:i:60000',
  'S\t3\t*\tLN:i:30000',
  'W\tREF\t0\tchr\t0\t80000\t>1>2',
  'W\tHAP\t1\tc\t0\t110000\t>1>3>2',
].join('\n')

async function openExtra(page: Page, rows: typeof ROWS | typeof PLAIN) {
  await page.route('**/examples/extra.gfa', route =>
    route.fulfill({ body: EXTRA }),
  )
  await openPage(
    page,
    gfa('extra.gfa', {
      data: { reference: 'REF#0#chr' },
      layout: { mode: 'walkrows' },
      rows,
    }),
  )
  await waitForDrawing(page, /Haplotype rows/)
  await expect(ribbons(page)).toHaveCount(2)
}

// how far right of its place under the reference HAP draws node 2, in px
const slant = async (page: Page) => {
  const points = (await ribbons(page).last().getAttribute('points')) ?? ''
  const [a0, , , b0] = points.split(' ').map(p => Number(p.split(',')[0]))
  return (b0 ?? NaN) - (a0 ?? NaN)
}

const barAt = async (page: Page, row: number) => {
  const box = await page
    .locator('#overlay-html .row-label')
    .nth(row)
    .boundingBox()
  return box!.y + box!.height / 2
}

test('zooming on the reference slides a row to line up with it', async ({
  page,
}) => {
  await openExtra(page, ROWS)
  await page.mouse.move(700, await barAt(page, 0))
  await page.mouse.wheel(0, -600)
  await expect.poll(async () => Math.abs(await slant(page))).toBeLessThan(1)
})

test('rows not lined up keep one left edge as the view moves', async ({
  page,
}) => {
  await openExtra(page, PLAIN)
  await page.mouse.move(700, await barAt(page, 0))
  await page.mouse.wheel(0, -600)
  await page.waitForTimeout(800)
  expect(await slant(page)).toBeGreaterThan(100)
})

test('the row dragged stays under the pointer as the others go to it', async ({
  page,
}) => {
  await openExtra(page, ROWS)
  const y = await barAt(page, 1)
  const start = () =>
    page.evaluate(async () => {
      for (let frame = 0; frame < 2; frame++) {
        await new Promise(requestAnimationFrame)
      }
      return document
        .querySelector('#walk-rows [data-row="1"] rect')
        ?.getBoundingClientRect().left
    })
  await page.mouse.move(700, y)
  await page.mouse.wheel(0, -600)
  await expect.poll(async () => Math.abs(await slant(page))).toBeLessThan(1)
  await page.mouse.down()
  await page.mouse.move(900, y, { steps: 4 })
  const held = await start()
  await page.mouse.up()
  await page.waitForTimeout(800)
  expect(await start()).toBeCloseTo(held ?? NaN, 0)
  await expect(page.locator('#overlay-html .row-label.leads')).toHaveText(
    'HAP#1',
  )

  await expect
    .poll(() => new URL(page.url()).hash)
    .toMatch(/slide=1%2C0%2C-30000.*view=|view=.*slide=1%2C0%2C-30000/)
  await page.reload()
  await waitForDrawing(page, /Haplotype rows/)
  await expect.poll(start).toBeCloseTo(held ?? NaN, 0)
  await expect(page.locator('#overlay-html .row-label.leads')).toHaveText(
    'HAP#1',
  )
})

test('Export SVG draws every row where they are taller than the pane', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 420 })
  await page.route('**/examples/many.gfa', route =>
    route.fulfill({
      body: [
        ...EXTRA.split('\n'),
        ...Array.from(
          { length: 21 },
          (_, i) => `W\tS${i}\t1\tc\t0\t80000\t>1>2`,
        ),
      ].join('\n'),
    }),
  )
  await openPage(
    page,
    gfa('many.gfa', {
      data: { reference: 'REF#0#chr' },
      layout: { mode: 'walkrows' },
      rows: ROWS,
    }),
  )
  await waitForDrawing(page, /Haplotype rows/)
  await menuButton(page, 'File').click()
  const download = page.waitForEvent('download')
  await page
    .locator('#menu-popup')
    .getByRole('menuitem', { name: /^Export SVG/ })
    .click()
  const file = await (await download).createReadStream()
  const svg = (await file.toArray()).join('')
  expect(svg.match(/graph-walk-row"/g)).toHaveLength(22)
})

test('two highlighted haplotypes keep the rows, with no panels to pick', async ({
  page,
}) => {
  await openPage(page, {
    ...HAPLOTYPE_ROWS,
    walks: [{ name: 'K12' }, { name: 'IAI39' }],
    facet: { field: 'walk' },
  })
  await waitForDrawing(page, /Haplotype rows/)
  await expect(ribbons(page)).not.toHaveCount(0)
  await expect(page.locator('.facet')).toHaveCount(0)
})

// A bubble from node 1 to 2, whose inside SA and SB walk alike
const BUBBLE = [
  'H\tVN:Z:1.1',
  ...['0', '1', 'a', 'b', '2', '3'].map(
    id =>
      `S\t${id}\t*\tLN:i:1000${
        id === 'a' || id === 'b'
          ? ''
          : `\tSN:Z:chr\tSO:i:${Number(id) * 1000}\tSR:i:0`
      }`,
  ),
  ...['0 1', '1 2', '2 3', '1 a', 'a b', 'b 2'].map(
    l => `L\t${l.replace(' ', '\t+\t')}\t+\t0M`,
  ),
  'W\tREF\t0\tchr\t0\t4000\t>0>1>2>3',
  'W\tSA\t1\tc\t0\t6000\t>0>1>a>b>2>3',
  'W\tSB\t1\tc\t0\t6000\t>0>1>a>b>2>3',
].join('\n')

test('haplotype rows picked in a popped bubble have ribbons, and Back leaves the settings as they were', async ({
  page,
}) => {
  await page.route('**/examples/bubble.gfa', route =>
    route.fulfill({ body: BUBBLE }),
  )
  await openPage(
    page,
    gfa('bubble.gfa', {
      data: { reference: 'REF#0#chr' },
      bubbles: { show: true },
    }),
  )
  await waitForDrawing(page, /6 nodes/)
  await page.locator('#overlay-svg [data-halo]').first().click()
  await expect(page.locator('#back')).toBeVisible()
  await pickLayout(page, /^Haplotype rows/)
  await expect(ribbons(page)).not.toHaveCount(0)
  await (await ribbonSwitch(page)).click()
  await expect(ribbons(page)).toHaveCount(0)
  await page.locator('#back').click()
  await waitForDrawing(page, /6 nodes/)
  expect(linkSpec(page).rows).toBeUndefined()
  expect((await savedSpec(page)).rows).toBeUndefined()
})

test('Export SVG draws the rows once where a panel per walk is set', async ({
  page,
}) => {
  await openPage(page, {
    ...HAPLOTYPE_ROWS,
    walks: [{ name: 'K12' }, { name: 'IAI39' }],
    facet: { field: 'walk' },
  })
  await waitForDrawing(page, /Haplotype rows/)
  await menuButton(page, 'File').click()
  const download = page.waitForEvent('download')
  await page
    .locator('#menu-popup')
    .getByRole('menuitem', { name: /^Export SVG/ })
    .click()
  const file = await (await download).createReadStream()
  const svg = (await file.toArray()).join('')
  expect(svg.match(/graph-walk-reference"/g)).toHaveLength(1)
})

test('a slide in a link that no row can take is left out', async ({ page }) => {
  await openExtra(page, ROWS)
  const url = new URL(page.url())
  const params = new URLSearchParams(url.hash.slice(1))
  params.set('view', '40000,20,0.008')
  params.set('slide', '1,0,1e300')
  await page.goto('about:blank')
  await page.goto(`${url.origin}/#${params}`)
  await waitForDrawing(page, /Haplotype rows/)
  await expect.poll(async () => Math.abs(await slant(page))).toBeLessThan(1)
})
