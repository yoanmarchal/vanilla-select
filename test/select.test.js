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
