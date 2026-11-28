import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
const { window } = dom
for (const key of [
  'document',
  'Event',
  'CustomEvent',
  'KeyboardEvent',
  'MutationObserver',
  'HTMLElement',
  'Option',
  'AbortController',
]) {
  globalThis[key] = window[key]
}

const { default: Select } = await import('../src/select.ts')

const html = `
  <form id="f">
    <label for="s">Month</label>
    <select id="s" name="s" required>
      <option value="">-- pick --</option>
      <option value="jan">January</option>
      <option value="feb" disabled>February</option>
      <option value="mar">March</option>
      <optgroup label="Later">
        <option value="apr">April</option>
      </optgroup>
    </select>
  </form>`

let select, instance, combobox, listbox

const key = (k, opts = {}) =>
  combobox.dispatchEvent(
    new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts })
  )

beforeEach(() => {
  document.body.innerHTML = html
  select = document.getElementById('s')
  instance = new Select(select)
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options
})

test('renders ARIA combobox + listbox linked to the label', () => {
  assert.equal(combobox.getAttribute('role'), 'combobox')
  assert.equal(combobox.getAttribute('aria-expanded'), 'false')
  assert.equal(combobox.getAttribute('aria-controls'), listbox.id)
  assert.equal(listbox.getAttribute('role'), 'listbox')
  assert.equal(combobox.getAttribute('aria-labelledby'), document.querySelector('label').id)
  assert.equal(listbox.querySelectorAll('[role="option"]').length, 4) // placeholder excluded
  assert.equal(listbox.querySelectorAll('[role="group"]').length, 1)
  assert.equal(combobox.textContent, '-- pick --')
})

test('initialising twice returns the same instance', () => {
  assert.equal(new Select(select), instance)
  assert.equal(document.querySelectorAll('.select').length, 1)
})

test('rejects non-select elements', () => {
  assert.throws(() => new Select(document.body), TypeError)
  assert.throws(() => new Select('#nope'), TypeError)
})

test('keyboard: open, skip disabled option, select with Enter', () => {
  const events = []
  select.addEventListener('change', (e) => events.push(e.detail.label))

  key('ArrowDown')
  assert.equal(combobox.getAttribute('aria-expanded'), 'true')
  assert.equal(document.getElementById(combobox.getAttribute('aria-activedescendant')).textContent, 'January')

  key('ArrowDown') // skips disabled February
  assert.equal(document.getElementById(combobox.getAttribute('aria-activedescendant')).textContent, 'March')

  key('Enter')
  assert.equal(select.value, 'mar')
  assert.equal(combobox.textContent, 'March')
  assert.equal(combobox.getAttribute('aria-expanded'), 'false')
  assert.deepEqual(events, ['March'])
})

test('Escape closes without changing the value', () => {
  key('ArrowDown')
  key('ArrowDown')
  key('Escape')
  assert.equal(select.value, '')
  assert.equal(combobox.getAttribute('aria-expanded'), 'false')
})

test('typeahead selects matching option while closed', () => {
  key('a')
  assert.equal(select.value, 'apr')
})

test('clicking a disabled option does nothing', () => {
  instance.open()
  listbox.querySelector('[data-value="feb"]').click()
  assert.equal(select.value, '')
})

test('clicking an option selects it and closes', () => {
  instance.open()
  listbox.querySelector('[data-value="jan"]').click()
  assert.equal(select.value, 'jan')
  assert.equal(instance.isOpen, false)
  assert.equal(listbox.querySelector('[data-value="jan"]').getAttribute('aria-selected'), 'true')
})

test('form submission still uses the native select value', () => {
  instance.setValue('apr')
  const data = new window.FormData(document.getElementById('f'))
  assert.equal(data.get('s'), 'apr')
})

test('form reset re-syncs the custom UI', async () => {
  instance.setValue('jan')
  document.getElementById('f').reset()
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(combobox.textContent, '-- pick --')
})

test('programmatic native change is reflected', () => {
  select.value = 'mar'
  select.dispatchEvent(new Event('change'))
  assert.equal(combobox.textContent, 'March')
})

test('options added later are picked up', async () => {
  select.appendChild(new Option('May', 'may'))
  await new Promise((r) => setTimeout(r, 10))
  assert.ok(listbox.querySelector('[data-value="may"]'))
})

test('disabled select cannot be opened', async () => {
  select.disabled = true
  await new Promise((r) => setTimeout(r, 10))
  instance.open()
  assert.equal(instance.isOpen, false)
  assert.equal(combobox.getAttribute('aria-disabled'), 'true')
})

test('outside pointerdown closes the list', () => {
  instance.open()
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  assert.equal(instance.isOpen, false)
})

test('destroy restores the native select and removes listeners', () => {
  instance.destroy()
  assert.equal(document.querySelector('.select'), null)
  assert.equal(select.classList.contains('select-hidden'), false)
  assert.notEqual(new Select(select), instance)
})

test('search mode filters and selects', () => {
  instance.destroy()
  select.setAttribute('data-search', '')
  instance = new Select(select)
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options

  assert.equal(combobox.tagName, 'INPUT')
  assert.equal(combobox.getAttribute('aria-autocomplete'), 'list')

  combobox.value = 'mar'
  combobox.dispatchEvent(new Event('input', { bubbles: true }))
  const visible = [...listbox.querySelectorAll('[role="option"]')].filter((li) => !li.hidden)
  assert.deepEqual(
    visible.map((li) => li.textContent),
    ['March']
  )

  key('Enter')
  assert.equal(select.value, 'mar')
  assert.equal(combobox.value, 'March')

  combobox.value = 'zzz'
  combobox.dispatchEvent(new Event('input', { bubbles: true }))
  assert.equal(instance.emptyEl.hidden, false)
  key('Escape')
  assert.equal(combobox.value, 'March') // restored on close
})

