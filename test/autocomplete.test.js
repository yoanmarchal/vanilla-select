import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { installAutocomplete, handleAutocomplete } from '../src/autocomplete.js'
import * as visibility from '../src/visibility.js'

describe('autocomplete module', () => {
  let container
  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('installAutocomplete registers search handlers on the input', () => {
    const input = document.createElement('input')
    container.appendChild(input)
    const instance = { customSelect: { el: input, optionsItems: [] }, _handlers: {} , options: { debounceMs: 0 } }

    installAutocomplete(instance)

    expect(instance._autocompleteInstalled).toBe(true)
    expect(Array.isArray(instance._handlers.searchEventHandlers)).toBe(true)
    expect(instance._handlers.searchEventHandlers.length).toBe(4)
    // handlers should be attached to the element (simulate events not erroring)
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }))
  })

  it('debounced click triggers queueVisibilityUpdate after timers advance', () => {
    vi.useFakeTimers()
    const spy = vi.spyOn(visibility, 'queueVisibilityUpdate')
    const input = document.createElement('input')
    container.appendChild(input)
    const li1 = document.createElement('li')
    li1.textContent = 'Alpha'
    const instance = { customSelect: { el: input, optionsItems: [li1] }, _handlers: {}, options: { debounceMs: 200 } }

    installAutocomplete(instance)

    // click should schedule a debounced run
    input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    // immediately not called
    expect(spy).not.toHaveBeenCalled()
    // advance timers
    vi.runAllTimers()
    expect(spy).toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('handleAutocomplete calls queueVisibilityUpdate and resets current index when active is hidden', () => {
    const spy = vi.spyOn(visibility, 'queueVisibilityUpdate')
    const input = document.createElement('input')
    container.appendChild(input)
    const li1 = document.createElement('li')
    li1.textContent = 'Alpha'
    li1.classList.add('vs-hidden')
    li1.id = 'opt-1'
    const instance = {
      customSelect: { el: input, optionsItems: [li1] },
      currentOptionIndex: 0,
      isOptionIsVisible: () => true,
      showOptions: () => {},
    }

  // set a value that will not match the single option so it becomes hidden
  input.value = 'zzz'
  handleAutocomplete(instance, { target: input }, true)

    expect(spy).toHaveBeenCalled()
    expect(instance.currentOptionIndex).toBe(-1)
    // activedescendant removed (no throw)
    expect(input.getAttribute('aria-activedescendant')).toBe(null)
  })
})
