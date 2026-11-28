interface SelectOptions {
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
}

interface SelectChangeDetail {
  value: string
  /** Label of the selected option, `''` for the placeholder / no selection. */
  label: string
  /** Selected option, `null` for the placeholder / no selection. */
  option: HTMLOptionElement | null
}

type SelectMode = 'custom' | 'base-select' | 'os'

declare class Select {
  constructor(el: HTMLSelectElement | string, options?: SelectOptions)

  /** Instance attached to a <select>, if any. */
  static getInstance(el: HTMLSelectElement): Select | null

  readonly options: Required<SelectOptions>
  readonly originalSelect: HTMLSelectElement
  readonly mode: SelectMode
  /** Label of the selected option, `null` for the placeholder. */
  readonly selected: string | null
  readonly isOpen: boolean
  readonly customSelect: {
    wrapper: HTMLDivElement
    /** Focusable control: the combobox (custom mode) or the <select> (native modes). */
    el: HTMLElement
    /** Listbox (custom mode only). */
    options: HTMLUListElement | null
    optionsItems: NodeListOf<HTMLLIElement> | null
  }

  value: string

  open(): void
  close(): void
  toggle(): void
  focus(): void
  /** Selects by value (`''` selects the placeholder). Returns whether an option matched. */
  setValue(value: string, opts?: { silent?: boolean }): boolean
  /** Resets to the placeholder. */
  clear(opts?: { silent?: boolean }): void
  /** Re-reads the native <select>. */
  refresh(): void
  /** Removes the custom UI and restores the native <select>. */
  destroy(): void
  isDisabled(): boolean
}

declare global {
  interface HTMLElementEventMap {
    'vs:change': CustomEvent<SelectChangeDetail>
    'vs:open': CustomEvent<null>
    'vs:close': CustomEvent<null>
  }
}

declare namespace Select {
  export { SelectOptions, SelectChangeDetail, SelectMode }
}

export = Select
