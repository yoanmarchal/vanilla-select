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
  if (instance.currentOptionIndex < items.length - 1) {
    instance.currentOptionIndex++;
  } else {
    instance.currentOptionIndex = 0;
  }
  focusCurrentOption(instance);
}

export function moveFocusUp(instance) {
  if (!instance || !instance.customSelect || !Array.isArray(instance.customSelect.optionsItems)) return;
  const items = instance.customSelect.optionsItems;
  if (instance.currentOptionIndex > 0) {
    instance.currentOptionIndex--;
  } else {
    instance.currentOptionIndex = items.length - 1;
  }
  focusCurrentOption(instance);
}

export function focusCurrentOption(instance) {
  if (!instance || !instance.customSelect || !Array.isArray(instance.customSelect.optionsItems)) return;
  const currentOption = instance.customSelect.optionsItems && instance.customSelect.optionsItems[instance.currentOptionIndex];
  if (!currentOption || currentOption.classList.contains(HIDDEN_OPTION_CLASS)) {
    return;
  }

  currentOption.classList.add(ACTIVE_OPTION_CLASS);
  try { currentOption.focus(); } catch (e) { void e; }

  instance.customSelect.optionsItems.forEach((option) => {
    if (option !== currentOption) {
      option.classList.remove(ACTIVE_OPTION_CLASS);
    }
  });

  // ARIA: mark active descendant
  try { setActivedescendant(instance.customSelect.el, currentOption.getAttribute('id')); } catch (e) { void e; }
}