test('forwards aria-describedby / aria-errormessage and keeps them in sync', async () => {
  instance.destroy()
  select.setAttribute('aria-describedby', 'help')
  instance = new Select(select)
  combobox = instance.customSelect.el
  assert.equal(combobox.getAttribute('aria-describedby'), 'help')
  assert.equal(combobox.getAttribute('aria-required'), 'true')

  select.setAttribute('aria-describedby', 'help other')
  select.setAttribute('aria-errormessage', 'err')
  select.required = false
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(combobox.getAttribute('aria-describedby'), 'help other')
  assert.equal(combobox.getAttribute('aria-errormessage'), 'err')
  assert.equal(combobox.hasAttribute('aria-required'), false)
})

test('legacy value="hide" placeholder does not satisfy required', () => {
  document.body.innerHTML = `
    <select id="h" required>
      <option value="hide">-- pick --</option>
      <option value="a">A</option>
    </select>`
  const el = document.getElementById('h')
  const warn = console.warn
  console.warn = () => {}
  const inst = new Select(el)
  console.warn = warn

  assert.equal(el.checkValidity(), false)
  inst.setValue('a')
  assert.equal(el.checkValidity(), true)

  el.selectedIndex = 0
  el.dispatchEvent(new Event('change'))
  assert.equal(el.checkValidity(), false)

  inst.destroy()
  assert.equal(el.validationMessage, '') // custom validity cleaned up
})

test('does not clear a custom validity set by user code', () => {
  select.setCustomValidity('custom error')
  instance.setValue('jan')
  assert.equal(select.validationMessage, 'custom error')
  select.setCustomValidity('')
})

test('clearable: button resets to the placeholder and fires change', () => {
  instance.destroy()
  select.setAttribute('data-clearable', '')
  instance = new Select(select)
  const button = instance.customSelect.wrapper.querySelector('.select-clear')
  assert.ok(button)
  assert.equal(button.getAttribute('aria-label'), 'Clear selection')
  assert.equal(button.hidden, true) // nothing to clear yet

  instance.setValue('jan')
  assert.equal(button.hidden, false)

  const events = []
  select.addEventListener('change', (e) => events.push(e.detail.label))
  button.click()
  assert.equal(select.value, '')
  assert.equal(instance.customSelect.el.textContent, '-- pick --')
  assert.equal(button.hidden, true)
  assert.deepEqual(events, [''])
  assert.equal(document.activeElement, instance.customSelect.el)
})

test('setValue("") selects the placeholder', () => {
  instance.setValue('mar')
  assert.equal(instance.setValue(''), true)
  assert.equal(select.value, '')
  assert.equal(listbox.querySelector('[aria-selected="true"]'), null)
})

test('clear() on a select without placeholder leaves no selection', () => {
  document.body.innerHTML = '<select id="n"><option value="a">A</option><option value="b">B</option></select>'
  const el = document.getElementById('n')
  const inst = new Select(el)
  inst.clear()
  assert.equal(el.selectedIndex, -1)
  assert.equal(inst.selected, null)
})

test('auto-destroys when its DOM was removed without destroy()', () => {
  const wrapper = instance.customSelect.wrapper
  wrapper.remove()
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  assert.equal(Select.getInstance(select), null)
})

test('destroy() removes listeners (no reaction afterwards)', () => {
  const el = instance.customSelect.el
  instance.destroy()
  el.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  assert.equal(el.getAttribute('aria-expanded'), 'false')
  instance.destroy() // idempotent
})

test('fallback placement flips the list above when there is no room below', () => {
  const wrapper = instance.customSelect.wrapper
  wrapper.getBoundingClientRect = () => ({
    top: 700,
    bottom: 740,
    left: 0,
    right: 200,
    width: 200,
    height: 40,
  })
  Object.defineProperty(listbox, 'offsetHeight', { configurable: true, get: () => 250 })
  window.innerHeight = 768
  globalThis.window = window
  instance.open()
  assert.ok(wrapper.classList.contains('is-flipped'))
  instance.close()
  assert.ok(!wrapper.classList.contains('is-flipped'))
  delete globalThis.window
})

test('events v2: change/vs:change carry { value, label, option }, vs:open / vs:close fire', () => {
  const log = []
  select.addEventListener('change', (e) => log.push(['change', e.detail.value, e.detail.label]))
  select.addEventListener('vs:change', (e) =>
    log.push(['vs:change', e.detail.value, e.detail.option.tagName])
  )
  select.addEventListener('vs:open', () => log.push(['vs:open']))
  select.addEventListener('vs:close', () => log.push(['vs:close']))

  key('ArrowDown')
  key('Enter')
  assert.deepEqual(log, [
    ['vs:open'],
    ['change', 'jan', 'January'],
    ['vs:change', 'jan', 'OPTION'],
    ['vs:close'],
  ])
})

test('legacy APIs removed in v2', () => {
  assert.equal(typeof instance.toggleActiveClass, 'undefined')
  assert.equal(listbox.querySelector('[rel]'), null)
})

