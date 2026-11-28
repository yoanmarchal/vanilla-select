// Rewrite dist/select.d.cts for CommonJS consumers.
//
// The CJS build is `module.exports = Select`, so `require('@yoanmarchal/vanilla-select')`
// returns the class itself. The generated .d.cts says `export default class Select`,
// which would type `require()` as `{ default: Select }`. Turn it into `export =` and
// expose the public types on a merged namespace (`Select.SelectOptions`, ...).
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../dist/select.d.cts', import.meta.url)
let dts = readFileSync(file, 'utf8')

const typeNames = []
dts = dts.replace(/^export (interface|type) (\w+)/gm, (_, kind, name) => {
  typeNames.push(name)
  return `${kind} ${name}`
})
if (!/^export default class Select\b/m.test(dts)) {
  throw new Error('cjs-dts: expected `export default class Select` in dist/select.d.cts')
}
dts = dts.replace(/^export default class Select\b/m, 'declare class Select')
// drop a trailing `export {}` / `export { ... }` left by the bundler, if any
dts = dts.replace(/^export \{[^}]*\};?\s*$/gm, '')

dts = `${dts.trimEnd()}

declare namespace Select {
  export { ${typeNames.join(', ')} }
}

export = Select
`
writeFileSync(file, dts)
console.log(`cjs-dts: dist/select.d.cts uses export = (types: ${typeNames.join(', ')})`)
