/**
 * Vanilla Select
 *
 * Progressive enhancement of a native <select> into a styled, accessible
 * combobox (WAI-ARIA APG "select-only combobox", or "editable combobox with
 * list autocomplete" when search is enabled).
 *
 * The native <select> stays in the DOM and remains the source of truth for
 * forms: submission, `required` validation and form reset all keep working.
 *
 * Three rendering modes:
 * - "custom"      the ARIA combobox built by this library (default, and always with search)
 * - "base-select" a real <select> styled with `appearance: base-select` (opt-in, `native: 'auto'`)
 * - "os"          a real <select> with the operating system picker (opt-in, `nativeOnTouch`)
 */

const instances = new WeakMap()
let uid = 0

const pluralRules = typeof Intl !== 'undefined' ? new Intl.PluralRules('en') : null

const DEFAULTS = {
  /** Editable combobox with list filtering (also `data-search`). */
  search: false,
  /** Show a button that resets the selection to the placeholder (also `data-clearable`). */
  clearable: false,
  /**
   * 'auto': use a native `appearance: base-select` <select> where the browser supports it
   * (not with search). false: always build the custom combobox.
   */
  native: false,
  /** Keep the operating system picker on touch devices (`pointer: coarse`), not with search. */
  nativeOnTouch: false,
  // --- texts (i18n) ---
  noResultsText: 'No results',
  /** Announced to screen readers while filtering. */
  resultsText: (count) =>
    `${count} ${pluralRules && pluralRules.select(count) === 'one' ? 'result' : 'results'}`,
  clearLabel: 'Clear selection',
  /** Validation message for a required select whose placeholder has a non-empty value. */
  requiredMessage: 'Please select an item in the list.',
}

// ARIA attributes authored on the native <select> that must follow the visible control
const FORWARDED_ARIA = ['aria-describedby', 'aria-errormessage']

let warnedHidePlaceholder = false

const PAGE_STEP = 10
const TYPEAHEAD_DELAY = 500
const ANNOUNCE_DELAY = 400

const isPrintableKey = (e) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey

const normalize = (str) => String(str).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const cssSupports = (...args) =>
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports(...args)

const matchesMedia = (query) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches

export default class Select {
  /**
   * @param {HTMLSelectElement|string} el - a <select> element or a CSS selector
   * @param {Partial<typeof DEFAULTS>} [options]
   */
  constructor(el, options = {}) {
    const select = typeof el === 'string' ? document.querySelector(el) : el

    if (!select || select.tagName !== 'SELECT') {
      throw new TypeError('Select: expected a <select> element or a selector matching one.')
    }
    if (select.multiple) {
      throw new TypeError('Select: <select multiple> is not supported.')
    }

    // Initialising the same element twice returns the existing instance
    // instead of building a second widget on top of the first one.
    if (instances.has(select)) {
      return instances.get(select)
    }

    this.options = { ...DEFAULTS, ...(options || {}) }
    if (select.hasAttribute('data-search')) this.options.search = true
    if (select.hasAttribute('data-clearable')) this.options.clearable = true

    this.originalSelect = select
    this.id = select.id || `vanilla-select-${++uid}`
    this.mode = this.resolveMode()
    this.selected = null // label of the selected option, null for the placeholder
    this.isOpen = false
    this.items = [] // [{ option, li, label, value, disabled, hidden }]
    this.placeholder = null
    this.activeIndex = -1
    this.customSelect = {
      wrapper: null, // wrapper element (carries the theme custom properties)
      el: null, // focusable control: combobox div/input, or the <select> in native modes
      options: null, // listbox element (custom mode only)
      optionsItems: null, // NodeList of rendered options (custom mode only)
    }

    this._typeahead = { text: '', timer: null }
    this._announceTimer = null
    this._abort = new AbortController() // removes every listener at once on destroy()
    this._syncing = false

    instances.set(select, this)
    if (this.mode === 'custom') this.init()
    else this.initNative()
    this.interceptNativeSetters()
  }

