const WRAPPER_CLASS = 'vanilla-select'
const CUSTOM_SELECT_CLASS = 'select'
const CUSTOM_SELECT_OPTION_CLASS = 'options'
const ACTIVE_SELECT_CLASS = 'active'
const ACTIVE_OPTION_CLASS = 'current'
const HIDDEN_OPTION_CLASS = 'vs-hidden'

import { insertAfter, wrap } from './dom' 


export default class Select {
  constructor(el, options = {
  search: false,
  debug: false,
  debounceMs: 150,
  }) {
  // merge default options
  this.options = Object.assign({ search: false, debug: false, debounceMs: 150 }, options)
    // handler references for cleanup
    this._handlers = {
      optionHandlers: []
    };
  // ensure arrays for various handlers
  this._handlers.searchEventHandlers = [];
  // register instance
  if (!Select._instances) Select._instances = new Set();
  Select._instances.add(this);
  // ensure shared listeners installed once
  if (!Select._sharedListenersInstalled) Select._installSharedListeners();
    this.originalSelect = el // original select dom
    this.selected = null // selected value
    this.numberOfOptions = el.childElementCount // number of options of original select
    this.currentOptionIndex = -1
    this.customSelect = {
      wrapper: null, // wapper of custom select
      el: null, // custom select dom
      options: null, // custom select options dom
  optionsItems: null, // node list of custom select options dom (DOM elements array)
  // internal meta cache: { el, value, textLower }
  optionsMeta: null,
    }
  // raf id for batched visibility updates
  this._rafVisibilityId = null;
    this.isToggled = true; // if custom select is toggled
    this.init()
  }

  _log(...args) {
    try {
      if (this.options && this.options.debug) console.log(...args);
  } catch (e) { void e; }
  }

  init() {
    this.originalSelect.setAttribute('hidden', true)
    // set search option
  if (this.originalSelect.hasAttribute("search")) {
      this.options.search = true
    }

    this.setWrapper()
    this.setStyledSelect()
    this.setStyledOption()
    this.setEvents()

  }

  // Batch visibility updates to avoid layout thrashing
  _queueVisibilityUpdate(changes) {
    // changes: [{ el, visible: true|false }]
    const immediate = arguments.length > 1 ? arguments[1] : false;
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
    if (this._rafVisibilityId) cancelAnimationFrame(this._rafVisibilityId);
    this._rafVisibilityId = requestAnimationFrame(() => {
      try {
        changes.forEach(({ el, visible }) => {
          if (!el) return;
          if (visible) {
            el.classList.remove(HIDDEN_OPTION_CLASS);
          } else {
            el.classList.add(HIDDEN_OPTION_CLASS);
          }
        });
      } catch (e) { void e; }
      this._rafVisibilityId = null;
    });
  }

  emit(eventName, data) {
    this.selected = data
    const event = new CustomEvent(eventName, { detail: data });
    this.originalSelect.dispatchEvent(event);
  }

  animate(callback) {
    if (!document.startViewTransition) {
      callback();
      return;
    } else {
      document.startViewTransition(() => {
        callback();
      });
    }
  }

  isOptionIsVisible() {
    return this.customSelect.wrapper.classList.contains(ACTIVE_SELECT_CLASS)
  }

  showOptions() {
    // Fermer le select ouvert précédemment s'il existe et que ce n'est pas celui-ci
    if (Select.openedInstance && Select.openedInstance !== this) {
      Select.openedInstance.hideOptions();
    }
    // Mémoriser cette instance comme ouverte
    Select.openedInstance = this;

    // Si déjà ouvert, ne rien faire
    if (this.isOptionIsVisible()) {
      return;
    }
    this.customSelect.wrapper.classList.add(ACTIVE_SELECT_CLASS);
    // ARIA: mark expanded
    try {
      if (this.customSelect.el) this.customSelect.el.setAttribute('aria-expanded', 'true');
  } catch (e) { void e; }
  }

  hideOptions() {
    this.customSelect.wrapper.classList.remove(ACTIVE_SELECT_CLASS);
    // Si c'est l'instance ouverte, la réinitialiser
    if (Select.openedInstance === this) {
      Select.openedInstance = null;
    }
    // ARIA: mark collapsed and clear activedescendant
    try {
      if (this.customSelect.el) {
        this.customSelect.el.setAttribute('aria-expanded', 'false');
        this.customSelect.el.removeAttribute('aria-activedescendant');
      }
  } catch (e) { void e; }
  }

