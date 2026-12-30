// The masthead has the day of the last build. Replace it with the visitor's own
// day, written as Hugo does: Gregorian calendar and Western digits everywhere.
const today = document.querySelector('[data-today]');

if (today) {
  const now = new Date();
  const locale = `${today.dataset.today}-u-ca-gregory-nu-latn`;
  const two = (n) => String(n).padStart(2, '0');
  today.textContent = now.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  today.dateTime = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
