// toast.js — one short message above the tab bar, with at most one action
// ("Added to cart · Undo"). A newer message replaces the one on screen.

let box = null;
let timer = 0;
let frame = 0;

export function hideToast() {
  clearTimeout(timer);
  cancelAnimationFrame(frame); // put away before it was even drawn
  box?.classList.remove('is-shown');
}

export function toast(text, { action = '', onAction = null, ms = 3400 } = {}) {
  if (!box) {
    box = document.createElement('div');
    box.className = 'toast';
    box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  const line = document.createElement('span');
  line.className = 'toast-text';
  line.dir = 'auto';
  line.textContent = text;
  box.replaceChildren(line);
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action;
    btn.addEventListener('click', () => {
      hideToast();
      onAction?.();
    });
    box.appendChild(btn);
  }
  // A frame first, so the entrance animates on a box that was just made.
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => box.classList.add('is-shown'));
  clearTimeout(timer);
  timer = setTimeout(hideToast, ms);
}
