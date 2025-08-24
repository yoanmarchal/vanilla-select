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
    if (!installSharedListeners.openedInstance) return;
    const wrapper = installSharedListeners.openedInstance.customSelect.wrapper;
    const target = event.target;
    const isInside = wrapper.contains(target) || target.classList.contains('select');
    if (!isInside) installSharedListeners.openedInstance.hideOptions();
  };

  installSharedListeners.keydownHandler = (event) => {
    if (!installSharedListeners.openedInstance) return;
    if (event.key === 'Escape') installSharedListeners.openedInstance.hideOptions();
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