  /**
   * `select.value = x` or `select.selectedIndex = n` from user code fires no event on a
   * native <select>, so the UI would not follow. Wrap those two setters on this element
   * only (own properties delegating to the prototype) to re-render after the write.
   * Like the native behaviour, no event is dispatched. Undone by destroy().
   */
  interceptNativeSetters() {
    const select = this.originalSelect
    const self = this
    this._interceptedProps = []
    ;['value', 'selectedIndex'].forEach((prop) => {
      let proto = Object.getPrototypeOf(select)
      let desc
      while (proto && !(desc = Object.getOwnPropertyDescriptor(proto, prop)))
        proto = Object.getPrototypeOf(proto)
      if (!desc || !desc.set || !desc.get) return
      Object.defineProperty(select, prop, {
        configurable: true,
        enumerable: desc.enumerable,
        get() {
          return desc.get.call(this)
        },
        set(v) {
          desc.set.call(this, v)
          if (!self._destroyed && !self._syncing) self.syncFromNative()
        },
      })
      this._interceptedProps.push(prop)
    })
  }

  /** Returns the instance attached to a <select>, if any. */
  static getInstance(el) {
    return instances.get(el) || null
  }

  /** @returns {'custom' | 'base-select' | 'os'} */
  resolveMode() {
    const { search, native, nativeOnTouch } = this.options
    if (search) return 'custom'
    if (nativeOnTouch && matchesMedia('(pointer: coarse)')) return 'os'
    if (native === 'auto' && cssSupports('appearance', 'base-select')) return 'base-select'
    return 'custom'
  }

  // ---------------------------------------------------------------------------
  // Setup: custom mode
  // ---------------------------------------------------------------------------

  init() {
    this.originalSelect.classList.add('select-hidden')
    this.originalSelect.setAttribute('tabindex', '-1')
    this.originalSelect.setAttribute('aria-hidden', 'true')

    this.setWrapper()
    this.setStyledSelect()
    this.setStyledOption()
    this.setClearButton()
    this.setPopover()
    this.setEvents()
    this.syncFromNative()
    this.syncDisabled()
  }

  setWrapper() {
    const wrapper = document.createElement('div')
    wrapper.id = `${this.id}-select`
    wrapper.classList.add('select')
    this.wrap(this.originalSelect, wrapper)
    this.customSelect.wrapper = wrapper
  }

  setStyledSelect() {
    const { search } = this.options
    const combobox = document.createElement(search ? 'input' : 'div')
    const listboxId = `${this.id}-listbox`

    combobox.id = `${this.id}-combobox`
    combobox.classList.add('select-styled')
    combobox.setAttribute('role', 'combobox')
    combobox.setAttribute('aria-controls', listboxId)
    combobox.setAttribute('aria-expanded', 'false')
    combobox.setAttribute('aria-haspopup', 'listbox')

    if (search) {
      combobox.type = 'text'
      combobox.autocomplete = 'off'
      combobox.spellcheck = false
      combobox.setAttribute('aria-autocomplete', 'list')
    } else {
      combobox.tabIndex = 0
    }

    this.labelEl = this.findLabel()
    if (this.labelEl) {
      if (!this.labelEl.id) this.labelEl.id = `${this.id}-label`
      combobox.setAttribute('aria-labelledby', this.labelEl.id)
    } else if (this.originalSelect.getAttribute('aria-label')) {
      combobox.setAttribute('aria-label', this.originalSelect.getAttribute('aria-label'))
    }

    this.insertAfter(combobox, this.originalSelect)
    this.customSelect.el = combobox
    this.syncAria()
  }

  /** Mirrors required state and help/error references from the native select. */
  syncAria() {
    if (this.mode !== 'custom') return
    const select = this.originalSelect
    const el = this.customSelect.el

    if (select.required) el.setAttribute('aria-required', 'true')
    else el.removeAttribute('aria-required')

    FORWARDED_ARIA.forEach((name) => {
      const value = select.getAttribute(name)
      if (value) el.setAttribute(name, value)
      else el.removeAttribute(name)
    })
  }

  setStyledOption() {
    const listbox = document.createElement('ul')
    listbox.id = `${this.id}-listbox`
    listbox.classList.add('select-options')
    listbox.setAttribute('role', 'listbox')
    listbox.tabIndex = -1
    if (this.labelEl) {
      listbox.setAttribute('aria-labelledby', this.labelEl.id)
    } else if (this.originalSelect.getAttribute('aria-label')) {
      listbox.setAttribute('aria-label', this.originalSelect.getAttribute('aria-label'))
    }

    this.insertAfter(listbox, this.customSelect.el)
    this.customSelect.options = listbox

    if (this.options.search) {
      const status = document.createElement('div')
      status.classList.add('select-status')
      status.setAttribute('role', 'status')
      status.setAttribute('aria-live', 'polite')
      this.insertAfter(status, listbox)
      this.statusEl = status
    }

    this.renderOptions()
  }

