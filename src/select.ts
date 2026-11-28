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

// -----------------------------------------------------------------------------
// Public types
// -----------------------------------------------------------------------------

export interface SelectOptions {
  /** Editable combobox with list filtering (also `data-search`). Default `false`. */
  search?: boolean
  /** Button that resets the selection to the placeholder (also `data-clearable`). Default `false`. */
  clearable?: boolean
  /**
   * `'auto'`: use a native `appearance: base-select` <select> where supported (not with search).
   * Default `false` (always the custom combobox).
   */
  native?: false | 'auto'
  /** Keep the operating system picker on touch devices (`pointer: coarse`), not with search. Default `false`. */
  nativeOnTouch?: boolean
  /** Shown/announced when a search matches nothing. Default `'No results'`. */
  noResultsText?: string
  /** Announced while filtering. Default English plural (`'1 result'`, `'3 results'`). */
  resultsText?: (count: number) => string
  /** Accessible name of the clear button. Default `'Clear selection'`. */
  clearLabel?: string
  /** Validation message for a required select whose placeholder has a non-empty value. */
  requiredMessage?: string
  /**
   * Delay in ms before filtering while typing (search mode). Default `0` (filter on every
   * keystroke). Useful for very large lists.
   */
  searchDebounce?: number
  /**
   * Remote search: called with the typed text, returns the options to show (they replace
   * the previous results). Enables search mode. `signal` aborts when a newer query starts
   * or the list closes; pass it to `fetch`. Reject/throw to show `errorText`.
   * The selected option is kept in the native <select> so the form value survives new results.
   */
  loadOptions?: ((query: string, context: { signal: AbortSignal }) => Promise<SelectRemoteOption[]>) | null
  /** Remote search: minimum trimmed query length before `loadOptions` is called. Default `1`. */
  minQueryLength?: number
  /** Remote search: shown and announced while waiting for results. Default `'Loading…'`. */
  loadingText?: string
  /** Remote search: shown and announced when `loadOptions` fails. Default `'Could not load results'`. */
  errorText?: string
  /** Remote search: shown while the query is too short. Default `'Type at least N characters'`. */
  minQueryText?: (min: number) => string
  /** Wrap from the last option to the first (and back) with the arrow keys. Default `false`. */
  loop?: boolean
  /**
   * Local search matching: `'contains'` (default), `'startsWith'`, or a function
   * `(option, query) => boolean` (`query` is the trimmed typed text). Ignored with `loadOptions`.
   */
  filter?: SelectFilter
  /**
   * Logs every `vs:*` event with its reason and source: `true` uses `console.debug`, a function
   * receives `(type, detail)`. Default `false`.
   */
  debug?: boolean | ((type: string, detail: unknown) => void)
  /** `<select multiple>`: maximum number of selected options, `0` for no limit. Default `0`. */
  maxSelected?: number
  /** `<select multiple>`: text of the select-only control when options are selected. Default `'N selected'`. */
  selectedText?: (count: number) => string
  /** `<select multiple>`: accessible name of a chip's remove button. Default `'Remove <label>'`. */
  removeLabel?: (label: string) => string
  /** `<select multiple>`: accessible name of the list of chips. Default `'Selected'`. */
  selectedListLabel?: string
}

/** Local search matching (see the `filter` option). */
export type SelectFilter =
  | 'contains'
  | 'startsWith'
  | ((option: { value: string; label: string; option: HTMLOptionElement }, query: string) => boolean)

/** What caused a change or an open/close. */
export type SelectChangeReason =
  | 'item-press'
  | 'keyboard-select'
  | 'tab'
  | 'typeahead'
  | 'clear-press'
  | 'chip-remove'
  | 'native'
  | 'programmatic'
  | 'trigger-press'
  | 'keyboard'
  | 'typing'
  | 'escape-key'
  | 'outside-press'
  | 'focus-out'
  | 'item-select'
  | 'disabled'
  | 'empty-query'
  | 'destroy'

/** The input that caused it. `agent` is set by `setValue(v, { source: 'agent' })`. */
export type SelectChangeSource = 'keyboard' | 'mouse' | 'touch' | 'pen' | 'programmatic' | 'agent' | 'unknown'

/** Options of `setValue()` and `clear()`. */
export interface SelectSetOptions {
  /** Don't dispatch any event. */
  silent?: boolean
  /** Reported as `source` in the events. Default `'programmatic'`. */
  source?: 'programmatic' | 'agent'
}

/** An option returned by `loadOptions`. */
export interface SelectRemoteOption {
  value: string
  label: string
  /** Extra values stored as `data-*` attributes on the <option> and passed in `vs:change`. */
  data?: Record<string, string | number>
}

export interface SelectChangeDetail {
  value: string
  /** Label of the selected option, `''` for the placeholder / no selection. */
  label: string
  /** Selected option, `null` for the placeholder / no selection. */
  option: HTMLOptionElement | null
  /** The option's `data-*` attributes (e.g. `data` from `loadOptions`), `{}` when empty. */
  data: Record<string, string>
  /** Every selected value, in option order (one at most for a single select). */
  values: string[]
  /** Labels of the selected options, in the same order as `values`. */
  labels: string[]
  /** Value before the change. */
  previousValue: string
  /** Values before the change. */
  previousValues: string[]
  /** What caused the change. */
  reason: SelectChangeReason
  /** The input that caused it. */
  source: SelectChangeSource
}

/** Detail of `vs:open` and `vs:close`. */
export interface SelectOpenChangeDetail {
  open: boolean
  reason: SelectChangeReason
  source: SelectChangeSource
}

/** Serializable state returned by `snapshot()` (for tools and agents). */
export interface SelectSnapshot {
  id: string
  mode: SelectMode
  name: string
  value: string
  /** Every selected value (`<select multiple>` can have several). */
  values: string[]
  label: string | null
  multiple: boolean
  open: boolean
  disabled: boolean
  required: boolean
  invalid: boolean
  loading: boolean
  /** Text typed in the search input, `null` without search. */
  query: string | null
  /** The keyboard/hover active option while the list is open. */
  highlighted: { value: string; label: string } | null
  /** Every option except the placeholder and hidden ones, in order. */
  options: Array<{ value: string; label: string; disabled: boolean; selected: boolean; group: string | null }>
}

export type SelectMode = 'custom' | 'base-select' | 'os'

export interface SelectElements {
  /** Wrapper element (carries the theme custom properties). */
  wrapper: HTMLDivElement
  /** Focusable control: the combobox (custom mode) or the <select> (native modes). */
  el: HTMLElement
  /** Listbox (custom mode only). */
  options: HTMLUListElement | null
  /** Rendered options (custom mode only). */
  optionsItems: NodeListOf<HTMLLIElement> | null
  /** List of chips for the selected options (`<select multiple>`, custom mode only). */
  chips: HTMLUListElement | null
}

declare global {
  interface HTMLElementEventMap {
    'vs:beforechange': CustomEvent<SelectChangeDetail>
    'vs:change': CustomEvent<SelectChangeDetail>
    'vs:open': CustomEvent<SelectOpenChangeDetail>
    'vs:close': CustomEvent<SelectOpenChangeDetail>
  }
}

// -----------------------------------------------------------------------------
// Internals
// -----------------------------------------------------------------------------

interface Item {
  option: HTMLOptionElement
  li: HTMLLIElement
  label: string
  normalized: string
  value: string
  disabled: boolean
  hidden: boolean
}

const instances = new WeakMap<HTMLSelectElement, Select>()
let uid = 0

const pluralRules = typeof Intl !== 'undefined' ? new Intl.PluralRules('en') : null

const DEFAULTS: Required<SelectOptions> = {
  search: false,
  clearable: false,
  native: false,
  nativeOnTouch: false,
  noResultsText: 'No results',
  resultsText: (count) =>
    `${count} ${pluralRules && pluralRules.select(count) === 'one' ? 'result' : 'results'}`,
  clearLabel: 'Clear selection',
  requiredMessage: 'Please select an item in the list.',
  searchDebounce: 0,
  loadOptions: null,
  minQueryLength: 1,
  loadingText: 'Loading…',
  errorText: 'Could not load results',
  minQueryText: (min) => `Type at least ${min} characters`,
  loop: false,
  filter: 'contains',
  debug: false,
  maxSelected: 0,
  selectedText: (count) => `${count} selected`,
  removeLabel: (label) => `Remove ${label}`,
  selectedListLabel: 'Selected',
}

interface Context {
  reason: SelectChangeReason
  source: SelectChangeSource
}

