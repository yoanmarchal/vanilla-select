import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const axe = (page) => new AxeBuilder({ page }).withTags(WCAG).include('form')

test.beforeEach(async ({ page }) => {
  await page.goto('/test/e2e/fixtures/demo.html')
  await page.waitForFunction(() => Array.isArray(window.selects))
})

test('demo has no WCAG A/AA violations, closed and open', async ({ page }) => {
  expect((await axe(page).analyze()).violations).toEqual([])
  await page.locator('#season-combobox').click()
  await expect(page.locator('#season-listbox')).toBeVisible()
  expect((await axe(page).analyze()).violations).toEqual([])
})

test('keyboard: search, pick with arrows and Enter, focus stays on the control', async ({ page }) => {
  await page.locator('#month-combobox').focus()
  await page.keyboard.type('ma')
  const listbox = page.locator('#month-listbox')
  await expect(listbox).toBeVisible()
  await expect(listbox.locator('[role="option"]:not([hidden])')).toHaveText(['March', 'May'])
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('#month')).toHaveValue('may')
  await expect(page.locator('#month-combobox')).toBeFocused()
  await expect(listbox).toBeHidden()
})

test('keyboard focus ring is a visible 2px outline', async ({ page }) => {
  await page.locator('#month-combobox').focus()
  await page.keyboard.press('Tab')
  const ring = await page.locator('#season-combobox').evaluate((el) => {
    const s = getComputedStyle(el)
    return { style: s.outlineStyle, width: s.outlineWidth, focused: document.activeElement === el }
  })
  expect(ring).toEqual({ style: 'solid', width: '2px', focused: true })
})

test('the list scrollbar can be dragged with the mouse (A8)', async ({ page }) => {
  const combobox = page.locator('#month-combobox')
  await combobox.click()
  const listbox = page.locator('#month-listbox')
  await expect(listbox).toBeVisible()

  const geo = await listbox.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return {
      right: r.right,
      top: r.top,
      scrollbar: el.offsetWidth - el.clientWidth - 2, // minus the 1px borders
      scrollable: el.scrollHeight > el.clientHeight,
    }
  })
  expect(geo.scrollable).toBe(true)
  test.skip(geo.scrollbar <= 0, 'overlay scrollbars: nothing to drag')

  const x = geo.right - 1 - geo.scrollbar / 2
  // start below the scrollbar arrow button (Windows classic scrollbars), on the thumb
  await page.mouse.move(x, geo.top + geo.scrollbar + 20)
  await page.mouse.down()
  await page.mouse.move(x, geo.top + 160, { steps: 8 })
  await page.mouse.up()

  expect(await listbox.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await expect(listbox).toBeVisible()
  await expect(combobox).toBeFocused()
})

test('forced colors: the active option stays distinguishable (A1)', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.locator('#season-combobox').focus()
  await page.keyboard.press('ArrowDown')
  const styles = await page.evaluate(() => {
    const list = document.querySelector('#season-listbox')
    const pick = (el) => {
      const s = getComputedStyle(el)
      return { outline: `${s.outlineStyle} ${s.outlineWidth}`, background: s.backgroundColor }
    }
    return {
      active: pick(list.querySelector('.is-active')),
      other: pick(list.querySelector('[role="option"]:not(.is-active)')),
    }
  })
  // The highlight color can be (nearly) transparent on some platforms (Firefox),
  // so the outline is the cue that must always be there.
  expect(styles.active.outline, JSON.stringify(styles)).toBe('solid 2px')
  expect(styles.other.outline, JSON.stringify(styles)).not.toBe('solid 2px')
})

test('popover list escapes an overflow:hidden parent when supported (DS2)', async ({ page }) => {
  const usesPopover = await page.evaluate(() =>
    document.querySelector('#city-select').classList.contains('uses-popover')
  )
  test.skip(!usesPopover, 'no popover + anchor positioning in this browser')
  await page.locator('#city-combobox').click()
  await page.locator('#city-listbox [role="option"]').last().click() // fails if clipped or covered
  await expect(page.locator('#city')).toHaveValue('nantes')
})

test('native "auto" mode: real styled <select> where base-select is supported (DS7)', async ({ page }) => {
  const mode = await page.evaluate(() => {
    document
      .querySelector('form')
      .insertAdjacentHTML(
        'beforeend',
        '<label for="nat">Native</label><select id="nat" name="nat"><option value="">--</option><option value="a">Alpha</option><option value="b">Beta</option></select>'
      )
    return new window.Select('#nat', { native: 'auto', clearable: true }).mode
  })
  const supported = await page.evaluate(() => CSS.supports('appearance', 'base-select'))
  expect(mode).toBe(supported ? 'base-select' : 'custom')
  if (supported) {
    await page.locator('#nat').selectOption('b')
    await expect(page.locator('#nat-select .select-clear')).toBeVisible()
  }
  expect((await axe(page).analyze()).violations).toEqual([])
})

test('5000 options build and filter within budget (D6)', async ({ page }) => {
  const t = await page.evaluate(() => {
    const opts = Array.from({ length: 5000 }, (_, i) => `<option value="v${i}">Option ${i}</option>`).join('')
    document.body.insertAdjacentHTML(
      'beforeend',
      `<select id="big" data-search><option value="">--</option>${opts}</select>`
    )
    let t0 = performance.now()
    const s = new window.Select('#big')
    const build = performance.now() - t0
    const input = s.customSelect.el
    t0 = performance.now()
    input.value = 'Option 42'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    s.customSelect.options.getBoundingClientRect() // include layout
    const filter = performance.now() - t0
    return { build, filter }
  })
  console.log(`5000 options: build ${t.build.toFixed(0)} ms, filter ${t.filter.toFixed(0)} ms`)
  // generous budgets: the suite runs in parallel workers on shared CI machines
  expect(t.build).toBeLessThan(1500)
  expect(t.filter).toBeLessThan(600)
})
