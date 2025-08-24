const HIDDEN_OPTION_CLASS = 'vs-hidden';

let rafIdMap = new WeakMap();

export function queueVisibilityUpdate(instance, changes, immediate = false) {
  if (immediate) {
    try {
      changes.forEach(({ el, visible }) => {
        if (!el) return;
        if (visible) el.classList.remove(HIDDEN_OPTION_CLASS);
        else el.classList.add(HIDDEN_OPTION_CLASS);
      });
    } catch (e) { void e; }
    return;
  }

  const existing = rafIdMap.get(instance);
  if (existing) cancelAnimationFrame(existing);
  const id = requestAnimationFrame(() => {
    try {
      changes.forEach(({ el, visible }) => {
        if (!el) return;
        if (visible) el.classList.remove(HIDDEN_OPTION_CLASS);
        else el.classList.add(HIDDEN_OPTION_CLASS);
      });
    } catch (e) { void e; }
    rafIdMap.delete(instance);
  });
  rafIdMap.set(instance, id);
}

export function cancelPendingVisibility(instance) {
  const id = rafIdMap.get(instance);
  if (id) {
    try { cancelAnimationFrame(id); } catch (e) { void e; }
    rafIdMap.delete(instance);
  }
}