test('search announces a debounced, customisable result count', async () => {
  instance.destroy()
  select.setAttribute('data-search', '')
  instance = new Select(select, { resultsText: (n) => `${n} résultat${n > 1 ? 's' : ''}` })
  combobox = instance.customSelect.el
  const status = instance.customSelect.wrapper.querySelector('[role="status"]')

  for (const v of ['m', 'ma', 'mar']) {
    combobox.value = v
    combobox.dispatchEvent(new Event('input', { bubbles: true }))
  }
  assert.equal(status.textContent, '') // not announced on every keystroke
  await new Promise((r) => setTimeout(r, 450))
  assert.equal(status.textContent, '1 résultat')
})

test('default English plural for results', async () => {
  instance.destroy()
  select.setAttribute('data-search', '')
  instance = new Select(select)
  combobox = instance.customSelect.el
  combobox.value = 'a'
  combobox.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 450))
  assert.match(instance.statusEl.textContent, /^\d+ results$/)
})

const withGlobals = (globals, fn) => {
  const saved = {}
  for (const k of Object.keys(globals)) {
    saved[k] = globalThis[k]
    globalThis[k] = globals[k]
  }
  try {
    return fn()
  } finally {
    for (const k of Object.keys(globals)) {
      if (saved[k] === undefined) delete globalThis[k]
      else globalThis[k] = saved[k]
    }
  }
}

test('native: "auto" uses a styled real <select> where base-select is supported', () => {
  instance.destroy()
  instance = withGlobals(
    { CSS: { supports: (p, v) => p === 'appearance' && v === 'base-select' } },
    () => new Select(select, { native: 'auto', clearable: true })
  )
  const wrapper = instance.customSelect.wrapper
  assert.equal(instance.mode, 'base-select')
  assert.ok(wrapper.classList.contains('is-native'))
  assert.equal(instance.customSelect.el, select) // the real select is the control
  assert.equal(wrapper.querySelector('[role="combobox"]'), null)
  assert.equal(select.classList.contains('select-hidden'), false)

  const details = []
  select.addEventListener('vs:change', (e) => details.push(e.detail.value))
  instance.setValue('mar')
  assert.equal(select.value, 'mar')
  assert.equal(instance.selected, 'March')
  assert.equal(instance.setValue('feb'), false) // disabled option

  // a user change on the real select is reported with details too
  select.value = 'jan'
  select.dispatchEvent(new Event('change', { bubbles: true }))
  assert.deepEqual(details, ['mar', 'jan'])

  const clearBtn = wrapper.querySelector('.select-clear')
  assert.equal(clearBtn.hidden, false)
  clearBtn.click()
  assert.equal(select.value, '')
  assert.equal(clearBtn.hidden, true)

  instance.destroy()
  assert.equal(select.classList.contains('select-native'), false)
  assert.equal(document.querySelector('.select'), null)
})

test('native: falls back to the custom combobox without base-select support or with search', () => {
  instance.destroy()
  instance = withGlobals({ CSS: { supports: () => false } }, () => new Select(select, { native: 'auto' }))
  assert.equal(instance.mode, 'custom')
  instance.destroy()
  instance = withGlobals(
    { CSS: { supports: () => true } },
    () => new Select(select, { native: 'auto', search: true })
  )
  assert.equal(instance.mode, 'custom')
})

test('nativeOnTouch keeps the OS picker on coarse pointers only', () => {
  instance.destroy()
  const touchWindow = { matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }) }
  instance = withGlobals({ window: touchWindow }, () => new Select(select, { nativeOnTouch: true }))
  assert.equal(instance.mode, 'os')
  assert.ok(instance.customSelect.wrapper.classList.contains('is-os'))

  instance.destroy()
  const mouseWindow = { matchMedia: () => ({ matches: false }) }
  instance = withGlobals({ window: mouseWindow }, () => new Select(select, { nativeOnTouch: true }))
  assert.equal(instance.mode, 'custom')
})

test('large lists build and filter quickly', () => {
  const n = 5000
  document.body.innerHTML = `<select id="big" data-search><option value="">--</option>${Array.from(
    { length: n },
    (_, i) => `<option value="v${i}">Option ${i}</option>`
  ).join('')}</select>`
  let t = performance.now()
  const big = new Select('#big')
  const build = performance.now() - t
  const input = big.customSelect.el
  t = performance.now()
  input.value = 'Option 42'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  const filter = performance.now() - t
  const visible = big.items.filter((it) => !it.li.hidden).length
  assert.equal(visible, 111) // 42, 420-429, 4200-4299
  console.log(`  5000 options (jsdom): build ${build.toFixed(0)} ms, filter ${filter.toFixed(0)} ms`)
  assert.ok(build < 3000 && filter < 1000)
})

test('assigning select.value / selectedIndex from code updates the UI without events (D5)', () => {
  const events = []
  for (const t of ['input', 'change', 'vs:change']) select.addEventListener(t, () => events.push(t))

  select.value = 'mar'
  assert.equal(combobox.textContent, 'March')
  assert.equal(listbox.querySelector('[data-value="mar"]').getAttribute('aria-selected'), 'true')

  select.selectedIndex = 0
  assert.equal(combobox.textContent, '-- pick --')
  assert.equal(instance.selected, null)

  assert.deepEqual(events, []) // same as a native select: programmatic writes fire nothing
  assert.equal(select.value, '') // getter still works

  instance.destroy()
  assert.equal(Object.prototype.hasOwnProperty.call(select, 'value'), false) // restored
  select.value = 'jan'
  assert.equal(select.value, 'jan')
})

