const WRAPPER_CLASS = 'vanilla-select'
const CUSTOM_SELECT_CLASS = 'select'
const CUSTOM_SELECT_OPTION_CLASS = 'options'
const ACTIVE_SELECT_CLASS = 'active'

import { insertAfter, wrap } from './dom'


export default class Select {
  constructor(el, options = {
    search: false,
  }) {
    this.options = options // options off instance
    this.originalSelect = el // original select dom
    this.selected = null // selected value
    this.numberOfOptions = el.childElementCount // number of options of original select
    this.currentOptionIndex = -1
    this.customSelect = {
      wrapper: null, // wapper of custom select
      el: null, // custom select dom
      options: null, // custom select options dom
      optionsItems: null, // node list of custom select options dom
    }
    this.isToggled = true; // if custom select is toggled
    this.init()
  }

  init() {
    this.originalSelect.setAttribute('hidden', true)
    // set search option
    if (this.originalSelect.hasAttribute("data-search")) {
      this.options.search = true
    }

    this.setWrapper()
    this.setStyledSelect()
    this.setStyledOption()
    this.setEvents()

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
    return this.animate(() => {
      this.customSelect.wrapper.classList.add(ACTIVE_SELECT_CLASS);
    })
  }

  hideOptions() {
    return this.animate(() => {
      this.customSelect.wrapper.classList.remove(ACTIVE_SELECT_CLASS);
    })
  }

  setEvents() {
    if (this.options.search && this.options.search === true) {
      this.handleSearchAutocomplete()

      // handle on search input & input event search & input value empty
      this.customSelect.el.addEventListener('search', (e) => {
        if (this.customSelect.el.value === "") {
          // show all options & clear focus

          this.customSelect.optionsItems.forEach((element, index) => {
            element.style.display = 'block';
            if (element.classList.contains('current')) {
              element.classList.remove('current')
              this.currentOptionIndex = -1
            }
          });

        }
      })
    }

    // up down event
    this.customSelect.el.addEventListener('keydown', this.handleKeyPress)

    this.customSelect.el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.showOptions();
    })

    // capture escape key to close custom select
    document.addEventListener("keydown", (e) => {
      if (e.key === 'Escape') {
        this.hideOptions()
      }
    })

    //document.addEventListener("focusout", (e) => {
      //this.hideOptions()
    // })

    // document.addEventListener('click', (event) => {
      // Don't follow the link
      //event.preventDefault();
      

      // click outside make custom select not toggled
      /*
      if (!event.target.matches(WRAPPER_CLASS)) {
        console.log('hrere');
        this.hideOptions()
      }
      */
      

    // }, false);

    var optionList = this.customSelect.options.childNodes
    // console.log('here option', optionList);
    optionList.forEach((option) => {
      console.log('option', option);
      option.addEventListener('click', (e) => {
        console.log('click', e);
        e.stopPropagation();

        let newContent = option.textContent;

        this.originalSelect.value = this.originalSelect[0].textContent
        this.emit('change', newContent)

        this.customSelect.el.textContent = newContent
        this.customSelect.el.value = newContent

        return  this.hideOptions()
      })
    }
    );

    this.customSelect.optionsItems = optionList

  }

  selectCurrentOption = () => {
    const selectedOption = this.customSelect.optionsItems[this.currentOptionIndex];
    this.selectOptionByElement(selectedOption);
  };

  selectOptionByElement = (optionElement) => {
    if (!optionElement || !optionElement.textContent) {
      return
    }
    const optionValue = optionElement.textContent;
  
    if (this.options.search && this.options.search === true) {
      this.customSelect.el.value = optionValue;
    } else {
      this.customSelect.el.textContent = optionValue;
    }

    this.customSelect.optionsItems.forEach(option => {
      option.classList.remove('active');
      option.setAttribute('aria-selected', 'false');
    });

    optionElement.classList.add('active');
    optionElement.setAttribute('aria-selected', 'true');


    this.hideOptions()
  };

  handleKeyPress = (e) => {
    //e.preventDefault();
    const { key } = e;
    console.log(key)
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
    const currentOption = this.customSelect.optionsItems[this.currentOptionIndex];

    currentOption.classList.add('current');
    currentOption.focus();

    this.customSelect.optionsItems.forEach((option, index) => {
      if (option !== currentOption) {
        option.classList.remove('current');
      }
    });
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
    // set selected value from first option
    this.selected = this.originalSelect[0].textContent

    if (this.options.search) {
      this.customSelect.wrapper.classList.add('search-wrapper');
      this.customSelect.el.setAttribute('type', 'search')
    }

    // add text from first option of select
    this.options.search ? this.customSelect.el.setAttribute('placeholder', this.selected) : this.customSelect.el.textContent = this.selected;

  }

  handleSearchAutocomplete() {
    ['blur', 'keyup', 'change', 'click'].forEach(evt =>
      this.customSelect.el.addEventListener(evt, (e) => {
        if (evt === 'blur') {
          setTimeout(() => {
            this.handleAutocomplete(e);
          }, 0);
        } else if (evt !== 'click') {
          this.handleAutocomplete(e);
        }
      })
    )
  }

  handleAutocomplete(evt) {
    if (this.isToggled == false) {
      this.toggleActiveClass();
    }

    let value = evt.target.value
    this.customSelect.optionsItems.forEach((element, index) => {
      if (element.textContent.toLowerCase().includes(value.toLowerCase())) {
        element.style.display = 'block';
      } else {
        element.style.display = 'none';
      }
    });
  }

  setStyledOption() {
    var listoptions = document.createElement("ul");
    listoptions.classList.add(CUSTOM_SELECT_OPTION_CLASS);
    listoptions.setAttribute('role', 'listbox')
    insertAfter(listoptions, this.customSelect.el)

    this.customSelect.options = this.customSelect.el.nextSibling

    for (var i = 0; i < this.numberOfOptions; i++) {
      if (this.originalSelect[i].value !== '') {
        var li = document.createElement("li");
        li.setAttribute('rel', this.originalSelect[i].value)
        li.setAttribute('role', 'option')
        li.textContent = this.originalSelect[i].textContent
        this.customSelect.options.appendChild(li)
      }
    }
  }
}