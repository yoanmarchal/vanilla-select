import { describe, it, expect } from 'vitest'
import { setWrapper, setStyledSelect, setStyledOption } from '../src/ui.js'

describe('ui helpers', () => {
  it('setWrapper wraps the original select', () => {
    const select = document.createElement('select')
    select.setAttribute('id', 's1')
    document.body.appendChild(select)
    const instance = { originalSelect: select, customSelect: {} }
    setWrapper(instance)
    expect(instance.customSelect.wrapper).toBe(select.parentElement)
    // cleanup
    const wrapper = instance.customSelect.wrapper
    wrapper.parentNode.insertBefore(select, wrapper)
    wrapper.remove()
  })

  it('setStyledSelect creates control and sets aria/placeholders', () => {
    const select = document.createElement('select')
    select.setAttribute('id', 's2')
  document.body.appendChild(select)
  const instance = { originalSelect: select, customSelect: {}, options: { search: true } }
    setWrapper(instance)
    setStyledSelect(instance)
    expect(instance.customSelect.el.getAttribute('aria-haspopup')).toBe('listbox')
    // cleanup
    const wrapper = instance.customSelect.wrapper
    wrapper.parentNode.insertBefore(select, wrapper)
    wrapper.remove()
  })

  it('setStyledOption creates list items for options', () => {
    const select = document.createElement('select')
    select.setAttribute('id', 's3')
    const o1 = document.createElement('option')
    o1.value = 'a'
    o1.textContent = 'A'
    select.appendChild(o1)
  document.body.appendChild(select)
    const instance = { originalSelect: select, customSelect: {}, numberOfOptions: 1 }
    setWrapper(instance)
    setStyledSelect(instance)
    setStyledOption(instance)
    expect(instance.customSelect.options.querySelectorAll('li').length).toBe(1)
    // cleanup
    const wrapper = instance.customSelect.wrapper
    wrapper.parentNode.insertBefore(select, wrapper)
    wrapper.remove()
  })
})