test('document listeners are shared: 3 for any number of instances, removed with the last one', () => {
  instance.destroy()
  // instances left by earlier tests have detached DOM: a pointerdown destroys them
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))

  const added = []
  const original = document.addEventListener
  document.addEventListener = function (type, ...rest) {
    added.push(type)
    return original.call(this, type, ...rest)
  }
  try {
    document.body.innerHTML = Array.from(
      { length: 10 },
      (_, i) => `<select id="m${i}"><option value="">--</option><option value="a">A</option></select>`
    ).join('')
    const many = Array.from({ length: 10 }, (_, i) => new Select(`#m${i}`))
    assert.deepEqual(added.toSorted(), ['focusin', 'pointerdown', 'reset'])

    // the shared pointerdown still closes the open instance on an outside click
    many[3].open()
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    assert.equal(many[3].isOpen, false)

    for (const s of many) s.destroy()
    added.length = 0
    const again = new Select('#m0') // hub was removed with the last instance: listeners installed again
    again.destroy()
    assert.deepEqual(added.toSorted(), ['focusin', 'pointerdown', 'reset'])
  } finally {
    document.addEventListener = original
  }
})

const searchSelect = (options) => {
  instance.destroy()
  select.setAttribute('data-search', '')
  instance = new Select(select, options)
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options
}
const type = (text) => {
  combobox.value = text
  combobox.dispatchEvent(new Event('input', { bubbles: true }))
}
const visibleLabels = () =>
  [...listbox.querySelectorAll('[role="option"]')].filter((li) => !li.hidden).map((li) => li.textContent)

test('searchDebounce waits before filtering, Enter applies the pending filter first', async () => {
  searchSelect({ searchDebounce: 200 })
  type('a')
  type('ap')
  assert.equal(instance.isOpen, false) // nothing filtered or opened yet
  assert.equal(visibleLabels().length, 4)

  key('Enter') // flushes the pending search, then selects its first match
  assert.equal(select.value, 'apr')

  type('ma')
  await new Promise((r) => setTimeout(r, 250))
  assert.equal(instance.isOpen, true)
  assert.deepEqual(visibleLabels(), ['March'])
})

test('searchDebounce: Escape and closing drop the pending search', async () => {
  searchSelect({ searchDebounce: 100 })
  type('mar')
  key('Escape') // list still closed: clears the text, cancels the timer
  await new Promise((r) => setTimeout(r, 150))
  assert.equal(instance.isOpen, false)
  assert.equal(combobox.value, '')
})

test('search: pick A, reopen, pick B updates the value (regression)', () => {
  searchSelect()
  type('jan')
  key('Enter')
  assert.equal(select.value, 'jan')
  assert.equal(combobox.value, 'January')

  combobox.click() // reopen
  assert.equal(instance.isOpen, true)
  type('apr')
  key('Enter')
  assert.equal(select.value, 'apr')
  assert.equal(combobox.value, 'April')
  assert.equal(listbox.querySelector('[data-value="jan"]').getAttribute('aria-selected'), 'false')
  assert.equal(listbox.querySelector('[data-value="apr"]').getAttribute('aria-selected'), 'true')
})

// --- remote search (loadOptions) -------------------------------------------

const deferred = () => {
  let resolve, reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
const tick = () => new Promise((r) => setTimeout(r, 0))

const remoteSelect = (options) => {
  instance.destroy()
  document.body.innerHTML = `<form id="rf"><label for="addr">Adresse</label>
    <select id="addr" name="addr" required><option value="">Saisir une adresse</option></select></form>`
  select = document.getElementById('addr')
  const calls = []
  instance = new Select(select, {
    minQueryLength: 3,
    loadOptions: (query, { signal }) => {
      const d = deferred()
      calls.push({ query, signal, ...d })
      return d.promise
    },
    ...options,
  })
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options
  return calls
}

test('remote: results replace the options, without local filtering, typed text kept', async () => {
  const calls = remoteSelect()
  assert.equal(combobox.tagName, 'INPUT') // loadOptions implies search
  type('8 bd du port')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].query, '8 bd du port')
  assert.equal(listbox.getAttribute('aria-busy'), 'true')
  assert.equal(instance.isOpen, true)

  calls[0].resolve([
    { value: 'a1', label: '8 Boulevard du Port 95000 Cergy', data: { postcode: '95000', lon: 2.06 } },
    { value: 'a2', label: '8 Boulevard du Port 80000 Amiens' },
  ])
  await tick()
  // "8 bd du port" is not a substring of the labels: a local filter would hide them
  assert.deepEqual(visibleLabels(), ['8 Boulevard du Port 95000 Cergy', '8 Boulevard du Port 80000 Amiens'])
  assert.equal(listbox.getAttribute('aria-busy'), 'false')
  assert.equal(combobox.value, '8 bd du port') // not overwritten while typing
  assert.equal(select.options.length, 3) // placeholder + 2 results

  const details = []
  select.addEventListener('vs:change', (e) => details.push(e.detail))
  key('Enter')
  assert.equal(select.value, 'a1')
  assert.equal(combobox.value, '8 Boulevard du Port 95000 Cergy')
  assert.deepEqual(details[0].data, { postcode: '95000', lon: '2.06' })
  assert.equal(new window.FormData(document.getElementById('rf')).get('addr'), 'a1')
})

