// Utilities for building option metadata and computing visibility for filtering
export function buildOptionsMeta(optionElements) {
  return optionElements.map((el) => ({
    el,
    value: el.getAttribute('rel') || '',
    textLower: (el.textContent || '').toLowerCase(),
  }));
}

export function computeFilterChangesFromMeta(optionsMeta, valueLower) {
  const changes = [];
  optionsMeta.forEach((meta) => {
    try {
      const visible = !valueLower || meta.textLower.includes(valueLower);
      changes.push({ el: meta.el, visible });
    } catch (e) { void e; }
  });
  return changes;
}

export function computeFilterChangesFromItems(items, valueLower) {
  const changes = [];
  items.forEach((element) => {
    try {
      const visible = element.textContent.toLowerCase().includes(valueLower);
      changes.push({ el: element, visible });
    } catch (e) { void e; }
  });
  return changes;
}
