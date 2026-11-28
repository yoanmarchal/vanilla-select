// <select multiple> in real browsers, on the documentation demos.
import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test.beforeEach(async ({ page }) => {
  await page.goto('/index.html#multiple')
  await page.waitForFunction(() => typeof window.docsSelects === 'object')
})

const values = (page, id) => page.evaluate((i) => window.docsSelects[i].values, id)
const chips = (page, id) => page.locator(`#${id}-select .select-chip-label`)

test('keyboard: Enter toggles and keeps the list open, chips follow', async ({ page }) => {
  const control = page.locator('#multi-toppings-combobox')
  await control.focus()
  await page.keyboard.press('ArrowDown') // opens on Ham (selected)
  await page.keyboard.press('ArrowUp') // Cheese
  await page.keyboard.press('Enter')
  await expect(page.locator('#multi-toppings-listbox')).toBeVisible()
  expect(await values(page, 'multi-toppings')).toEqual(['cheese', 'ham'])
  await expect(chips(page, 'multi-toppings')).toHaveText(['Cheese', 'Ham'])
  await expect(control).toHaveText('2 selected')
  await page.keyboard.press('Escape')
  await expect(page.locator('#multi-toppings-listbox')).toBeHidden()
  expect(await values(page, 'multi-toppings')).toEqual(['cheese', 'ham'])
})

test('chips: remove buttons work with the keyboard and keep the focus nearby', async ({ page }) => {
  await page.evaluate(() => window.docsSelects['multi-toppings'].setValue(['cheese', 'ham', 'pepper']))
  const remove = page.getByRole('button', { name: 'Remove Ham' })
  await remove.focus()
  await page.keyboard.press('Enter')
  expect(await values(page, 'multi-toppings')).toEqual(['cheese', 'pepper'])
  await expect(page.getByRole('button', { name: 'Remove Pepper' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Remove Cheese' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#multi-toppings-combobox')).toBeFocused()
  expect(await values(page, 'multi-toppings')).toEqual([])
})

test('maxSelected blocks a fourth option', async ({ page }) => {
  await page.evaluate(() => window.docsSelects['multi-toppings'].setValue(['cheese', 'ham', 'pepper']))
  await page.locator('#multi-toppings-combobox').click()
  const onion = page.locator('#multi-toppings-listbox [data-value="onion"]')
  await expect(onion).toHaveAttribute('aria-disabled', 'true')
  await onion.click({ force: true })
  expect(await values(page, 'multi-toppings')).toEqual(['cheese', 'ham', 'pepper'])
})

test('search: pick several matches, Backspace removes the last one', async ({ page }) => {
  const input = page.locator('#multi-search-combobox')
  await input.click()
  await input.pressSequentially('an')
  await expect(page.locator('#multi-search-listbox [role="option"]:not([hidden])')).toHaveText([
    'German',
    'Spanish',
    'Italian',
    'Japanese',
  ])
  await page.keyboard.press('Enter') // German
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter') // Spanish
  await expect(input).toHaveValue('an') // still searching
  expect(await values(page, 'multi-search')).toEqual(['fr', 'de', 'es'])
  await page.keyboard.press('Escape')
  await expect(input).toHaveValue('')
  await page.keyboard.press('Backspace')
  expect(await values(page, 'multi-search')).toEqual(['fr', 'de'])
  await expect(page.locator('#multi-out')).toContainText('chip-remove')
})

test('no WCAG violations with chips and the list open', async ({ page }) => {
  await page.evaluate(() => window.docsSelects['multi-toppings'].setValue(['cheese', 'ham']))
  await page.locator('#multi-toppings-combobox').click()
  await expect(page.locator('#multi-toppings-listbox')).toBeVisible()
  const results = await new AxeBuilder({ page }).withTags(WCAG).include('#multiple ~ .demo').analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
})
