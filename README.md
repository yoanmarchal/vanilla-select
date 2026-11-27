# Vanilla select

Accessible, dependency-free enhancement of the native `<select>`: WAI-ARIA combobox, full keyboard support, optional search, native form behaviour preserved.

## Usage

```js
import Select from 'vanilla-select'
import 'vanilla-select/style.css'

const select = new Select(document.querySelector('#month'))   // or new Select('#month')
new Select('#city', { search: true })                          // or <select data-search>
```

Without a bundler, load `dist/select.umd.min.js` (exposes `window.Select`) and
`dist/select.min.css`, e.g. from unpkg or jsDelivr. CommonJS: `const Select = require('vanilla-select')`.

The native `<select>` stays in the DOM (visually hidden) and remains the source of truth:
form submission, `required` validation, `form.reset()` and `disabled` keep working.
A first option with `value=""` is used as placeholder. `<optgroup>` and disabled options are
supported. Options added/removed later are picked up automatically.

`aria-describedby` and `aria-errormessage` set on the native `<select>` are forwarded to the
visible control (and kept in sync), so help text and error messages reach screen readers.

> `value="hide"` placeholders still work but are deprecated: native validation does not treat
> them as empty, so the component sets a custom validity message (`requiredMessage` option)
> when such a placeholder is selected on a `required` select.

### Options

| Option | Default | Description |
| --- | --- | --- |
| `search` | `false` | Editable combobox with list filtering (also `data-search`) |
| `noResultsText` | `'No results'` | Shown when a search matches nothing |
| `requiredMessage` | `'Please select an item in the list.'` | Validation message for legacy non-empty placeholders |
| `clearable` | `false` | Adds a button that resets to the placeholder (also `data-clearable`) |
| `clearLabel` | `'Clear selection'` | Accessible name of that button |

### Theming

All colors and sizes are CSS custom properties on `.select`; override them anywhere up the tree:

```css
.select {
  --vs-fg: #1c2230;
  --vs-bg: #fff;
  --vs-border: #6b7280;   /* keep >= 3:1 against the page */
  --vs-focus: #2f5bd3;    /* keep >= 3:1 against the page */
  --vs-active-bg: #1c2230;
  --vs-active-fg: #fff;
  --vs-radius: 6px;
  --vs-width: 100%;
}
```

Also available: `--vs-muted`, `--vs-bg-hover`, `--vs-list-bg`, `--vs-separator`, `--vs-invalid`,
`--vs-height` (minimum height), `--vs-font-size`, `--vs-list-max-height`, `--vs-z-index`.

Defaults meet WCAG 2.2 AA contrast, and states stay visible in Windows High Contrast
(forced colors). The control grows with its content (text zoom, long labels) and uses
logical properties, so it works in right-to-left pages.

**Dark mode** follows your page's `color-scheme`: declare `color-scheme: light dark` on `:root`
and the component switches with the OS (uses `light-dark()`, light palette in older browsers).
A page without it stays light.

### Positioning

When the browser supports the Popover API and CSS anchor positioning, the list is rendered in
the top layer, tethered to the control: it escapes `overflow: hidden` ancestors and flips above
the control near the bottom of the viewport. Elsewhere it is positioned absolutely and still
opens upwards when there is no room below, but it can be clipped by an `overflow: hidden` parent.

### Browser support

Evergreen browsers (no transpilation, ES2020). Popover/anchor positioning and `light-dark()`
are progressive enhancements with fallbacks.

### Events

The native select dispatches `input` and `change` (bubbling) when the user picks or clears an
option. `event.detail` is the selected label (`''` when cleared), `select.value` the selected value.

### API

| Member | Description |
| --- | --- |
| `value` (get/set) | Current value |
| `setValue(value, { silent })` | Select by value (`''` selects the placeholder); `silent` skips events |
| `clear({ silent })` | Reset to the placeholder |
| `open()` / `close()` / `toggle()` | Control the list |
| `focus()` | Focus the visible control |
| `refresh()` | Rebuild from the native options |
| `destroy()` | Remove the custom UI, restore the native select (runs automatically on the next interaction if the widget was removed from the DOM) |
| `Select.getInstance(el)` | Get the instance attached to a select |

### Accessibility

Implements the WAI-ARIA combobox pattern (select-only, or editable with list autocomplete in
search mode): arrows, Home/End, PageUp/PageDown, Enter/Space, Escape, Tab, Alt+Arrows and
typeahead; `aria-activedescendant`, label association, live result count when searching.

## Development

`pnpm build` builds the library to `dist`:

* `dist/select.esm.js`: ES module (`import`)
* `dist/select.cjs`: CommonJS (`require`)
* `dist/select.umd.js` / `dist/select.umd.min.js`: UMD for `<script>` tags (`window.Select`)
* source maps for every JS file
* `dist/select.min.css`: stylesheet (`vanilla-select/style.css`)

`pnpm dev` serves the demo (`index.html`) and recompiles the Sass on change; run `pnpm watch:js` alongside to rebuild the JS.

`pnpm test` builds the library, then runs the tests (Node >= 22).

## License

[MIT](LICENSE).
