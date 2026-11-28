// Checks the published entry points (run after `rollup -c`, see "pretest").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const require = createRequire(import.meta.url)

test('ESM entry exports the Select class', async () => {
  const { default: Select } = await import('@yoanmarchal/vanilla-select')
  assert.equal(typeof Select, 'function')
  assert.equal(typeof Select.getInstance, 'function')
})

test('CommonJS entry exports the Select class directly', () => {
  const Select = require('@yoanmarchal/vanilla-select')
  assert.equal(typeof Select, 'function')
})

test('stylesheet is exposed and only styles the component', () => {
  const path = require.resolve('@yoanmarchal/vanilla-select/style.css')
  const css = readFileSync(path, 'utf8')
  const selectors = []
  // collect selectors of every rule (strip at-rule preludes and keyframe steps)
  for (const [, prelude] of css.matchAll(/([^{}]+)\{/g)) {
    if (prelude.trim().startsWith('@')) continue
    selectors.push(...prelude.split(',').map((s) => s.trim()))
  }
  assert.ok(selectors.length > 0)
  const leaking = selectors.filter((s) => !s.startsWith('.select') && !/^(from|to|\d+%)$/.test(s))
  assert.deepEqual(leaking, [])
})
