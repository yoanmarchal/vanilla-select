// Events helpers: delegated handlers and shared document listeners
import { setControlText } from './render.js'
import { setAriaSelected, setActivedescendant } from './aria.js'

export function createDelegatedClickHandler(instance) {
  return function delegatedHandler(e) {
    const li = e.target && e.target.closest && e.target.closest('li');
    if (!li || !instance.customSelect.options.contains(li)) return;

    const newContent = li.textContent;
    const value = li.getAttribute('rel') || '';

    // Update original select: set matching option selected if exists
    try {
      const origOptions = Array.from(instance.originalSelect.options || []);
      const matching = origOptions.find(o => o.value === value);
      if (matching) {
        matching.selected = true;
        instance.originalSelect.value = matching.value;
      } else {
        instance.originalSelect.value = value;
      }
    } catch (err) { instance.originalSelect.value = value; }

    // Update option active state and aria
    try {
      instance.customSelect.optionsItems.forEach(opt => {
        opt.classList.remove('current');
        setAriaSelected(opt, false);
      });
      li.classList.add('current');
      setAriaSelected(li, true);
      instance.currentOptionIndex = instance.customSelect.optionsItems.indexOf(li);
    } catch (e) { void e; }

    instance.emit('change', { value, text: newContent });
    setControlText(instance, newContent);

  setActivedescendant(instance.customSelect.el, li.getAttribute('id'));
  instance.hideOptions();
  };
}

// Shared document listeners for closing open instance and ESC key
export function installSharedListeners() {
  if (installSharedListeners.installed) return;
  installSharedListeners.clickHandler = (event) => {
    // Prefer global opened instance if set, otherwise fall back to internal reference
    const opened = (typeof window !== 'undefined' && window.__VANILLA_SELECT_OPENED_INSTANCE) ? window.__VANILLA_SELECT_OPENED_INSTANCE : installSharedListeners.openedInstance;
    if (!opened) return;
    const wrapper = opened.customSelect && opened.customSelect.wrapper;
    const target = event.target;
    const isInside = wrapper && wrapper.contains && wrapper.contains(target) || (target && target.classList && target.classList.contains && target.classList.contains('select'));
    if (!isInside) {
      try { opened.hideOptions(); } catch (e) { void e; }
    }
  };

  installSharedListeners.keydownHandler = (event) => {
    const opened = (typeof window !== 'undefined' && window.__VANILLA_SELECT_OPENED_INSTANCE) ? window.__VANILLA_SELECT_OPENED_INSTANCE : installSharedListeners.openedInstance;
    if (!opened) return;
    if (event.key === 'Escape') {
      try { opened.hideOptions(); } catch (e) { void e; }
    }
  };

  document.addEventListener('click', installSharedListeners.clickHandler);
  document.addEventListener('keydown', installSharedListeners.keydownHandler);
  installSharedListeners.installed = true;
}

export function removeSharedListeners() {
  if (!installSharedListeners.installed) return;
  document.removeEventListener('click', installSharedListeners.clickHandler);
  document.removeEventListener('keydown', installSharedListeners.keydownHandler);
  installSharedListeners.installed = false;
  installSharedListeners.clickHandler = null;
  installSharedListeners.keydownHandler = null;
}
