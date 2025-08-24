import { describe, it, expect, vi } from 'vitest'
import Select from '../dist/select.esm.js'

function key(el, keyName) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: keyName, bubbles: true }))
}

describe('integration: search + debounce + navigation', () => {
  it('debounced search filters then keyboard navigation selects single match', () => {
    vi.useFakeTimers()
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = `
      <select id="sdb1" search>
        <option value="">--</option>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
        <option value="c">Charlie</option>
      </select>
    `

    const el = document.getElementById('sdb1')
    const s = new Select(el, { debounceMs: 200 })
    const input = s.customSelect.el

    // ensure initial state: multiple visible
    let visible = s.customSelect.optionsItems.filter(i => !i.classList.contains('vs-hidden')).length
    expect(visible).toBeGreaterThan(1)

    // type a query and trigger click (hybrid behavior: first click opens, second click triggers debounced filter)
    input.value = 'Al'
    input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    input.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    // immediately, still not filtered
    visible = s.customSelect.optionsItems.filter(i => !i.classList.contains('vs-hidden')).length
    expect(visible).toBeGreaterThan(1)

    // advance timers past debounce
    vi.runAllTimers()

    // after debounce, only Alpha should be visible
    visible = s.customSelect.optionsItems.filter(i => !i.classList.contains('vs-hidden')).length
    expect(visible).toBe(1)

    // now use keyboard to navigate to the (single) match and select it
    if (typeof input.focus === 'function') input.focus()
    key(input, 'ArrowDown')
    key(input, 'Enter')

    expect(s.originalSelect.value).toBe('a')

    vi.useRealTimers()
  })
})
