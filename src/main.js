const ACTIVE_SELECT_CLASS = 'active'

// dom helpers are used by ui.js
import { buildOptionsMeta } from './filter.js'
import { queueVisibilityUpdate, cancelPendingVisibility } from './visibility.js'
import { createDelegatedClickHandler, installSharedListeners, removeSharedListeners } from './events.js'
import { selectOptionByElement, selectCurrentOption } from './selection.js'
import { setWrapper, setStyledSelect, setStyledOption } from './ui.js'
import { installAutocomplete } from './autocomplete.js'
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
    try { if (typeof window !== 'undefined') window.__VANILLA_SELECT_OPENED_INSTANCE = this; } catch (e) { void e; }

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
    try { if (typeof window !== 'undefined') window.__VANILLA_SELECT_OPENED_INSTANCE = null; } catch (e) { void e; }
    // ARIA: mark collapsed and clear activedescendant
    try { setExpanded(this.customSelect.el, false); setActivedescendant(this.customSelect.el, null); } catch (e) { void e; }
  }

  setEvents() {
    if (this.options.search && this.options.search === true) {
      // install autocomplete handlers only for search-enabled instances
      installAutocomplete(this)

      // Add focus and click event to show options
      const focusHandler = (e) => this.showOptions();
      this.customSelect.el.addEventListener('focus', focusHandler);
      this._handlers.focusHandler = focusHandler;
      const openClickHandler = (e) => this.showOptions();
      this.customSelect.el.addEventListener('click', openClickHandler);
      this._handlers.openClickHandler = openClickHandler;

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