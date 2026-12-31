// Reader overlay. A click on a story card fetches the article's own page and
// shows its <article> over the list, growing from the card. The address follows,
// so Back, Forward, reload and sharing work as with a normal page.
import { calm } from './motion.js';
import { closeSources } from './sources.js';
import { stopListening, trackProgress } from './tools.js';

const DURATION = 480;
const EASING = 'cubic-bezier(.2, .8, .2, 1)';

const reader = document.querySelector('[data-reader]');
const ownPath = location.pathname; // the page this document really holds

// Reloading while the reader is open leaves the article's own page under a
// history entry of the list. Going back then changes the address only, so the
// page has to be loaded. (Nothing to do for a move within the same page.)
function loadIfOther() {
  if (location.pathname !== ownPath) location.reload();
}

if (reader && typeof reader.showModal === 'function') {
  const root = document.documentElement;
  const body = reader.querySelector('[data-reader-body]');
  const ownTitle = document.title;
  const pages = new Map(); // path -> promise of the article element
  let current = null; // { path, card } of the article on show
  const progress = trackProgress(reader, reader, reader);

  const cardOf = (path) => [...document.querySelectorAll('a[data-read]')]
    .find((link) => link.pathname === path)?.closest('[data-card]');

  function load(url, path) {
    if (!pages.has(path)) {
      const page = fetch(url).then(async (response) => {
        if (!response.ok) throw new Error(`${response.status} for ${path}`);
        const fetched = new DOMParser().parseFromString(await response.text(), 'text/html');
        const story = fetched.querySelector('[data-story]');
        if (!story) throw new Error(`No article in ${path}`);
        story.querySelector('[data-tools]')?.remove(); // the overlay has its own
        return { story: document.adoptNode(story), title: fetched.title };
      });
      page.catch(() => pages.delete(path));
      pages.set(path, page);
    }
    return pages.get(path);
  }

  // The card's place in the window, as a clip-path of the full overlay.
  function cardClip(card) {
    const inside = (value) => Math.max(0, value);
    const frame = reader.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const sides = [box.top, frame.right - box.right, frame.bottom - box.bottom, box.left];
    return `inset(${sides.map((side) => `${inside(side)}px`).join(' ')})`;
  }

  function animate(card, opening) {
    for (const animation of reader.getAnimations()) animation.cancel();
    if (calm() || !card?.isConnected) return Promise.resolve();
    const steps = [cardClip(card), 'inset(0px)'];
    return reader.animate(
      { clipPath: opening ? steps : steps.reverse() },
      { duration: DURATION, easing: EASING, fill: 'both' },
    ).finished;
  }

  function show(url, card) {
    const { pathname: path } = new URL(url, location.href);
    const mine = { path, card };
    current = mine;
    stopListening();

    const waiting = document.createElement('p');
    waiting.className = 'empty';
    waiting.textContent = body.dataset.loading;
    body.replaceChildren(waiting);
    reader.setAttribute('aria-label', card?.querySelector('a[data-read]')?.textContent ?? '');
    if (!reader.open) reader.showModal();
    reader.scrollTop = 0;
    root.classList.add('is-reading');
    animate(card, true).catch(() => {}); // rejected when interrupted

    load(url, path).then(({ story, title }) => {
      if (current !== mine) return;
      body.replaceChildren(story);
      document.title = title;
      progress();
    }, () => {
      // The address is already the article's: let the browser open the page.
      if (current === mine) location.reload();
    });
  }

  function hide() {
    const { card } = current;
    current = null;
    stopListening();
    document.title = ownTitle;
    const finish = () => {
      if (current) return; // reopened in the meantime
      if (reader.open) reader.close();
      for (const animation of reader.getAnimations()) animation.cancel();
      body.replaceChildren();
      root.classList.remove('is-reading');
    };
    animate(card, false).then(finish, () => {});
  }

  // Every way out goes through the history, and so through popstate below.
  const leave = () => history.back();

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    // A link within the article must scroll the overlay, not change the address.
    const anchor = event.target.closest('[data-reader] a[href^="#"]');
    if (anchor) {
      event.preventDefault();
      const id = decodeURIComponent(anchor.hash.slice(1));
      [...body.querySelectorAll('[id]')].find((element) => element.id === id)?.scrollIntoView();
      return;
    }

    const link = event.target.closest('a[data-read]');
    if (!link) return;
    event.preventDefault();
    history.pushState({ reader: true }, '', link.href);
    show(link.href, link.closest('[data-card]'));
  });

  reader.querySelector('[data-reader-back]').addEventListener('click', leave);

  reader.addEventListener('cancel', (event) => { // Escape
    event.preventDefault();
    if (!closeSources() && current) leave();
  });

  // A browser may close a dialog by itself when Escape is pressed repeatedly.
  reader.addEventListener('close', () => {
    if (!current) return;
    current = null;
    stopListening();
    document.title = ownTitle;
    root.classList.remove('is-reading');
    leave();
  });

  addEventListener('popstate', (event) => {
    const path = location.pathname;
    if (path === ownPath) {
      if (current) hide();
    } else if (event.state?.reader) {
      if (current?.path !== path) show(location.href, cardOf(path));
    } else {
      loadIfOther();
    }
  });
} else {
  addEventListener('popstate', loadIfOther);
}
