import { describe, it, expect } from 'vitest'
import * as keyboard from '../src/keyboard.js'

describe('keyboard helpers', () => {
  it('focusCurrentOption sets current class and aria-activedescendant', () => {
    const control = document.createElement('input')
    const li0 = document.createElement('li')
    const li1 = document.createElement('li')
    const li2 = document.createElement('li')
    li0.id = 'opt-0'
    li1.id = 'opt-1'
    li2.id = 'opt-2'
    const instance = {
      customSelect: { el: control, optionsItems: [li0, li1, li2] },
      currentOptionIndex: 1,
    }

    keyboard.focusCurrentOption(instance)

    expect(li1.classList.contains('current')).toBe(true)
    expect(control.getAttribute('aria-activedescendant')).toBe('opt-1')
    expect(li0.classList.contains('current')).toBe(false)
    expect(li2.classList.contains('current')).toBe(false)
  })

  it('moveFocusDown wraps to first when at last', () => {
    const control = document.createElement('input')
    const items = [0, 1, 2].map(i => {
      const li = document.createElement('li')
      li.id = `i-${i}`
      return li
    })
    const instance = { customSelect: { el: control, optionsItems: items }, currentOptionIndex: 2 }

    keyboard.moveFocusDown(instance)

    expect(instance.currentOptionIndex).toBe(0)
    expect(items[0].classList.contains('current')).toBe(true)
    expect(control.getAttribute('aria-activedescendant')).toBe('i-0')
  })

  it('moveFocusUp wraps to last when at first', () => {
    const control = document.createElement('input')
    const items = [0, 1, 2].map(i => {
      const li = document.createElement('li')
      li.id = `j-${i}`
      return li
    })
    const instance = { customSelect: { el: control, optionsItems: items }, currentOptionIndex: 0 }

    keyboard.moveFocusUp(instance)

    expect(instance.currentOptionIndex).toBe(2)
    expect(items[2].classList.contains('current')).toBe(true)
    expect(control.getAttribute('aria-activedescendant')).toBe('j-2')
  })

  it('handleKeyPress opens when closed and ArrowDown pressed', () => {
    let opened = false
    const instance = {
      isOptionIsVisible: () => false,
      showOptions: () => { opened = true }
    }

    keyboard.handleKeyPress(instance, new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(opened).toBe(true)
  })

  it('handleKeyPress Enter triggers selectCurrentOption when open', () => {
    let selected = false
    const instance = {
      isOptionIsVisible: () => true,
      selectCurrentOption: () => { selected = true }
    }

    keyboard.handleKeyPress(instance, new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(selected).toBe(true)
  })

  it('handleKeyPress ArrowDown advances focus when open', () => {
    const control = document.createElement('input')
    const items = [0,1,2].map(i => { const li = document.createElement('li'); li.id = `k-${i}`; return li })
    const instance = { customSelect: { el: control, optionsItems: items }, currentOptionIndex: 0, isOptionIsVisible: () => true }

    keyboard.handleKeyPress(instance, new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(instance.currentOptionIndex).toBe(1)
    expect(items[1].classList.contains('current')).toBe(true)
  })
})