  /** (Re)builds the listbox from the native <option>/<optgroup> elements. */
  renderOptions() {
    const listbox = this.customSelect.options
    const fragment = document.createDocumentFragment()
    this.items = []
    this.placeholder = this.findPlaceholder()

    Array.from(this.originalSelect.children).forEach((child, childIndex) => {
      if (child.tagName === 'OPTGROUP') {
        const group = document.createElement('ul')
        const groupLabel = document.createElement('li')
        const groupLabelId = `${this.id}-group-${childIndex}`
        group.setAttribute('role', 'group')
        group.setAttribute('aria-labelledby', groupLabelId)
        group.classList.add('select-group')
        groupLabel.id = groupLabelId
        groupLabel.setAttribute('role', 'presentation')
        groupLabel.classList.add('select-group-label')
        groupLabel.textContent = child.label
        group.appendChild(groupLabel)
        Array.from(child.children).forEach((option) => {
          if (option.tagName === 'OPTION') this.renderOption(option, group, child.disabled)
        })
        fragment.appendChild(group)
      } else if (child.tagName === 'OPTION' && child !== this.placeholder) {
        this.renderOption(child, fragment, false)
      }
    })

    if (this.options.search) {
      const empty = document.createElement('li')
      empty.classList.add('select-empty')
      empty.setAttribute('role', 'presentation')
      empty.textContent = this.options.noResultsText
      empty.hidden = true
      fragment.appendChild(empty)
      this.emptyEl = empty
    }

    // single DOM write: keeps large lists (thousands of options) fast to (re)build
    listbox.replaceChildren(fragment)
    this.customSelect.optionsItems = listbox.querySelectorAll('[role="option"]')

    const placeholderText = this.placeholder ? this.placeholder.textContent.trim() : ''
    if (this.options.search) {
      this.customSelect.el.placeholder = placeholderText
    } else {
      this.customSelect.el.dataset.placeholder = placeholderText
    }
  }

  renderOption(option, parent, groupDisabled) {
    const index = this.items.length
    const li = document.createElement('li')
    const label = option.textContent.trim()
    const disabled = option.disabled || groupDisabled

    li.id = `${this.id}-option-${index}`
    li.setAttribute('role', 'option')
    li.setAttribute('aria-selected', 'false')
    li.dataset.value = option.value
    li.dataset.index = String(index)
    li.textContent = label
    if (disabled) li.setAttribute('aria-disabled', 'true')
    if (option.hidden) li.hidden = true

    parent.appendChild(li)
    this.items.push({
      option,
      li,
      label,
      normalized: normalize(label),
      value: option.value,
      disabled,
      hidden: option.hidden,
    })
  }

  /** First option acting as placeholder: value="" (or legacy value="hide", or hidden). */
  findPlaceholder() {
    const first = this.originalSelect.firstElementChild
    if (!first || first.tagName !== 'OPTION') return null
    if (!(first.value === '' || first.value === 'hide' || first.hidden)) return null
    if (first.value !== '' && !warnedHidePlaceholder && typeof console !== 'undefined') {
      warnedHidePlaceholder = true
      console.warn(
        `Select: placeholder option with value="${first.value}" is deprecated, use value="" ` +
          'so native `required` validation recognises it as empty.'
      )
    }
    return first
  }

  findLabel() {
    const select = this.originalSelect
    if (select.labels && select.labels.length) return select.labels[0]
    if (select.id) {
      const label = Array.from(document.getElementsByTagName('label')).find((l) => l.htmlFor === select.id)
      if (label) return label
    }
    return select.closest('label')
  }

  setClearButton() {
    if (!this.options.clearable) return
    const button = document.createElement('button')
    button.type = 'button'
    button.classList.add('select-clear')
    button.setAttribute('aria-label', this.options.clearLabel)
    button.hidden = true
    this.customSelect.wrapper.classList.add('is-clearable')
    this.insertAfter(button, this.customSelect.el)
    this.clearButton = button
  }

  /**
   * When the browser supports both the Popover API and CSS anchor positioning,
   * render the list in the top layer, tethered to the control: it can no longer be
   * clipped by an `overflow: hidden` ancestor and flips above when space runs out.
   * Otherwise the list stays absolutely positioned (with a JS flip, see open()).
   */
  setPopover() {
    const supported =
      typeof HTMLElement !== 'undefined' &&
      Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover') &&
      cssSupports('position-area: block-end') &&
      cssSupports('width: anchor-size(width)')

    this._usePopover = supported
    if (!supported) return

    const anchorName = `--vs-anchor-${this.id.replace(/[^\w-]/g, '_')}`
    const listbox = this.customSelect.options
    listbox.setAttribute('popover', 'manual')
    this.customSelect.wrapper.style.setProperty('anchor-name', anchorName)
    listbox.style.setProperty('position-anchor', anchorName)
    this.customSelect.wrapper.classList.add('uses-popover')
  }

