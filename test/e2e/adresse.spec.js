// examples/adresse.html with the Géoplateforme geocoding API mocked: the suite must not
// depend on the network nor on the service's availability.
import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const API = 'https://data.geopf.fr/geocodage/search**'

const feature = (id, label, postcode, city, citycode, lon, lat) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [lon, lat] },
  properties: { id, label, postcode, city, citycode, type: 'housenumber' },
})

const RESULTS = {
  type: 'FeatureCollection',
  features: [
    feature(
      '95127_1448_00008',
      '8 Boulevard du Port 95000 Cergy',
      '95000',
      'Cergy',
      '95127',
      2.062821,
      49.031624
    ),
    feature(
      '80021_6590_00008',
      '8 Boulevard du Port 80000 Amiens',
      '80000',
      'Amiens',
      '80021',
      2.2901,
      49.89745
    ),
  ],
}

test('address search: debounced remote query, pick, details and form value', async ({ page }) => {
  const queries = []
  await page.route(API, (route) => {
    queries.push(new URL(route.request().url()).searchParams.get('q'))
    return route.fulfill({ json: RESULTS })
  })
  await page.goto('/examples/adresse.html')

  const input = page.locator('#adresse-combobox')
  await input.click()
  await expect(page.locator('#adresse-listbox .select-empty')).toHaveText('Saisissez au moins 3 caractères')

  await input.pressSequentially('8 bd du port', { delay: 30 })
  const options = page.locator('#adresse-listbox [role="option"]:not([hidden])')
  await expect(options).toHaveText(['8 Boulevard du Port 95000 Cergy', '8 Boulevard du Port 80000 Amiens'])
  // debounced: a request only when typing pauses, so a handful at most (not one per key),
  // and the last one carries the whole text
  expect(queries.at(-1)).toBe('8 bd du port')
  expect(queries.length).toBeLessThanOrEqual(3)
  await expect(page.locator('#adresse-select [role="status"]')).toHaveText('2 adresses trouvées')

  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .include('form')
        .analyze()
    ).violations
  ).toEqual([])

  await page.keyboard.press('Enter')
  await expect(input).toHaveValue('8 Boulevard du Port 95000 Cergy')
  await expect(page.locator('#adresse')).toHaveValue('95127_1448_00008')
  await expect(page.locator('[data-field="postcode"]')).toHaveText('95000')
  await expect(page.locator('[data-field="coords"]')).toHaveText('49.03162, 2.06282')

  await page.locator('button[type=submit]').click()
  await expect(page.locator('#sortie')).toHaveText('adresse=95127_1448_00008')
})

test('address search: an API error is shown and announced', async ({ page }) => {
  await page.route(API, (route) => route.fulfill({ status: 429, body: 'Too Many Requests' }))
  await page.goto('/examples/adresse.html')
  await page.locator('#adresse-combobox').pressSequentially('rue de la paix', { delay: 20 })
  await expect(page.locator('#adresse-listbox .select-empty')).toHaveText(
    'Le service d’adresses ne répond pas, réessayez.'
  )
  await expect(page.locator('#adresse-listbox')).toHaveAttribute('aria-busy', 'false')
})
