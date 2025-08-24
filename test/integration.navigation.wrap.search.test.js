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

describe('integration: keyboard wrap-around (search input)', () => {
  it('ArrowDown on last wraps to first and ArrowUp on first wraps to last for search-enabled select', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = `
      <select id="sws1" search>
        <option value="">--</option>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
        <option value="c">Charlie</option>
      </select>
    `

    const el = document.getElementById('sws1')
    const s = new Select(el)
    const ctrl = s.customSelect.el

    // open the options panel
    clickSeq(ctrl)
    expect(s.isOptionIsVisible()).toBe(true)

    const opts = s.customSelect.optionsItems
    const n = opts.length

    // move down n times to arrive at last
    for (let i = 0; i < n; i++) key(ctrl, 'ArrowDown')
    expect(s.currentOptionIndex).toBe(n - 1)

    // ArrowDown on last should wrap to first
    key(ctrl, 'ArrowDown')
    expect(s.currentOptionIndex).toBe(0)

    // ArrowUp on first should wrap to last
    key(ctrl, 'ArrowUp')
    expect(s.currentOptionIndex).toBe(n - 1)

    // Enter should select the current (last) option
    key(ctrl, 'Enter')
    const lastRel = opts[n - 1].getAttribute('rel')
    expect(s.originalSelect.value).toBe(lastRel)

    // cleanup
    document.body.innerHTML = ''
  })
})
