import { describe, it, expect } from 'vitest'
import { setExpanded, setActivedescendant, setAriaSelected } from '../src/aria.js'

describe('aria helpers', () => {
  it('setExpanded sets aria-expanded correctly', () => {
    const el = document.createElement('button')
    setExpanded(el, true)
    expect(el.getAttribute('aria-expanded')).toBe('true')
    setExpanded(el, false)
    expect(el.getAttribute('aria-expanded')).toBe('false')
  })

  it('setActivedescendant sets and removes aria-activedescendant', () => {
    const el = document.createElement('input')
    setActivedescendant(el, 'id-1')
    expect(el.getAttribute('aria-activedescendant')).toBe('id-1')
    setActivedescendant(el, '')
    expect(el.hasAttribute('aria-activedescendant')).toBe(false)
  })

  it('setAriaSelected sets aria-selected on option elements', () => {
    const li = document.createElement('li')
    setAriaSelected(li, true)
    expect(li.getAttribute('aria-selected')).toBe('true')
    setAriaSelected(li, false)
    expect(li.getAttribute('aria-selected')).toBe('false')
  })
})