  setEvents() {
    if (this.options.search && this.options.search === true) {
      this.handleSearchAutocomplete()

  // Add focus and click event to show options
  const focusHandler = (e) => this.showOptions();
  this.customSelect.el.addEventListener('focus', focusHandler);
  this._handlers.focusHandler = focusHandler;
  const openClickHandler = (e) => this.showOptions();
  this.customSelect.el.addEventListener('click', openClickHandler);
  this._handlers.openClickHandler = openClickHandler;

      // handle on search input & input event search & input value empty
      const searchHandler = (e) => {
        if (this.customSelect.el.value === "") {
          // show all options & clear focus
          const changes = this.customSelect.optionsItems.map((element) => ({ el: element, visible: true }));
          this._queueVisibilityUpdate(changes);
          this.customSelect.optionsItems.forEach((element) => {
            if (element.classList.contains(ACTIVE_OPTION_CLASS)) {
              element.classList.remove(ACTIVE_OPTION_CLASS)
              this.currentOptionIndex = -1
            }
          });
        }
      };
      this.customSelect.el.addEventListener('search', searchHandler);
      this._handlers.searchHandler = searchHandler;

      // up down event
      this.customSelect.el.addEventListener('keydown', this.handleKeyPress)
      this._handlers.keydownHandler = this.handleKeyPress;
    } else {
      // only for button not search input
      const clickHandler = (e) => {
        this.showOptions();
      };
      this.customSelect.el.addEventListener('click', clickHandler);
      this._handlers.clickHandler = clickHandler;
      // allow keyboard navigation on non-search controls
      this.customSelect.el.addEventListener('keydown', this.handleKeyPress);
      this._handlers.keydownHandler = this.handleKeyPress;
    }


   


  // Shared document-level listeners are installed once per page.
  // They are responsible for closing the openedInstance when clicking outside
  // or pressing Escape. See Select._installSharedListeners / _removeSharedListeners.

    // Use a clean array of <li> elements (ignore text nodes) so indexes are reliable
    const optionElements = Array.from(this.customSelect.options.querySelectorAll('li'));

    // Build a small meta cache for faster filtering (text lowercased, value)
    this.customSelect.optionsMeta = optionElements.map((el) => ({
      el,
      value: el.getAttribute('rel') || '',
      textLower: (el.textContent || '').toLowerCase(),
    }));

    // Store DOM elements array for backwards compatibility (tests rely on this)
    this.customSelect.optionsItems = optionElements;

    // Delegated click handler on the UL to avoid per-li listeners
    const delegatedHandler = (e) => {
      const li = e.target && e.target.closest && e.target.closest('li');
      if (!li || !this.customSelect.options.contains(li)) return;

      const newContent = li.textContent;
      const value = li.getAttribute('rel') || '';

      // Update original select: set matching option selected if exists
      try {
        const origOptions = Array.from(this.originalSelect.options || []);
        const matching = origOptions.find(o => o.value === value);
        if (matching) {
          matching.selected = true;
          this.originalSelect.value = matching.value;
        } else {
          this.originalSelect.value = value;
        }
      } catch (err) { this.originalSelect.value = value; }

      // Update option active state and aria
      try {
        this.customSelect.optionsItems.forEach(opt => {
          opt.classList.remove(ACTIVE_OPTION_CLASS);
          opt.setAttribute('aria-selected', 'false');
        });
        li.classList.add(ACTIVE_OPTION_CLASS);
        li.setAttribute('aria-selected', 'true');
        // update current index
        this.currentOptionIndex = this.customSelect.optionsItems.indexOf(li);
      } catch (e) { void e; }

      // Emit structured change event (value + text)
      this.emit('change', { value, text: newContent });

      // Update UI element (input or button)
      if (this.options.search && this.options.search === true) {
        this.customSelect.el.value = newContent;
      } else {
        this.customSelect.el.textContent = newContent;
      }

      this.hideOptions();
    };

    this.customSelect.options.addEventListener('click', delegatedHandler);
    this._handlers.delegatedOptionHandler = delegatedHandler;

  }

  selectCurrentOption = () => {
    const selectedOption = this.customSelect.optionsItems[this.currentOptionIndex];
    this.selectOptionByElement(selectedOption);
  };

