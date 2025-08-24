import { describe, it, expect, vi } from 'vitest'
import { createDelegatedClickHandler, installSharedListeners, removeSharedListeners } from '../src/events.js'

describe('events helpers', () => {
  it('delegated click updates original select, classes, aria and emits change', () => {
    const select = document.createElement('select')
    const opt = document.createElement('option')
    opt.value = 'v1'
    opt.textContent = 'One'
    select.appendChild(opt)

    const wrapper = document.createElement('div')
    const control = document.createElement('button')
    wrapper.appendChild(control)
    const ul = document.createElement('ul')
    wrapper.appendChild(ul)
    const li = document.createElement('li')
    li.setAttribute('rel', 'v1')
    li.setAttribute('id', 'opt-0')
    li.textContent = 'One'
    ul.appendChild(li)

    const instance = {
      originalSelect: select,
      customSelect: { wrapper, el: control, options: ul, optionsItems: [li] },
      currentOptionIndex: -1,
      emit: vi.fn(),
      hideOptions: vi.fn(),
    }

    const handler = createDelegatedClickHandler(instance)
    ul.addEventListener('click', handler)

    // simulate click
    li.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(select.value).toBe('v1')
    expect(li.classList.contains('current')).toBe(true)
    expect(li.getAttribute('aria-selected')).toBe('true')
    expect(instance.currentOptionIndex).toBe(0)
    expect(instance.emit).toHaveBeenCalled()
    expect(control.getAttribute('aria-activedescendant')).toBe('opt-0')
    expect(instance.hideOptions).toHaveBeenCalled()
  })

  it('installSharedListeners closes openedInstance on outside click and ESC', () => {
    // prepare instance with hideOptions spy
    const instance = { customSelect: { wrapper: document.createElement('div') }, hideOptions: vi.fn() }
    // install shared listeners
    installSharedListeners()
    installSharedListeners.openedInstance = instance

    // click outside
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    expect(instance.hideOptions).toHaveBeenCalled()

    // press escape
    instance.hideOptions.mockReset()
    const ev = new KeyboardEvent('keydown', { key: 'Escape' })
    document.dispatchEvent(ev)
    expect(instance.hideOptions).toHaveBeenCalled()

    // cleanup
    removeSharedListeners()
  })
})