test('remote: a newer query aborts the previous one and stale results are ignored', async () => {
  const calls = remoteSelect()
  type('rue de la')
  type('rue de la paix')
  assert.equal(calls[0].signal.aborted, true)
  calls[1].resolve([{ value: 'p', label: 'Rue de la Paix 75002 Paris' }])
  calls[0].resolve([{ value: 'old', label: 'Old result' }]) // arrives late
  await tick()
  assert.deepEqual(visibleLabels(), ['Rue de la Paix 75002 Paris'])
})

test('remote: minimum length, error message, Enter ignored while loading', async () => {
  const calls = remoteSelect({ errorText: 'Erreur', minQueryText: (n) => `Au moins ${n} caractères` })
  type('ru')
  assert.equal(calls.length, 0)
  assert.equal(instance.emptyEl.textContent, 'Au moins 3 caractères')
  assert.equal(instance.emptyEl.hidden, false)

  type('rue')
  const enter = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  combobox.dispatchEvent(enter)
  assert.equal(enter.defaultPrevented, true) // no form submit, no pick from stale results
  assert.equal(select.value, '')

  calls[0].reject(new Error('network'))
  await tick()
  assert.equal(instance.emptyEl.textContent, 'Erreur')
  assert.equal(listbox.getAttribute('aria-busy'), 'false')
})

test('remote: the selected value survives new results that do not include it', async () => {
  const calls = remoteSelect()
  type('cergy')
  calls[0].resolve([{ value: 'c1', label: 'Cergy' }])
  await tick()
  key('Enter')
  assert.equal(select.value, 'c1')

  combobox.click()
  type('amiens')
  calls[1].resolve([{ value: 'a1', label: 'Amiens' }])
  await tick()
  assert.deepEqual(visibleLabels(), ['Amiens']) // the kept option is not listed
  assert.equal(select.value, 'c1') // but still selected and submitted
  key('Escape')
  assert.equal(combobox.value, 'Cergy')
})

test('remote: closing the list aborts the pending request', async () => {
  const calls = remoteSelect()
  type('paris')
  key('Escape')
  assert.equal(calls[0].signal.aborted, true)
  assert.equal(instance.isOpen, false)
})

test('setValue returns false for a disabled option (same in every mode)', () => {
  assert.equal(instance.setValue('feb'), false) // February is disabled
  assert.equal(select.value, '')
  assert.equal(instance.setValue('nope'), false)
  assert.equal(instance.setValue('mar'), true)
})

// --- 2.3: state attributes, change details, beforechange, loop, filter, snapshot, debug ---

test('data-slot parts and data-* state attributes', () => {
  const wrapper = instance.customSelect.wrapper
  assert.equal(wrapper.dataset.slot, 'root')
  assert.equal(wrapper.dataset.mode, 'custom')
  assert.equal(select.dataset.slot, 'native')
  assert.equal(combobox.dataset.slot, 'trigger')
  assert.equal(listbox.dataset.slot, 'list')
  assert.equal(listbox.querySelector('[role="option"]').dataset.slot, 'item')
  assert.equal(listbox.querySelector('[role="group"]').dataset.slot, 'group')
  assert.ok(listbox.querySelector('[data-slot="group-label"]'))
  assert.ok(listbox.querySelector('[data-value="feb"]').hasAttribute('data-disabled'))

  assert.ok(wrapper.hasAttribute('data-closed') && !wrapper.hasAttribute('data-open'))
  assert.ok(wrapper.hasAttribute('data-placeholder') && combobox.hasAttribute('data-placeholder'))

  key('ArrowDown')
  assert.ok(wrapper.hasAttribute('data-open') && combobox.hasAttribute('data-open'))
  assert.ok(!wrapper.hasAttribute('data-closed'))
  assert.equal(wrapper.dataset.side, 'bottom')
  const jan = listbox.querySelector('[data-value="jan"]')
  assert.ok(jan.hasAttribute('data-highlighted'))
  key('ArrowDown')
  assert.ok(!jan.hasAttribute('data-highlighted'))
  key('Enter')
  assert.ok(listbox.querySelector('[data-value="mar"]').hasAttribute('data-selected'))
  assert.ok(!wrapper.hasAttribute('data-placeholder'))
  assert.ok(wrapper.hasAttribute('data-closed') && wrapper.dataset.side === undefined)
})

test('data-disabled and data-invalid follow the select', async () => {
  const wrapper = instance.customSelect.wrapper
  select.dispatchEvent(new Event('invalid'))
  assert.ok(wrapper.hasAttribute('data-invalid'))
  instance.setValue('jan')
  assert.ok(!wrapper.hasAttribute('data-invalid'))
  select.disabled = true
  await new Promise((r) => setTimeout(r, 10))
  assert.ok(wrapper.hasAttribute('data-disabled') && combobox.hasAttribute('data-disabled'))
})

