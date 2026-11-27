# Vanilla select

`npm run build` builds the library to `dist`, generating three files:

* `dist/select.cjs.js`
    A CommonJS bundle, suitable for use in Node.js, that `require`s the external dependency. This corresponds to the `"main"` field in package.json
* `dist/select.esm.js`
    an ES module bundle, suitable for use in other people's libraries and applications, that `import`s the external dependency. This corresponds to the `"module"` field in package.json
* `dist/select.umd.js`
    a UMD build, suitable for use in any environment (including the browser, as a `<script>` tag), that includes the external dependency. This corresponds to the `"browser"` field in package.json

`npm run dev` builds the library, then keeps rebuilding it whenever the source files change using [rollup-watch](https://github.com/rollup/rollup-watch).

`npm test` builds the library, then tests it.

## Variations

* [babel](https://github.com/rollup/rollup-starter-lib/tree/babel) — illustrates writing the source code in ES2015 and transpiling it for older environments with [Babel](https://babeljs.io/)
* [buble](https://github.com/rollup/rollup-starter-lib/tree/buble) — similar, but using [Bublé](https://buble.surge.sh/) which is a faster alternative with less configuration
* [TypeScript](https://github.com/rollup/rollup-starter-lib/tree/typescript) — uses [TypeScript](https://www.typescriptlang.org/) for type-safe code and transpiling


## Usage

```js
import Select from 'vanilla-select'

const select = new Select(document.querySelector('#month'))   // or new Select('#month')
new Select('#city', { search: true })                          // or <select data-search>
```

The native `<select>` stays in the DOM (visually hidden) and remains the source of truth:
form submission, `required` validation, `form.reset()` and `disabled` keep working.
A first option with `value=""` or `value="hide"` is used as placeholder. `<optgroup>` and
disabled options are supported. Options added/removed later are picked up automatically.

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

## License

[MIT](LICENSE).
