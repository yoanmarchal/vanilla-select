export function setExpanded(controlEl, expanded) {
  if (!controlEl) return;
  try { controlEl.setAttribute('aria-expanded', expanded ? 'true' : 'false'); } catch (e) { void e; }
}

export function setActivedescendant(controlEl, id) {
  if (!controlEl) return;
  try {
    if (id) controlEl.setAttribute('aria-activedescendant', id);
    else controlEl.removeAttribute('aria-activedescendant');
  } catch (e) { void e; }
}

export function setAriaSelected(optionEl, selected) {
  if (!optionEl) return;
  try { optionEl.setAttribute('aria-selected', selected ? 'true' : 'false'); } catch (e) { void e; }
}
