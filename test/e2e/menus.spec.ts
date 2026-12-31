import { LABEL_DEFAULTS } from '@jbrowse/bandage-core/graphLabels'

import {
  expect,
  menuButton,
  openMenu,
  openPage,
  savedSpec,
  test,
  viewMenu,
  waitForDrawing,
} from './fixtures'

test.beforeEach(async ({ page }) => {
  await openPage(page)
  await waitForDrawing(page, /nodes/)
})

test('the bar holds File, Examples, Layout, View and Help', async ({
  page,
}) => {
  await expect(page.locator('#menus').getByRole('button')).toHaveText([
    'File',
    'Examples',
    'Layout',
    'View',
    'Help',
  ])
})

test('typeahead reaches the checked item and Escape climbs back out', async ({
  page,
}) => {
  const view = menuButton(page, 'View')
  const popup = page.locator('#menu-popup')
  await view.focus()
  await view.press('ArrowDown')
  await expect(popup).toBeVisible()
  await expect(view).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('c')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('a')
  const auto = popup.getByRole('menuitemradio', { name: /^Auto/ })
  await expect(auto).toBeFocused()
  await expect(auto).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await expect(popup.getByRole('menuitem', { name: /^Colour/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(popup).toBeHidden()
  await expect(view).toBeFocused()
  await expect(view).toHaveAttribute('aria-expanded', 'false')
})

test('leaving a submenu focuses the item that opened it', async ({ page }) => {
  const popup = await viewMenu(page, /^Colour/)
  const colour = popup.getByRole('menuitem', { name: /^Colour/ })
  const submenu = popup.getByRole('menu', { name: /^Colour/ })
  await expect(colour).toHaveAttribute('aria-expanded', 'true')
  await expect(submenu.getByRole('menuitemradio').first()).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(submenu).toBeHidden()
  await expect(colour).toBeFocused()
  await expect(colour).toHaveAttribute('aria-expanded', 'false')
})

test('hovering an item with a submenu opens it beside the menu', async ({
  page,
}) => {
  const popup = await viewMenu(page)
  await popup.getByRole('menuitem', { name: /^Colour/ }).hover()
  const submenu = popup.getByRole('menu', { name: /^Colour/ })
  await expect(submenu).toBeVisible()
  const [menuBox, subBox] = await Promise.all([
    popup.boundingBox(),
    submenu.boundingBox(),
  ])
  expect(subBox!.x).toBeGreaterThanOrEqual(menuBox!.x + menuBox!.width - 1)
  await popup.getByRole('menuitemcheckbox', { name: 'Bubbles' }).hover()
  await expect(submenu).toBeHidden()
})

test('a pointer crossing items on its way to a submenu keeps it open', async ({
  page,
}) => {
  const popup = await viewMenu(page)
  const colour = popup.getByRole('menuitem', { name: /^Colour/ })
  await colour.hover()
  const submenu = popup.getByRole('menu', { name: /^Colour/ })
  const from = (await colour.boundingBox())!
  const to = (await submenu
    .getByRole('menuitemradio', { name: 'Random' })
    .boundingBox())!
  await page.mouse.move(to.x + 20, to.y + to.height / 2, { steps: 15 })
  await expect(submenu).toBeVisible()
  await expect(colour).toHaveAttribute('aria-expanded', 'true')
  await page.mouse.move(from.x + 20, from.y + from.height / 2)
  await page.mouse.move(from.x + 20, from.y + from.height * 2.5, { steps: 3 })
  await expect(submenu).toBeHidden()
})

test('a choice in a submenu that stays open relabels its item', async ({
  page,
}) => {
  const popup = await viewMenu(page, /^Colour/)
  await popup.getByRole('menuitemradio', { name: 'Uniform' }).click()
  await expect(
    popup.getByRole('menuitem', { name: 'Colour: Uniform' }),
  ).toHaveAttribute('aria-expanded', 'true')
  await expect(
    popup.getByRole('menuitemradio', { name: 'Uniform' }),
  ).toHaveAttribute('aria-checked', 'true')
})

test('a checkbox keeps the menu open so it can be toggled back', async ({
  page,
}) => {
  const popup = await viewMenu(page)
  const bubbles = popup.getByRole('menuitemcheckbox', { name: 'Bubbles' })
  const before = await bubbles.getAttribute('aria-checked')
  await bubbles.click()
  await expect(popup).toBeVisible()
  await expect(bubbles).not.toHaveAttribute('aria-checked', before!)
  await bubbles.click()
  await expect(bubbles).toHaveAttribute('aria-checked', before!)
})

test("node lengths are written as core's label default has them, and View turns them over", async ({
  page,
}) => {
  const lengths = page.locator('#overlay-html .size-label')
  const byDefault = LABEL_DEFAULTS.nodeLengths
  const written = async (on: boolean) => {
    await (on
      ? expect(lengths.first()).toBeVisible()
      : expect(lengths).toHaveCount(0))
  }
  await written(byDefault)
  const popup = await viewMenu(page)
  const item = popup.getByRole('menuitemcheckbox', { name: 'Node lengths' })
  await expect(item).toHaveAttribute('aria-checked', String(byDefault))
  await item.click()
  await written(!byDefault)
  await item.click()
  await written(byDefault)
})

test('ArrowRight moves to the next menu', async ({ page }) => {
  const file = menuButton(page, 'File')
  const examples = menuButton(page, 'Examples')
  const popup = page.locator('#menu-popup')
  await file.focus()
  await file.press('ArrowDown')
  await expect(popup).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(examples).toHaveAttribute('aria-expanded', 'true')
  await expect(file).toHaveAttribute('aria-expanded', 'false')
  await expect(popup).toHaveAttribute(
    'aria-labelledby',
    (await examples.getAttribute('id'))!,
  )
  await expect(popup.getByRole('menuitem').first()).toBeFocused()
})

test('Help holds the user guide and About', async ({ page }) => {
  await menuButton(page, 'Help').click()
  const popup = page.locator('#menu-popup')
  await expect(popup.getByRole('menuitem')).toHaveText(['User guide', 'About'])
  await popup.getByRole('menuitem', { name: 'User guide' }).click()
  await expect(page.locator('#guide-dialog')).toContainText('Arched links')
  await page.keyboard.press('Escape')
  await menuButton(page, 'Help').click()
  await popup.getByRole('menuitem', { name: 'About' }).click()
  await expect(page.locator('#about-dialog')).toContainText('Source on GitHub')
})

test('a pointerdown outside closes an open menu', async ({ page }) => {
  const popup = page.locator('#menu-popup')
  await menuButton(page, 'View').click()
  await expect(popup).toBeVisible()
  await page.locator('#caption').dispatchEvent('pointerdown')
  await expect(popup).toBeHidden()
})

test('Layout settings relay the graph out and hide what the layout ignores', async ({
  page,
}) => {
  const settings = page.locator('#layout-dialog')
  await (
    await openMenu(page, 'Layout')
  )
    .getByRole('menuitem', { name: 'Layout settings…' })
    .click()
  await expect(settings).toBeVisible()
  // the stats tooltip carries the layout's time, so a new one proves the
  // engine ran and succeeded
  const laid = page.locator('#stats')
  await expect(laid).toHaveAttribute('title', /layout \d+ ms/)
  const opened = await laid.getAttribute('title')
  await settings.locator('input[data-key="layout.spacing"]').fill('2')
  await expect(
    settings.locator('output[data-for="layout.spacing"]'),
  ).toHaveText('Loose')
  await waitForDrawing(page, /nodes/)
  expect((await savedSpec(page)).layout?.spacing).toBe(2)
  await expect(laid).not.toHaveAttribute('title', opened!, { timeout: 20_000 })
  const spaced = await laid.getAttribute('title')
  // a graph with a reference opens on stress, so only the other engine lays it
  // out again
  const engine = settings.locator('#layout-engine')
  await expect(engine).toHaveValue('stress')
  await engine.selectOption('fmmm')
  await expect(laid).not.toHaveAttribute('title', spaced!, { timeout: 20_000 })
  await expect(laid).toHaveAttribute('title', /layout \d+ ms/)
  await expect(page.locator('#toast')).toBeHidden()
  expect((await savedSpec(page)).layout?.engine).toBe('fmmm')
  await settings.getByRole('button', { name: 'Done' }).click()
  await expect(settings).toBeHidden()

  await (
    await openMenu(page, 'Layout')
  )
    .getByRole('menuitemradio', { name: 'Anchored' })
    .click()
  await (
    await openMenu(page, 'Layout')
  )
    .getByRole('menuitem', { name: 'Layout settings…' })
    .click()
  await expect(settings.locator('#force-settings')).toBeHidden()
  await expect(settings.locator('#force-hint')).toBeVisible()
})

test('a narrow screen folds the menus into one, each a submenu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await expect(page.locator('#menus').getByRole('button')).toHaveText(['☰'])
  await menuButton(page, 'Menu').click()
  const popup = page.locator('#menu-popup')
  await expect(popup.getByRole('menuitem')).toHaveText([
    'File',
    'Examples',
    'Layout',
    'View',
    'Help',
  ])
  await popup.getByRole('menuitem', { name: 'View' }).click()
  const bubbles = popup
    .getByRole('menu', { name: 'View' })
    .getByRole('menuitemcheckbox', { name: 'Bubbles' })
  await expect(bubbles).toBeInViewport({ ratio: 1 })
  const before = await bubbles.getAttribute('aria-checked')
  await bubbles.click()
  await expect(bubbles).not.toHaveAttribute('aria-checked', before!)
})

test('the Layout menu offers force-directed with each engine', async ({
  page,
}) => {
  const popup = await openMenu(page, 'Layout')
  await expect(
    popup.getByRole('menuitemradio', { name: 'Force-directed (stress)' }),
  ).toHaveAttribute('aria-checked', 'true')
  await popup
    .getByRole('menuitemradio', { name: 'Force-directed (FMMM)' })
    .click()
  await waitForDrawing(page, /nodes/)
  const again = await openMenu(page, 'Layout')
  await expect(
    again.getByRole('menuitemradio', { name: 'Force-directed (FMMM)' }),
  ).toHaveAttribute('aria-checked', 'true')
})
