// Selection helpers: select an option element and select current by index
const ACTIVE_OPTION_CLASS = 'current'

export function selectOptionByElement(instance, optionElement) {
  if (!optionElement || !optionElement.textContent) return;
  const newText = optionElement.textContent;
  const value = optionElement.getAttribute('rel') || '';

  // Update input/button
  if (instance.options && instance.options.search === true) {
    try { instance.customSelect.el.value = newText; } catch (e) { void e; }
  } else {
    try { instance.customSelect.el.textContent = newText; } catch (e) { void e; }
  }

  // Update original select selection
  try {
    const origOptions = Array.from(instance.originalSelect.options || []);
    const matching = origOptions.find(o => o.value === value);
    if (matching) {
      matching.selected = true;
      instance.originalSelect.value = matching.value;
    } else {
      instance.originalSelect.value = value;
    }
  } catch (err) {
    instance.originalSelect.value = value;
  }

  try {
    instance.customSelect.optionsItems.forEach(option => {
      option.classList.remove(ACTIVE_OPTION_CLASS);
      option.setAttribute('aria-selected', 'false');
    });

    optionElement.classList.add(ACTIVE_OPTION_CLASS);
    optionElement.setAttribute('aria-selected', 'true');

    // update current index
    try {
      instance.currentOptionIndex = Array.prototype.indexOf.call(instance.customSelect.optionsItems, optionElement);
    } catch (e) { void e; }
  } catch (e) { void e; }

  // Emit structured change event
  try { instance.emit('change', { value, text: newText }); } catch (e) { void e; }

  try { instance.hideOptions(); } catch (e) { void e; }
}

export function selectCurrentOption(instance) {
  const selectedOption = instance.customSelect.optionsItems[instance.currentOptionIndex];
  selectOptionByElement(instance, selectedOption);
}
