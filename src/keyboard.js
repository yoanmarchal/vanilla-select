import { setActivedescendant } from './aria.js'

const ACTIVE_OPTION_CLASS = 'current'
const HIDDEN_OPTION_CLASS = 'vs-hidden'

export function handleKeyPress(instance, e) {
  const { key } = e || {};
  const openKeys = ['ArrowDown', 'ArrowUp', 'Enter', ' '];
  if (!instance) return;
  if (openKeys.includes(key) && instance.isOptionIsVisible()) {
    switch (key) {
      case 'ArrowDown':
        moveFocusDown(instance);
        break;
      case 'ArrowUp':
        moveFocusUp(instance);
        break;
      case 'Enter':
      case ' ':
        instance.selectCurrentOption();
        break;
      default:
        break;
    }
  } else {
    if (key === 'ArrowDown') {
      instance.showOptions();
    }
  }
}

export function moveFocusDown(instance) {
  if (!instance || !instance.customSelect || !Array.isArray(instance.customSelect.optionsItems)) return;
  const items = instance.customSelect.optionsItems;
  if (!items.length) return;
  // start from current index and find next visible option (wrap around)
  let i = instance.currentOptionIndex;
  for (let tries = 0; tries < items.length; tries++) {
    i = (i + 1) % items.length;
    const candidate = items[i];
    if (candidate && !candidate.classList.contains(HIDDEN_OPTION_CLASS)) {
      instance.currentOptionIndex = i;
      focusCurrentOption(instance);
      return;
    }
  }
  // no visible option found
  instance.currentOptionIndex = -1;
}

export function moveFocusUp(instance) {
  if (!instance || !instance.customSelect || !Array.isArray(instance.customSelect.optionsItems)) return;
  const items = instance.customSelect.optionsItems;
  if (!items.length) return;
  // start from current index and find previous visible option (wrap around)
  let i = instance.currentOptionIndex;
  for (let tries = 0; tries < items.length; tries++) {
    i = (i - 1 + items.length) % items.length;
    const candidate = items[i];
    if (candidate && !candidate.classList.contains(HIDDEN_OPTION_CLASS)) {
      instance.currentOptionIndex = i;
      focusCurrentOption(instance);
      return;
    }
  }
  // no visible option found
  instance.currentOptionIndex = -1;
}

export function focusCurrentOption(instance) {
  if (!instance || !instance.customSelect || !Array.isArray(instance.customSelect.optionsItems)) return;
  const currentOption = instance.customSelect.optionsItems && instance.customSelect.optionsItems[instance.currentOptionIndex];
  if (!currentOption || currentOption.classList.contains(HIDDEN_OPTION_CLASS)) {
    return;
  }

  currentOption.classList.add(ACTIVE_OPTION_CLASS);
  try {
    // If this is a search-enabled control, keep focus on the input so typing continues.
    const isSearch = instance.options && instance.options.search === true;
    if (!isSearch) {
      try { currentOption.focus(); } catch (e) { void e; }
    } else {
      // ensure the option is visible in the scroll viewport
      try { currentOption.scrollIntoView({ block: 'nearest' }); } catch (e) { void e; }
    }
  } catch (e) { void e; }

  instance.customSelect.optionsItems.forEach((option) => {
    if (option !== currentOption) {
      option.classList.remove(ACTIVE_OPTION_CLASS);
    }
  });

  // ARIA: mark active descendant
  try { setActivedescendant(instance.customSelect.el, currentOption.getAttribute('id')); } catch (e) { void e; }
}
