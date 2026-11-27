# Vanilla select

Accessible, dependency-free enhancement of the native `<select>`: WAI-ARIA combobox, full keyboard support, optional search, native form behaviour preserved.

## Usage

```js
import Select from 'vanilla-select'
import 'vanilla-select/style.css'

const select = new Select(document.querySelector('#month'))   // or new Select('#month')
new Select('#city', { search: true })                          // or <select data-search>
```

Without a bundler, load `dist/select.umd.js` (exposes `window.Select`) and `dist/select.min.css`,
e.g. from unpkg or jsDelivr. CommonJS: `const Select = require('vanilla-select')`.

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
`--vs-height`, `--vs-font-size`, `--vs-z-index`. Defaults meet WCAG 2.2 AA contrast on a white
page, and the component keeps its states visible in Windows High Contrast (forced colors).

### Events

The native select dispatches `input` and `change` (bubbling) when the user picks an option.
`event.detail` is the selected label, `select.value` the selected value.

### API

| Member | Description |
| --- | --- |
| `value` (get/set) | Current value |
| `setValue(value, { silent })` | Select by value; `silent` skips events |
| `open()` / `close()` / `toggle()` | Control the list |
| `focus()` | Focus the visible control |
| `refresh()` | Rebuild from the native options |
| `destroy()` | Remove the custom UI, restore the native select |
| `Select.getInstance(el)` | Get the instance attached to a select |

### Accessibility

Implements the WAI-ARIA combobox pattern (select-only, or editable with list autocomplete in
search mode): arrows, Home/End, PageUp/PageDown, Enter/Space, Escape, Tab, Alt+Arrows and
typeahead; `aria-activedescendant`, label association, live result count when searching.

## Development

`pnpm build` builds the library to `dist`:

* `dist/select.esm.js`: ES module (`import`)
* `dist/select.cjs`: CommonJS (`require`)
* `dist/select.umd.js`: UMD for `<script>` tags (`window.Select`)
* `dist/select.min.css`: stylesheet (`vanilla-select/style.css`)

`pnpm dev` serves the demo (`index.html`) and recompiles the Sass on change; run `pnpm watch:js` alongside to rebuild the JS.

`pnpm test` builds the library, then runs the tests (Node >= 22).

## License

[MIT](LICENSE).
