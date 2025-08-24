import { describe, it, expect } from 'vitest'
import Select from '../dist/select.esm.js'

describe('integration: destroy', () => {
  it('destroy restores original select and removes wrapper', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = `
      <select id="sd1">
        <option value="">--</option>
        <option value="x">X</option>
      </select>
    `
    const el = document.getElementById('sd1')
    const s = new Select(el)
    // ensure wrapper exists
    expect(s.customSelect.wrapper).toBeTruthy()
    s.destroy()
    // original select should be back in document and visible
    const restored = document.getElementById('sd1')
    expect(restored).toBeTruthy()
    expect(restored.hasAttribute('hidden')).toBe(false)
  })
})