  selectOptionByElement = (optionElement) => {
    if (!optionElement || !optionElement.textContent) {
      return
    }
    const newText = optionElement.textContent;
    const value = optionElement.getAttribute('rel') || '';

    // Update input/button
    if (this.options.search && this.options.search === true) {
      this.customSelect.el.value = newText;
    } else {
      this.customSelect.el.textContent = newText;
    }

    // Update original select selection
    try {
      const origOptions = Array.from(this.originalSelect.options || []);
      const matching = origOptions.find(o => o.value === value);
      if (matching) {
        matching.selected = true;
        this.originalSelect.value = matching.value;
      } else {
        this.originalSelect.value = value;
      }
    } catch (err) {
      this.originalSelect.value = value;
    }

    this.customSelect.optionsItems.forEach(option => {
      option.classList.remove(ACTIVE_OPTION_CLASS);
      option.setAttribute('aria-selected', 'false');
    });

    optionElement.classList.add(ACTIVE_OPTION_CLASS);
    optionElement.setAttribute('aria-selected', 'true');

    // update current index
    try {
      this.currentOptionIndex = Array.prototype.indexOf.call(this.customSelect.optionsItems, optionElement);
  } catch (e) { void e; }

    // Emit structured change event
    this.emit('change', { value, text: newText });

    this.hideOptions()
  };

  handleKeyPress = (e) => {
    //e.preventDefault();
    const { key } = e;
    const openKeys = ['ArrowDown', 'ArrowUp', 'Enter', ' '];
    if (openKeys.includes(key) && this.isOptionIsVisible()) {
      switch (key) {
        case 'ArrowDown':
          this.moveFocusDown();
          break;
        case 'ArrowUp':
          this.moveFocusUp();
          break;
        case 'Enter':
        case ' ': 
          this.selectCurrentOption();
          break;
        default:
          break;
      }
    } else {
      if (key === 'ArrowDown') {
        this.showOptions()
      }
    }
  }

  moveFocusDown = () => {
    if (this.currentOptionIndex < this.customSelect.optionsItems.length - 1) {
      this.currentOptionIndex++;
    } else {
      this.currentOptionIndex = 0;
    }
    this.focusCurrentOption();
  };

  moveFocusUp = () => {
    if (this.currentOptionIndex > 0) {
      this.currentOptionIndex--;
    } else {
      this.currentOptionIndex = this.customSelect.optionsItems.length - 1;
    }
    this.focusCurrentOption();
  };

  toggleActiveClass() {
    if (this.isOptionIsVisible()) {
      this.hideOptions()
      this.isToggled = true;
    } else {
      this.showOptions()
      this.isToggled = false;
    }
  }

  focusCurrentOption() {
  const currentOption = this.customSelect.optionsItems && this.customSelect.optionsItems[this.currentOptionIndex];
  if (!currentOption || currentOption.classList.contains(HIDDEN_OPTION_CLASS)) {
      return;
    }

  currentOption.classList.add(ACTIVE_OPTION_CLASS);
  try { currentOption.focus(); } catch (e) { void e; }

    this.customSelect.optionsItems.forEach((option) => {
      if (option !== currentOption) {
        option.classList.remove(ACTIVE_OPTION_CLASS);
      }
    });

    // ARIA: mark active descendant
    try {
      if (this.customSelect.el) this.customSelect.el.setAttribute('aria-activedescendant', currentOption.getAttribute('id'));
  } catch (e) { void e; }
  }

  setWrapper() {
    // creer un wrapper
    const wrapper = document.createElement("div");
    wrapper.setAttribute('id', this.originalSelect.getAttribute('id') + '-select')
    wrapper.classList.add(WRAPPER_CLASS);
    wrap(this.originalSelect, wrapper)
    this.customSelect.wrapper = this.originalSelect.parentElement
  }