test('change details: reason, source and previousValue', () => {
  instance.destroy()
  select.setAttribute('data-clearable', '')
  instance = new Select(select)
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options
  const changes = []
  const opens = []
  select.addEventListener('vs:change', (e) =>
    changes.push([e.detail.reason, e.detail.source, e.detail.previousValue, e.detail.value])
  )
  select.addEventListener('vs:open', (e) => opens.push(['open', e.detail.reason, e.detail.source]))
  select.addEventListener('vs:close', (e) => opens.push(['close', e.detail.reason, e.detail.source]))

  combobox.click() // open by pointer
  listbox.querySelector('[data-value="jan"]').click()
  key('ArrowDown')
  key('ArrowDown')
  key('Enter')
  key('a') // typeahead while closed
  instance.customSelect.wrapper.querySelector('.select-clear').click()
  instance.setValue('jan')
  instance.setValue('mar', { source: 'agent' })
  key('ArrowDown')
  key('Escape')
  key('ArrowDown')
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))

  assert.deepEqual(changes, [
    ['item-press', 'mouse', '', 'jan'],
    ['keyboard-select', 'keyboard', 'jan', 'mar'],
    ['typeahead', 'keyboard', 'mar', 'apr'],
    ['clear-press', 'mouse', 'apr', ''],
    ['programmatic', 'programmatic', '', 'jan'],
    ['programmatic', 'agent', 'jan', 'mar'],
  ])
  assert.deepEqual(opens, [
    ['open', 'trigger-press', 'mouse'],
    ['close', 'item-select', 'mouse'],
    ['open', 'keyboard', 'keyboard'],
    ['close', 'item-select', 'keyboard'],
    ['open', 'keyboard', 'keyboard'],
    ['close', 'escape-key', 'keyboard'],
    ['open', 'keyboard', 'keyboard'],
    ['close', 'outside-press', 'mouse'], // a pointer event without pointerType: mouse
  ])
})

test('vs:beforechange can cancel any change (UI, setValue, clear)', () => {
  const seen = []
  let veto = true
  select.addEventListener('vs:beforechange', (e) => {
    seen.push([e.detail.value, e.detail.previousValue, e.detail.reason])
    if (veto) e.preventDefault()
  })
  const changed = []
  select.addEventListener('vs:change', (e) => changed.push(e.detail.value))

  key('ArrowDown')
  key('Enter') // picks January: cancelled
  assert.equal(select.value, '')
  assert.equal(combobox.textContent, '-- pick --')
  assert.equal(instance.setValue('mar'), false) // cancelled
  assert.equal(select.value, '')

  veto = false
  assert.equal(instance.setValue('mar'), true)
  veto = true
  instance.clear() // cancelled
  assert.equal(select.value, 'mar')

  assert.deepEqual(seen, [
    ['jan', '', 'keyboard-select'],
    ['mar', '', 'programmatic'],
    ['mar', '', 'programmatic'],
    ['', 'mar', 'programmatic'],
  ])
  assert.deepEqual(changed, ['mar'])
})

test('loop: arrows wrap around only when enabled', () => {
  key('End') // opens on the last option (April)
  key('ArrowDown')
  assert.equal(document.getElementById(combobox.getAttribute('aria-activedescendant')).dataset.value, 'apr')
  key('Escape')

  instance.destroy()
  instance = new Select(select, { loop: true })
  combobox = instance.customSelect.el
  key('End')
  key('ArrowDown')
  assert.equal(document.getElementById(combobox.getAttribute('aria-activedescendant')).dataset.value, 'jan')
  key('ArrowUp')
  assert.equal(document.getElementById(combobox.getAttribute('aria-activedescendant')).dataset.value, 'apr')
})

test('filter: startsWith and a custom function', () => {
  searchSelect({ filter: 'startsWith' })
  type('ar')
  assert.deepEqual(visibleLabels(), []) // "March" contains "ar" but does not start with it
  type('ma')
  assert.deepEqual(visibleLabels(), ['March'])

  const queries = []
  searchSelect({
    filter: (option, query) => {
      queries.push(query)
      return option.value.startsWith(query) // match on the value instead of the label
    },
  })
  type(' ap ')
  assert.deepEqual(visibleLabels(), ['April'])
  assert.equal(queries[0], 'ap') // trimmed raw text
})

test('snapshot() returns a serializable state', () => {
  instance.setValue('mar')
  key('ArrowDown')
  const snap = instance.snapshot()
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap) // no DOM references
  assert.equal(snap.id, 's')
  assert.equal(snap.mode, 'custom')
  assert.equal(snap.name, 's')
  assert.equal(snap.value, 'mar')
  assert.equal(snap.label, 'March')
  assert.equal(snap.open, true)
  assert.equal(snap.required, true)
  assert.equal(snap.invalid, false)
  assert.equal(snap.query, null)
  assert.deepEqual(snap.highlighted, { value: 'mar', label: 'March' }) // opening activates the selected option
  assert.deepEqual(snap.options, [
    { value: 'jan', label: 'January', disabled: false, selected: false, group: null },
    { value: 'feb', label: 'February', disabled: true, selected: false, group: null },
    { value: 'mar', label: 'March', disabled: false, selected: true, group: null },
    { value: 'apr', label: 'April', disabled: false, selected: false, group: 'Later' },
  ])
})

test('debug: a function receives every vs:* event, true logs with console.debug', () => {
  const logged = []
  instance.destroy()
  instance = new Select(select, { debug: (eventType, detail) => logged.push([eventType, detail.reason]) })
  combobox = instance.customSelect.el
  key('ArrowDown')
  key('Enter')
  assert.deepEqual(logged, [
    ['vs:open', 'keyboard'],
    ['vs:beforechange', 'keyboard-select'],
    ['vs:change', 'keyboard-select'],
    ['vs:close', 'item-select'],
  ])

  const original = console.debug
  const lines = []
  console.debug = (...args) => lines.push(args)
  try {
    instance.destroy()
    instance = new Select(select, { debug: true })
    instance.setValue('apr')
  } finally {
    console.debug = original
  }
  assert.equal(lines[0][0], '[vanilla-select #s]')
  assert.equal(lines[0][1], 'vs:beforechange')
})

// --- <select multiple> ---------------------------------------------------------

