# Vanilla select

Accessible, dependency-free enhancement of the native `<select>`: WAI-ARIA combobox, full keyboard support, optional search, native form behaviour preserved. TypeScript types included.

> **Full documentation with live demos**: run `pnpm dev` (the documentation is the dev
> playground, `index.html`, with a complete French translation in `fr/index.html`). It covers
> every option, event, method, CSS custom property and class; a test fails if one is added
> without being documented, in either language.
>
> Upgrading from 1.x? See [CHANGELOG.md](CHANGELOG.md) for the breaking changes.

## Usage

```sh
npm install @yoanmarchal/vanilla-select
```

```js
import Select from '@yoanmarchal/vanilla-select'
import '@yoanmarchal/vanilla-select/style.css'

const select = new Select(document.querySelector('#month')) // or new Select('#month')
new Select('#city', { search: true }) // or <select data-search>
```

Without a bundler, load `dist/select.umd.min.js` (exposes `window.Select`) and
`dist/select.min.css`, e.g. from
`https://cdn.jsdelivr.net/npm/@yoanmarchal/vanilla-select@2/dist/select.umd.min.js`. CommonJS: `const Select = require('@yoanmarchal/vanilla-select')`.

The native `<select>` stays in the DOM (visually hidden) and remains the source of truth:
form submission, `required` validation, `form.reset()` and `disabled` keep working.
A first option with `value=""` is used as placeholder. `<optgroup>` and disabled options are
supported. Options added/removed later are picked up automatically, and so are
`select.value = ...` / `select.selectedIndex = ...` assignments from your code (without
events, like a native select).

`aria-describedby` and `aria-errormessage` set on the native `<select>` are forwarded to the
visible control (and kept in sync), so help text and error messages reach screen readers.

> `value="hide"` placeholders still work but are deprecated: native validation does not treat
> them as empty, so the component sets a custom validity message (`requiredMessage` option)
> when such a placeholder is selected on a `required` select.

### Options

| Option              | Default                                | Description                                                                                                 |
| ------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `search`            | `false`                                | Editable combobox with list filtering (also `data-search`)                                                  |
| `clearable`         | `false`                                | Adds a button that resets to the placeholder (also `data-clearable`)                                        |
| `native`            | `false`                                | `'auto'`: real `<select>` styled with `appearance: base-select` where supported                             |
| `nativeOnTouch`     | `false`                                | Keep the operating system picker on touch devices (`pointer: coarse`)                                       |
| `noResultsText`     | `'No results'`                         | Shown when a search matches nothing                                                                         |
| `resultsText`       | English plural                         | `(count) => string`, announced to screen readers while filtering (debounced)                                |
| `clearLabel`        | `'Clear selection'`                    | Accessible name of the clear button                                                                         |
| `requiredMessage`   | `'Please select an item in the list.'` | Validation message for legacy non-empty placeholders                                                        |
| `searchDebounce`    | `0`                                    | Delay (ms) before filtering while typing, for very large lists. Enter/arrows apply the pending filter first |
| `loadOptions`       | `null`                                 | `(query, { signal }) => Promise<{ value, label, data? }[]>`: remote search (see below)                      |
| `minQueryLength`    | `1`                                    | Remote search: characters required before `loadOptions` is called                                           |
| `loadingText`       | `'Loading…'`                           | Remote search: shown and announced while waiting                                                            |
| `errorText`         | `'Could not load results'`             | Remote search: shown and announced when `loadOptions` fails                                                 |
| `minQueryText`      | `n => 'Type at least n characters'`    | Remote search: shown while the query is too short                                                           |
| `loop`              | `false`                                | Arrow keys wrap from the last option to the first and back                                                  |
| `filter`            | `'contains'`                           | Local search matching: `'contains'`, `'startsWith'` or `(option, query) => boolean`                         |
| `debug`             | `false`                                | Log every `vs:*` event with its reason: `true` (console) or `(type, detail) => void`                        |
| `maxSelected`       | `0`                                    | `<select multiple>`: maximum number of selected options (`0`: no limit)                                     |
| `selectedText`      | `n => "n selected"`                    | `<select multiple>`: text of the select-only control when options are selected                              |
| `removeLabel`       | `l => "Remove l"`                      | `<select multiple>`: accessible name of a chip's remove button                                              |
| `selectedListLabel` | `"Selected"`                           | `<select multiple>`: accessible name of the list of chips                                                   |