  // ---------------------------------------------------------------------------
  // Setup: native modes ("base-select" and "os")
  // ---------------------------------------------------------------------------

  initNative() {
    const select = this.originalSelect
    this.setWrapper()
    this.customSelect.wrapper.classList.add('is-native', `is-${this.mode}`)
    select.classList.add('select-native')
    this.customSelect.el = select
    this.placeholder = this.findPlaceholder()
    this.setClearButton()
    this.setCommonEvents()

    this.listen(select, 'change', () => {
      if (this._syncing) return
      this.renderNative()
      this.dispatch('vs:change', this.changeDetail())
    })

    this.renderNative()
    this.syncDisabled()
  }

  renderNative() {
    const select = this.originalSelect
    const option = select.options[select.selectedIndex]
    const hasValue = !!option && option !== this.placeholder
    this.selected = hasValue ? option.textContent.trim() : null
    this.customSelect.wrapper.classList.toggle('has-value', hasValue)
    if (this.clearButton) this.clearButton.hidden = !hasValue
    this.updateValidity()
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

  listen(target, type, handler, options = {}) {
    const opts = typeof options === 'boolean' ? { capture: options } : options
    target.addEventListener(type, handler, { ...opts, signal: this._abort.signal })
  }

  /** Listeners shared by every mode. */
  setCommonEvents() {
    const select = this.originalSelect

    if (this.clearButton) {
      this.listen(this.clearButton, 'click', () => {
        this.close()
        this.clear()
        this.focus()
      })
    }

    // Close on outside pointer interaction. Also the cleanup point for widgets
    // whose DOM was removed without destroy() (SPA frameworks): document-level
    // listeners would otherwise keep the instance and its nodes alive.
    this.listen(
      document,
      'pointerdown',
      (e) => {
        if (!this.customSelect.wrapper.isConnected) {
          this.destroy()
          return
        }
        if (!this.isOpen) return
        const path = e.composedPath ? e.composedPath() : []
        const inside = path.length
          ? path.includes(this.customSelect.wrapper)
          : this.customSelect.wrapper.contains(e.target)
        if (!inside) this.close()
      },
      true
    )
    this.listen(document, 'focusin', () => {
      if (!this.customSelect.wrapper.isConnected) this.destroy()
    })

    // Native validation: surface the error on the visible control.
    this.listen(select, 'invalid', () => {
      if (this.mode === 'custom') this.customSelect.el.setAttribute('aria-invalid', 'true')
      this.customSelect.wrapper.classList.add('is-invalid')
      if (this.mode === 'custom') this.focus()
    })

    // Form reset happens after the event, so defer the sync. Delegated on the
    // document so it keeps working if the select moves to another form.
    this.listen(document, 'reset', (e) => {
      if (e.target === select.form) setTimeout(() => this.syncFromNative(), 0)
    })

    // Options added/removed/changed, or select attributes changed.
    if (typeof MutationObserver !== 'undefined') {
      this._observer = new MutationObserver((mutations) => {
        // attribute changes on the <select> itself only need a state sync;
        // anything touching options/optgroups needs a rebuild
        const structural = mutations.some((m) => m.type !== 'attributes' || m.target !== select)
        if (structural) {
          this.refresh()
        } else {
          this.syncDisabled()
          this.syncAria()
          this.updateValidity()
        }
      })
      this._observer.observe(select, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['disabled', 'label', 'value', 'hidden', 'required', ...FORWARDED_ARIA],
      })
    }
  }