const multiHtml = `
  <form id="mf">
    <label for="m">Toppings</label>
    <select id="m" name="m" multiple required>
      <option value="">Pick toppings</option>
      <option value="cheese">Cheese</option>
      <option value="ham" selected>Ham</option>
      <option value="olives" disabled>Olives</option>
      <option value="mushrooms">Mushrooms</option>
      <option value="pepper">Pepper</option>
    </select>
  </form>`

const multiSelect = (options = {}) => {
  instance.destroy()
  document.body.innerHTML = multiHtml
  select = document.getElementById('m')
  instance = new Select(select, options)
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options
  return instance
}
const chipLabels = () =>
  [...instance.customSelect.wrapper.querySelectorAll('.select-chip-label')].map((c) => c.textContent)
const optionLi = (value) => listbox.querySelector(`[data-value="${value}"]`)

test('multiple: listbox, chips and control text', () => {
  multiSelect()
  const wrapper = instance.customSelect.wrapper
  assert.equal(instance.multiple, true)
  assert.ok(wrapper.classList.contains('is-multiple') && wrapper.hasAttribute('data-multiple'))
  assert.equal(listbox.getAttribute('aria-multiselectable'), 'true')
  assert.equal(listbox.querySelectorAll('[role="option"]').length, 5) // placeholder excluded
  assert.deepEqual(instance.values, ['ham'])
  assert.deepEqual(chipLabels(), ['Ham'])
  assert.equal(combobox.textContent, '1 selected')
  assert.equal(instance.selected, 'Ham')
  const chips = instance.customSelect.chips
  assert.equal(chips.dataset.slot, 'chips')
  assert.equal(chips.getAttribute('aria-label'), 'Selected')
  assert.equal(chips.querySelector('.select-chip-remove').getAttribute('aria-label'), 'Remove Ham')
  // the chips come before the control in the DOM (reading and tab order)
  assert.ok(chips.compareDocumentPosition(combobox) & window.Node.DOCUMENT_POSITION_FOLLOWING)
})

test('multiple: clicking options toggles them and keeps the list open', () => {
  multiSelect()
  combobox.click()
  optionLi('cheese').click()
  assert.equal(instance.isOpen, true)
  assert.deepEqual(instance.values, ['cheese', 'ham']) // option order, not click order
  assert.equal(optionLi('cheese').getAttribute('aria-selected'), 'true')
  assert.deepEqual(chipLabels(), ['Cheese', 'Ham'])
  assert.equal(combobox.textContent, '2 selected')
  optionLi('ham').click()
  assert.deepEqual(instance.values, ['cheese'])
  optionLi('olives').click() // disabled
  assert.deepEqual(instance.values, ['cheese'])
})

test('multiple: Enter and Space toggle, Tab and Alt+Up close without changing', () => {
  multiSelect()
  key('ArrowDown') // opens on the first selected option (Ham)
  assert.equal(document.getElementById(combobox.getAttribute('aria-activedescendant')).dataset.value, 'ham')
  key('ArrowUp') // Cheese
  key('Enter')
  assert.deepEqual(instance.values, ['cheese', 'ham'])
  assert.equal(instance.isOpen, true)
  key(' ')
  assert.deepEqual(instance.values, ['ham'])
  key('Tab')
  assert.equal(instance.isOpen, false)
  assert.deepEqual(instance.values, ['ham'])
  key('ArrowDown')
  key('ArrowUp', { altKey: true })
  assert.equal(instance.isOpen, false)
  assert.deepEqual(instance.values, ['ham'])
})

test('multiple: typing on the closed control opens and moves, never selects', () => {
  multiSelect()
  key('p')
  assert.equal(instance.isOpen, true)
  assert.equal(
    document.getElementById(combobox.getAttribute('aria-activedescendant')).dataset.value,
    'pepper'
  )
  assert.deepEqual(instance.values, ['ham'])
})

test('multiple: chip remove buttons deselect and keep the focus nearby', () => {
  multiSelect()
  instance.setValue(['cheese', 'ham', 'pepper'])
  const changes = []
  select.addEventListener('vs:change', (e) => changes.push([e.detail.reason, e.detail.values]))
  const removeOf = (label) =>
    [...instance.customSelect.chips.querySelectorAll('.select-chip')]
      .find((c) => c.textContent === label)
      .querySelector('button')

  removeOf('Ham').click()
  assert.deepEqual(instance.values, ['cheese', 'pepper'])
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Remove Pepper') // next chip
  removeOf('Pepper').click()
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Remove Cheese') // previous chip
  removeOf('Cheese').click()
  assert.equal(document.activeElement, combobox) // no chip left
  assert.equal(instance.customSelect.chips.hidden, true)
  assert.equal(combobox.textContent, 'Pick toppings')
  assert.deepEqual(changes, [
    ['chip-remove', ['cheese', 'pepper']],
    ['chip-remove', ['cheese']],
    ['chip-remove', []],
  ])
})

test('multiple: change details carry values, labels and previous values', () => {
  multiSelect()
  const details = []
  select.addEventListener('vs:change', (e) => details.push(e.detail))
  combobox.click()
  optionLi('pepper').click()
  const d = details[0]
  assert.deepEqual(d.values, ['ham', 'pepper'])
  assert.deepEqual(d.labels, ['Ham', 'Pepper'])
  assert.deepEqual(d.previousValues, ['ham'])
  assert.equal(d.value, 'ham') // first selected, like select.value
  assert.equal(d.reason, 'item-press')
})

