// Rendering helpers for control text
export function setControlText(instance, text) {
  if (!instance) return;
  if (instance.options && instance.options.search === true) {
    try { instance.customSelect.el.value = text; } catch (e) { void e; }
  } else {
    try { instance.customSelect.el.textContent = text; } catch (e) { void e; }
  }
}
