// The section bar sticks to the top by itself (CSS). Once the masthead has
// scrolled away it turns translucent and shows the small name.
const bar = document.querySelector('[data-bar]');
const masthead = document.querySelector('.mast');

if (bar && masthead) {
  new IntersectionObserver(([entry]) => {
    bar.classList.toggle('is-slim', !entry.isIntersecting && entry.boundingClientRect.top < 0);
  }).observe(masthead);
}
