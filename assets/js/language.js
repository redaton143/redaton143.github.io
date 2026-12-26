// The stylesheet asks for a crossfade between pages of the site (cross-document
// view transitions). Keep it for the language switch only. Browsers without
// view transitions simply change page.
let switching = false;

document.addEventListener('click', (event) => {
  switching = Boolean(event.target.closest('a[data-lang]'));
});

addEventListener('pageswap', (event) => {
  if (!switching) event.viewTransition?.skipTransition();
  switching = false;
});
