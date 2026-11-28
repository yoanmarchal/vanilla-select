# Changelog

## 2.3.0 (unreleased)

### Added

- Multiple selection: `<select multiple>` is enhanced instead of throwing. Options are toggled
  with a click, Enter or Space and the list stays open; the selection is shown as chips with
  real remove buttons (`.select-chips`, `data-slot="chips"`); Backspace in an empty search
  input removes the last one. Works with search, remote search (every selected option is
  kept), `clearable`, `nativeOnTouch` and forms (every value submitted, `required`, `reset`).
- `values` (every selected value) and `multiple`; `setValue()` takes an array for a multiple
  select; `clear()` deselects everything.
- Change details: `values`, `labels` and `previousValues` (in every mode), reason
  `chip-remove`. `snapshot()` has `values` and `multiple`.
- French documentation (`fr/index.html`) with a language switch on both pages: every section,
  anchor and demo of the English page, and the demos use French component texts. The docs
  tests (completeness, demos, axe) run on both languages.
- Options `maxSelected`, `selectedText`, `removeLabel`, `selectedListLabel`.

## 2.2.0

### Added

- State as `data-*` attributes (`data-open` / `data-closed`, `data-side`, `data-placeholder`,
  `data-disabled`, `data-invalid`, `data-loading`, `data-highlighted`, `data-selected`,
  `data-mode`) and a `data-slot` on every part (`root`, `trigger`, `input`, `native`, `list`,
  `item`, `group`, `group-label`, `empty`, `status`, `clear`), as in headless component
  libraries. The existing classes are kept.
- Change details: `vs:change` (and the custom-mode `change`) carry `previousValue`, `reason`
  (`item-press`, `keyboard-select`, `typeahead`, `clear-press`, `programmatic`…) and `source`
  (`keyboard`, `mouse`, `touch`, `pen`, `programmatic`, `agent`, `unknown`).
- `vs:beforechange`, cancelable with `preventDefault()`, before every change (user,
  `setValue`, `clear`, clear button); `setValue()` returns `false` when cancelled.
- `vs:open` / `vs:close` detail: `{ open, reason, source }` (was `null`).
- `setValue()` / `clear()` accept `source: 'agent'` to tag changes made by an agent.
- `snapshot()`: serializable state (value, label, open, disabled, required, invalid, loading,
  query, highlighted option, options) for tools and agents.
- Options `loop` (arrow keys wrap around), `filter` (`'contains'`, `'startsWith'` or a
  function) and `debug` (log every `vs:*` event with its reason and source).

- Remote search: `loadOptions(query, { signal })` returns the options to show, with
  `minQueryLength`, `loadingText`, `errorText` and `minQueryText`. Previous requests are
  aborted, `aria-busy` and announcements reflect loading and errors, and the selected option
  is kept so the form value survives new results.
- `vs:change` detail has a `data` field (the option's `data-*` attributes).
- Documentation site (`index.html`, the `pnpm dev` playground): installation, markup, every
  option, rendering modes, local and remote search, events with a live log, API playground,
  forms, keyboard, accessibility, theming tokens and classes, positioning, frameworks,
  TypeScript, browser support, migration, troubleshooting. An e2e test checks that every
  option, property, method, event, custom property and class is documented.
- Example: French address search with the Géoplateforme geocoding service
  (`examples/adresse.html`).

### Fixed

- Search mode no longer overwrites the text being typed when options change while the list
  is open; the selected label is written back when the list closes.
- `setValue()` with the value of a disabled option returns `false` in custom mode too (it
  returned `true` without selecting anything); native modes already did.

## 2.1.0

### Added

- `searchDebounce` option (ms, default `0`): wait before filtering while typing, useful for very
  large lists. Enter, arrows and Tab apply the pending filter first; Escape and closing the list
  drop it.

### Changed

- Document-level listeners (outside click, cleanup of removed widgets, form reset) are shared by
  all instances of a document: three listeners in total instead of three per select, removed
  with the last instance. Works per document, so selects inside iframes are handled too.

## 2.0.1

No change to the public API or behaviour.

### For users

- Type declarations are generated from the TypeScript source, so they always match the code.
  They now ship in `dist/` (`select.d.ts`, `select.d.cts`) instead of `types/`; imports
  resolve them through `exports`, nothing to change on your side.
- `select.min.css` is built with cssnano 9: same rules, declarations keep their source order,
  and the obsolete `::-moz-placeholder` prefix is gone.
- JS bundles are built with tsdown (Rolldown + Oxc). File names are unchanged.

### Internal

- Source rewritten in TypeScript (`src/select.ts`, strict).
- Lint with oxlint and format with oxfmt instead of ESLint and Prettier.
- The demo and the browser tests use the minified UMD build.
- Dependencies updated (postcss 8.5, autoprefixer 10.7, pnpm 11.29, GitHub Actions v7).
- Renovate groups updates: one weekly PR for non-major updates, one for GitHub Actions.

## 2.0.0

Rewrite of the widget as an accessible WAI-ARIA combobox that keeps the native `<select>` as the
source of truth.

### Breaking changes

- **Package name**: published as `@yoanmarchal/vanilla-select`. The unscoped `vanilla-select`
  package on npm is an unrelated project.
- **`change` event detail** is now `{ value, label, option }` (was the label string). A new
  `vs:change` event carries the same detail in every rendering mode.
- **Removed** `toggleActiveClass()` (use `toggle()`), the `rel` attribute on rendered options
  (use `data-value`), and the `isToggled` property (use `isOpen`).
- **CommonJS build** renamed to `dist/select.cjs` (`require('@yoanmarchal/vanilla-select')` now returns the
  class). Use the package `exports`: `@yoanmarchal/vanilla-select` and `@yoanmarchal/vanilla-select/style.css`.
- **UMD**: `unpkg` / `jsdelivr` point to `dist/select.umd.min.js`.
- **Styles**: the stylesheet only styles `.select*` elements (1.x leaked demo rules such as
  `p { margin-top: 200px }`). Colors and sizes are CSS custom properties (`--vs-*`). The control
  is in normal flow with a minimum height (`--vs-height`) instead of a fixed 40px box.
- The `value="hide"` placeholder is deprecated (console warning); use `value=""`.
- Requires evergreen browsers (no transpilation).

### Added

- Full keyboard support (arrows, Home/End, PageUp/PageDown, typeahead, Escape, Tab, Alt+arrows),
  `aria-activedescendant`, label association, forwarding of `aria-describedby` /
  `aria-errormessage`.
- `search` mode (editable combobox) with accent-insensitive filtering and a debounced,
  translatable result count (`resultsText`, `noResultsText`).
- `clearable` option, `clear()`, `setValue('')` selects the placeholder.
- Rendering modes: `native: 'auto'` (customizable `<select>`, `appearance: base-select`) and
  `nativeOnTouch` (operating system picker on touch devices). `instance.mode`.
- `vs:open` / `vs:close` events.
- Popover + anchor positioning: the list escapes `overflow: hidden` parents and flips above
  near the bottom of the viewport (JS flip fallback elsewhere).
- Dark mode following the page `color-scheme`, forced-colors support, RTL (logical properties),
  checkmark on the selected option, WCAG 2.2 AA default colors.
- Form integration: `required` validation, `form.reset()`, `disabled`, options added later,
  `select.value` / `selectedIndex` assignments from code.
- Automatic cleanup when the widget is removed from the DOM without `destroy()`.
- TypeScript declarations (ESM and CommonJS).
- Minified UMD build and source maps.
- Tests: unit (jsdom), browser (Playwright on Chromium, Firefox, WebKit) with axe; GitHub Actions CI.
