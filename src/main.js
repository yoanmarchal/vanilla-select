export default class Select {
  constructor(el) {
    this.wrapper = null
    this.originalSelect = el
    this.selected = null
    this.numberOfOptions = el.childElementCount
    this.styledSelect = null
    this.styledOptions = null
    this.styledOptionsItems = null
    this.isToggled = true;
    this.init()
  }

  init() {
    this.originalSelect.classList.add('select-hidden')

    this.setWrapper()
    this.setStyledSelect()
    this.setStyledOption()

    this.setEvents()

  }

  emit(eventName, data) {
    const event = new CustomEvent(eventName, { detail: data });
    this.originalSelect.dispatchEvent(event);
  }

  setEvents() {

    this.styledSelect.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleActiveClass()

    })

    document.addEventListener('click', (event) => {

      // If the clicked element doesn't have the right selector, bail
      if (!event.target.matches('.select')) return;

      // Don't follow the link
      event.preventDefault();

      //

      this.wrapper.classList.remove("active");

      // Log the clicked element in the console
      console.log(event.target);

    }, false);

  }

  toggleActiveClass() {
    if (this.wrapper.classList.contains("active")) {
      this.wrapper.classList.remove("active");
      this.isToggled = true;
    } else {
      this.wrapper.classList.add("active");
      this.isToggled = false;
    }
  }

  setWrapper() {
    // creer un wrapper
    var wrapper = document.createElement("div");
    wrapper.setAttribute('id', this.originalSelect.getAttribute('id') + '-select')
    wrapper.classList.add("select");
    this.wrap(this.originalSelect, wrapper)
    this.wrapper = this.originalSelect.parentElement
  }

  setStyledSelect() {
    var selectStyled = document.createElement("div")
    selectStyled.classList.add("select-styled");
    this.insertAfter(selectStyled, this.originalSelect)
    this.styledSelect = this.originalSelect.nextSibling
    this.selected = this.originalSelect[0].textContent

    // add text from first option of select
    this.styledSelect.textContent = this.originalSelect[0].textContent
  }

  setStyledOption() {
    var listoptions = document.createElement("data");
    listoptions.classList.add("select-options");
    this.insertAfter(listoptions, this.styledSelect)

    this.styledOptions = this.styledSelect.nextSibling

    for (var i = 0; i < this.numberOfOptions; i++) {
      var li = document.createElement("li");
      li.setAttribute('rel', this.originalSelect[i].value)
      li.textContent = this.originalSelect[i].textContent
      this.styledOptions.appendChild(li)
    }

    var optionList = this.styledOptions.childNodes
    optionList.forEach((option) => {
      option.addEventListener('click', (e) => {
        e.stopPropagation();

        this.toggleActiveClass();
        this.originalSelect.value = this.originalSelect[0].textContent
        this.emit('change', option.textContent)
        this.styledSelect.textContent = option.textContent
        this.styledSelect.value = option.getAttribute('rel')
      })
    }
    );
    this.styledOptionsItems = optionList
  }

  handleClickOption(e) {

  }

  insertAfter(newNode, existingNode) {
    existingNode.parentNode.insertBefore(newNode, existingNode.nextSibling);
  }

  wrap(el, wrapper) {
    el.parentNode.insertBefore(wrapper, el);
    wrapper.appendChild(el);
  }
}