  setEvents() {
    const { el, options: listbox } = this.customSelect

    this.listen(el, 'click', () => {
      if (this.isDisabled()) return
      if (this.options.search && this.isOpen) return // keep typing
      this.toggle()
    })
    this.listen(el, 'keydown', (e) => this.onKeydown(e))

    if (this.options.search) {
      this.listen(el, 'input', () => this.onSearchInput())
    }

    // Keep focus on the combobox while interacting with the options. Only on
    // options: a mousedown on the list itself (its scrollbar) must keep its default.
    this.listen(listbox, 'mousedown', (e) => {
      if (e.target !== listbox) e.preventDefault()
    })
    // A scrollbar drag focuses the (tabindex=-1) list; send focus back.
    this.listen(listbox, 'focus', () => this.focus())
    this.listen(listbox, 'click', (e) => {
      const li = e.target.closest('[role="option"]')
      if (!li || !listbox.contains(li)) return
      const index = Number(li.dataset.index)
      if (this.items[index].disabled) return
      this.selectIndex(index)
      this.close()
      this.focus()
    })
    this.listen(listbox, 'mousemove', (e) => {
      const li = e.target.closest('[role="option"]')
      if (!li) return
      const index = Number(li.dataset.index)
      if (index !== this.activeIndex && !this.items[index].disabled) {
        this.setActive(index, { scroll: false })
      }
    })

    // Close when focus leaves the widget.
    this.listen(this.customSelect.wrapper, 'focusout', (e) => {
      if (!this.customSelect.wrapper.contains(e.relatedTarget)) {
        this.close()
      }
    })

    // Clicking the <label> should focus the custom control, not the hidden select.
    if (this.labelEl) {
      this.listen(this.labelEl, 'click', (e) => {
        if (e.target.closest('a, button, input, select, textarea')) return
        e.preventDefault()
        this.focus()
      })
    }

    // Native select changed by other code (e.g. a framework) -> reflect it.
    this.listen(this.originalSelect, 'change', () => {
      if (!this._syncing) this.syncFromNative()
    })

    this.setCommonEvents()
  }

  onKeydown(e) {
    if (this.isDisabled()) return
    const { key, altKey } = e
    const search = this.options.search

    if (!this.isOpen) {
      switch (key) {
        case 'ArrowDown':
        case 'ArrowUp':
          e.preventDefault()
          this.open()
          if (!altKey && this.activeIndex === -1) {
            this.setActive(key === 'ArrowDown' ? this.firstEnabled() : this.lastEnabled())
          }
          return
        case 'Enter':
        case ' ':
          if (search && key === ' ') return // let the user type a space
          e.preventDefault()
          this.open()
          return
        case 'Home':
        case 'End':
          if (search) return // caret movement in the input
          e.preventDefault()
          this.open()
          this.setActive(key === 'Home' ? this.firstEnabled() : this.lastEnabled())
          return
        case 'Escape':
          if (search && this.customSelect.el.value) {
            e.preventDefault()
            this.clearSearch()
          }
          return
        default:
          if (!search && isPrintableKey(e)) {
            e.preventDefault()
            this.typeahead(key, { select: true })
          }
          return
      }
    }

    switch (key) {
      case 'ArrowDown':
        e.preventDefault()
        this.setActive(this.nextEnabled(this.activeIndex, 1))
        return
      case 'ArrowUp':
        e.preventDefault()
        if (altKey) {
          this.commitActive()
          this.close()
        } else {
          this.setActive(this.nextEnabled(this.activeIndex, -1))
        }
        return
      case 'PageDown':
        e.preventDefault()
        this.setActive(this.nextEnabled(this.activeIndex, PAGE_STEP, true))
        return
      case 'PageUp':
        e.preventDefault()
        this.setActive(this.nextEnabled(this.activeIndex, -PAGE_STEP, true))
        return
      case 'Home':
      case 'End':
        if (search) return
        e.preventDefault()
        this.setActive(key === 'Home' ? this.firstEnabled() : this.lastEnabled())
        return
      case 'Enter':
        e.preventDefault()
        this.commitActive()
        this.close()
        return
      case ' ':
        if (search) return
        e.preventDefault()
        this.commitActive()
        this.close()
        return
      case 'Escape':
        e.preventDefault()
        this.close()
        return
      case 'Tab':
        this.commitActive()
        this.close()
        return
      default:
        if (!search && isPrintableKey(e)) {
          e.preventDefault()
          this.typeahead(key)
        }
    }
  }

  onSearchInput() {
    const query = normalize(this.customSelect.el.value)
    let firstMatch = -1
    let count = 0

    this.items.forEach((item, index) => {
      const match = !item.hidden && (!query || item.normalized.includes(query))
      if (item.li.hidden === match) item.li.hidden = !match // avoid needless DOM writes
      if (match) {
        count++
        if (firstMatch === -1 && !item.disabled) firstMatch = index
      }
    })

    // hide group headers whose options are all filtered out
    this.customSelect.options.querySelectorAll('[role="group"]').forEach((group) => {
      group.hidden = !group.querySelector('[role="option"]:not([hidden])')
    })

    if (this.emptyEl) this.emptyEl.hidden = count > 0
    this.announce(count ? this.options.resultsText(count) : this.options.noResultsText, { delay: true })

    if (!this.isOpen) this.open()
    this.setActive(firstMatch)
  }

