// Night edition. Without a choice the site follows the system setting; the
// button overrides it. The saved choice is applied in <head>.
import { remember } from './storage.js';

const root = document.documentElement;
const button = document.querySelector('[data-theme-toggle]');
const systemDark = matchMedia('(prefers-color-scheme: dark)');

const isNight = () => (root.dataset.theme ? root.dataset.theme === 'night' : systemDark.matches);

// The button names the edition it switches to.
function label() {
  button.textContent = isNight() ? button.dataset.day : button.dataset.night;
}

if (button) {
  button.addEventListener('click', () => {
    root.dataset.theme = isNight() ? 'day' : 'night';
    remember('pp-theme', root.dataset.theme);
    label();
  });
  systemDark.addEventListener('change', label);
  label();
  button.hidden = false;
}