Translate the texts by passing your own, e.g. in French:

```js
new Select('#ville', {
  search: true,
  noResultsText: 'Aucun résultat',
  resultsText: (n) => `${n} résultat${n > 1 ? 's' : ''}`,
  clearLabel: 'Effacer la sélection',
})
```

### Multiple selection

Enhance a `<select multiple>`: options are toggled (the list stays open to pick more), the
selection is shown as chips with remove buttons, and the native element still submits every
value.

```js
const toppings = new Select('#toppings', { clearable: true, maxSelected: 3 })
toppings.values // ['ham']
toppings.setValue(['cheese', 'mushrooms'])
select.addEventListener('vs:change', (e) => console.log(e.detail.values, e.detail.previousValues))
```

### Remote search

Pass `loadOptions` to query a server instead of filtering the options already in the page.
It receives the typed text and an `AbortSignal`, and returns the options to show:

```js
new Select('#city', {
  minQueryLength: 3,
  searchDebounce: 300, // one request when typing pauses
  loadOptions: async (query, { signal }) => {
    const res = await fetch(`/api/cities?q=${encodeURIComponent(query)}`, { signal })
    if (!res.ok) throw new Error(res.statusText) // shows errorText
    const cities = await res.json()
    return cities.map((c) => ({ value: c.id, label: c.name, data: { zip: c.zip } }))
  },
})
```

- A newer query aborts the previous request (pass `signal` to `fetch`); late responses are ignored.
- Results are shown as returned (no local filtering), and the typed text is never overwritten.
- While loading, the list has `aria-busy="true"` and `loadingText` is announced; Enter waits
  for the results instead of picking from the previous ones.
- The selected option stays in the native `<select>` when new results arrive, so the form
  still submits it.
- `data` values become `data-*` attributes of the `<option>` and are passed in
  `vs:change` as `event.detail.data`.

[examples/adresse.html](examples/adresse.html) searches French addresses with the
Géoplateforme geocoding service (Base Adresse Nationale), with French texts.

### Rendering modes

`instance.mode` tells which one is used:

- **`custom`** (default): the ARIA combobox built by this library. Always used with `search`.
- **`base-select`** (`native: 'auto'`): in browsers that support the customizable select
  (`appearance: base-select`: Chrome/Edge 135+, Safari 27+), a real `<select>` styled with the
  same tokens. The browser handles keyboard, focus and accessibility. Other browsers fall back
  to `custom`. It replaces the mobile OS picker with an in-page list.
- **`os`** (`nativeOnTouch: true`): on touch devices, a styled closed control that opens the
  operating system picker (wheel or sheet), usually more comfortable on phones.

The API, `clearable`, theming and events work the same in every mode, except `close()` and
`vs:open`/`vs:close`, which only apply to `custom` (browsers do not expose the native picker state).

### Theming

All colors and sizes are CSS custom properties on `.select`; override them anywhere up the tree:

