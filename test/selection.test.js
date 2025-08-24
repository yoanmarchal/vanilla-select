import { describe, it, expect } from 'vitest'
import * as selection from '../src/selection.js'
import { selectCurrentOption } from '../src/selection.js'
// vi not needed in this test

describe('selection helpers', () => {
  it('selectOptionByElement updates control and original select', () => {
    const select = document.createElement('select')
    select.id = 's1'
    const o1 = document.createElement('option')
    o1.value = 'v1'
    o1.textContent = 'One'
    const o2 = document.createElement('option')
    o2.value = 'v2'
    o2.textContent = 'Two'
    select.appendChild(o1)
    select.appendChild(o2)

    // create instance-like object
    const instance = {
      options: { search: true },
      customSelect: { el: document.createElement('input'), optionsItems: [] },
      originalSelect: select,
      emit: () => {},
      hideOptions: () => {},
      currentOptionIndex: -1,
    }

    const li = document.createElement('li')
    li.setAttribute('rel', 'v2')
    li.textContent = 'Two'
    instance.customSelect.optionsItems = [li]

  selection.selectOptionByElement(instance, li)
    expect(instance.customSelect.el.value).toBe('Two')
    expect(select.value).toBe('v2')
    expect(instance.currentOptionIndex).toBe(0)
  })

  it('selectCurrentOption updates control and original select', () => {
    const select = document.createElement('select')
    const o1 = document.createElement('option')
    o1.value = 'x1'
    o1.textContent = 'X one'
    select.appendChild(o1)

    const input = document.createElement('input')
    const li = document.createElement('li')
    li.setAttribute('rel', 'x1')
    li.textContent = 'X one'

    const instance = {
      options: { search: true },
      customSelect: { el: input, optionsItems: [li] },
      originalSelect: select,
      emit: () => {},
      hideOptions: () => {},
      currentOptionIndex: 0,
    }

    selectCurrentOption(instance)
    expect(instance.customSelect.el.value).toBe('X one')
    expect(select.value).toBe('x1')
  })
})
