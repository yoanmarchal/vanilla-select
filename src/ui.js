import { insertAfter, wrap } from './dom.js'
import { createOptionLi } from './builder.js'

// UI helpers: create wrapper, control element and options list
export function setWrapper(instance) {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('id', instance.originalSelect.getAttribute('id') + '-select');
  wrapper.classList.add('vanilla-select');
  wrap(instance.originalSelect, wrapper);
  instance.customSelect.wrapper = instance.originalSelect.parentElement;
}

export function setStyledSelect(instance) {
  const isSearch = instance.options && instance.options.search === true;
  const selectStyled = document.createElement(isSearch ? 'input' : 'button');
  selectStyled.classList.add('select');
  insertAfter(selectStyled, instance.originalSelect);
  instance.customSelect.el = instance.originalSelect.nextSibling;

  try {
    const firstOpt = (instance.originalSelect.options && instance.originalSelect.options[0]) || instance.originalSelect.querySelector('option');
    instance.selected = firstOpt ? firstOpt.textContent : '';
  } catch (e) { instance.selected = ''; }

  if (isSearch) {
    instance.customSelect.wrapper.classList.add('search-wrapper');
    try { instance.customSelect.el.setAttribute('type', 'search'); } catch (e) { void e; }
  }

  try {
    if (isSearch) instance.customSelect.el.setAttribute('placeholder', instance.selected);
    else instance.customSelect.el.textContent = instance.selected;
  } catch (e) { void e; }

  try {
    instance.customSelect.el.setAttribute('aria-haspopup', 'listbox');
    instance.customSelect.el.setAttribute('aria-expanded', 'false');
  } catch (e) { void e; }
}

export function setStyledOption(instance) {
  const listoptions = document.createElement('ul');
  listoptions.classList.add('options');
  listoptions.setAttribute('role', 'listbox');
  const listId = instance.originalSelect.getAttribute('id') ? instance.originalSelect.getAttribute('id') + '-list' : 'vanilla-select-list-' + Math.random().toString(36).slice(2, 8);
  listoptions.setAttribute('id', listId);
  insertAfter(listoptions, instance.customSelect.el);

  instance.customSelect.options = instance.customSelect.el.nextSibling;

  for (let i = 0; i < instance.numberOfOptions; i++) {
    const origOption = (instance.originalSelect.options && instance.originalSelect.options[i]) || instance.originalSelect.children[i];
    if (!origOption) continue;
    if (origOption.value !== '') {
      const optionId = (instance.originalSelect.getAttribute('id') || 'vanilla-select') + '-opt-' + i;
      const li = createOptionLi(origOption, optionId);
      instance.customSelect.options.appendChild(li);
    }
  }

  try { instance.customSelect.el.setAttribute('aria-controls', listId); } catch (e) { void e; }
}
