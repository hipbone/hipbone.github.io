const SVG_NS = 'http://www.w3.org/2000/svg';

// el('button', { class: 'btn', onclick: fn }, 'text', childNode)
// String children become text nodes, so user input can never turn into markup.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

// `markup` must be a constant from our own code, never user input.
export function svg(viewBox, markup, className = '') {
  const node = document.createElementNS(SVG_NS, 'svg');
  node.setAttribute('viewBox', viewBox);
  node.setAttribute('aria-hidden', 'true');
  if (className) node.setAttribute('class', className);
  node.innerHTML = markup;
  return node;
}

export function button(label, onclick, className = 'btn') {
  return el('button', { type: 'button', class: className, onclick }, label);
}

export function showScreen(node) {
  document.getElementById('app').replaceChildren(node);
  window.scrollTo(0, 0);
}

// Top bar shared by every screen: back button, title, and anything on the right.
export function topBar(title, onBack, ...right) {
  return el('header', { class: 'top' },
    onBack && el('button', { type: 'button', class: 'back', 'aria-label': '뒤로', onclick: onBack },
      svg('0 0 24 24', '<path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>')),
    el('h1', {}, title),
    el('div', { class: 'top-right' }, ...right));
}

export function progress(value, max, label) {
  const percent = Math.min(100, Math.round((value / max) * 100));
  return el('div', {
    class: 'meter', role: 'progressbar', 'aria-label': label,
    'aria-valuenow': value, 'aria-valuemin': 0, 'aria-valuemax': max,
  }, el('i', { style: `width:${percent}%` }));
}

export function confirmBox(message, yesLabel) {
  return new Promise((resolve) => {
    const close = (answer) => { dialog.remove(); resolve(answer); };
    const dialog = el('dialog', { class: 'box', oncancel: () => close(false) },
      el('p', {}, message),
      el('div', { class: 'row' },
        button('취소', () => close(false), 'btn quiet'),
        button(yesLabel, () => close(true))));
    document.body.append(dialog);
    dialog.showModal();
  });
}
