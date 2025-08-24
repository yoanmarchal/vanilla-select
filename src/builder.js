// Builders for option elements
export function createOptionLi(origOption, optionId) {
  const li = document.createElement('li');
  li.setAttribute('rel', origOption.value);
  li.setAttribute('role', 'option');
  li.setAttribute('id', optionId);
  li.textContent = origOption.textContent;
  return li;
}
