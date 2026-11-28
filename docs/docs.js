/* Documentation site behaviour and live demos (not shipped with the package). */
/* global Select */

// lower case without accents ("Besançon" -> "besancon")
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// --- language: the French page (fr/index.html) gets French UI and component texts

const FR = document.documentElement.lang === 'fr'
const t = FR
  ? {
      scrollableTable: 'Tableau défilant',
      demoOutput: 'Sortie de la démo',
      copy: 'Copier',
      copied: 'Copié',
      selected: 'Sélectionné',
      item: 'Élément',
      country: 'Pays',
      serverError: 'Erreur serveur',
      cancelled: 'annulé',
      destroyed: 'détruit : Select.getInstance(select) === null',
      addOption: 'ajouter une option + refresh',
      disable: 'désactiver / activer',
      submitted: 'envoyé : ',
      reset: 'formulaire réinitialisé : retour aux valeurs initiales',
      appended: 'option « XXL » ajoutée au select natif : prise en compte automatiquement',
      assigned: "select.value = 'l' affecté par le code : l'interface suit, aucun événement émis",
    }
  : {
      scrollableTable: 'Scrollable table',
      demoOutput: 'Demo output',
      copy: 'Copy',
      copied: 'Copied',
      selected: 'Selected',
      item: 'Item',
      country: 'Country',
      serverError: 'Server error',
      cancelled: 'cancelled',
      destroyed: 'destroyed: Select.getInstance(select) === null',
      addOption: 'add option + refresh',
      disable: 'disable / enable',
      submitted: 'submitted: ',
      reset: 'form reset: back to the initial values',
      appended: 'option "XXL" appended to the native select: picked up automatically',
      assigned: 'select.value = "l" assigned from code: the UI follows, no event fired',
    }

// Every component text in French, used by all the demos of the French page.
const FR_TEXTS = {
  noResultsText: 'Aucun résultat',
  resultsText: (n) => `${n} résultat${n > 1 ? 's' : ''}`,
  clearLabel: 'Effacer la sélection',
  requiredMessage: 'Veuillez sélectionner un élément de la liste.',
  loadingText: 'Chargement…',
  errorText: 'Impossible de charger les résultats',
  minQueryText: (min) => `Tapez au moins ${min} caractères`,
  selectedText: (n) => `${n} sélectionné${n > 1 ? 's' : ''}`,
  removeLabel: (label) => `Retirer ${label}`,
  selectedListLabel: 'Sélection',
}

const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))

// --- theme switch (system / light / dark) ------------------------------------

const THEME_KEY = 'vs-docs-theme'
const applyTheme = (theme) => {
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
  else delete document.documentElement.dataset.theme
  $$('.theme-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === theme)))
}
try {
  applyTheme(localStorage.getItem(THEME_KEY) || 'system')
} catch {
  applyTheme('system')
}
$$('.theme-switch button').forEach((button) =>
  button.addEventListener('click', () => {
    applyTheme(button.dataset.theme)
    try {
      localStorage.setItem(THEME_KEY, button.dataset.theme)
    } catch {
      // storage unavailable: the choice lasts for this page view
    }
  })
)

// --- table of contents: collapsed on small screens ---------------------------

{
  const toc = $('.toc')
  const small = matchMedia('(max-width: 52rem)')
  const sync = () => {
    if (toc) toc.open = !small.matches
  }
  sync()
  small.addEventListener('change', sync)
  // on small screens, close the contents after following a link
  $$('.toc a').forEach((a) => a.addEventListener('click', () => small.matches && (toc.open = false)))
}

// --- copy buttons --------------------------------------------------------------

// Code blocks and logs can scroll horizontally: make them focusable so keyboard
// users can scroll them too.
$$('.code pre, pre.log').forEach((pre) => {
  pre.tabIndex = 0
})
// Tables only get a tab stop when they actually scroll (narrow screens, wide tables).
const syncTableFocus = (wrap) => {
  if (wrap.scrollWidth > wrap.clientWidth + 1) {
    wrap.tabIndex = 0
    if (!wrap.hasAttribute('role')) wrap.setAttribute('role', 'region')
    if (!wrap.hasAttribute('aria-label')) wrap.setAttribute('aria-label', t.scrollableTable)
  } else if (wrap.getAttribute('role') === 'region') {
    wrap.removeAttribute('tabindex')
    wrap.removeAttribute('role')
    wrap.removeAttribute('aria-label')
  }
}
{
  const wraps = $$('.table-wrap')
  wraps.forEach(syncTableFocus)
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver((entries) => entries.forEach((entry) => syncTableFocus(entry.target)))
    wraps.forEach((wrap) => observer.observe(wrap))
  }
}
// demo outputs: a labelled log region (aria-label is not allowed on a bare <pre>)
$$('pre.log').forEach((pre) => {
  pre.setAttribute('role', 'log')
  if (!pre.hasAttribute('aria-live')) pre.setAttribute('aria-live', 'off')
  pre.setAttribute('aria-label', pre.dataset.label || t.demoOutput)
})

