import { computeFilterChangesFromMeta, computeFilterChangesFromItems } from './filter.js'
import { queueVisibilityUpdate } from './visibility.js'

export function installAutocomplete(instance) {
  if (!instance) return;
  // avoid reinstall
  if (instance._autocompleteInstalled) return;
  instance._autocompleteInstalled = true;

  // optional debounce for filtering (ms) — default to 150ms for a smoother UX
  const debounceMs = (instance.options && typeof instance.options.debounceMs === 'number') ? instance.options.debounceMs : 150;

  // internal debounced runner
  let debounceTimer = null;
  const runAutocomplete = (e, immediate = false) => {
    if (debounceMs > 0 && !immediate) {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        handleAutocomplete(instance, e, false);
        debounceTimer = null;
      }, debounceMs);
    } else {
      handleAutocomplete(instance, e, immediate);
    }
  };

  ['blur', 'keyup', 'change', 'click'].forEach(evt => {
    const handler = (e) => {
      // ignore navigation keys so keyboard navigation (keydown) isn't overwritten by keyup
      if (e && e.type === 'keyup') {
        const navKeys = ['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape'];
        try {
          if (navKeys.includes(e.key)) return;
        } catch (err) { void err; }
      }
      if (evt === 'blur') {
        setTimeout(() => { runAutocomplete(e, true); }, 0);
      } else if (evt === 'keyup' || evt === 'change') {
        runAutocomplete(e, true);
      } else {
        // For click: if this is the opening click (select not yet visible), skip filtering.
        if (evt === 'click') {
          try {
            if (typeof instance.isOptionIsVisible === 'function' && !instance.isOptionIsVisible()) {
              // Opening click — let the focus/click handler on the Select show options without filtering
              return;
            }
          } catch (err) { void err; }
        }
        runAutocomplete(e, false);
      }
    };
    instance.customSelect.el.addEventListener(evt, handler);
    if (!instance._handlers.searchEventHandlers) instance._handlers.searchEventHandlers = [];
    instance._handlers.searchEventHandlers.push({ evt, handler });
  });

  // store timer clear function for destroy
  instance._handlers.debounceTimer = () => { if (debounceTimer) clearTimeout(debounceTimer); };
}

export function handleAutocomplete(instance, evt, immediate = false) {
  try { if (!instance.isOptionIsVisible()) instance.showOptions(); } catch (e) { void e; }

  const value = (evt && evt.target && typeof evt.target.value === 'string') ? evt.target.value : '';
  const valueLower = value.toLowerCase();

  let changes = [];
  if (instance.customSelect.optionsMeta && Array.isArray(instance.customSelect.optionsMeta)) {
    changes = computeFilterChangesFromMeta(instance.customSelect.optionsMeta, valueLower);
  } else {
    changes = computeFilterChangesFromItems(instance.customSelect.optionsItems, valueLower);
  }
  queueVisibilityUpdate(instance, changes, immediate);
  try {
    // Ensure currentOptionIndex points to a visible option after filtering
    const items = instance.customSelect.optionsItems || [];
    let foundVisible = false;
    // find first visible option and mark it as current (visual highlight)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it && !it.classList.contains('vs-hidden')) {
        instance.currentOptionIndex = i;
        try { instance.customSelect.el.setAttribute('aria-activedescendant', it.getAttribute('id')); } catch (e) { void e; }
        // update classes: mark this one as current and remove from others
        try {
          items.forEach((opt, idx) => {
            if (!opt) return;
            if (idx === i) opt.classList.add('current'); else opt.classList.remove('current');
          });
        } catch (e) { void e; }
        foundVisible = true;
        break;
      }
    }
    if (!foundVisible) {
      instance.currentOptionIndex = -1;
      try { instance.customSelect.el.removeAttribute('aria-activedescendant'); } catch (e) { void e; }
      try { items.forEach((opt) => opt && opt.classList.remove('current')); } catch (e) { void e; }
    }
  } catch (e) { void e; }
}
