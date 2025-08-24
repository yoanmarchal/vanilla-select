import { describe, it, expect } from 'vitest'
import { createOptionLi } from '../src/builder.js'

describe('builder helpers', () => {
  it('createOptionLi builds an li with correct attributes', () => {
    const orig = document.createElement('option')
    orig.value = 'val1'
    orig.textContent = 'Label One'

    const li = createOptionLi(orig, 'opt-1')
    expect(li.tagName.toLowerCase()).toBe('li')
    expect(li.getAttribute('rel')).toBe('val1')
    expect(li.getAttribute('role')).toBe('option')
    expect(li.getAttribute('id')).toBe('opt-1')
    expect(li.textContent).toBe('Label One')
  })
})