  typeahead(char, { select = false } = {}) {
    const state = this._typeahead
    clearTimeout(state.timer)
    state.text += char.toLowerCase()
    state.timer = setTimeout(() => {
      state.text = ''
    }, TYPEAHEAD_DELAY)

    // same key repeated cycles through matches; otherwise search from current
    const allSame = state.text.split('').every((c) => c === state.text[0])
    const term = normalize(allSame ? state.text[0] : state.text)
    const start =
      this.activeIndex === -1 ? 0 : this.activeIndex + (allSame || state.text.length === 1 ? 1 : 0)
    const n = this.items.length

    for (let i = 0; i < n; i++) {
      const index = (start + i) % n
      const item = this.items[index]
      if (!item.disabled && !item.hidden && item.normalized.startsWith(term)) {
        this.setActive(index)
        if (select) this.selectIndex(index)
        return
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Navigation helpers
  // ---------------------------------------------------------------------------

  isNavigable(index) {
    const item = this.items[index]
    return !!item && !item.disabled && !item.li.hidden
  }

  firstEnabled() {
    return this.items.findIndex((_, i) => this.isNavigable(i))
  }

  lastEnabled() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.isNavigable(i)) return i
    }
    return -1
  }

  nextEnabled(from, step, clamp = false) {
    if (from === -1) return step > 0 ? this.firstEnabled() : this.lastEnabled()
    const dir = step > 0 ? 1 : -1
    let target = from
    let moved = 0
    for (let i = from + dir; i >= 0 && i < this.items.length; i += dir) {
      if (this.isNavigable(i)) {
        target = i
        moved++
        if (moved >= Math.abs(step)) break
      }
    }
    if (!clamp && moved === 0) return from
    return target
  }

  setActive(index, { scroll = true } = {}) {
    const prev = this.items[this.activeIndex]
    if (prev) prev.li.classList.remove('is-active')

    this.activeIndex = index
    const item = this.items[index]
    const combobox = this.customSelect.el

    if (!item) {
      combobox.removeAttribute('aria-activedescendant')
      return
    }

    item.li.classList.add('is-active')
    if (this.isOpen) combobox.setAttribute('aria-activedescendant', item.li.id)
    if (scroll && this.isOpen && typeof item.li.scrollIntoView === 'function') {
      item.li.scrollIntoView({ block: 'nearest' })
    }
  }

