// The section bar sticks to the top by itself (CSS). Once the masthead has
// scrolled away it turns translucent and shows the small name.
const bar = document.querySelector('[data-bar]');
const masthead = document.querySelector('.mast');

if (bar && masthead) {
  new IntersectionObserver(([entry]) => {
    bar.classList.toggle('is-slim', !entry.isIntersecting && entry.boundingClientRect.top < 0);
  }).observe(masthead);
}

// On a phone the links slide sideways. Bring the current section into view, and
// each link reached with the keyboard: browsers leave a half-hidden one there.
const links = bar?.querySelector('ul');

function show(link) {
  const row = links.getBoundingClientRect();
  const box = link.getBoundingClientRect();
  links.scrollBy(box.left + box.width / 2 - row.left - row.width / 2, 0);
}

if (links) {
  const current = links.querySelector('[aria-current]');
  if (current) show(current);
  links.addEventListener('focusin', ({ target }) => {
    if (target.matches(':focus-visible')) show(target);
  });
}
