// A mouse resting on a story card enlarges it. Touch is ignored. Keyboard
// focus, screen width and reduced motion are handled in the stylesheet.
const DELAY = 800;

for (const card of document.querySelectorAll('[data-dwell]')) {
  let timer;
  const reset = () => {
    clearTimeout(timer);
    card.classList.remove('is-big');
  };
  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(timer);
    timer = setTimeout(() => card.classList.add('is-big'), DELAY);
  });
  card.addEventListener('pointerleave', reset);
  // The reader opens from the enlarged card; reset() must not beat it to it.
  card.addEventListener('click', () => setTimeout(reset));
}
