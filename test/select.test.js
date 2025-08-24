import { beforeEach, afterEach, describe, it, expect } from 'vitest'
import Select from '../dist/select.esm.js'

function clickSeq(el) {
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

function key(el, keyName) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: keyName, bubbles: true }))
}

describe('vanilla-select integration (vitest)', () => {
  let container

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('search select: click -> select A -> reopen -> select B updates value', () => {
    container.innerHTML = `
      <select id="s1" search>
        <option value="">--</option>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </select>
    `
    const el = document.getElementById('s1')
    const s = new Select(el)
    const input = s.customSelect.el
    // open and select Beta
    clickSeq(input)
    const opts = s.customSelect.optionsItems
    const beta = opts.find(li => li.getAttribute('rel') === 'b')
    expect(beta).toBeTruthy()
    clickSeq(beta)
    expect(s.originalSelect.value).toBe('b')

    // reopen and select Alpha
    clickSeq(input)
    const alpha = opts.find(li => li.getAttribute('rel') === 'a')
    clickSeq(alpha)
    expect(s.originalSelect.value).toBe('a')

    // reopen and select Beta again
    clickSeq(input)
    clickSeq(beta)
    expect(s.originalSelect.value).toBe('b')
  })

  it('non-search select: keyboard navigation and Enter selects option', () => {
    container.innerHTML = `
      <select id="s2">
        <option value="">--</option>
        <option value="1">One</option>
        <option value="2">Two</option>
      </select>
    `
    const el = document.getElementById('s2')
    const s = new Select(el)
    const btn = s.customSelect.el

    // open
    clickSeq(btn)
    expect(s.isOptionIsVisible()).toBe(true)

    // focus and go down twice then Enter
    if (typeof btn.focus === 'function') btn.focus()
    key(btn, 'ArrowDown')
    key(btn, 'ArrowDown')
    key(btn, 'Enter')

    expect(s.originalSelect.value).toBe('2')
  })

  it('ARIA attributes, filter no results and single-match keyboard selection', () => {
    container.innerHTML = `
      <select id="s3" search>
        <option value="">--</option>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </select>
    `
    const el = document.getElementById('s3')
    const s = new Select(el)
    const ctrl = s.customSelect.el

    // open
    clickSeq(ctrl)
    expect(ctrl.getAttribute('aria-expanded')).toBe('true')
    const listId = ctrl.getAttribute('aria-controls')
    expect(listId).toBeTruthy()
    const list = document.getElementById(listId)
    expect(list).toBeTruthy()

    // click Beta and check aria-selected
    const beta = s.customSelect.optionsItems.find(li => li.getAttribute('rel') === 'b')
    clickSeq(beta)
    expect(beta.getAttribute('aria-selected')).toBe('true')

    // filter to no results
    ctrl.value = 'zzz'
    ctrl.dispatchEvent(new KeyboardEvent('keyup', { key: 'z', bubbles: true }))
  const noneVisible = s.customSelect.optionsItems.every(o => o.classList.contains('vs-hidden'))
    expect(noneVisible).toBe(true)
    expect(s.currentOptionIndex).toBe(-1)

    // clear filter
    ctrl.value = ''
    ctrl.dispatchEvent(new KeyboardEvent('keyup', { key: 'Backspace', bubbles: true }))
  const someVisible = s.customSelect.optionsItems.some(o => !o.classList.contains('vs-hidden'))
    expect(someVisible).toBe(true)

    // single-match selection via keyboard
    ctrl.value = 'Alpha'
    ctrl.dispatchEvent(new KeyboardEvent('keyup', { key: 'A', bubbles: true }))
    if (typeof ctrl.focus === 'function') ctrl.focus()
    key(ctrl, 'ArrowDown')
    key(ctrl, 'Enter')
    expect(s.originalSelect.value).toBe('a')
  })
})