```css
.select {
  --vs-fg: #1c2230;
  --vs-bg: #fff;
  --vs-border: #6b7280; /* keep >= 3:1 against the page */
  --vs-focus: #2f5bd3; /* keep >= 3:1 against the page */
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

All events are dispatched on the native `<select>` and bubble.

| Event             | When                                                 | `event.detail`                                                       |
| ----------------- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| `vs:beforechange` | before any change; `preventDefault()` cancels it     | next `{ value, label, option, data, previousValue, reason, source }` |
| `input`           | the user (or `setValue` / `clear`) changes the value | none                                                                 |
| `change`          | same                                                 | same as `vs:change` in custom mode                                   |
| `vs:change`       | same, in every mode                                  | `{ value, label, option, data, previousValue, reason, source }`      |
| `vs:open`         | the list opens (custom mode)                         | `{ open, reason, source }`                                           |
| `vs:close`        | the list closes (custom mode)                        | `{ open, reason, source }`                                           |

`reason` says what caused it (`item-press`, `keyboard-select`, `typeahead`, `clear-press`,
`escape-key`, `outside-press`, `programmatic`…) and `source` the input (`keyboard`, `mouse`,
`touch`, `pen`, `programmatic`, `agent`). Every part has a `data-slot` and the state is exposed as
`data-*` attributes (`data-open`, `data-highlighted`, `data-selected`, `data-disabled`,
`data-placeholder`…), see the documentation.

```js
select.addEventListener('vs:change', (e) => console.log(e.detail.value, e.detail.reason, e.detail.source))
```

### API

| Member                                | Description                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `value` (get/set)                     | Current value                                                                                                                       |
| `setValue(value, { silent, source })` | Select by value (`''` selects the placeholder); `silent` skips events; `source: 'agent'` tags the events                            |
| `clear({ silent, source })`           | Reset to the placeholder                                                                                                            |
| `snapshot()`                          | Serializable state (value, label, open, options, highlighted…) for tools and agents                                                 |
| `open()` / `close()` / `toggle()`     | Control the list                                                                                                                    |
| `focus()`                             | Focus the visible control                                                                                                           |
| `refresh()`                           | Re-read the native options (usually automatic)                                                                                      |
| `destroy()`                           | Remove the custom UI, restore the native select (runs automatically on the next interaction if the widget was removed from the DOM) |
| `Select.getInstance(el)`              | Get the instance attached to a select                                                                                               |
| `mode`                                | `'custom'`, `'base-select'` or `'os'`                                                                                               |

### Accessibility

Implements the WAI-ARIA combobox pattern (select-only, or editable with list autocomplete in
search mode): arrows, Home/End, PageUp/PageDown, Enter/Space, Escape, Tab, Alt+Arrows and
typeahead; `aria-activedescendant`, label association, debounced live result count when searching.

Checked automatically with axe (WCAG 2.2 AA) in Chromium, Firefox and WebKit, plus keyboard,
focus ring, forced colors and scrollbar tests. Screen reader checks are manual: see
[docs/screen-reader-testing.md](docs/screen-reader-testing.md).

## Development

The source is TypeScript (`src/select.ts`), built with [tsdown](https://tsdown.dev/)
(Rolldown + Oxc). `pnpm build` writes to `dist`:

- `dist/select.esm.js`: ES module (`import`)
- `dist/select.cjs`: CommonJS (`require`)
- `dist/select.umd.js` / `dist/select.umd.min.js`: UMD for `<script>` tags (`window.Select`)
- `dist/select.d.ts` / `dist/select.d.cts`: declarations generated from the source
  (Oxc isolated declarations; the `.d.cts` is rewritten to `export =` by `scripts/cjs-dts.js`)
- source maps for every JS file
- `dist/select.min.css`: stylesheet (`@yoanmarchal/vanilla-select/style.css`)

| Command            | What it does                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`         | Serve the demo (`index.html`), recompile the Sass and rebuild the JS on change                                                               |
| `pnpm test`        | Build, then unit tests (jsdom, run on the `.ts` source) and package entry point checks (Node >= 22.18)                                       |
| `pnpm test:e2e`    | Browser tests with Playwright on the minified build: axe, keyboard, forced colors, popover, perf                                             |
| `pnpm typecheck`   | `tsc` on the source (strict, `isolatedDeclarations`, `erasableSyntaxOnly`)                                                                   |
| `pnpm test:types`  | Type-check `test/types` against the generated declarations                                                                                   |
| `pnpm lint`        | [oxlint](https://oxc.rs/docs/guide/usage/linter.html) + [oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) check (`pnpm format` to fix) |
| `pnpm ci:local`    | Run the GitHub Actions workflow locally with [act](https://github.com/nektos/act) (Docker required)                                          |
| `pnpm deploy:docs` | Build and publish the documentation site to the `gh-pages` branch (run on a clean `main`; `--dry-run` to commit without pushing)             |

Browser tests need Playwright browsers (`pnpm exec playwright install`), or run the Chromium
project on an installed browser: `PW_CHANNEL=chrome pnpm test:e2e --project=chromium`.

## License

[MIT](LICENSE).
