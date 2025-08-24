import { describe, it, expect } from 'vitest'
import { buildOptionsMeta, computeFilterChangesFromMeta, computeFilterChangesFromItems } from '../src/filter.js'

describe('filter helpers', () => {
  it('buildOptionsMeta creates metadata from elements', () => {
    const el1 = document.createElement('li')
    el1.setAttribute('rel', 'v1')
    el1.textContent = 'Alpha'
    const el2 = document.createElement('li')
    el2.setAttribute('rel', 'v2')
    el2.textContent = 'Bravo'

    const meta = buildOptionsMeta([el1, el2])
    expect(meta).toHaveLength(2)
    expect(meta[0].value).toBe('v1')
    expect(meta[0].textLower).toBe('alpha')
    expect(meta[1].value).toBe('v2')
    expect(meta[1].textLower).toBe('bravo')
  })

  it('computeFilterChangesFromMeta filters correctly', () => {
    const el1 = document.createElement('li')
    el1.textContent = 'Alpha'
    const el2 = document.createElement('li')
    el2.textContent = 'Bravo'
    const meta = buildOptionsMeta([el1, el2])

    const changesA = computeFilterChangesFromMeta(meta, 'a')
    // both contain 'a' in lowercased text
    expect(changesA.every(c => typeof c.visible === 'boolean')).toBe(true)
    expect(changesA.filter(c => c.visible).length).toBe(2)

    const changesZ = computeFilterChangesFromMeta(meta, 'z')
    expect(changesZ.filter(c => c.visible).length).toBe(0)
  })

  it('computeFilterChangesFromItems works with raw elements', () => {
    const el1 = document.createElement('li')
    el1.textContent = 'Alpha'
    const el2 = document.createElement('li')
    el2.textContent = 'Bravo'

    const changes = computeFilterChangesFromItems([el1, el2], 'br')
    expect(changes).toHaveLength(2)
    expect(changes[0].visible).toBe(false)
    expect(changes[1].visible).toBe(true)
  })
})