test('multiple: setValue with an array, clear(), and invalid values', () => {
  multiSelect()
  assert.equal(instance.setValue(['pepper', 'cheese']), true)
  assert.deepEqual(instance.values, ['cheese', 'pepper'])
  assert.equal(instance.setValue(['olives']), false) // disabled
  assert.equal(instance.setValue(['cheese', 'nope']), false) // unknown: nothing changes
  assert.deepEqual(instance.values, ['cheese', 'pepper'])
  assert.equal(instance.setValue('mushrooms'), true) // a string replaces the selection
  assert.deepEqual(instance.values, ['mushrooms'])
  instance.clear()
  assert.deepEqual(instance.values, [])
  instance.setValue(['ham'])
  assert.equal(instance.setValue([]), true)
  assert.deepEqual(instance.values, [])
})

test('multiple: maxSelected blocks further picks', () => {
  multiSelect({ maxSelected: 2 })
  combobox.click()
  optionLi('cheese').click()
  assert.deepEqual(instance.values, ['cheese', 'ham'])
  assert.equal(optionLi('pepper').getAttribute('aria-disabled'), 'true') // at the limit
  optionLi('pepper').click()
  assert.deepEqual(instance.values, ['cheese', 'ham'])
  assert.equal(instance.setValue(['cheese', 'ham', 'pepper']), false)
  optionLi('ham').click() // deselecting frees a slot
  assert.equal(optionLi('pepper').hasAttribute('aria-disabled'), false)
  optionLi('pepper').click()
  assert.deepEqual(instance.values, ['cheese', 'pepper'])
})

test('multiple: form submission and required validation', () => {
  multiSelect()
  instance.setValue(['cheese', 'pepper'])
  assert.deepEqual(new window.FormData(document.getElementById('mf')).getAll('m'), ['cheese', 'pepper'])
  instance.clear()
  assert.equal(select.checkValidity(), false) // required and nothing selected
})

test('multiple: vs:beforechange can cancel a toggle', () => {
  multiSelect()
  select.addEventListener('vs:beforechange', (e) => {
    if (e.detail.values.includes('pepper')) e.preventDefault()
  })
  combobox.click()
  optionLi('pepper').click()
  assert.deepEqual(instance.values, ['ham'])
  assert.equal(optionLi('pepper').getAttribute('aria-selected'), 'false')
})

test('multiple + search: query kept while picking, Backspace removes the last chip', () => {
  multiSelect({ search: true })
  type('e') // Cheese, Mushrooms? no: Cheese, Pepper (and Olives, disabled)
  key('Enter') // first match
  assert.deepEqual(instance.values, ['cheese', 'ham'])
  assert.equal(instance.isOpen, true)
  assert.equal(combobox.value, 'e') // still searching
  key('Escape')
  assert.equal(combobox.value, '') // the input is only for searching
  key('Backspace')
  assert.deepEqual(instance.values, ['cheese'])
})

test('multiple: snapshot lists every value', () => {
  multiSelect()
  instance.setValue(['cheese', 'ham'])
  const snap = instance.snapshot()
  assert.equal(snap.multiple, true)
  assert.deepEqual(snap.values, ['cheese', 'ham'])
  assert.equal(snap.label, 'Cheese, Ham')
  assert.deepEqual(
    snap.options.filter((o) => o.selected).map((o) => o.value),
    ['cheese', 'ham']
  )
})

test('multiple: native "auto" is ignored, the OS picker works on touch', () => {
  instance.destroy()
  document.body.innerHTML = multiHtml
  select = document.getElementById('m')
  instance = withGlobals({ CSS: { supports: () => true } }, () => new Select(select, { native: 'auto' }))
  assert.equal(instance.mode, 'custom') // the customizable select has no multiple support

  instance.destroy()
  const touch = { matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }) }
  instance = withGlobals({ window: touch }, () => new Select(select, { nativeOnTouch: true }))
  assert.equal(instance.mode, 'os')
  const changes = []
  select.addEventListener('vs:change', (e) => changes.push([e.detail.reason, e.detail.values]))
  instance.setValue(['cheese', 'pepper'])
  // the user also picks Mushrooms in the OS picker
  select.options[4].selected = true
  select.dispatchEvent(new Event('change', { bubbles: true }))
  assert.deepEqual(changes, [
    ['programmatic', ['cheese', 'pepper']],
    ['native', ['cheese', 'mushrooms', 'pepper']],
  ])
})

test('multiple + remote: every selected option survives new results', async () => {
  instance.destroy()
  document.body.innerHTML = `<label for="rm">Cities</label><select id="rm" name="rm" multiple></select>`
  select = document.getElementById('rm')
  const calls = []
  instance = new Select(select, {
    loadOptions: () => {
      const d = deferred()
      calls.push(d)
      return d.promise
    },
  })
  combobox = instance.customSelect.el
  listbox = instance.customSelect.options
  type('a')
  calls[0].resolve([
    { value: 'paris', label: 'Paris' },
    { value: 'lyon', label: 'Lyon' },
  ])
  await tick()
  key('Enter') // Paris
  key('ArrowDown')
  key('Enter') // Lyon
  assert.deepEqual(instance.values, ['paris', 'lyon'])
  type('n')
  calls[1].resolve([{ value: 'nantes', label: 'Nantes' }])
  await tick()
  assert.deepEqual(visibleLabels(), ['Nantes'])
  assert.deepEqual(instance.values, ['paris', 'lyon']) // kept, hidden from the list
  assert.deepEqual(chipLabels(), ['Paris', 'Lyon'])
})