$$('.code').forEach((block) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'copy'
  button.textContent = t.copy
  button.addEventListener('click', async () => {
    const text = $('code', block).textContent
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = t.copied
    } catch {
      const range = document.createRange()
      range.selectNodeContents($('code', block))
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      button.textContent = t.selected
    }
    setTimeout(() => (button.textContent = t.copy), 1500)
  })
  block.appendChild(button)
})

// --- current section in the sidebar -------------------------------------------

const navLinks = new Map($$('.sidebar nav a[href^="#"]').map((a) => [a.getAttribute('href').slice(1), a]))
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        navLinks.forEach((a) => a.removeAttribute('aria-current'))
        navLinks.get(entry.target.id)?.setAttribute('aria-current', 'true')
      }
    },
    { rootMargin: '0px 0px -75% 0px' }
  )
  $$('main h2[id], main h3[id]').forEach((h) => navLinks.has(h.id) && observer.observe(h))
}

// --- demos ---------------------------------------------------------------------

const instances = {}
window.docsSelects = instances

const make = (id, options) => {
  const el = document.getElementById(id)
  if (!el) return null
  instances[id] = new Select(el, FR ? { ...FR_TEXTS, ...options } : options)
  return instances[id]
}

const log = (target, line) => {
  const time = new Date().toLocaleTimeString([], { hour12: false })
  target.textContent += `${time}  ${line}\n`
  target.scrollTop = target.scrollHeight
}

// quick start, markup, clearable, theming, positioning, RTL
make('qs-fruit')
make('mk-country')
make('clear-color', { clearable: true })
make('theme-demo')
make('theme-dark-demo')
make('rtl-demo', { search: true, clearable: true })
make('pos-demo')
make('kbd-demo')
make('kbd-search-demo', { search: true })

// local search
make('search-city', { search: true })

// multiple selection
make('multi-toppings', { clearable: true, maxSelected: 3 })
make('multi-search', { search: true, clearable: true })
{
  const out = document.getElementById('multi-out')
  for (const id of ['multi-toppings', 'multi-search']) {
    document.getElementById(id)?.addEventListener('vs:change', (e) => {
      if (!out) return
      const { values, previousValues, reason } = e.detail
      log(out, `${id}: ${JSON.stringify(previousValues)} → ${JSON.stringify(values)}  (${reason})`)
    })
  }
}

// i18n
make('i18n-ville', { ...FR_TEXTS, search: true, clearable: true })

// large list + searchDebounce
{
  const big = document.getElementById('debounce-big')
  if (big) {
    const frag = document.createDocumentFragment()
    for (let i = 1; i <= 5000; i++) frag.appendChild(new Option(`${t.item} ${i}`, `item-${i}`))
    big.appendChild(frag)
    make('debounce-big', { searchDebounce: 250 })
  }
}

