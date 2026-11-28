import Select = require('vanilla-select')

const s = new Select('#month', { clearable: true })
const opts: Select.SelectOptions = { search: true }
s.setValue('jan') satisfies boolean
console.log(opts)
