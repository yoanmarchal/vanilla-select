import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
const { window } = dom
for (const key of ['document', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'HTMLElement', 'Option']) {
  globalThis[key] = window[key]
}

const { default: Select } = await import('../src/main.js')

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
  combobox.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts }))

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
  select.addEventListener('change', (e) => events.push(e.detail))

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
  assert.deepEqual(visible.map((li) => li.textContent), ['March'])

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
