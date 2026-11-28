import Select, { type SelectChangeDetail, type SelectOptions } from '@yoanmarchal/vanilla-select'

const options: SelectOptions = { search: true, clearable: true, resultsText: (n) => `${n} résultats` }
const s = new Select('#month', options)
const fromEl = new Select(document.createElement('select'), { native: 'auto' })

s.setValue('jan', { silent: true }) satisfies boolean
s.clear()
const v: string = s.value
const mode: 'custom' | 'base-select' | 'os' = fromEl.mode
Select.getInstance(document.createElement('select'))?.destroy()

s.originalSelect.addEventListener('vs:change', (e) => {
  const d: SelectChangeDetail = e.detail
  console.log(d.value, d.label, d.option?.value, v, mode)
})

// @ts-expect-error native only accepts false | 'auto'
export const invalid = new Select('#x', { native: true })
