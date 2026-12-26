// Source chips. Hover and focus are handled in the stylesheet. A tap shows the
// tooltip first and follows the link on the second tap. Escape hides it.
let touch = false;

const open = () => document.querySelector('[data-peek].is-open');
const shown = () => document.querySelector('[data-peek]:is(:hover, :focus-within, .is-open):not(.is-dismissed)');

// Hides the visible tooltip. Returns false when there was none.
export function dismissPeek() {
  const peek = shown();
  if (!peek) return false;
  peek.classList.remove('is-open');
  peek.classList.add('is-dismissed');
  const restore = () => peek.classList.remove('is-dismissed');
  peek.addEventListener('pointerleave', restore, { once: true });
  peek.addEventListener('focusout', restore, { once: true });
  return true;
}

document.addEventListener('pointerdown', (event) => {
  touch = event.pointerType === 'touch';
}, true);

document.addEventListener('click', (event) => {
  const peek = event.target.closest('.chip')?.closest('[data-peek]');
  const previous = open();
  if (previous && previous !== peek) previous.classList.remove('is-open');
  if (!peek || !touch || peek === previous || !peek.querySelector('[role="tooltip"]')) return;
  event.preventDefault();
  peek.classList.remove('is-dismissed');
  peek.classList.add('is-open');
});

document.addEventListener('keydown', (event) => {
  touch = false;
  // Inside the reader, js/reader.js decides what Escape does.
  if (event.key === 'Escape' && !document.querySelector('[data-reader][open]')) dismissPeek();
});
