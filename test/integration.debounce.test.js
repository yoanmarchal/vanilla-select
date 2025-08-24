import { describe, it, expect, vi } from 'vitest'
import Select from '../dist/select.esm.js'

describe('integration: debounce', () => {
  it('debounce option delays filtering', () => {
    vi.useFakeTimers()
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = `
      <select id="sd2" search>
        <option value="">--</option>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </select>
    `
    const el = document.getElementById('sd2')
    const s = new Select(el, { debounceMs: 200 })
    const input = s.customSelect.el
  // ensure both options visible initially
  let visibleCount = s.customSelect.optionsItems.filter(i => !i.classList.contains('vs-hidden')).length
  expect(visibleCount).toBeGreaterThan(1)

  input.value = 'Al'
  // use click event which is debounced in handler
  input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  // immediately after click, options should not be filtered yet
  visibleCount = s.customSelect.optionsItems.filter(i => !i.classList.contains('vs-hidden')).length
  expect(visibleCount).toBeGreaterThan(1)
    // advance timers past debounce
    vi.runAllTimers()
    visibleCount = s.customSelect.optionsItems.filter(i => !i.classList.contains('vs-hidden')).length
    expect(visibleCount).toBe(1)
    vi.useRealTimers()
  })
})
