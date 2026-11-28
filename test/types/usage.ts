import Select, {
  type SelectChangeDetail,
  type SelectChangeReason,
  type SelectChangeSource,
  type SelectOpenChangeDetail,
  type SelectOptions,
  type SelectSnapshot,
} from '@yoanmarchal/vanilla-select'

const options: SelectOptions = {
  search: true,
  clearable: true,
  resultsText: (n) => `${n} résultats`,
  loop: true,
  filter: (option, query) => option.value.startsWith(query),
  debug: (type, detail) => console.log(type, detail),
}
const s = new Select('#month', options)
const fromEl = new Select(document.createElement('select'), { native: 'auto', filter: 'startsWith' })

s.setValue('jan', { silent: true }) satisfies boolean
s.setValue('mar', { source: 'agent' }) satisfies boolean
s.clear({ source: 'agent' })
const v: string = s.value
const mode: 'custom' | 'base-select' | 'os' = fromEl.mode
Select.getInstance(document.createElement('select'))?.destroy()

const snap: SelectSnapshot = s.snapshot()
const firstOption: string | undefined = snap.options[0]?.label
const highlighted: string | undefined = snap.highlighted?.value

s.originalSelect.addEventListener('vs:change', (e) => {
  const d: SelectChangeDetail = e.detail
  const reason: SelectChangeReason = d.reason
  const source: SelectChangeSource = d.source
  console.log(
    d.value,
    d.label,
    d.option?.value,
    d.previousValue,
    reason,
    source,
    v,
    mode,
    firstOption,
    highlighted
  )
})
s.originalSelect.addEventListener('vs:beforechange', (e) => {
  if (e.detail.value === 'archived') e.preventDefault()
})
s.originalSelect.addEventListener('vs:open', (e) => {
  const d: SelectOpenChangeDetail = e.detail
  console.log(d.open, d.reason, d.source)
})

// @ts-expect-error native only accepts false | 'auto'
export const invalid = new Select('#x', { native: true })
// @ts-expect-error source only accepts 'programmatic' | 'agent'
s.setValue('x', { source: 'keyboard' })

// <select multiple>
const multi = new Select('#toppings', {
  maxSelected: 3,
  selectedText: (n) => `${n} choisis`,
  removeLabel: (l) => `Retirer ${l}`,
})
const isMultiple: boolean = multi.multiple
const chosen: string[] = multi.values
multi.setValue(['cheese', 'ham']) satisfies boolean
multi.originalSelect.addEventListener('vs:change', (e) => {
  const added: string[] = e.detail.values.filter((value) => !e.detail.previousValues.includes(value))
  console.log(added, e.detail.labels, isMultiple, chosen)
})
