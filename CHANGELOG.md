# Changelog

## Unreleased

No change to the public API or behaviour.

- Source rewritten in TypeScript (`src/select.ts`, strict). Declarations are now generated from
  the source instead of being written by hand, so they cannot drift from the code.
- Build with tsdown (Rolldown + Oxc) instead of Rollup + terser. Published file names are
  unchanged. Type declarations moved from `types/` to `dist/` (resolved through `exports`).
- Lint with oxlint and format with oxfmt instead of ESLint and Prettier.
- The demo and the browser tests use the minified UMD build.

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
