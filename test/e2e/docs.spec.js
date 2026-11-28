// The documentation pages (index.html and its French translation fr/index.html) must stay
// complete and working:
// every public option, property, method, event, CSS custom property and class read from
// the build and the stylesheet has an entry, every demo starts, and the page passes axe.
import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const dts = readFileSync(new URL('dist/select.d.ts', root), 'utf8')
const scss = readFileSync(new URL('scss/select.scss', root), 'utf8')
const source = readFileSync(new URL('src/select.ts', root), 'utf8')

const block = (text, start) => {
  const from = text.indexOf(start)
  return text.slice(from, text.indexOf('\n}', from))
}

const optionNames = [...block(dts, 'export interface SelectOptions').matchAll(/^ {2}(\w+)\?:/gm)].map(
  (m) => m[1]
)

const classBody = block(dts, 'export default class Select')
const memberNames = [...classBody.matchAll(/^ {2}(?:readonly |static |get |set )*(\w+)\s*[(:<]/gm)]
  .map((m) => m[1])
  .filter((name) => !new RegExp(`^ {2}private (?:get )?${name}\\b`, 'm').test(classBody))
  .map((name) => (name === 'constructor' ? 'new' : name))

const eventNames = ['input', 'change', ...[...dts.matchAll(/"(vs:[a-z]+)":/g)].map((m) => m[1])]

const tokens = [...new Set([...scss.matchAll(/(--vs-[a-z-]+):/g)].map((m) => m[1]))]

const classNames = [
  ...new Set([
    ...[...scss.matchAll(/\.((?:select|is|has|uses)-?[a-z-]*)/g)].map((m) => m[1]),
    ...[...source.matchAll(/classList\.(?:add|toggle)\(\s*'([a-z-]+)'/g)].map((m) => m[1]),
    'is-os',
    'active',
  ]),
].filter((c) => c !== 'is-' && c !== 'select-')

const PAGES = [
  { lang: 'en', path: '/index.html' },
  { lang: 'fr', path: '/fr/index.html' },
]

test('extracted the public surface (guards the completeness test itself)', () => {
  expect(optionNames).toEqual(expect.arrayContaining(['search', 'clearable', 'loadOptions', 'minQueryText']))
  expect(optionNames.length).toBeGreaterThanOrEqual(14)
  expect(memberNames).toEqual(expect.arrayContaining(['new', 'getInstance', 'value', 'setValue', 'destroy']))
  expect(eventNames).toEqual(['input', 'change', 'vs:beforechange', 'vs:change', 'vs:open', 'vs:close'])
  expect(tokens.length).toBeGreaterThanOrEqual(17)
})

for (const { lang, path } of PAGES) {
  test.describe(`${lang} page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(path)
      await page.waitForFunction(() => typeof window.docsSelects === 'object')
    })

    test('every option, member, event and custom property has its own entry', async ({ page }) => {
      const missing = await page.evaluate(({ ids }) => ids.filter((id) => !document.getElementById(id)), {
        ids: [
          ...optionNames.map((n) => `option-${n}`),
          ...memberNames.map((n) => `api-${n}`),
          ...eventNames.map((n) => `event-${n.replace(':', '-')}`),
          ...tokens.map((t) => `token-${t.slice(2)}`),
        ],
      })
      expect(missing).toEqual([])
    })

    test('every CSS class is documented', async ({ page }) => {
      const text = await page.locator('#classes ~ .table-wrap').first().innerText()
      const missing = classNames.filter((c) => !text.includes(`.${c}`))
      expect(missing).toEqual([])
    })

    test('every demo starts without errors', async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.reload()
      await page.waitForFunction(() => typeof window.docsSelects === 'object')
      const unenhanced = await page.evaluate(() =>
        Array.from(document.querySelectorAll('main select'))
          .filter((s) => !s.closest('.select'))
          .map((s) => s.id)
      )
      expect(unenhanced).toEqual([])
      expect(errors).toEqual([])
    })

    test('remote search demo: simulated server, details in vs:change', async ({ page }) => {
      const input = page.locator('#remote-city-combobox')
      await input.pressSequentially('bes', { delay: 20 })
      await expect(page.locator('#remote-city-listbox [role="option"]:not([hidden])')).toHaveText([
        'Besançon (25000)',
      ])
      await page.keyboard.press('Enter')
      await expect(page.locator('#remote-out')).toContainText('"zip": "25000"')
    })

    test('event log demo shows the documented order', async ({ page }) => {
      await page.locator('#events-set').click()
      const log = await page.locator('#events-log').innerText()
      const order = log
        .split('\n')
        .filter(Boolean)
        .map((line) => line.split(/\s+/)[1])
      expect(order).toEqual(['vs:beforechange', 'input', 'change', 'vs:change'])
    })

    test('documentation page has no WCAG A/AA violations', async ({ page }) => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
    })

    test('language switch links to the other translation, same anchors', async ({ page }) => {
      expect(await page.locator('html').getAttribute('lang')).toBe(lang)
      const other = page.locator('.lang-switch a:not([aria-current])')
      await expect(other).toHaveCount(1)
      const ids = async () =>
        page.evaluate(() => Array.from(document.querySelectorAll('[id]'), (e) => e.id).toSorted())
      const here = await ids()
      await other.click()
      await page.waitForFunction(() => typeof window.docsSelects === 'object')
      expect(await page.locator('html').getAttribute('lang')).not.toBe(lang)
      expect(await ids()).toEqual(here)
    })
  })
}

test('French page: component texts are French', async ({ page }) => {
  await page.goto('/fr/index.html#multiple')
  await page.waitForFunction(() => typeof window.docsSelects === 'object')
  await page.evaluate(() => window.docsSelects['multi-toppings'].setValue(['cheese', 'ham']))
  await expect(page.locator('#multi-toppings-combobox')).toHaveText('2 sélectionnés')
  await expect(page.getByRole('button', { name: 'Retirer Jambon' })).toBeVisible()
  await expect(page.locator('#multi-toppings-select .select-chips')).toHaveAttribute(
    'aria-label',
    'Sélection'
  )
  const input = page.locator('#search-city-combobox')
  await input.pressSequentially('zz')
  await expect(page.locator('#search-city-listbox .select-empty')).toHaveText('Aucun résultat')
})
