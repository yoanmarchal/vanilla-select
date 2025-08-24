import { describe, it, expect } from 'vitest'
import Select from '../dist/select.esm.js'

function clickSeq(el) {
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

function key(el, keyName) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: keyName, bubbles: true }))
}

describe('integration: keyboard wrap-around', () => {
  it('ArrowDown on last wraps to first and ArrowUp on first wraps to last (selection via Enter)', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = `
      <select id="sw1">
        <option value="">--</option>
        <option value="1">One</option>
        <option value="2">Two</option>
        <option value="3">Three</option>
      </select>
    `

    const el = document.getElementById('sw1')
    const s = new Select(el)
    const btn = s.customSelect.el

    // open
    clickSeq(btn)
    expect(s.isOptionIsVisible()).toBe(true)

    const opts = s.customSelect.optionsItems
    const n = opts.length
    // move down n times to land on last
    for (let i = 0; i < n; i++) key(btn, 'ArrowDown')
    expect(s.currentOptionIndex).toBe(n - 1)

    // ArrowDown on last should wrap to first (0)
    key(btn, 'ArrowDown')
    expect(s.currentOptionIndex).toBe(0)

    // ArrowUp on first should wrap to last
    key(btn, 'ArrowUp')
    expect(s.currentOptionIndex).toBe(n - 1)

    // Enter should select the current (last) option
    key(btn, 'Enter')
    const lastRel = opts[n - 1].getAttribute('rel')
    expect(s.originalSelect.value).toBe(lastRel)

    // cleanup
    document.body.innerHTML = ''
  })
})
