// Reader tools, on article pages and in the overlay: text size, Listen, and
// the reading-progress line.
import { remember } from './storage.js';

const MIN = 15;
const MAX = 30;
const STEP = 2;
const root = document.documentElement;

// ---------- Text size ----------

const sizeButtons = [...document.querySelectorAll('[data-size]')];
const currentSize = () => parseFloat(getComputedStyle(root).getPropertyValue('--reader-size'));

function setSize(size) {
  root.style.setProperty('--reader-size', `${size}px`);
  remember('pp-size', size);
  markLimits();
}

function markLimits() {
  const size = currentSize();
  for (const button of sizeButtons) {
    const atLimit = Number(button.dataset.size) < 0 ? size <= MIN : size >= MAX;
    button.setAttribute('aria-disabled', atLimit);
  }
}

for (const button of sizeButtons) {
  button.addEventListener('click', () => {
    setSize(Math.min(MAX, Math.max(MIN, currentSize() + STEP * Number(button.dataset.size))));
  });
}
markLimits();

// ---------- Listen ----------

const synth = window.speechSynthesis;
const listenButtons = [...document.querySelectorAll('[data-listen]')];
let playing = null; // the button of the article being read

const base = (tag) => tag.toLowerCase().split(/[-_]/)[0];
const voices = () => (synth ? synth.getVoices() : []);
const voice = () => voices().find((v) => base(v.lang) === base(root.lang));

// Some browsers never list their voices: only a list without the language of
// the page means it cannot be read aloud.
function offerListen() {
  const able = Boolean(synth) && 'SpeechSynthesisUtterance' in window && (!voices().length || Boolean(voice()));
  for (const button of listenButtons) button.hidden = !able;
}

// Short pieces: some browsers fall silent in the middle of a long one.
function pieces(story) {
  const blocks = story.querySelectorAll(
    '.story__title, .story__deck, [data-story-body] :is(h2, h3, p, li)',
  );
  const sentences = 'Segmenter' in Intl && new Intl.Segmenter(root.lang, { granularity: 'sentence' });
  return [...blocks]
    .filter((block) => !block.querySelector('p, li'))
    .map((block) => block.textContent.replace(/https?:\/\/\S+/g, '').trim())
    .flatMap((text) => (sentences ? [...sentences.segment(text)].map((s) => s.segment.trim()) : [text]))
    .filter(Boolean);
}

export function stopListening() {
  if (!playing) return;
  playing.textContent = playing.dataset.start;
  playing = null;
  synth.cancel();
}

function listen(button, story) {
  stopListening();
  playing = button;
  button.textContent = button.dataset.stop;
  const queue = pieces(story);
  const next = () => {
    if (playing !== button) return;
    if (!queue.length) {
      stopListening();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(queue.shift());
    utterance.lang = root.lang;
    const match = voice();
    if (match) utterance.voice = match;
    utterance.onend = next;
    utterance.onerror = () => {
      if (playing === button) stopListening();
    };
    synth.speak(utterance);
  };
  next();
}

for (const button of listenButtons) {
  button.addEventListener('click', () => {
    if (playing === button) {
      stopListening();
      return;
    }
    const story = (button.closest('[data-reader]') ?? document).querySelector('[data-story]');
    if (story) listen(button, story);
  });
}

if (synth) {
  synth.cancel(); // a previous page may have left a voice running
  synth.addEventListener?.('voiceschanged', offerListen);
  addEventListener('pagehide', stopListening);
}
offerListen();

for (const tools of document.querySelectorAll('[data-tools]')) tools.hidden = false;

// ---------- Reading progress ----------

// scroller: the element that scrolls. host: where the line is added.
export function trackProgress(scroller, host, target) {
  const line = document.createElement('div');
  line.className = 'progress';
  line.setAttribute('aria-hidden', 'true');
  host.append(line);
  const update = () => {
    const story = host.querySelector('[data-story]');
    if (!story) {
      line.style.setProperty('--read', 0);
      return;
    }
    // From the top of the page to the end of the article.
    const end = story.getBoundingClientRect().bottom + scroller.scrollTop - scroller.clientHeight;
    line.style.setProperty('--read', end > 0 ? Math.min(1, scroller.scrollTop / end) : 1);
  };
  target.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
  return update;
}

if (document.querySelector('main [data-story]')) {
  trackProgress(document.scrollingElement, document.body, window);
}