// rendering modes
for (const [id, options] of [
  ['mode-custom', {}],
  ['mode-native', { native: 'auto', clearable: true }],
  ['mode-touch', { nativeOnTouch: true }],
]) {
  const instance = make(id, options)
  const out = document.querySelector(`[data-mode-for="${id}"]`)
  if (instance && out) out.textContent = instance.mode
}

// remote search with a simulated server (no network)
{
  const CITIES = [
    ['75056', 'Paris', '75001'],
    ['13055', 'Marseille', '13001'],
    ['69123', 'Lyon', '69001'],
    ['31555', 'Toulouse', '31000'],
    ['06088', 'Nice', '06000'],
    ['44109', 'Nantes', '44000'],
    ['34172', 'Montpellier', '34000'],
    ['67482', 'Strasbourg', '67000'],
    ['33063', 'Bordeaux', '33000'],
    ['59350', 'Lille', '59000'],
    ['35238', 'Rennes', '35000'],
    ['51454', 'Reims', '51100'],
    ['42218', 'Saint-Étienne', '42000'],
    ['83137', 'Toulon', '83000'],
    ['76351', 'Le Havre', '76600'],
    ['38185', 'Grenoble', '38000'],
    ['21231', 'Dijon', '21000'],
    ['49007', 'Angers', '49000'],
    ['30189', 'Nîmes', '30000'],
    ['63113', 'Clermont-Ferrand', '63000'],
    ['72181', 'Le Mans', '72000'],
    ['13001', 'Aix-en-Provence', '13090'],
    ['29019', 'Brest', '29200'],
    ['37261', 'Tours', '37000'],
    ['80021', 'Amiens', '80000'],
    ['87085', 'Limoges', '87000'],
    ['25056', 'Besançon', '25000'],
    ['45234', 'Orléans', '45000'],
    ['57463', 'Metz', '57000'],
    ['76540', 'Rouen', '76000'],
    ['14118', 'Caen', '14000'],
    ['54395', 'Nancy', '54000'],
    ['95127', 'Cergy', '95000'],
    ['64445', 'Pau', '64000'],
    ['17300', 'La Rochelle', '17000'],
  ]
  const failToggle = document.getElementById('remote-fail')
  const requests = document.getElementById('remote-requests')
  let count = 0

  // A fake server: waits 400 ms, honours the AbortSignal, can be told to fail.
  const searchCities = (query, { signal }) =>
    new Promise((resolve, reject) => {
      count++
      if (requests) requests.textContent = String(count)
      const timer = setTimeout(() => {
        if (failToggle?.checked) return reject(new Error(t.serverError))
        const q = fold(query)
        resolve(
          CITIES.filter(([, name]) => fold(name).includes(q))
            .slice(0, 8)
            .map(([code, name, zip]) => ({
              value: code,
              label: `${name} (${zip})`,
              data: { zip, insee: code },
            }))
        )
      }, 400)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      })
    })

  make('remote-city', {
    loadOptions: searchCities,
    minQueryLength: 2,
    searchDebounce: 200,
    clearable: true,
  })
  const out = document.getElementById('remote-out')
  document.getElementById('remote-city')?.addEventListener('vs:change', (e) => {
    out.textContent = JSON.stringify(
      { value: e.detail.value, label: e.detail.label, data: e.detail.data },
      null,
      2
    )
  })
}