type SelectSelectionDetail = Pick<
  SelectChangeDetail,
  'value' | 'label' | 'option' | 'data' | 'values' | 'labels'
>

const PROGRAMMATIC: Context = { reason: 'programmatic', source: 'programmatic' }

/** The input behind an event: keyboard, the pointer type, or unknown. */
const sourceOf = (event: Event | null): SelectChangeSource => {
  if (!event) return 'programmatic'
  if (event.type.startsWith('key')) return 'keyboard'
  const pointerType = (event as PointerEvent).pointerType
  if (pointerType === 'mouse' || pointerType === 'touch' || pointerType === 'pen') return pointerType
  if (/^(click|mouse|pointer)/.test(event.type)) return 'mouse'
  return 'unknown'
}

/** Sets or removes a boolean data attribute (`data-open`, `data-selected`...). */
const flag = (el: Element | null | undefined, name: string, on: boolean): void => {
  el?.toggleAttribute(`data-${name}`, on)
}

// ARIA attributes authored on the native <select> that must follow the visible control
const FORWARDED_ARIA = ['aria-describedby', 'aria-errormessage']

let warnedHidePlaceholder = false

const PAGE_STEP = 10
const TYPEAHEAD_DELAY = 500
const ANNOUNCE_DELAY = 400

// -----------------------------------------------------------------------------
// Document listeners shared by all instances of a document
// -----------------------------------------------------------------------------
// Each instance needs to know about pointerdown (outside click), focusin (DOM removed
// without destroy()) and reset (form reset). Installing those on the document once per
// document, instead of once per instance, keeps pages with many selects cheap: three
// listeners in total, removed when the last instance of that document is destroyed.

interface DocumentHandlers {
  pointerdown: (e: PointerEvent) => void
  focusin: () => void
  reset: (e: Event) => void
}

interface DocumentHub {
  handlers: Map<object, DocumentHandlers>
  abort: AbortController
}

const hubs = new WeakMap<Document, DocumentHub>()

const attachToDocument = (doc: Document, owner: object, handlers: DocumentHandlers): void => {
  let hub = hubs.get(doc)
  if (!hub) {
    const created: DocumentHub = { handlers: new Map(), abort: new AbortController() }
    // snapshot: a handler may destroy its instance (and detach) while we iterate
    const each = (fn: (h: DocumentHandlers) => void): void => {
      for (const h of Array.from(created.handlers.values())) fn(h)
    }
    const { signal } = created.abort
    doc.addEventListener('pointerdown', (e) => each((h) => h.pointerdown(e)), { capture: true, signal })
    doc.addEventListener('focusin', () => each((h) => h.focusin()), { signal })
    doc.addEventListener('reset', (e) => each((h) => h.reset(e)), { signal })
    hubs.set(doc, created)
    hub = created
  }
  hub.handlers.set(owner, handlers)
}

const detachFromDocument = (doc: Document, owner: object): void => {
  const hub = hubs.get(doc)
  if (!hub) return
  hub.handlers.delete(owner)
  if (hub.handlers.size === 0) {
    hub.abort.abort()
    hubs.delete(doc)
  }
}

const isPrintableKey = (e: KeyboardEvent): boolean =>
  e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey

const normalize = (str: string): string =>
  String(str).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

const cssSupports = (property: string, value?: string): boolean =>
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  (value === undefined ? CSS.supports(property) : CSS.supports(property, value))

const matchesMedia = (query: string): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches

const optionLabel = (option: HTMLOptionElement): string => (option.textContent ?? '').trim()

export default class Select {
  readonly options!: Required<SelectOptions>
  readonly originalSelect!: HTMLSelectElement
  readonly id!: string
  readonly mode!: SelectMode
  readonly customSelect!: SelectElements
  /** Whether the native select is `multiple`. */
  readonly multiple!: boolean

  private selectedLabel: string | null = null
  private openState = false
  private items: Item[] = []
  private placeholder: HTMLOptionElement | null = null
  private activeIndex = -1
  private labelEl: HTMLLabelElement | null = null
  private statusEl: HTMLDivElement | null = null
  private emptyEl: HTMLLIElement | null = null
  private clearButton: HTMLButtonElement | null = null
  private observer: MutationObserver | null = null
  private typeaheadState: { text: string; timer: ReturnType<typeof setTimeout> | undefined } = {
    text: '',
    timer: undefined,
  }
  private announceTimer: ReturnType<typeof setTimeout> | undefined
  private searchTimer: ReturnType<typeof setTimeout> | undefined
  /** In-flight `loadOptions` call (remote search), aborted by newer queries. */
  private loadController: AbortController | null = null
  private abort: AbortController = new AbortController() // removes every listener at once on destroy()
  private syncing = false
  private destroyed = false
  private usePopover = false
  private ownsValidity = false
  private interceptedProps: Array<'value' | 'selectedIndex'> = []
  /** Why the current change/open/close happens (set by the event handlers). */
  private context: Context | null = null
  /** Text of the placeholder option, shown by the select-only control when nothing is selected. */
  private placeholderText = ''
  /** Value rendered last, reported as `previousValue`. */
  private renderedValue = ''
  /** Values rendered last, reported as `previousValues`. */
  private renderedValues: string[] = []

  /**
   * @param el - a <select> element or a CSS selector matching one
   * @param options - see {@link SelectOptions}
   */
  constructor(el: HTMLSelectElement | string, options: SelectOptions = {}) {
    const select = typeof el === 'string' ? document.querySelector(el) : el

    if (!select || select.tagName !== 'SELECT') {
      throw new TypeError('Select: expected a <select> element or a selector matching one.')
    }
    const nativeSelect = select as HTMLSelectElement

    // Initialising the same element twice returns the existing instance
    // instead of building a second widget on top of the first one.
    const existing = instances.get(nativeSelect)
    if (existing) return existing

    this.options = { ...DEFAULTS, ...options }
    if (nativeSelect.hasAttribute('data-search')) this.options.search = true
    if (nativeSelect.hasAttribute('data-clearable')) this.options.clearable = true
    if (this.options.loadOptions) this.options.search = true

    this.originalSelect = nativeSelect
    this.multiple = nativeSelect.multiple
    this.id = nativeSelect.id || `vanilla-select-${++uid}`
    this.mode = this.resolveMode()
    this.customSelect = {
      wrapper: document.createElement('div'),
      el: nativeSelect,
      options: null,
      optionsItems: null,
      chips: null,
    }

    instances.set(nativeSelect, this)
    if (this.mode === 'custom') this.init()
    else this.initNative()
    this.interceptNativeSetters()
  }

  /** Instance attached to a <select>, if any. */
  static getInstance(el: HTMLSelectElement): Select | null {
    return instances.get(el) ?? null
  }

  /**
   * Label of the selected option, `null` for the placeholder. With `<select multiple>`, the
   * labels of every selected option joined with `', '`.
   */
  get selected(): string | null {
    return this.selectedLabel
  }

  /** Every selected value, in option order (`[]` for none; one at most for a single select). */
  get values(): string[] {
    return this.selectedOptions().map((o) => o.value)
  }

  /** Whether the list is open (custom mode). */
  get isOpen(): boolean {
    return this.openState
  }

  // ---------------------------------------------------------------------------
  // Typed accessors for the custom-mode elements
  // ---------------------------------------------------------------------------

  private get listbox(): HTMLUListElement {
    return this.customSelect.options as HTMLUListElement
  }

  /** The search input (custom mode with `search`). */
  private get input(): HTMLInputElement {
    return this.customSelect.el as HTMLInputElement
  }

  private resolveMode(): SelectMode {
    const { search, native, nativeOnTouch } = this.options
    if (search) return 'custom'
    if (nativeOnTouch && matchesMedia('(pointer: coarse)')) return 'os'
    // the customizable select does not support `multiple`
    if (native === 'auto' && !this.multiple && cssSupports('appearance', 'base-select')) return 'base-select'
    return 'custom'
  }

  /**
   * `select.value = x` or `select.selectedIndex = n` from user code fires no event on a
   * native <select>, so the UI would not follow. Wrap those two setters on this element
   * only (own properties delegating to the prototype) to re-render after the write.
   * Like the native behaviour, no event is dispatched. Undone by destroy().
   */
  private interceptNativeSetters(): void {
    const select = this.originalSelect
    const onWrite = (): void => {
      if (!this.destroyed && !this.syncing) this.syncFromNative()
    }
    for (const prop of ['value', 'selectedIndex'] as const) {
      let proto: object | null = Object.getPrototypeOf(select)
      let desc: PropertyDescriptor | undefined
      while (proto && !(desc = Object.getOwnPropertyDescriptor(proto, prop)))
        proto = Object.getPrototypeOf(proto)
      const { get, set } = desc ?? {}
      if (!get || !set) continue
      Object.defineProperty(select, prop, {
        configurable: true,
        enumerable: desc?.enumerable,
        get(this: HTMLSelectElement) {
          return get.call(this)
        },
        set(this: HTMLSelectElement, v: unknown) {
          set.call(this, v)
          onWrite()
        },
      })
      this.interceptedProps.push(prop)
    }
  }

