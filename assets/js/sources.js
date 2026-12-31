// "Sources (N)" on articles. The button itself needs no script. This closes
// the open list with Escape, or by a click or a move of focus elsewhere.
const open = () => document.querySelector('[data-sources][open]');

// Returns false when there was nothing to close.
export function closeSources() {
  const sources = open();
  if (!sources) return false;
  const inside = sources.contains(document.activeElement);
  sources.open = false;
  if (inside) sources.querySelector('summary').focus();
  return true;
}

function closeIfOutside(event) {
  const sources = open();
  if (sources && !sources.contains(event.target)) sources.open = false;
}
document.addEventListener('click', closeIfOutside);
document.addEventListener('focusin', closeIfOutside);

document.addEventListener('keydown', (event) => {
  // Inside the reader, js/reader.js decides what Escape does.
  if (event.key === 'Escape' && !document.querySelector('[data-reader][open]')) closeSources();
});
