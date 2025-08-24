const ACTIVE_SELECT_CLASS = 'active'
const ACTIVE_OPTION_CLASS = 'current'
const HIDDEN_OPTION_CLASS = 'vs-hidden'

// dom helpers are used by ui.js
import { buildOptionsMeta, computeFilterChangesFromMeta, computeFilterChangesFromItems } from './filter.js'
import { queueVisibilityUpdate, cancelPendingVisibility } from './visibility.js'
import { createDelegatedClickHandler, installSharedListeners, removeSharedListeners } from './events.js'
import { selectOptionByElement, selectCurrentOption } from './selection.js'
import { setWrapper, setStyledSelect, setStyledOption } from './ui.js'
import { setExpanded, setActivedescendant } from './aria.js'
import { handleKeyPress as keyboardHandleKeyPress, moveFocusDown as keyboardMoveFocusDown, moveFocusUp as keyboardMoveFocusUp, focusCurrentOption as keyboardFocusCurrentOption } from './keyboard.js'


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

  // delegate UI construction
  setWrapper(this)
  setStyledSelect(this)
  setStyledOption(this)
    this.setEvents()

  }

  // Batch visibility updates to avoid layout thrashing
  _queueVisibilityUpdate(changes, immediate) {
    return queueVisibilityUpdate(this, changes, immediate);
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
  try { setExpanded(this.customSelect.el, true); } catch (e) { void e; }
  }

  hideOptions() {
  this.customSelect.wrapper.classList.remove(ACTIVE_SELECT_CLASS);
    // Si c'est l'instance ouverte, la réinitialiser
    if (Select.openedInstance === this) {
      Select.openedInstance = null;
    }
    // ARIA: mark collapsed and clear activedescendant
  try { setExpanded(this.customSelect.el, false); setActivedescendant(this.customSelect.el, null); } catch (e) { void e; }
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
  const keydownHandler = (e) => keyboardHandleKeyPress(this, e)
  this.customSelect.el.addEventListener('keydown', keydownHandler)
  this._handlers.keydownHandler = keydownHandler;
    } else {
      // only for button not search input
      const clickHandler = (e) => {
        this.showOptions();
      };
      this.customSelect.el.addEventListener('click', clickHandler);
      this._handlers.clickHandler = clickHandler;
  // allow keyboard navigation on non-search controls
  const keydownHandler = (e) => keyboardHandleKeyPress(this, e)
  this.customSelect.el.addEventListener('keydown', keydownHandler);
  this._handlers.keydownHandler = keydownHandler;
    }

    // Use a clean array of <li> elements (ignore text nodes) so indexes are reliable
    const optionElements = Array.from(this.customSelect.options.querySelectorAll('li'));

    // Build a small meta cache for faster filtering (text lowercased, value)
    this.customSelect.optionsMeta = buildOptionsMeta(optionElements);

    // Store DOM elements array for backwards compatibility (tests rely on this)
    this.customSelect.optionsItems = optionElements;

    // Delegated click handler on the UL to avoid per-li listeners
    const delegatedHandler = createDelegatedClickHandler(this);
    this.customSelect.options.addEventListener('click', delegatedHandler);
    this._handlers.delegatedOptionHandler = delegatedHandler;

  }

  selectCurrentOption = () => selectCurrentOption(this);
  selectOptionByElement = (optionElement) => selectOptionByElement(this, optionElement);

  // wire keyboard helpers (delegates to src/keyboard.js)
  handleKeyPress = (e) => keyboardHandleKeyPress(this, e)
  moveFocusDown = () => keyboardMoveFocusDown(this)
  moveFocusUp = () => keyboardMoveFocusUp(this)
  focusCurrentOption = () => keyboardFocusCurrentOption(this)

  toggleActiveClass() {
    if (this.isOptionIsVisible()) {
      this.hideOptions()
      this.isToggled = true;
    } else {
      this.showOptions()
      this.isToggled = false;
    }
  }

  // focusCurrentOption is delegated to src/keyboard.js (keyboardFocusCurrentOption)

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
    let changes = [];
    if (this.customSelect.optionsMeta && Array.isArray(this.customSelect.optionsMeta)) {
      changes = computeFilterChangesFromMeta(this.customSelect.optionsMeta, valueLower);
    } else {
      changes = computeFilterChangesFromItems(this.customSelect.optionsItems, valueLower);
    }
    this._queueVisibilityUpdate(changes, immediate);

    // If the currently active option is hidden by the filter, reset index so keyboard navigation restarts
      try {
        const current = this.customSelect.optionsItems[this.currentOptionIndex];
        if (!current || current.classList.contains(HIDDEN_OPTION_CLASS)) {
          this.currentOptionIndex = -1;
          try { setActivedescendant(this.customSelect.el, null); } catch (e) { void e; }
        }
      } catch (e) { void e; }
  }

  // UI functions moved to src/ui.js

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
      try { cancelPendingVisibility(this); } catch (e) { void e; }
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
    // delegate to events module
    installSharedListeners();
  }

  static _removeSharedListeners() {
    removeSharedListeners();
  }
}