  setStyledSelect() {
    const selectStyled = document.createElement(this.options.search ? "input" : "button");
    selectStyled.classList.add(CUSTOM_SELECT_CLASS);
    insertAfter(selectStyled, this.originalSelect)
    this.customSelect.el = this.originalSelect.nextSibling
    // set selected value from first option (guarded)
    try {
      const firstOpt = (this.originalSelect.options && this.originalSelect.options[0]) || this.originalSelect.querySelector('option');
      this.selected = firstOpt ? firstOpt.textContent : '';
    } catch (e) {
      this.selected = '';
    }

    if (this.options.search) {
      this.customSelect.wrapper.classList.add('search-wrapper');
      this.customSelect.el.setAttribute('type', 'search')
    }

    // add text from first option of select
    this.options.search ? this.customSelect.el.setAttribute('placeholder', this.selected) : this.customSelect.el.textContent = this.selected;

    // ARIA: basic attributes for the control
    try {
      this.customSelect.el.setAttribute('aria-haspopup', 'listbox');
      this.customSelect.el.setAttribute('aria-expanded', 'false');
      // aria-controls will be set after the options list is created
  } catch (e) { void e; }

  }

  handleSearchAutocomplete() {
    // optional debounce for filtering (ms)
    const debounceMs = (this.options && typeof this.options.debounceMs === 'number') ? this.options.debounceMs : 0;

    // internal debounced runner
    let debounceTimer = null;
    const runAutocomplete = (e, immediate = false) => {
      if (debounceMs > 0 && !immediate) {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          this.handleAutocomplete(e, false);
          debounceTimer = null;
        }, debounceMs);
      } else {
        this.handleAutocomplete(e, immediate);
      }
    };

    ['blur', 'keyup', 'change', 'click'].forEach(evt => {
      const handler = (e) => {
        if (evt === 'blur') {
          // blur should process after focus changes
          setTimeout(() => {
            runAutocomplete(e, true);
          }, 0);
        } else if (evt === 'keyup' || evt === 'change') {
          // keep immediate behavior for keyboard-driven tests and changes
          runAutocomplete(e, true);
        } else {
          // click and other events may be debounced
          runAutocomplete(e, false);
        }
      };
      this.customSelect.el.addEventListener(evt, handler);
      this._handlers.searchEventHandlers.push({ evt, handler });
    });
    // store timer to clear on destroy if needed
    this._handlers.debounceTimer = () => { if (debounceTimer) clearTimeout(debounceTimer); };
  }

  handleAutocomplete(evt, immediate = false) {
    // Open the options panel when typing/clicking the search input
  try { if (!this.isOptionIsVisible()) this.showOptions(); } catch (e) { void e; }

    const value = (evt && evt.target && typeof evt.target.value === 'string') ? evt.target.value : '';
    const valueLower = value.toLowerCase();

    // show/hide options according to the filter, prefer cached meta for speed
    const changes = [];
    if (this.customSelect.optionsMeta && Array.isArray(this.customSelect.optionsMeta)) {
      this.customSelect.optionsMeta.forEach((meta) => {
        try {
          const visible = !valueLower || meta.textLower.includes(valueLower);
          changes.push({ el: meta.el, visible });
        } catch (e) { void e; }
      });
    } else {
      this.customSelect.optionsItems.forEach((element) => {
        try {
          const visible = element.textContent.toLowerCase().includes(valueLower);
          changes.push({ el: element, visible });
        } catch (e) { void e; }
      });
    }
  this._queueVisibilityUpdate(changes, immediate);

    // If the currently active option is hidden by the filter, reset index so keyboard navigation restarts
    try {
      const current = this.customSelect.optionsItems[this.currentOptionIndex];
      if (!current || current.classList.contains(HIDDEN_OPTION_CLASS)) {
        this.currentOptionIndex = -1;
  try { this.customSelect.el.removeAttribute('aria-activedescendant'); } catch (e) { void e; }
      }
  } catch (e) { void e; }
  }

  setStyledOption() {
    var listoptions = document.createElement("ul");
    listoptions.classList.add(CUSTOM_SELECT_OPTION_CLASS);
    listoptions.setAttribute('role', 'listbox')
    // ensure an id for aria-controls
    const listId = this.originalSelect.getAttribute('id') ? this.originalSelect.getAttribute('id') + '-list' : 'vanilla-select-list-' + Math.random().toString(36).slice(2,8);
    listoptions.setAttribute('id', listId);
    insertAfter(listoptions, this.customSelect.el)

    this.customSelect.options = this.customSelect.el.nextSibling

    for (var i = 0; i < this.numberOfOptions; i++) {
      const origOption = (this.originalSelect.options && this.originalSelect.options[i]) || this.originalSelect.children[i];
      if (!origOption) continue;
      if (origOption.value !== '') {
        var li = document.createElement("li");
        li.setAttribute('rel', origOption.value)
        li.setAttribute('role', 'option')
        const optionId = (this.originalSelect.getAttribute('id') || 'vanilla-select') + '-opt-' + i
        li.setAttribute('id', optionId)
        li.textContent = origOption.textContent
        this.customSelect.options.appendChild(li)
      }
    }

    // link control to list via aria-controls
    try {
      this.customSelect.el.setAttribute('aria-controls', listId);
  } catch (e) { void e; }
  }

  // Destroy instance and cleanup
  destroy() {
    // remove from instances set
    if (Select._instances && Select._instances.has(this)) {
      Select._instances.delete(this);
    }

    // if no more instances, remove shared listeners
    if (Select._instances && Select._instances.size === 0) {
      Select._removeSharedListeners();
    }

    // remove instance-level listeners we stored
    try {
  if (this._handlers.focusHandler) this.customSelect.el.removeEventListener('focus', this._handlers.focusHandler);
  if (this._handlers.searchHandler) this.customSelect.el.removeEventListener('search', this._handlers.searchHandler);
  if (this._handlers.keydownHandler) this.customSelect.el.removeEventListener('keydown', this._handlers.keydownHandler);
  if (this._handlers.clickHandler) this.customSelect.el.removeEventListener('click', this._handlers.clickHandler);
  if (this._handlers.openClickHandler) this.customSelect.el.removeEventListener('click', this._handlers.openClickHandler);

  // remove delegated option handler if present
  if (this._handlers.delegatedOptionHandler && this.customSelect && this.customSelect.options) {
    this.customSelect.options.removeEventListener('click', this._handlers.delegatedOptionHandler);
  }

      // remove option handlers
      if (this._handlers.optionHandlers && this._handlers.optionHandlers.length) {
        this._handlers.optionHandlers.forEach(({ option, handler }) => {
          option.removeEventListener('click', handler);
        });
      }
      // remove search/autocomplete handlers
      if (this._handlers.searchEventHandlers && this._handlers.searchEventHandlers.length) {
        this._handlers.searchEventHandlers.forEach(({ evt, handler }) => {
          this.customSelect.el.removeEventListener(evt, handler);
        });
      }
  // clear debounce timer if created
  try { if (this._handlers.debounceTimer) this._handlers.debounceTimer(); } catch (e) { void e; }
  // clear options meta
  try { this.customSelect.optionsMeta = null; } catch (e) { void e; }
  // cancel pending RAF visibility updates
  try { if (this._rafVisibilityId) cancelAnimationFrame(this._rafVisibilityId); } catch (e) { void e; }
      // clear handlers
      this._handlers = {};
    } catch (e) {
      // ignore
    }

    // unwrap the original select from its wrapper if possible
    try {
      const wrapper = this.customSelect.wrapper;
      if (wrapper && wrapper.parentNode) {
        wrapper.parentNode.insertBefore(this.originalSelect, wrapper);
        wrapper.remove();
      }
  } catch (e) { void e; }

    // restore original select visibility
    try {
      this.originalSelect.removeAttribute('hidden');
  } catch (e) { void e; }
  }

  // Shared listeners installation (one-time)
  static _installSharedListeners() {
    if (Select._sharedListenersInstalled) return;

    Select._sharedClickHandler = (event) => {
      if (!Select.openedInstance) return;
      const wrapper = Select.openedInstance.customSelect.wrapper;
      const target = event.target;
      const isInside = wrapper.contains(target) || target.classList.contains(CUSTOM_SELECT_CLASS);
      if (!isInside) {
        Select.openedInstance.hideOptions();
      }
    };

    Select._sharedKeydownHandler = (event) => {
      if (!Select.openedInstance) return;
      if (event.key === 'Escape') {
        Select.openedInstance.hideOptions();
      }
    };

    document.addEventListener('click', Select._sharedClickHandler);
    document.addEventListener('keydown', Select._sharedKeydownHandler);
    Select._sharedListenersInstalled = true;
  }

  static _removeSharedListeners() {
    if (!Select._sharedListenersInstalled) return;
    document.removeEventListener('click', Select._sharedClickHandler);
    document.removeEventListener('keydown', Select._sharedKeydownHandler);
    Select._sharedListenersInstalled = false;
    Select._sharedClickHandler = null;
    Select._sharedKeydownHandler = null;
  }
}