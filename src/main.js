const WRAPPER_CLASS = 'select'
const CUSTOM_SELECT_CLASS = 'select-styled'
const ACTIVE_SELECT_CLASS = 'active'


export default class Select {
  constructor(el, options = { 
    search: false,
   }) {
    this.options = options // options off instance
    this.originalSelect = el // original select dom
    this.selected = null // selected value
    this.numberOfOptions = el.childElementCount // number of options of original select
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

  setEvents() {

    this.customSelect.el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.animate(() => {
        this.toggleActiveClass();
      })
    })

    document.addEventListener('click', (event) => {
      // Don't follow the link
      event.preventDefault();

      if (!event.target.matches(WRAPPER_CLASS)) {
        this.animate(() => {
          this.customSelect.wrapper.classList.remove(ACTIVE_SELECT_CLASS);
        })
      }

    }, false);

  }

  toggleActiveClass() {
    if (this.customSelect.wrapper.classList.contains(ACTIVE_SELECT_CLASS)) {
      this.customSelect.wrapper.classList.remove(ACTIVE_SELECT_CLASS);
      this.isToggled = true;
    } else {
      this.customSelect.wrapper.classList.add(ACTIVE_SELECT_CLASS);
      this.isToggled = false;
    }
  }

  setWrapper() {
    // creer un wrapper
    const wrapper = document.createElement("div");
    wrapper.setAttribute('id', this.originalSelect.getAttribute('id') + '-select')
    wrapper.classList.add(WRAPPER_CLASS);
    this.wrap(this.originalSelect, wrapper)
    this.customSelect.wrapper = this.originalSelect.parentElement
  }

  setStyledSelect() {
    const selectStyled = document.createElement(this.options.search ? "input" : "button");
    selectStyled.classList.add(CUSTOM_SELECT_CLASS);
    this.insertAfter(selectStyled, this.originalSelect)
    this.customSelect.el = this.originalSelect.nextSibling
    // set selected value from first option
    this.selected = this.originalSelect[0].textContent

    // add text from first option of select
    this.options.search ? this.customSelect.el.setAttribute('placeholder', this.selected) : this.customSelect.el.textContent = this.selected;

    if (this.options.search && this.options.search === true) {
      this.handleSearchAutocomplete()
    }
  }

  handleSearchAutocomplete() {
    let availableOptions = []
    for (var i = 0; i < this.numberOfOptions; i++) {
      availableOptions.push(this.originalSelect[i].textContent)
    }
 
    ['blur','keyup', 'change', 'click'].forEach( evt => 
      this.customSelect.el.addEventListener(evt, this.handleAutocomplete(availableOptions), false)
    );

  }

  handleAutocomplete(availableOptions) {
    return function (e) {
      let value = e.target.value
      if (value.length > 0) {
        console.log(value)
        console.log(availableOptions)
        for (let index = 0; index < availableOptions.length; index++) {
          const element = availableOptions[index]
          if (availableOptions[index].toLowerCase().includes(value.toLowerCase())) {
            console.log(availableOptions[index])
            // hide other optionsItems NodeList
           

          }
        }
      }

    }
  }

  setStyledOption() {
    var listoptions = document.createElement("data");
    listoptions.classList.add("select-options");
    this.insertAfter(listoptions, this.customSelect.el)

    this.customSelect.options = this.customSelect.el.nextSibling

    for (var i = 0; i < this.numberOfOptions; i++) {
      var li = document.createElement("li");
      li.setAttribute('rel', this.originalSelect[i].value)
      li.textContent = this.originalSelect[i].textContent
      this.customSelect.options.appendChild(li)
    }

    var optionList = this.customSelect.options.childNodes
    optionList.forEach((option) => {
      option.addEventListener('click', (e) => {
        e.stopPropagation();

        this.animate(() => {
          this.toggleActiveClass();
        })

        this.originalSelect.value = this.originalSelect[0].textContent
        this.emit('change', option.textContent)
        this.customSelect.el.textContent = option.textContent
        this.customSelect.el.value = option.getAttribute('rel')
      })
    }
    );
    this.customSelect.optionsItems = optionList
  }



  insertAfter(newNode, existingNode) {
    existingNode.parentNode.insertBefore(newNode, existingNode.nextSibling);
  }

  wrap(el, wrapper) {
    el.parentNode.insertBefore(wrapper, el);
    wrapper.appendChild(el);
  }
}