  // ---------------------------------------------------------------------------
  // Setup: custom mode
  // ---------------------------------------------------------------------------

  private init(): void {
    this.originalSelect.classList.add('select-hidden')
    this.originalSelect.setAttribute('tabindex', '-1')
    this.originalSelect.setAttribute('aria-hidden', 'true')

    this.setWrapper()
    this.setStyledSelect()
    this.setChips()
    this.setStyledOption()
    this.setClearButton()
    this.setPopover()
    this.setEvents()
    this.syncFromNative()
    this.syncDisabled()
  }

  private setWrapper(): void {
    const { wrapper } = this.customSelect
    wrapper.id = `${this.id}-select`
    wrapper.classList.add('select')
    wrapper.dataset.slot = 'root'
    wrapper.dataset.mode = this.mode
    if (this.multiple) {
      wrapper.classList.add('is-multiple')
      flag(wrapper, 'multiple', true)
    }
    if (this.mode === 'custom') {
      this.originalSelect.dataset.slot = 'native'
      flag(wrapper, 'closed', true)
    } else {
      this.originalSelect.dataset.slot = 'trigger'
    }
    this.wrap(this.originalSelect, wrapper)
  }

  private setStyledSelect(): void {
    const { search } = this.options
    const combobox: HTMLDivElement | HTMLInputElement = document.createElement(search ? 'input' : 'div')
    const listboxId = `${this.id}-listbox`

    combobox.id = `${this.id}-combobox`
    combobox.classList.add('select-styled')
    combobox.dataset.slot = search ? 'input' : 'trigger'
    flag(combobox, 'closed', true)
    combobox.setAttribute('role', 'combobox')
    combobox.setAttribute('aria-controls', listboxId)
    combobox.setAttribute('aria-expanded', 'false')
    combobox.setAttribute('aria-haspopup', 'listbox')

    if (search) {
      const input = combobox as HTMLInputElement
      input.type = 'text'
      input.autocomplete = 'off'
      input.spellcheck = false
      input.setAttribute('aria-autocomplete', 'list')
    } else {
      combobox.tabIndex = 0
    }

    this.labelEl = this.findLabel()
    const ariaLabel = this.originalSelect.getAttribute('aria-label')
    if (this.labelEl) {
      if (!this.labelEl.id) this.labelEl.id = `${this.id}-label`
      combobox.setAttribute('aria-labelledby', this.labelEl.id)
    } else if (ariaLabel) {
      combobox.setAttribute('aria-label', ariaLabel)
    }

    this.insertAfter(combobox, this.originalSelect)
    this.customSelect.el = combobox
    this.syncAria()
  }

  /** Mirrors required state and help/error references from the native select. */
  private syncAria(): void {
    if (this.mode !== 'custom') return
    const select = this.originalSelect
    const { el } = this.customSelect

    if (select.required) el.setAttribute('aria-required', 'true')
    else el.removeAttribute('aria-required')

    for (const name of FORWARDED_ARIA) {
      const value = select.getAttribute(name)
      if (value) el.setAttribute(name, value)
      else el.removeAttribute(name)
    }
  }

  private setStyledOption(): void {
    const listbox = document.createElement('ul')
    listbox.id = `${this.id}-listbox`
    listbox.classList.add('select-options')
    listbox.dataset.slot = 'list'
    listbox.setAttribute('role', 'listbox')
    if (this.multiple) listbox.setAttribute('aria-multiselectable', 'true')
    listbox.tabIndex = -1
    const ariaLabel = this.originalSelect.getAttribute('aria-label')
    if (this.labelEl) {
      listbox.setAttribute('aria-labelledby', this.labelEl.id)
    } else if (ariaLabel) {
      listbox.setAttribute('aria-label', ariaLabel)
    }

    this.insertAfter(listbox, this.customSelect.el)
    this.customSelect.options = listbox

    if (this.options.search) {
      const status = document.createElement('div')
      status.classList.add('select-status')
      status.dataset.slot = 'status'
      status.setAttribute('role', 'status')
      status.setAttribute('aria-live', 'polite')
      this.insertAfter(status, listbox)
      this.statusEl = status
    }

    this.renderOptions()
  }

  /** (Re)builds the listbox from the native <option>/<optgroup> elements. */
  private renderOptions(): void {
    const fragment = document.createDocumentFragment()
    this.items = []
    this.placeholder = this.findPlaceholder()

    Array.from(this.originalSelect.children).forEach((child, childIndex) => {
      if (child.tagName === 'OPTGROUP') {
        const optgroup = child as HTMLOptGroupElement
        const group = document.createElement('ul')
        const groupLabel = document.createElement('li')
        const groupLabelId = `${this.id}-group-${childIndex}`
        group.setAttribute('role', 'group')
        group.setAttribute('aria-labelledby', groupLabelId)
        group.classList.add('select-group')
        group.dataset.slot = 'group'
        groupLabel.id = groupLabelId
        groupLabel.dataset.slot = 'group-label'
        groupLabel.setAttribute('role', 'presentation')
        groupLabel.classList.add('select-group-label')
        groupLabel.textContent = optgroup.label
        group.appendChild(groupLabel)
        for (const option of Array.from(optgroup.children)) {
          if (option.tagName === 'OPTION')
            this.renderOption(option as HTMLOptionElement, group, optgroup.disabled)
        }
        fragment.appendChild(group)
      } else if (child.tagName === 'OPTION' && child !== this.placeholder) {
        this.renderOption(child as HTMLOptionElement, fragment, false)
      }
    })

    if (this.options.search) {
      const empty = document.createElement('li')
      empty.classList.add('select-empty')
      empty.dataset.slot = 'empty'
      empty.setAttribute('role', 'presentation')
      empty.textContent = this.options.noResultsText
      empty.hidden = true
      fragment.appendChild(empty)
      this.emptyEl = empty
    }

    // single DOM write: keeps large lists (thousands of options) fast to (re)build
    this.listbox.replaceChildren(fragment)
    this.customSelect.optionsItems = this.listbox.querySelectorAll<HTMLLIElement>('[role="option"]')

    this.placeholderText = this.placeholder ? optionLabel(this.placeholder) : ''
    if (this.options.search) this.input.placeholder = this.placeholderText
  }

  private renderOption(option: HTMLOptionElement, parent: Node, groupDisabled: boolean): void {
    const index = this.items.length
    const li = document.createElement('li')
    const label = optionLabel(option)
    const disabled = option.disabled || groupDisabled

    li.id = `${this.id}-option-${index}`
    li.setAttribute('role', 'option')
    li.setAttribute('aria-selected', 'false')
    li.dataset.value = option.value
    li.dataset.index = String(index)
    li.dataset.slot = 'item'
    li.textContent = label
    if (disabled) {
      li.setAttribute('aria-disabled', 'true')
      flag(li, 'disabled', true)
    }
    if (option.hidden) li.hidden = true

    parent.appendChild(li)
    this.items.push({
      option,
      li,
      label,
      normalized: normalize(label),
      value: option.value,
      disabled,
      hidden: !!option.hidden,
    })
  }

