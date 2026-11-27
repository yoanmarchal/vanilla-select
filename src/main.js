/**
 * Vanilla Select
 *
 * Progressive enhancement of a native <select> into a styled, accessible
 * combobox (WAI-ARIA APG "select-only combobox", or "editable combobox with
 * list autocomplete" when search is enabled).
 *
 * The native <select> stays in the DOM and remains the source of truth for
 * forms: submission, `required` validation and form reset all keep working.
 */

const instances = new WeakMap()
let uid = 0

const DEFAULTS = {
  search: false,
  // text announced/shown when a search has no result
  noResultsText: 'No results',
  // validation message used when a required select still shows a placeholder
  // whose value is not empty (e.g. legacy value="hide")
  requiredMessage: 'Please select an item in the list.',
  // show a button that resets the selection to the placeholder
  clearable: false,
  clearLabel: 'Clear selection',
}

// ARIA attributes authored on the native <select> that must follow the visible control
const FORWARDED_ARIA = ['aria-describedby', 'aria-errormessage']

let warnedHidePlaceholder = false

const PAGE_STEP = 10
const TYPEAHEAD_DELAY = 500

const isPrintableKey = (e) =>
  e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey

const normalize = (str) =>
  String(str)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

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
    if (select.hasAttribute('data-search')) {
      this.options.search = true
    }
    if (select.hasAttribute('data-clearable')) {
      this.options.clearable = true
    }

    this.originalSelect = select
    this.id = select.id || `vanilla-select-${++uid}`
    this.selected = null // label of the selected option (kept for backward compatibility)
    this.isOpen = false
    this.items = [] // [{ option, li, label, value, disabled }]
    this.activeIndex = -1
    this.customSelect = {
      wrapper: null, // wrapper element
      el: null, // combobox element (span-like div, or input when searching)
      options: null, // listbox element
      optionsItems: null, // NodeList of rendered options
    }

    this._typeahead = { text: '', timer: null }
    this._abort = new AbortController() // removes every listener at once on destroy()
    this._syncing = false

    instances.set(select, this)
    this.init()
  }

  /** Returns the instance attached to a <select>, if any. */
  static getInstance(el) {
    return instances.get(el) || null
  }

  // ---------------------------------------------------------------------------
  // Setup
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
    listbox.textContent = ''
    this.items = []
    this.placeholder = null

    const children = Array.from(this.originalSelect.children)
    children.forEach((child, childIndex) => {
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
        listbox.appendChild(group)
      } else if (child.tagName === 'OPTION') {
        if (childIndex === 0 && this.isPlaceholder(child)) {
          this.placeholder = child
          if (child.value !== '' && !warnedHidePlaceholder && typeof console !== 'undefined') {
            warnedHidePlaceholder = true
            console.warn(
              `Select: placeholder option with value="${child.value}" is deprecated, use value="" ` +
                'so native `required` validation recognises it as empty.'
            )
          }
          return
        }
        this.renderOption(child, listbox, false)
      }
    })

    if (this.options.search) {
      const empty = document.createElement('li')
      empty.classList.add('select-empty')
      empty.setAttribute('role', 'presentation')
      empty.textContent = this.options.noResultsText
      empty.hidden = true
      listbox.appendChild(empty)
      this.emptyEl = empty
    }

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
    // `rel` kept for backward compatibility with existing styles/scripts
    li.setAttribute('rel', option.value)
    li.textContent = label
    if (disabled) li.setAttribute('aria-disabled', 'true')
    if (option.hidden) li.hidden = true

    parent.appendChild(li)
    this.items.push({ option, li, label, value: option.value, disabled, hidden: option.hidden })
  }

  isPlaceholder(option) {
    return option.value === '' || option.value === 'hide' || option.hidden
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

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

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
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('position-area: block-end') &&
      CSS.supports('width: anchor-size(width)')

    this._usePopover = supported
    if (!supported) return

    const anchorName = `--vs-anchor-${this.id.replace(/[^\w-]/g, '_')}`
    const listbox = this.customSelect.options
    listbox.setAttribute('popover', 'manual')
    this.customSelect.wrapper.style.setProperty('anchor-name', anchorName)
    listbox.style.setProperty('position-anchor', anchorName)
    this.customSelect.wrapper.classList.add('uses-popover')
  }

  listen(target, type, handler, options = {}) {
    const opts = typeof options === 'boolean' ? { capture: options } : options
    target.addEventListener(type, handler, { ...opts, signal: this._abort.signal })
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

    // Keep focus on the combobox while interacting with the list.
    this.listen(listbox, 'mousedown', (e) => e.preventDefault())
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
    this._onDocumentPointer = (e) => {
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
    }
    this.listen(document, 'pointerdown', this._onDocumentPointer, true)
    this.listen(document, 'focusin', () => {
      if (!this.customSelect.wrapper.isConnected) this.destroy()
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

    // Native validation: surface the error on the visible control.
    this.listen(this.originalSelect, 'invalid', () => {
      this.customSelect.el.setAttribute('aria-invalid', 'true')
      this.customSelect.wrapper.classList.add('is-invalid')
      this.focus()
    })

    const form = this.originalSelect.form
    if (form) {
      // reset happens after the event, so defer the sync
      this.listen(form, 'reset', () => setTimeout(() => this.syncFromNative(), 0))
    }

    // Options added/removed/changed, or select enabled/disabled.
    if (typeof MutationObserver !== 'undefined') {
      this._observer = new MutationObserver((mutations) => {
        // attribute changes on the <select> itself only need a state sync;
        // anything touching options/optgroups needs a rebuild
        const structural = mutations.some((m) => m.type !== 'attributes' || m.target !== this.originalSelect)
        if (structural) {
          this.refresh()
        } else {
          this.syncDisabled()
          this.syncAria()
          this.updateValidity()
        }
      })
      this._observer.observe(this.originalSelect, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['disabled', 'label', 'value', 'hidden', 'required', ...FORWARDED_ARIA],
      })
    }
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
      const match = !item.hidden && (!query || normalize(item.label).includes(query))
      item.li.hidden = !match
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
    this.announce(count ? `${count} result${count > 1 ? 's' : ''}` : this.options.noResultsText)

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
    const term = allSame ? state.text[0] : state.text
    const start = this.activeIndex === -1 ? 0 : this.activeIndex + (allSame || state.text.length === 1 ? 1 : 0)
    const n = this.items.length

    for (let i = 0; i < n; i++) {
      const index = (start + i) % n
      const item = this.items[index]
      if (!item.disabled && !item.hidden && normalize(item.label).startsWith(normalize(term))) {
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

  open() {
    if (this.isOpen || this.isDisabled()) return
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
  }

  close() {
    if (!this.isOpen) return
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

  /** @deprecated use toggle() */
  toggleActiveClass() {
    this.toggle()
  }

  focus() {
    this.customSelect.el.focus()
  }

  /**
   * Selects the option with the given value.
   * @param {string} value
   * @param {{ silent?: boolean }} [opts] - silent: don't dispatch events
   * @returns {boolean} whether an option matched
   */
  setValue(value, { silent = false } = {}) {
    const index = this.items.findIndex((item) => item.value === String(value))
    if (index === -1) {
      if (this.placeholder && this.placeholder.value === String(value)) {
        this.clear({ silent })
        return true
      }
      return false
    }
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
    const before = select.value
    if (this.placeholder) this.placeholder.selected = true
    else select.selectedIndex = -1
    this.render(-1)
    if (this.options.search) this.resetFilter()
    if (!silent && select.value !== before) this.emit('change', '')
  }

  /** Rebuilds the custom options from the native <select> (call after changing options). */
  refresh() {
    const wasOpen = this.isOpen
    this.renderOptions()
    this.syncFromNative()
    this.syncDisabled()
    this.syncAria()
    if (wasOpen) {
      this.isOpen = false
      this.open()
    }
  }

  /** Removes the custom UI and restores the native <select>. */
  destroy() {
    if (this._destroyed) return
    this._destroyed = true
    this.close()
    this._abort.abort()
    if (this._observer) this._observer.disconnect()
    clearTimeout(this._typeahead.timer)

    const { wrapper } = this.customSelect
    const select = this.originalSelect
    select.classList.remove('select-hidden')
    select.removeAttribute('tabindex')
    select.removeAttribute('aria-hidden')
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

    const changed = !item.option.selected || this.originalSelect.value !== item.value
    item.option.selected = true
    this.render(index)

    this.customSelect.el.removeAttribute('aria-invalid')
    this.customSelect.wrapper.classList.remove('is-invalid')

    if (changed && !silent) this.emit('change', item.label)
  }

  syncFromNative() {
    const selectedOption = this.originalSelect.options[this.originalSelect.selectedIndex]
    const index = this.items.findIndex((item) => item.option === selectedOption)
    this.render(index)
  }

  syncDisabled() {
    const disabled = this.isDisabled()
    const el = this.customSelect.el
    this.customSelect.wrapper.classList.toggle('is-disabled', disabled)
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

  /** Reflects the item at `index` (or the placeholder when -1) in the UI. */
  render(index) {
    const item = this.items[index]
    this.items.forEach((it, i) => it.li.setAttribute('aria-selected', String(i === index)))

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
      item.li.hidden = !!item.hidden
    })
    this.customSelect.options.querySelectorAll('[role="group"]').forEach((group) => {
      group.hidden = false
    })
    if (this.emptyEl) this.emptyEl.hidden = true
    this.announce('')
  }

  announce(message) {
    if (this.statusEl) this.statusEl.textContent = message
  }

  emit(eventName, data) {
    this._syncing = true
    try {
      // keep native listeners (frameworks, form libs) in sync
      this.originalSelect.dispatchEvent(new Event('input', { bubbles: true }))
      // `detail` is the selected label (backward compatible)
      this.originalSelect.dispatchEvent(new CustomEvent(eventName, { bubbles: true, detail: data }))
    } finally {
      this._syncing = false
    }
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