// events
{
  const el = document.getElementById('events-demo')
  const out = document.getElementById('events-log')
  if (el && out) {
    const veto = document.getElementById('events-veto')
    el.addEventListener('vs:beforechange', (e) => {
      if (veto?.checked && e.detail.value === 'c') e.preventDefault()
    })
    for (const type of ['vs:beforechange', 'input', 'change', 'vs:change', 'vs:open', 'vs:close']) {
      el.addEventListener(type, (e) => {
        const d = e.detail
        let detail = ''
        if (d && 'previousValue' in d) {
          detail = `${JSON.stringify(d.previousValue)} → ${JSON.stringify(d.value)}  reason=${d.reason} source=${d.source}`
          if (e.defaultPrevented) detail += `  (${t.cancelled})`
        } else if (d && 'reason' in d) {
          detail = `reason=${d.reason} source=${d.source}`
        }
        log(out, `${type.padEnd(15)} ${detail}`)
      })
    }
    make('events-demo', { clearable: true })
    document.getElementById('events-clear-log')?.addEventListener('click', () => (out.textContent = ''))
    document
      .getElementById('events-set')
      ?.addEventListener('click', () => instances['events-demo'].setValue('b'))
    document
      .getElementById('events-set-silent')
      ?.addEventListener('click', () => instances['events-demo'].setValue('c', { silent: true }))
    document.getElementById('events-assign')?.addEventListener('click', () => {
      el.value = 'a'
    })
  }
}

// API playground
{
  const el = document.getElementById('api-demo')
  const state = document.getElementById('api-state')
  if (el && state) {
    let api = make('api-demo', { clearable: true })
    let showSnapshot = false
    const show = () => {
      const s = Select.getInstance(el)
      if (s && showSnapshot) {
        showSnapshot = false
        state.textContent = `snapshot():\n${JSON.stringify(s.snapshot(), null, 2)}`
        return
      }
      state.textContent = s
        ? JSON.stringify(
            {
              value: s.value,
              selected: s.selected,
              isOpen: s.isOpen,
              mode: s.mode,
              disabled: s.isDisabled(),
            },
            null,
            2
          )
        : t.destroyed
    }
    const actions = {
      open: () => api.open(),
      close: () => api.close(),
      toggle: () => api.toggle(),
      focus: () => api.focus(),
      'setValue("uk")': () => api.setValue('uk'),
      "setValue('fr', { source: 'agent' })": () => api.setValue('fr', { source: 'agent' }),
      'value = "de"': () => (api.value = 'de'),
      clear: () => api.clear(),
      [t.addOption]: () => {
        el.appendChild(new Option(`${t.country} ${el.options.length}`, `c${el.options.length}`))
        api.refresh()
      },
      [t.disable]: () => (el.disabled = !el.disabled),
      destroy: () => api.destroy(),
      'new Select()': () => {
        api = make('api-demo', { clearable: true })
      },
      'snapshot()': () => {
        showSnapshot = true
      },
    }
    const controls = document.getElementById('api-controls')
    for (const [name, run] of Object.entries(actions)) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = name
      // keep focus on the select while clicking open/toggle
      button.addEventListener('mousedown', (e) => e.preventDefault())
      button.addEventListener('click', () => {
        run()
        // mutations are applied by a MutationObserver (microtask)
        queueMicrotask(show)
      })
      controls.appendChild(button)
    }
    for (const type of ['vs:change', 'vs:open', 'vs:close'])
      el.addEventListener(type, () => queueMicrotask(show))
    show()
  }
}

// forms
{
  const form = document.getElementById('form-demo')
  const out = document.getElementById('form-out')
  if (form && out) {
    make('form-size', { clearable: true })
    make('form-plan', { search: true })
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      out.textContent = `${t.submitted}${new URLSearchParams(new FormData(form)).toString()}`
    })
    form.addEventListener('reset', () => (out.textContent = t.reset))
    document.getElementById('form-toggle-disabled')?.addEventListener('click', () => {
      const plan = document.getElementById('form-plan')
      plan.disabled = !plan.disabled
    })
    document.getElementById('form-add-option')?.addEventListener('click', () => {
      const size = document.getElementById('form-size')
      size.appendChild(new Option('XXL', 'xxl'))
      out.textContent = t.appended
    })
    document.getElementById('form-assign')?.addEventListener('click', () => {
      document.getElementById('form-size').value = 'l'
      out.textContent = t.assigned
    })
  }
}