  /** First option acting as placeholder: value="" (or legacy value="hide", or hidden). */
  private findPlaceholder(): HTMLOptionElement | null {
    const firstChild = this.originalSelect.firstElementChild
    if (!firstChild || firstChild.tagName !== 'OPTION') return null
    const first = firstChild as HTMLOptionElement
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

  private findLabel(): HTMLLabelElement | null {
    const select = this.originalSelect
    if (select.labels && select.labels.length) return select.labels[0] ?? null
    if (select.id) {
      const label = Array.from(document.getElementsByTagName('label')).find((l) => l.htmlFor === select.id)
      if (label) return label
    }
    return select.closest('label')
  }

  /** `<select multiple>`: a list of removable chips, before the control. */
  private setChips(): void {
    if (!this.multiple) return
    const chips = document.createElement('ul')
    chips.classList.add('select-chips')
    chips.dataset.slot = 'chips'
    chips.setAttribute('aria-label', this.options.selectedListLabel)
    chips.hidden = true
    this.customSelect.el.parentNode?.insertBefore(chips, this.customSelect.el)
    this.customSelect.chips = chips
  }

  private renderChips(selected: HTMLOptionElement[]): void {
    const chips = this.customSelect.chips
    if (!chips) return
    const fragment = document.createDocumentFragment()
    for (const option of selected) {
      const label = optionLabel(option)
      const li = document.createElement('li')
      li.classList.add('select-chip')
      li.dataset.slot = 'chip'
      li.dataset.value = option.value
      const text = document.createElement('span')
      text.classList.add('select-chip-label')
      text.textContent = label
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.classList.add('select-chip-remove')
      remove.dataset.slot = 'chip-remove'
      remove.setAttribute('aria-label', this.options.removeLabel(label))
      remove.disabled = this.isDisabled()
      li.append(text, remove)
      fragment.appendChild(li)
    }
    chips.replaceChildren(fragment)
    chips.hidden = selected.length === 0
  }

  private setClearButton(): void {
    if (!this.options.clearable) return
    const button = document.createElement('button')
    button.type = 'button'
    button.classList.add('select-clear')
    button.dataset.slot = 'clear'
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
  private setPopover(): void {
    const supported =
      typeof HTMLElement !== 'undefined' &&
      Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover') &&
      cssSupports('position-area: block-end') &&
      cssSupports('width: anchor-size(width)')

    this.usePopover = supported
    if (!supported) return

    const anchorName = `--vs-anchor-${this.id.replace(/[^\w-]/g, '_')}`
    this.listbox.setAttribute('popover', 'manual')
    this.customSelect.wrapper.style.setProperty('anchor-name', anchorName)
    this.listbox.style.setProperty('position-anchor', anchorName)
    this.customSelect.wrapper.classList.add('uses-popover')
  }

  // ---------------------------------------------------------------------------
  // Setup: native modes ("base-select" and "os")
  // ---------------------------------------------------------------------------

  private initNative(): void {
    const select = this.originalSelect
    this.setWrapper()
    this.customSelect.wrapper.classList.add('is-native', `is-${this.mode}`)
    select.classList.add('select-native')
    this.placeholder = this.findPlaceholder()
    this.setClearButton()
    this.setCommonEvents()

    this.listen(select, 'change', () => {
      if (this.syncing) return
      // the browser already applied it: reported, but not cancellable
      const previousValue = this.renderedValue
      const previousValues = this.renderedValues
      this.renderNative()
      this.dispatch('vs:change', {
        ...this.changeDetail(),
        previousValue,
        previousValues,
        reason: 'native',
        source: 'unknown',
      })
    })

    this.renderNative()
    this.syncDisabled()
  }

  private renderNative(): void {
    const select = this.originalSelect
    const selected = this.selectedOptions()
    const hasValue = selected.length > 0
    this.selectedLabel = hasValue ? selected.map(optionLabel).join(', ') : null
    this.renderedValue = select.value
    this.renderedValues = selected.map((o) => o.value)
    this.customSelect.wrapper.classList.toggle('has-value', hasValue)
    flag(this.customSelect.wrapper, 'placeholder', !hasValue)
    flag(select, 'placeholder', !hasValue)
    if (this.clearButton) this.clearButton.hidden = !hasValue
    this.updateValidity()
  }

  // ---------------------------------------------------------------------------
  // Change context (reason / source of what happens next)
  // ---------------------------------------------------------------------------

  /** Runs `fn` with a reason and the source of `event` (or an explicit source). */
  private withContext<T>(
    reason: SelectChangeReason,
    from: Event | SelectChangeSource | null,
    fn: () => T
  ): T {
    const previous = this.context
    const source = typeof from === 'string' ? from : sourceOf(from)
    this.context = { reason, source }
    try {
      return fn()
    } finally {
      this.context = previous
    }
  }

  /** Same source as the current interaction, another reason (e.g. close after a pick). */
  private as<T>(reason: SelectChangeReason, fn: () => T): T {
    return this.withContext(reason, this.context?.source ?? 'programmatic', fn)
  }

  private get currentContext(): Context {
    return this.context ?? PROGRAMMATIC
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

  private listen<K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K,
    handler: (e: HTMLElementEventMap[K]) => void,
    options: boolean | AddEventListenerOptions = {}
  ): void {
    const opts = typeof options === 'boolean' ? { capture: options } : options
    target.addEventListener(type, handler as EventListener, { ...opts, signal: this.abort.signal })
  }

  /** Listeners shared by every mode. */
  private setCommonEvents(): void {
    const select = this.originalSelect
    const { wrapper } = this.customSelect

    if (this.clearButton) {
      this.listen(this.clearButton, 'click', (e) => {
        this.withContext('clear-press', e, () => {
          this.close()
          this.clear()
        })
        this.focus()
      })
    }

    // Document-level handlers, shared with the other instances of this document.
    attachToDocument(select.ownerDocument, this, {
      // Close on outside pointer interaction. Also the cleanup point for widgets
      // whose DOM was removed without destroy() (SPA frameworks): the shared
      // listeners would otherwise keep the instance and its nodes alive.
      pointerdown: (e) => {
        if (!wrapper.isConnected) {
          this.destroy()
          return
        }
        if (!this.isOpen) return
        const path = typeof e.composedPath === 'function' ? e.composedPath() : []
        const inside = path.length ? path.includes(wrapper) : wrapper.contains(e.target as Node)
        if (!inside) this.withContext('outside-press', e, () => this.close())
      },
      focusin: () => {
        if (!wrapper.isConnected) this.destroy()
      },
      // Form reset happens after the event, so defer the sync. Delegated on the
      // document so it keeps working if the select moves to another form.
      reset: (e) => {
        if (e.target === select.form) setTimeout(() => this.syncFromNative(), 0)
      },
    })

    // Native validation: surface the error on the visible control.
    this.listen(select, 'invalid', () => {
      if (this.mode === 'custom') this.customSelect.el.setAttribute('aria-invalid', 'true')
      wrapper.classList.add('is-invalid')
      flag(wrapper, 'invalid', true)
      if (this.mode === 'custom') this.focus()
    })

    // Options added/removed/changed, or select attributes changed.
    if (typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver((mutations) => {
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
      this.observer.observe(select, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['disabled', 'label', 'value', 'hidden', 'required', ...FORWARDED_ARIA],
      })
    }
  }

  private setEvents(): void {
    const { el, wrapper } = this.customSelect
    const listbox = this.listbox

    this.listen(el, 'click', (e) => {
      if (this.isDisabled()) return
      if (this.options.search && this.isOpen) return // keep typing
      this.withContext('trigger-press', e, () => this.toggle())
    })
    this.listen(el, 'keydown', (e) => this.withContext('keyboard', e, () => this.onKeydown(e)))

    if (this.options.search) {
      this.listen(el, 'input', () => {
        const delay = this.options.searchDebounce
        if (delay > 0) {
          clearTimeout(this.searchTimer)
          this.searchTimer = setTimeout(() => {
            this.searchTimer = undefined
            this.withContext('typing', 'keyboard', () => this.onSearchInput())
          }, delay)
        } else {
          this.withContext('typing', 'keyboard', () => this.onSearchInput())
        }
      })
    }

    const optionFromEvent = (e: Event): HTMLLIElement | null => {
      const target = e.target as Element | null
      const li = target?.closest?.<HTMLLIElement>('[role="option"]') ?? null
      return li && listbox.contains(li) ? li : null
    }

    // Keep focus on the combobox while interacting with the options. Only on
    // options: a mousedown on the list itself (its scrollbar) must keep its default.
    this.listen(listbox, 'mousedown', (e) => {
      if (e.target !== listbox) e.preventDefault()
    })
    // A scrollbar drag focuses the (tabindex=-1) list; send focus back.
    this.listen(listbox, 'focus', () => this.focus())
    this.listen(listbox, 'click', (e) => {
      const li = optionFromEvent(e)
      if (!li) return
      const index = Number(li.dataset.index)
      if (this.items[index]?.disabled) return
      this.withContext('item-press', e, () => {
        if (this.multiple) {
          // multiple: toggle and keep the list open to pick more
          this.toggleIndex(index)
          return
        }
        this.selectIndex(index)
        this.as('item-select', () => this.close())
      })
      this.focus()
    })
    this.listen(listbox, 'mousemove', (e) => {
      const li = optionFromEvent(e)
      if (!li) return
      const index = Number(li.dataset.index)
      if (index !== this.activeIndex && !this.items[index]?.disabled) {
        this.setActive(index, { scroll: false })
      }
    })

    // Close when focus leaves the widget.
    this.listen(wrapper, 'focusout', (e) => {
      if (!wrapper.contains(e.relatedTarget as Node | null))
        this.withContext('focus-out', e, () => this.close())
    })

    // Clicking the <label> should focus the custom control, not the hidden select.
    if (this.labelEl) {
      this.listen(this.labelEl, 'click', (e) => {
        if ((e.target as Element | null)?.closest?.('a, button, input, select, textarea')) return
        e.preventDefault()
        this.focus()
      })
    }

    // Native select changed by other code (e.g. a framework) -> reflect it.
    this.listen(this.originalSelect, 'change', () => {
      if (!this.syncing) this.syncFromNative()
    })

    // Chips: the remove buttons deselect their option.
    const chips = this.customSelect.chips
    if (chips) {
      this.listen(chips, 'click', (e) => {
        const button = (e.target as Element | null)?.closest?.<HTMLButtonElement>('.select-chip-remove')
        const chip = button?.closest<HTMLLIElement>('.select-chip')
        if (!button || !chip || !chips.contains(chip)) return
        const position = Array.from(chips.children).indexOf(chip)
        const option = this.selectedOptions().find((o) => o.value === chip.dataset.value)
        if (!option) return
        this.withContext('chip-remove', e, () => this.setOptionSelected(option, false))
        // keep the focus nearby: the next chip, the previous one, or the control
        const buttons = chips.querySelectorAll<HTMLButtonElement>('.select-chip-remove')
        ;(buttons[position] ?? buttons[position - 1] ?? this.customSelect.el).focus()
      })
    }

    this.setCommonEvents()
  }

  /** Applies a debounced search right away (before a key acts on the filtered list). */
  private flushSearch(): void {
    if (this.searchTimer === undefined) return
    clearTimeout(this.searchTimer)
    this.searchTimer = undefined
    this.as('typing', () => this.onSearchInput())
  }

  /** Drops a debounced search (the list is closing: it must not reopen). */
  private cancelSearch(): void {
    clearTimeout(this.searchTimer)
    this.searchTimer = undefined
  }

  private onKeydown(e: KeyboardEvent): void {
    if (this.isDisabled()) return
    // printable keys only add text; Escape drops a pending search; every other key
    // acts on the up-to-date filter result
    if (e.key === 'Escape') this.cancelSearch()
    else if (!isPrintableKey(e)) this.flushSearch()
    const { key, altKey } = e
    const search = this.options.search

    // Remote results are on their way: Enter must not pick from the previous ones
    // (nor submit the form).
    if (key === 'Enter' && this.loadController) {
      e.preventDefault()
      return
    }

    // multiple + search: Backspace in an empty input removes the last selected option
    if (this.multiple && search && key === 'Backspace' && !this.input.value) {
      const last = this.selectedOptions().at(-1)
      if (last) {
        e.preventDefault()
        this.as('chip-remove', () => this.setOptionSelected(last, false))
      }
      return
    }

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
          if (search && this.input.value) {
            e.preventDefault()
            this.clearSearch()
          }
          return
        default:
          if (!search && isPrintableKey(e)) {
            e.preventDefault()
            if (this.multiple) {
              // never change a multiple selection from a closed control: open and move
              this.open()
              this.typeahead(key)
            } else {
              this.typeahead(key, { select: true })
            }
          }
          return
      }
    }

    if (this.multiple && this.onMultipleKeydown(e)) return

    switch (key) {
      case 'ArrowDown':
        e.preventDefault()
        this.setActive(this.step(1))
        return
      case 'ArrowUp':
        e.preventDefault()
        if (altKey) {
          this.as('keyboard-select', () => this.commitActive())
          this.as('item-select', () => this.close())
        } else {
          this.setActive(this.step(-1))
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
        this.as('keyboard-select', () => this.commitActive())
        this.as('item-select', () => this.close())
        return
      case ' ':
        if (search) return
        e.preventDefault()
        this.as('keyboard-select', () => this.commitActive())
        this.as('item-select', () => this.close())
        return
      case 'Escape':
        e.preventDefault()
        this.as('escape-key', () => this.close())
        return
      case 'Tab':
        this.as('tab', () => this.commitActive())
        this.as('tab', () => this.close())
        return
      default:
        if (!search && isPrintableKey(e)) {
          e.preventDefault()
          this.typeahead(key)
        }
    }
  }

  /**
   * Open list of a `<select multiple>`: Enter/Space toggle the active option and keep the
   * list open; Tab and Alt+Up close without changing anything.
   * @returns true when the key was handled
   */
  private onMultipleKeydown(e: KeyboardEvent): boolean {
    const { key, altKey } = e
    if (key === 'Enter' || (key === ' ' && !this.options.search)) {
      e.preventDefault()
      if (this.isNavigable(this.activeIndex))
        this.as('keyboard-select', () => this.toggleIndex(this.activeIndex))
      return true
    }
    if (key === 'Tab') {
      this.as('tab', () => this.close())
      return true
    }
    if (key === 'ArrowUp' && altKey) {
      e.preventDefault()
      this.as('keyboard', () => this.close())
      return true
    }
    return false
  }

  // ---------------------------------------------------------------------------
  // Remote search (loadOptions)
  // ---------------------------------------------------------------------------

  private async loadRemote(): Promise<void> {
    const load = this.options.loadOptions
    if (!load) return
    const query = this.input.value.trim()
    this.loadController?.abort()
    this.loadController = null

    if (!query) {
      this.setBusy(false)
      this.as('empty-query', () => this.close())
      return
    }
    if (query.length < this.options.minQueryLength) {
      this.setBusy(false)
      this.showRemoteMessage(this.options.minQueryText(this.options.minQueryLength), { hideItems: true })
      return
    }

    const controller = new AbortController()
    this.loadController = controller
    this.setBusy(true)
    this.showRemoteMessage(this.options.loadingText)

    let results: SelectRemoteOption[]
    try {
      results = await load(query, { signal: controller.signal })
    } catch {
      if (controller.signal.aborted || this.destroyed) return
      this.loadController = null
      this.setBusy(false)
      this.showRemoteMessage(this.options.errorText, { hideItems: true })
      return
    }
    if (controller.signal.aborted || this.destroyed) return
    this.loadController = null
    this.setBusy(false)
    this.applyRemoteOptions(Array.isArray(results) ? results : [])
  }

  /** Stops waiting for remote results (the list closes or the widget is destroyed). */
  private abortRemote(): void {
    this.loadController?.abort()
    this.loadController = null
    if (this.options.loadOptions) this.setBusy(false)
  }

  private setBusy(busy: boolean): void {
    this.listbox.setAttribute('aria-busy', String(busy))
    this.customSelect.wrapper.classList.toggle('is-loading', busy)
    flag(this.customSelect.wrapper, 'loading', busy)
  }

  /** Shows a status line in the list (and announces it), opening the list if needed. */
  private showRemoteMessage(message: string, { hideItems = false }: { hideItems?: boolean } = {}): void {
    if (hideItems) {
      for (const item of this.items) item.li.hidden = true
      this.setActive(-1)
    }
    if (this.emptyEl) {
      this.emptyEl.textContent = message
      this.emptyEl.hidden = false
    }
    this.announce(message, { delay: true })
    if (!this.isOpen) this.open()
  }

  /**
   * Replaces the native options with the remote results. The placeholder stays first; the
   * selected option is kept (hidden from the list when it is not part of the results) so
   * the form still submits it.
   */
  private applyRemoteOptions(results: SelectRemoteOption[]): void {
    const select = this.originalSelect
    const keep = new Map(this.selectedOptions().map((o) => [o.value, o]))
    const fragment = document.createDocumentFragment()
    const shown = new Set<HTMLOptionElement>()

    for (const result of results) {
      const value = String(result.value)
      const kept = keep.get(value)
      if (kept) {
        shown.add(kept)
        kept.hidden = false
        fragment.appendChild(kept)
        continue
      }
      const option = document.createElement('option')
      option.value = value
      option.textContent = String(result.label)
      for (const [key, val] of Object.entries(result.data ?? {})) option.dataset[key] = String(val)
      fragment.appendChild(option)
    }
    for (const kept of keep.values()) {
      if (shown.has(kept)) continue
      kept.hidden = true
      fragment.appendChild(kept)
    }

    while (select.lastChild && select.lastChild !== this.placeholder) select.lastChild.remove()
    select.appendChild(fragment)
    for (const kept of keep.values()) kept.selected = true
    // our own change: skip the observer's rebuild
    this.observer?.takeRecords()

    this.renderOptions()
    this.syncFromNative() // aria-selected and has-value; the typed text is left alone (list open)

    const count = this.items.filter((item) => !item.li.hidden).length
    if (this.emptyEl) this.emptyEl.hidden = count > 0
    this.announce(count ? this.options.resultsText(count) : this.options.noResultsText, { delay: true })
    if (!this.isOpen) this.open()
    this.setActive(this.firstEnabled())
  }

  private onSearchInput(): void {
    if (this.options.loadOptions) {
      void this.loadRemote()
      return
    }
    const raw = this.input.value.trim()
    const query = normalize(raw)
    let firstMatch = -1
    let count = 0

    this.items.forEach((item, index) => {
      const match = !item.hidden && (!query || this.matches(item, query, raw))
      if (item.li.hidden === match) item.li.hidden = !match // avoid needless DOM writes
      if (match) {
        count++
        if (firstMatch === -1 && !item.disabled) firstMatch = index
      }
    })

    // hide group headers whose options are all filtered out
    this.listbox.querySelectorAll<HTMLElement>('[role="group"]').forEach((group) => {
      group.hidden = !group.querySelector('[role="option"]:not([hidden])')
    })

    if (this.emptyEl) this.emptyEl.hidden = count > 0
    this.announce(count ? this.options.resultsText(count) : this.options.noResultsText, { delay: true })

    if (!this.isOpen) this.open()
    this.setActive(firstMatch)
  }

  /** Applies the `filter` option to one item (`query` normalized, `raw` as typed). */
  private matches(item: Item, query: string, raw: string): boolean {
    const { filter } = this.options
    if (typeof filter === 'function')
      return filter({ value: item.value, label: item.label, option: item.option }, raw)
    return filter === 'startsWith' ? item.normalized.startsWith(query) : item.normalized.includes(query)
  }

  private typeahead(char: string, { select = false }: { select?: boolean } = {}): void {
    const state = this.typeaheadState
    clearTimeout(state.timer)
    state.text += char.toLowerCase()
    state.timer = setTimeout(() => {
      state.text = ''
    }, TYPEAHEAD_DELAY)

    // same key repeated cycles through matches; otherwise search from current
    const first = state.text.charAt(0)
    const allSame = state.text.split('').every((c) => c === first)
    const term = normalize(allSame ? first : state.text)
    const start =
      this.activeIndex === -1 ? 0 : this.activeIndex + (allSame || state.text.length === 1 ? 1 : 0)
    const n = this.items.length

    for (let i = 0; i < n; i++) {
      const index = (start + i) % n
      const item = this.items[index]
      if (item && !item.disabled && !item.hidden && item.normalized.startsWith(term)) {
        this.setActive(index)
        if (select) this.as('typeahead', () => this.selectIndex(index))
        return
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Navigation helpers
  // ---------------------------------------------------------------------------

  private isNavigable(index: number): boolean {
    const item = this.items[index]
    return !!item && !item.disabled && !item.li.hidden
  }

  private firstEnabled(): number {
    return this.items.findIndex((_, i) => this.isNavigable(i))
  }

  private lastEnabled(): number {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.isNavigable(i)) return i
    }
    return -1
  }

  private nextEnabled(from: number, step: number, clamp = false): number {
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

  /** Arrow-key move: next/previous enabled option, wrapping around with `loop`. */
  private step(direction: 1 | -1): number {
    const next = this.nextEnabled(this.activeIndex, direction)
    if (next !== this.activeIndex || !this.options.loop || this.activeIndex === -1) return next
    return direction > 0 ? this.firstEnabled() : this.lastEnabled()
  }

  private setActive(index: number, { scroll = true }: { scroll?: boolean } = {}): void {
    const prev = this.items[this.activeIndex]
    if (prev) {
      prev.li.classList.remove('is-active')
      flag(prev.li, 'highlighted', false)
    }

    this.activeIndex = index
    const item = this.items[index]
    const combobox = this.customSelect.el

    if (!item) {
      combobox.removeAttribute('aria-activedescendant')
      return
    }

    item.li.classList.add('is-active')
    flag(item.li, 'highlighted', true)
    if (this.isOpen) combobox.setAttribute('aria-activedescendant', item.li.id)
    if (scroll && this.isOpen && typeof item.li.scrollIntoView === 'function') {
      item.li.scrollIntoView({ block: 'nearest' })
    }
  }

  private commitActive(): void {
    if (this.isNavigable(this.activeIndex)) {
      this.selectIndex(this.activeIndex)
    } else if (this.options.search) {
      this.restoreSearchText()
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  get value(): string {
    return this.originalSelect.value
  }

  set value(value: string) {
    this.setValue(value)
  }

  isDisabled(): boolean {
    return this.originalSelect.disabled
  }

  /** Opens the list. In native modes, opens the browser picker when allowed (user activation). */
  open(): void {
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
    const context = this.currentContext
    this.openState = true
    this.customSelect.wrapper.classList.add('active')
    this.customSelect.el.setAttribute('aria-expanded', 'true')
    this.setOpenAttributes(true)

    if (this.usePopover) {
      if (!this.listbox.matches(':popover-open')) this.listbox.showPopover()
    } else {
      this.updatePlacement()
    }
    this.customSelect.wrapper.dataset.side = this.customSelect.wrapper.classList.contains('is-flipped')
      ? 'top'
      : 'bottom'

    const selectedIndex = this.items.findIndex((item) => item.option.selected)
    this.setActive(this.isNavigable(selectedIndex) ? selectedIndex : this.activeIndex)

    // remote search with nothing to list yet: say what to do instead of an empty box
    if (this.options.loadOptions && this.emptyEl && !this.items.some((item) => !item.li.hidden)) {
      const min = this.options.minQueryLength
      this.emptyEl.textContent =
        this.input.value.trim().length < min ? this.options.minQueryText(min) : this.options.noResultsText
      this.emptyEl.hidden = false
    }
    this.dispatch('vs:open', { open: true, ...context })
  }

  close(): void {
    if (this.mode !== 'custom' || !this.isOpen) return
    const context = this.currentContext
    this.openState = false
    this.setOpenAttributes(false)
    delete this.customSelect.wrapper.dataset.side
    this.customSelect.wrapper.classList.remove('active', 'is-flipped')
    this.customSelect.el.setAttribute('aria-expanded', 'false')
    this.customSelect.el.removeAttribute('aria-activedescendant')

    if (this.usePopover && this.listbox.matches(':popover-open')) this.listbox.hidePopover()

    if (this.options.search) {
      this.cancelSearch()
      this.abortRemote()
      this.resetFilter()
      this.restoreSearchText()
    }
    this.dispatch('vs:close', { open: false, ...context })
  }

  private setOpenAttributes(open: boolean): void {
    for (const el of [this.customSelect.wrapper, this.customSelect.el]) {
      flag(el, 'open', open)
      flag(el, 'closed', !open)
    }
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open()
  }

  /**
   * Fallback placement (no anchor positioning): open the list above the control
   * when it does not fit below and there is more room above.
   */
  private updatePlacement(): void {
    const { wrapper } = this.customSelect
    if (typeof window === 'undefined' || typeof wrapper.getBoundingClientRect !== 'function') return
    wrapper.classList.remove('is-flipped')
    const rect = wrapper.getBoundingClientRect()
    const listHeight = this.listbox.offsetHeight
    const viewport = window.innerHeight || document.documentElement.clientHeight
    const below = viewport - rect.bottom
    const above = rect.top
    if (listHeight > below && above > below) wrapper.classList.add('is-flipped')
  }

  focus(): void {
    this.customSelect.el.focus()
  }

  /**
   * Selects the option with the given value (`''` or the placeholder value clears).
   * With `<select multiple>`, pass an array to set the whole selection (`[]` clears).
   * @param opts.silent - don't dispatch events
   * @param opts.source - reported in the events (`'agent'` for changes made by an agent)
   * @returns whether it was applied: `false` when a value matches no enabled option, when
   *   `maxSelected` would be exceeded, or when `vs:beforechange` was cancelled
   */
  setValue(
    value: string | readonly string[],
    { silent = false, source = 'programmatic' }: SelectSetOptions = {}
  ): boolean {
    return this.withContext('programmatic', source, () => {
      if (this.multiple) {
        const list = typeof value === 'string' ? (value === '' ? [] : [value]) : value
        return this.applyValues(list.map(String), silent)
      }
      return this.applyValue(String(typeof value === 'string' ? value : (value[0] ?? '')), silent)
    })
  }

  /** `<select multiple>`: sets the exact selection. */
  private applyValues(wanted: string[], silent: boolean): boolean {
    const enabled = (o: HTMLOptionElement): boolean =>
      o !== this.placeholder &&
      !o.disabled &&
      !(o.parentElement?.tagName === 'OPTGROUP' && (o.parentElement as HTMLOptGroupElement).disabled)
    const all = Array.from(this.originalSelect.options)
    const chosen = new Set<HTMLOptionElement>()
    for (const value of new Set(wanted)) {
      const option = all.find((o) => o.value === value && enabled(o))
      if (!option) return false
      chosen.add(option)
    }
    const max = this.options.maxSelected
    if (max > 0 && chosen.size > max) return false
    // keep option order, whatever the order of `wanted`
    return this.applySelection(this.inOptionOrder(chosen), silent)
  }

  private inOptionOrder(options: Set<HTMLOptionElement>): HTMLOptionElement[] {
    return Array.from(this.originalSelect.options).filter((o) => options.has(o))
  }

  /** Applies `next` as the whole selection of a `<select multiple>`, with events. */
  private applySelection(next: HTMLOptionElement[], silent: boolean): boolean {
    const current = this.selectedOptions()
    const changed = current.length !== next.length || current.some((o, i) => o !== next[i])
    if (!changed) return true
    if (!silent && !this.beforeChange(next)) return false
    const previous = this.previousState()
    const keep = new Set(next)
    for (const option of Array.from(this.originalSelect.options)) option.selected = keep.has(option)
    this.syncFromNative()
    this.clearInvalid()
    if (!silent) this.emitChange(previous)
    return true
  }

  /** `<select multiple>`: selects or deselects one option. */
  private setOptionSelected(option: HTMLOptionElement, selected: boolean): boolean {
    const current = this.selectedOptions()
    if (selected === current.includes(option)) return true
    const max = this.options.maxSelected
    if (selected && max > 0 && current.length >= max) return false
    const next = selected
      ? this.inOptionOrder(new Set([...current, option]))
      : current.filter((o) => o !== option)
    return this.applySelection(next, false)
  }

  /** `<select multiple>`: toggles the item at `index`. */
  private toggleIndex(index: number): boolean {
    const item = this.items[index]
    if (!item || item.disabled) return false
    return this.setOptionSelected(item.option, !item.option.selected)
  }

  private applyValue(wanted: string, silent: boolean): boolean {
    if (this.placeholder && this.placeholder.value === wanted) {
      return this.applyClear(silent)
    }

    if (this.mode !== 'custom') {
      const option = Array.from(this.originalSelect.options).find(
        (o) =>
          o.value === wanted &&
          o !== this.placeholder &&
          !o.disabled &&
          !(o.parentElement?.tagName === 'OPTGROUP' && (o.parentElement as HTMLOptGroupElement).disabled)
      )
      if (!option) return false
      const changed = !option.selected
      if (changed && !silent && !this.beforeChange([option])) return false
      const previous = this.previousState()
      option.selected = true
      this.renderNative()
      if (changed && !silent) this.emitChange(previous)
      return true
    }

    const index = this.items.findIndex((item) => item.value === wanted && !item.disabled)
    if (index === -1) return false
    return this.selectIndex(index, { silent })
  }

  /**
   * Resets the selection to the placeholder option (or to no selection when the
   * select has no placeholder).
   * @param opts.silent - don't dispatch events
   * @param opts.source - reported in the events (`'agent'` for changes made by an agent)
   */
  clear({ silent = false, source }: SelectSetOptions = {}): void {
    // the clear button sets its own context ('clear-press'); calls from code are programmatic
    if (this.context && !source) this.applyClear(silent)
    else this.withContext('programmatic', source ?? 'programmatic', () => this.applyClear(silent))
  }

  private applyClear(silent: boolean): boolean {
    if (this.multiple) return this.applySelection([], silent)
    const select = this.originalSelect
    const before = select.selectedIndex
    const target = this.placeholder
    const changes = target ? !target.selected : before !== -1
    if (changes && !silent && !this.beforeChange([])) return false
    const previous = this.previousState()
    if (this.placeholder) this.placeholder.selected = true
    else select.selectedIndex = -1

    if (this.mode === 'custom') {
      this.render(-1)
      if (this.options.search) this.resetFilter()
    } else {
      this.renderNative()
    }
    if (!silent && select.selectedIndex !== before) this.emitChange(previous)
    return true
  }

  /** Re-reads the native <select> (call after changing options without DOM mutations). */
  refresh(): void {
    if (this.mode !== 'custom') {
      this.placeholder = this.findPlaceholder()
      this.renderNative()
      this.syncDisabled()
      return
    }
    const wasOpen = this.isOpen
    this.openState = false
    this.renderOptions()
    this.syncFromNative()
    this.syncDisabled()
    this.syncAria()
    if (wasOpen) this.open()
  }

  /** Removes the custom UI and restores the native <select>. */
  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.withContext('destroy', null, () => this.close())
    this.abort.abort()
    detachFromDocument(this.originalSelect.ownerDocument, this)
    this.observer?.disconnect()
    clearTimeout(this.typeaheadState.timer)
    clearTimeout(this.announceTimer)
    this.cancelSearch()
    this.loadController?.abort()

    const { wrapper } = this.customSelect
    const select = this.originalSelect
    select.classList.remove('select-hidden', 'select-native')
    select.removeAttribute('tabindex')
    select.removeAttribute('aria-hidden')
    delete select.dataset.slot
    select.removeAttribute('data-placeholder')
    // back to the prototype accessors
    for (const prop of this.interceptedProps) Reflect.deleteProperty(select, prop)
    if (this.ownsValidity) select.setCustomValidity('')
    if (wrapper.parentNode) {
      wrapper.parentNode.insertBefore(select, wrapper)
      wrapper.remove()
    }
    instances.delete(select)
  }

  // ---------------------------------------------------------------------------
  // State sync
  // ---------------------------------------------------------------------------

  /** @returns false when nothing was selected (disabled, or cancelled by `vs:beforechange`) */
  private selectIndex(index: number, { silent = false }: { silent?: boolean } = {}): boolean {
    const item = this.items[index]
    if (!item || item.disabled) return false

    const changed = !item.option.selected
    if (changed && !silent && !this.beforeChange([item.option])) return false
    const previous = this.previousState()
    item.option.selected = true
    this.render(index)
    this.clearInvalid()

    if (changed && !silent) this.emitChange(previous)
    return true
  }

  private clearInvalid(): void {
    this.customSelect.el.removeAttribute('aria-invalid')
    this.customSelect.wrapper.classList.remove('is-invalid')
    flag(this.customSelect.wrapper, 'invalid', false)
  }

  /** Selected options, in option order, without the placeholder. */
  private selectedOptions(): HTMLOptionElement[] {
    return Array.from(this.originalSelect.options).filter((o) => o.selected && o !== this.placeholder)
  }

  private syncFromNative(): void {
    if (this.mode !== 'custom') {
      this.renderNative()
      return
    }
    if (this.multiple) {
      this.renderMultiple()
      return
    }
    const selectedOption = this.originalSelect.options[this.originalSelect.selectedIndex]
    const index = this.items.findIndex((item) => item.option === selectedOption)
    this.render(index)
  }

  /** Reflects the selection of a `<select multiple>` in the custom UI. */
  private renderMultiple(): void {
    const selected = this.selectedOptions()
    const count = selected.length
    const max = this.options.maxSelected
    const full = max > 0 && count >= max
    for (const item of this.items) {
      const on = item.option.selected
      item.li.setAttribute('aria-selected', String(on))
      flag(item.li, 'selected', on)
      // at the limit, options that are not selected cannot be picked
      const blocked = item.disabled || (full && !on)
      if (blocked) item.li.setAttribute('aria-disabled', 'true')
      else item.li.removeAttribute('aria-disabled')
      flag(item.li, 'disabled', blocked)
    }

    this.selectedLabel = count ? selected.map(optionLabel).join(', ') : null
    this.renderedValue = this.originalSelect.value
    this.renderedValues = selected.map((o) => o.value)
    this.customSelect.wrapper.classList.toggle('has-value', count > 0)
    flag(this.customSelect.wrapper, 'placeholder', count === 0)
    flag(this.customSelect.el, 'placeholder', count === 0)
    if (this.clearButton) this.clearButton.hidden = count === 0
    this.renderChips(selected)

    if (this.options.search) {
      if (!this.isOpen) this.restoreSearchText()
    } else {
      const { el } = this.customSelect
      el.textContent = count ? this.options.selectedText(count) : this.placeholderText
      el.classList.toggle('is-placeholder', count === 0)
    }
    this.updateValidity()
  }

  private syncDisabled(): void {
    const disabled = this.isDisabled()
    this.customSelect.wrapper.classList.toggle('is-disabled', disabled)
    flag(this.customSelect.wrapper, 'disabled', disabled)
    if (this.clearButton) this.clearButton.disabled = disabled
    this.customSelect.chips
      ?.querySelectorAll<HTMLButtonElement>('.select-chip-remove')
      .forEach((button) => (button.disabled = disabled))
    if (this.mode !== 'custom') return

    const { el } = this.customSelect
    flag(el, 'disabled', disabled)
    if (disabled) {
      this.as('disabled', () => this.close())
      el.setAttribute('aria-disabled', 'true')
      if (this.options.search) this.input.disabled = true
      else el.tabIndex = -1
    } else {
      el.removeAttribute('aria-disabled')
      if (this.options.search) this.input.disabled = false
      else el.tabIndex = 0
    }
  }

  /** Reflects the item at `index` (or the placeholder when -1) in the custom UI. */
  private render(index: number): void {
    const item = this.items[index]
    const prev = this.items.find((it) => it.li.getAttribute('aria-selected') === 'true')
    if (prev && prev !== item) {
      prev.li.setAttribute('aria-selected', 'false')
      flag(prev.li, 'selected', false)
    }
    if (item) {
      item.li.setAttribute('aria-selected', 'true')
      flag(item.li, 'selected', true)
    }

    this.selectedLabel = item ? item.label : null
    this.renderedValue = this.originalSelect.value
    this.customSelect.wrapper.classList.toggle('has-value', !!item)
    flag(this.customSelect.wrapper, 'placeholder', !item)
    flag(this.customSelect.el, 'placeholder', !item)
    if (this.clearButton) this.clearButton.hidden = !item

    if (this.options.search) {
      // while the list is open the input holds what the user is typing: leave it;
      // close() writes the selected label back
      if (!this.isOpen) this.restoreSearchText()
    } else {
      const { el } = this.customSelect
      el.textContent = item ? item.label : this.placeholderText
      el.classList.toggle('is-placeholder', !item)
    }

    this.setActive(item ? index : -1, { scroll: false })
    this.updateValidity()
  }

  /**
   * Native `required` only treats an empty value as missing. A placeholder with a
   * non-empty value (legacy value="hide") would pass validation, so flag it ourselves.
   * Only clears a custom validity message this instance set, never one from user code.
   */
  private updateValidity(): void {
    const select = this.originalSelect
    if (typeof select.setCustomValidity !== 'function') return

    const placeholderSelected =
      !!this.placeholder && this.placeholder.selected && this.placeholder.value !== ''
    const invalid = select.required && !select.disabled && placeholderSelected

    if (invalid) {
      select.setCustomValidity(this.options.requiredMessage)
      this.ownsValidity = true
    } else if (this.ownsValidity) {
      select.setCustomValidity('')
      this.ownsValidity = false
    }
  }

  private restoreSearchText(): void {
    // multiple: the chips show the selection, the input is only for searching
    this.input.value = this.multiple ? '' : (this.selected ?? '')
  }

  private clearSearch(): void {
    this.input.value = ''
    this.resetFilter()
  }

  private resetFilter(): void {
    for (const item of this.items) {
      if (item.li.hidden !== item.hidden) item.li.hidden = item.hidden
    }
    this.listbox.querySelectorAll<HTMLElement>('[role="group"]').forEach((group) => {
      group.hidden = false
    })
    if (this.emptyEl) this.emptyEl.hidden = true
    this.announce('')
  }

  /**
   * Updates the live region. While typing, the announcement is debounced so screen
   * readers read the final count instead of one message per keystroke.
   */
  private announce(message: string, { delay = false }: { delay?: boolean } = {}): void {
    const status = this.statusEl
    if (!status) return
    clearTimeout(this.announceTimer)
    if (!delay) {
      status.textContent = message
      return
    }
    this.announceTimer = setTimeout(() => {
      status.textContent = message
    }, ANNOUNCE_DELAY)
  }

  private changeDetail(): SelectSelectionDetail {
    return { ...this.detailOf(this.selectedOptions()), value: this.originalSelect.value }
  }

  /** Details of a selection (`[]` for the placeholder / no selection). */
  private detailOf(selected: HTMLOptionElement[]): SelectSelectionDetail {
    const first = selected[0] ?? null
    return {
      // a single select on its placeholder reports the placeholder value ('' or legacy 'hide')
      value: first ? first.value : this.multiple ? '' : (this.placeholder?.value ?? ''),
      label: first ? optionLabel(first) : '',
      option: first,
      data: first ? ({ ...first.dataset } as Record<string, string>) : {},
      values: selected.map((o) => o.value),
      labels: selected.map(optionLabel),
    }
  }

  private previousState(): { previousValue: string; previousValues: string[] } {
    return { previousValue: this.renderedValue, previousValues: this.renderedValues }
  }

  /**
   * Dispatches the cancelable `vs:beforechange` for a change to the selection `next`.
   * @returns false when a listener called `preventDefault()`
   */
  private beforeChange(next: HTMLOptionElement[]): boolean {
    const detail: SelectChangeDetail = {
      ...this.detailOf(next),
      ...this.previousState(),
      ...this.currentContext,
    }
    return this.dispatch('vs:beforechange', detail, { cancelable: true })
  }

  /**
   * Programmatic or custom-UI selection: dispatch what a user change on a native
   * <select> would (`input`, `change`), plus `vs:change` with details.
   */
  private emitChange(previous: { previousValue: string; previousValues: string[] }): void {
    const detail: SelectChangeDetail = { ...this.changeDetail(), ...previous, ...this.currentContext }
    this.syncing = true
    try {
      this.originalSelect.dispatchEvent(new Event('input', { bubbles: true }))
      this.originalSelect.dispatchEvent(new CustomEvent('change', { bubbles: true, detail }))
    } finally {
      this.syncing = false
    }
    this.dispatch('vs:change', detail)
  }

  /** @returns false when the (cancelable) event was cancelled */
  private dispatch(
    type: 'vs:beforechange' | 'vs:change' | 'vs:open' | 'vs:close',
    detail: SelectChangeDetail | SelectOpenChangeDetail,
    { cancelable = false }: { cancelable?: boolean } = {}
  ): boolean {
    const { debug } = this.options
    if (typeof debug === 'function') debug(type, detail)
    else if (debug && typeof console !== 'undefined')
      console.debug(`[vanilla-select #${this.id}]`, type, detail)
    return this.originalSelect.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable, detail }))
  }

  /** Serializable state of the widget, for tools and agents (no DOM references). */
  snapshot(): SelectSnapshot {
    const select = this.originalSelect
    const active = this.isOpen ? this.items[this.activeIndex] : undefined
    const options: SelectSnapshot['options'] = []
    for (const option of Array.from(select.options)) {
      if (option === this.placeholder || option.hidden) continue
      const group =
        option.parentElement?.tagName === 'OPTGROUP' ? (option.parentElement as HTMLOptGroupElement) : null
      options.push({
        value: option.value,
        label: optionLabel(option),
        disabled: option.disabled || !!group?.disabled,
        selected: option.selected,
        group: group ? group.label : null,
      })
    }
    return {
      id: this.id,
      mode: this.mode,
      name: select.name,
      value: select.value,
      values: this.values,
      label: this.selected,
      multiple: this.multiple,
      open: this.isOpen,
      disabled: select.disabled,
      required: select.required,
      invalid: typeof select.checkValidity === 'function' ? !select.validity.valid : false,
      loading: this.loadController !== null,
      query: this.mode === 'custom' && this.options.search ? this.input.value : null,
      highlighted: active ? { value: active.value, label: active.label } : null,
      options,
    }
  }

  // ---------------------------------------------------------------------------
  // DOM utils
  // ---------------------------------------------------------------------------

  private insertAfter(newNode: Node, existingNode: Node): void {
    existingNode.parentNode?.insertBefore(newNode, existingNode.nextSibling)
  }

  private wrap(el: Element, wrapper: Element): void {
    el.parentNode?.insertBefore(wrapper, el)
    wrapper.appendChild(el)
  }
}