  commitActive() {
    if (this.isNavigable(this.activeIndex)) {
      this.selectIndex(this.activeIndex)
    } else if (this.options.search) {
      this.restoreSearchText()
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  get value() {
    return this.originalSelect.value
  }

  set value(value) {
    this.setValue(value)
  }

  isDisabled() {
    return this.originalSelect.disabled
  }

  /** Opens the list. In native modes, opens the browser picker when allowed (user activation). */
  open() {
    if (this.isDisabled()) return
    if (this.mode !== 'custom') {
      try {
        this.originalSelect.showPicker()
      } catch {
        // showPicker requires a user gesture; nothing to do otherwise
      }
      return
    }
    if (this.isOpen) return
    this.isOpen = true
    this.customSelect.wrapper.classList.add('active')
    this.customSelect.el.setAttribute('aria-expanded', 'true')

    const listbox = this.customSelect.options
    if (this._usePopover) {
      if (!listbox.matches(':popover-open')) listbox.showPopover()
    } else {
      this.updatePlacement()
    }

    const selectedIndex = this.items.findIndex((item) => item.option.selected)
    this.setActive(this.isNavigable(selectedIndex) ? selectedIndex : this.activeIndex)
    this.dispatch('vs:open')
  }

  close() {
    if (this.mode !== 'custom' || !this.isOpen) return
    this.isOpen = false
    this.customSelect.wrapper.classList.remove('active', 'is-flipped')
    this.customSelect.el.setAttribute('aria-expanded', 'false')
    this.customSelect.el.removeAttribute('aria-activedescendant')

    const listbox = this.customSelect.options
    if (this._usePopover && listbox.matches(':popover-open')) listbox.hidePopover()

    if (this.options.search) {
      this.resetFilter()
      this.restoreSearchText()
    }
    this.dispatch('vs:close')
  }

  toggle() {
    this.isOpen ? this.close() : this.open()
  }

  /**
   * Fallback placement (no anchor positioning): open the list above the control
   * when it does not fit below and there is more room above.
   */
  updatePlacement() {
    const { wrapper, options: listbox } = this.customSelect
    if (typeof window === 'undefined' || typeof wrapper.getBoundingClientRect !== 'function') return
    wrapper.classList.remove('is-flipped')
    const rect = wrapper.getBoundingClientRect()
    const listHeight = listbox.offsetHeight
    const viewport = window.innerHeight || document.documentElement.clientHeight
    const below = viewport - rect.bottom
    const above = rect.top
    if (listHeight > below && above > below) wrapper.classList.add('is-flipped')
  }

  focus() {
    this.customSelect.el.focus()
  }

  /**
   * Selects the option with the given value (`''` or the placeholder value clears).
   * @param {string} value
   * @param {{ silent?: boolean }} [opts] - silent: don't dispatch events
   * @returns {boolean} whether an option matched
   */
  setValue(value, { silent = false } = {}) {
    const wanted = String(value)
    if (this.placeholder && this.placeholder.value === wanted) {
      this.clear({ silent })
      return true
    }

    if (this.mode !== 'custom') {
      const option = Array.from(this.originalSelect.options).find(
        (o) =>
          o.value === wanted &&
          o !== this.placeholder &&
          !o.disabled &&
          !(o.parentElement && o.parentElement.disabled)
      )
      if (!option) return false
      const changed = !option.selected
      option.selected = true
      this.renderNative()
      if (changed && !silent) this.emitChange(option)
      return true
    }

    const index = this.items.findIndex((item) => item.value === wanted)
    if (index === -1) return false
    this.selectIndex(index, { silent })
    return true
  }

  /**
   * Resets the selection to the placeholder option (or to no selection when the
   * select has no placeholder).
   * @param {{ silent?: boolean }} [opts] - silent: don't dispatch events
   */
  clear({ silent = false } = {}) {
    const select = this.originalSelect
    const before = select.selectedIndex
    if (this.placeholder) this.placeholder.selected = true
    else select.selectedIndex = -1

    if (this.mode === 'custom') {
      this.render(-1)
      if (this.options.search) this.resetFilter()
    } else {
      this.renderNative()
    }
    if (!silent && select.selectedIndex !== before) this.emitChange(null)
  }

  /** Re-reads the native <select> (call after changing options without DOM mutations). */
  refresh() {
    if (this.mode !== 'custom') {
      this.placeholder = this.findPlaceholder()
      this.renderNative()
      this.syncDisabled()
      return
    }
    const wasOpen = this.isOpen
    this.isOpen = false
    this.renderOptions()
    this.syncFromNative()
    this.syncDisabled()
    this.syncAria()
    if (wasOpen) this.open()
  }

  /** Removes the custom UI and restores the native <select>. */
  destroy() {
    if (this._destroyed) return
    this._destroyed = true
    this.close()
    this._abort.abort()
    if (this._observer) this._observer.disconnect()
    clearTimeout(this._typeahead.timer)
    clearTimeout(this._announceTimer)

    const { wrapper } = this.customSelect
    const select = this.originalSelect
    select.classList.remove('select-hidden', 'select-native')
    select.removeAttribute('tabindex')
    select.removeAttribute('aria-hidden')
    // back to the prototype accessors
    ;(this._interceptedProps || []).forEach((prop) => delete select[prop])
    if (this._ownsValidity) select.setCustomValidity('')
    if (wrapper && wrapper.parentNode) {
      wrapper.parentNode.insertBefore(select, wrapper)
      wrapper.remove()
    }
    instances.delete(select)
  }

  // ---------------------------------------------------------------------------
  // State sync
  // ---------------------------------------------------------------------------

  selectIndex(index, { silent = false } = {}) {
    const item = this.items[index]
    if (!item || item.disabled) return

    const changed = !item.option.selected
    item.option.selected = true
    this.render(index)

    this.customSelect.el.removeAttribute('aria-invalid')
    this.customSelect.wrapper.classList.remove('is-invalid')

    if (changed && !silent) this.emitChange(item.option)
  }

  syncFromNative() {
    if (this.mode !== 'custom') {
      this.renderNative()
      return
    }
    const selectedOption = this.originalSelect.options[this.originalSelect.selectedIndex]
    const index = this.items.findIndex((item) => item.option === selectedOption)
    this.render(index)
  }

  syncDisabled() {
    const disabled = this.isDisabled()
    this.customSelect.wrapper.classList.toggle('is-disabled', disabled)
    if (this.clearButton) this.clearButton.disabled = disabled
    if (this.mode !== 'custom') return

    const el = this.customSelect.el
    if (disabled) {
      this.close()
      el.setAttribute('aria-disabled', 'true')
      if (this.options.search) el.disabled = true
      else el.tabIndex = -1
    } else {
      el.removeAttribute('aria-disabled')
      if (this.options.search) el.disabled = false
      else el.tabIndex = 0
    }
  }

  /** Reflects the item at `index` (or the placeholder when -1) in the custom UI. */
  render(index) {
    const item = this.items[index]
    const prev = this.items.find((it) => it.li.getAttribute('aria-selected') === 'true')
    if (prev && prev !== item) prev.li.setAttribute('aria-selected', 'false')
    if (item) item.li.setAttribute('aria-selected', 'true')

    this.selected = item ? item.label : null
    this.customSelect.wrapper.classList.toggle('has-value', !!item)
    if (this.clearButton) this.clearButton.hidden = !item

    if (this.options.search) {
      this.restoreSearchText()
    } else {
      const el = this.customSelect.el
      el.textContent = item ? item.label : el.dataset.placeholder || ''
      el.classList.toggle('is-placeholder', !item)
    }

    if (item) this.setActive(index, { scroll: false })
    else this.setActive(-1)

    this.updateValidity()
  }

  /**
   * Native `required` only treats an empty value as missing. A placeholder with a
   * non-empty value (legacy value="hide") would pass validation, so flag it ourselves.
   * Only clears a custom validity message this instance set, never one from user code.
   */
  updateValidity() {
    const select = this.originalSelect
    if (typeof select.setCustomValidity !== 'function') return

    const placeholderSelected =
      !!this.placeholder && this.placeholder.selected && this.placeholder.value !== ''
    const invalid = select.required && !select.disabled && placeholderSelected

    if (invalid) {
      select.setCustomValidity(this.options.requiredMessage)
      this._ownsValidity = true
    } else if (this._ownsValidity) {
      select.setCustomValidity('')
      this._ownsValidity = false
    }
  }

  restoreSearchText() {
    this.customSelect.el.value = this.selected || ''
  }

  clearSearch() {
    this.customSelect.el.value = ''
    this.resetFilter()
  }

  resetFilter() {
    this.items.forEach((item) => {
      if (item.li.hidden !== !!item.hidden) item.li.hidden = !!item.hidden
    })
    this.customSelect.options.querySelectorAll('[role="group"]').forEach((group) => {
      group.hidden = false
    })
    if (this.emptyEl) this.emptyEl.hidden = true
    this.announce('')
  }

  /**
   * Updates the live region. While typing, the announcement is debounced so screen
   * readers read the final count instead of one message per keystroke.
   */
  announce(message, { delay = false } = {}) {
    if (!this.statusEl) return
    clearTimeout(this._announceTimer)
    if (!delay) {
      this.statusEl.textContent = message
      return
    }
    this._announceTimer = setTimeout(() => {
      if (this.statusEl) this.statusEl.textContent = message
    }, ANNOUNCE_DELAY)
  }

  /** @returns {{ value: string, label: string, option: HTMLOptionElement | null }} */
  changeDetail() {
    const select = this.originalSelect
    const option = select.options[select.selectedIndex] || null
    const isPlaceholder = !option || option === this.placeholder
    return {
      value: select.value,
      label: isPlaceholder ? '' : option.textContent.trim(),
      option: isPlaceholder ? null : option,
    }
  }

  /**
   * Programmatic or custom-UI selection: dispatch what a user change on a native
   * <select> would (`input`, `change`), plus `vs:change` with details.
   */
  emitChange() {
    const detail = this.changeDetail()
    this._syncing = true
    try {
      this.originalSelect.dispatchEvent(new Event('input', { bubbles: true }))
      this.originalSelect.dispatchEvent(new CustomEvent('change', { bubbles: true, detail }))
    } finally {
      this._syncing = false
    }
    this.dispatch('vs:change', detail)
  }

  dispatch(type, detail = null) {
    this.originalSelect.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }))
  }

  // ---------------------------------------------------------------------------
  // DOM utils
  // ---------------------------------------------------------------------------

  insertAfter(newNode, existingNode) {
    existingNode.parentNode.insertBefore(newNode, existingNode.nextSibling)
  }

  wrap(el, wrapper) {
    el.parentNode.insertBefore(wrapper, el)
    wrapper.appendChild(el)
  }
}
