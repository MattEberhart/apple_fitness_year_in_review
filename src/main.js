import './style.css';
import { demoSummary, describeCard, makeCards, personaFacts, renderCard, shortDate } from './cards.js';
import { deduplicateWorkouts, openingYear, summarize, yearsFor } from './fitness.js';
import { native, readHealth, shareCards, writePersona } from './native.js';
import { findTheme, themes } from './themes.js';

const byId = id => document.getElementById(id);
const landing = byId('landing');
const results = byId('results');
const fileInput = byId('file');
const yearInput = byId('year');
const status = byId('status');
const errorMessage = byId('error');
const cancel = byId('cancel');
const demo = byId('demo');
const drop = byId('drop');
const deck = byId('deck');
const dots = byId('dots');
const previous = byId('previous');
const next = byId('next');
const connect = byId('connect');
const loading = byId('loading');
const refresh = byId('refresh');
const leave = byId('leave');
const missing = byId('missing');
const shareSheet = byId('share-sheet');
const themeSheet = byId('theme-sheet');
const accessSheet = byId('access-sheet');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let worker;
let fitness;
let cards = [];
let index = 0;
let lastRead = 0;
let loadingTimer;
let theme = findTheme(localStorage.getItem('theme'));

// The app has a fixed layout, so a double tap or pinch should not zoom it. The website still zooms.
if (native) document.querySelector('meta[name="viewport"]').content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function finishImport() {
  worker?.terminate();
  worker = undefined;
  status.hidden = true;
  cancel.hidden = true;
  fileInput.disabled = false;
  demo.disabled = false;
  drop.removeAttribute('aria-busy');
}

function startImport(file) {
  if (!file || worker) return;
  errorMessage.hidden = true;
  if (!/\.(zip|xml)$/i.test(file.name)) {
    showError('Choose an Apple Health export in ZIP or XML format.');
    return;
  }
  status.textContent = 'Opening your export locally…';
  status.hidden = false;
  cancel.hidden = false;
  fileInput.disabled = true;
  demo.disabled = true;
  drop.setAttribute('aria-busy', 'true');
  worker = new Worker(new URL('./import-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if ('progress' in data) {
      status.textContent = data.progress === 100 ? 'Putting your highlights together…' : `Reading your export locally… ${data.progress}%`;
      return;
    }
    finishImport();
    if (data.error) showError(`Could not read the export: ${data.error}`);
    else {
      const years = yearsFor(data.fitness);
      if (!years.length) showError('No workouts, steps, or walking and running distance were found in this export.');
      else showResults(data.fitness, years);
    }
  };
  worker.onerror = event => {
    finishImport();
    showError(`The import stopped unexpectedly${event.message ? `: ${event.message}` : '.'}`);
  };
  worker.postMessage(file);
}

async function loadHealth() {
  const { days, workouts, since } = await readHealth();
  lastRead = Date.now();
  return { days, workouts: deduplicateWorkouts(workouts), since };
}

// Covers the page while Health is read. The last step stays up until the cards are ready.
function showLoading(show) {
  clearInterval(loadingTimer);
  loading.hidden = !show;
  landing.inert = show;
  results.inert = show;
  if (!show) return;
  const steps = ['Reading Apple Health…', 'Counting your workouts…', 'Adding up your miles…', 'Finding your best days…'];
  const step = byId('loading-step');
  step.textContent = steps.shift();
  loadingTimer = setInterval(() => {
    step.textContent = steps.shift();
    if (!steps.length) clearInterval(loadingTimer);
  }, 1800);
}

async function connectHealth() {
  if (connect.disabled) return;
  errorMessage.hidden = true;
  connect.disabled = true;
  demo.disabled = true;
  showLoading(true);
  try {
    const data = await loadHealth();
    const years = yearsFor(data);
    if (years.length) {
      localStorage.setItem('connected', 'yes');
      if (accessSheet.open) accessSheet.close();
      showResults(data, years);
    } else if (!accessSheet.open) {
      // Apple does not tell apps whether read access was denied, only that nothing came back.
      accessSheet.showModal();
    }
  } catch (error) {
    showError(`Could not read Apple Health: ${error.message}`);
  } finally {
    connect.disabled = false;
    demo.disabled = false;
    showLoading(false);
  }
}

// Picks up new workouts, or access that was just turned on, without losing the reader's place.
async function refreshHealth() {
  if (!fitness) return connectHealth();
  try {
    const data = await loadHealth();
    const years = yearsFor(data);
    if (!years.length) return undefined;
    const year = yearInput.value;
    const place = index;
    fitness = data;
    fillYears(years);
    if (years.includes(year)) yearInput.value = year;
    refreshYear(place);
  } catch (error) {
    showError(`Could not read Apple Health: ${error.message}`);
  }
  return undefined;
}

// A quick read would only flash the loading screen, so keep it up long enough to be seen.
async function refreshNow() {
  errorMessage.hidden = true;
  showLoading(true);
  await Promise.all([refreshHealth(), new Promise(resolve => setTimeout(resolve, 900))]);
  showLoading(false);
}

function fillYears(years) {
  yearInput.replaceChildren(...years.map(year => new Option(year, year)));
}

function showResults(data, years) {
  fitness = data;
  fillYears(years);
  yearInput.value = openingYear(years);
  leave.textContent = data ? 'New export' : native ? 'Use my data' : 'Use my export';
  leave.hidden = Boolean(native && data);
  refresh.hidden = !leave.hidden;
  landing.hidden = true;
  byId('masthead').hidden = true;
  results.hidden = false;
  document.documentElement.classList.add('viewing');
  refreshYear();
  byId('results-title').focus({ preventScroll: true });
  if (!localStorage.getItem('swiped')) {
    byId('swipe-hint').hidden = false;
    deck.classList.add('nudge');
  }
}

function leaveResults() {
  fitness = undefined;
  results.hidden = true;
  errorMessage.hidden = true;
  landing.hidden = false;
  byId('masthead').hidden = false;
  document.documentElement.classList.remove('viewing');
  if (native) connectHealth();
  else fileInput.focus();
}

// Tells when the facts change without storing them.
const hash = text => [...text].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7).toString(36);

function refreshYear(place = 0) {
  const summary = fitness ? summarize(fitness, yearInput.value) : demoSummary;
  const facts = native && fitness ? personaFacts(summary) : undefined;
  const key = facts && `persona ${summary.year} ${hash(facts.join())}`;
  const saved = key && localStorage.getItem(key);
  cards = makeCards(summary, saved ? JSON.parse(saved) : undefined);
  index = Math.min(place, cards.length - 1);
  renderDeck();
  showMissing(summary);
  if (facts && !saved && cards.at(-1).line) personalize(summary, key, facts);
}

async function personalize(summary, key, facts) {
  const words = await writePersona(facts);
  if (!words) return;
  localStorage.setItem(key, JSON.stringify(words));
  if (!fitness || yearInput.value !== summary.year) return;
  cards = makeCards(summary, words);
  paint(deck.lastElementChild, cards.length - 1);
}

function showMissing(summary) {
  const limited = fitness?.since > `${summary.year}-01-01`;
  const what = limited ? 'full year' : !summary.workouts ? 'workouts' : !summary.steps ? 'steps' : '';
  missing.hidden = !native || !fitness || !what || localStorage.getItem('missing dismissed') === what;
  missing.dataset.what = what;
  byId('open-access').textContent = limited ? `Only showing since ${shortDate(fitness.since)}. Get it all →` : `No ${what} found. Check access →`;
}

function paint(slide, position) {
  const card = cards[position];
  slide.innerHTML = renderCard(card, position, cards.length, theme);
  slide.setAttribute('aria-label', describeCard(card));
}

function renderDeck() {
  deck.replaceChildren(...cards.map((card, position) => {
    const slide = document.createElement('div');
    slide.className = 'slide';
    slide.setAttribute('role', 'img');
    paint(slide, position);
    return slide;
  }));
  dots.replaceChildren(...cards.map(() => document.createElement('i')));
  deck.scrollTo({ left: index * deck.clientWidth, behavior: 'instant' });
  showPosition();
}

function showPosition() {
  [...dots.children].forEach((dot, position) => dot.classList.toggle('current', position === index));
  // Restart the flash.
  dots.classList.remove('flash');
  void dots.offsetWidth;
  dots.classList.add('flash');
  previous.disabled = index === 0;
  next.disabled = index === cards.length - 1;
}

function navigate(delta) {
  const target = Math.min(Math.max(index + delta, 0), cards.length - 1);
  deck.scrollTo({ left: target * deck.clientWidth, behavior: calm.matches ? 'instant' : 'smooth' });
}

function applyChrome() {
  const root = document.documentElement.style;
  root.setProperty('--chrome', theme.chrome);
  root.setProperty('--accent', theme.accent);
  root.setProperty('--swatch', `conic-gradient(${theme.cards.map(({ top }, i) => `${top} ${i * 90}deg ${i * 90 + 90}deg`).join(',')})`);
  document.querySelector('meta[name="theme-color"]').content = theme.chrome;
  byId('preview').innerHTML = renderCard(makeCards(demoSummary)[0], 0, 5, theme);
}

// Draws the new theme under the old card, then fades the old card away.
function setTheme(chosen) {
  if (chosen === theme) return;
  theme = chosen;
  localStorage.setItem('theme', theme.id);
  applyChrome();
  [...deck.children].forEach((slide, position) => {
    const old = slide.querySelector('svg:last-child');
    paint(slide, position);
    if (calm.matches || position !== index) return;
    old.classList.add('fading');
    old.addEventListener('animationend', () => old.remove());
    slide.append(old);
  });
  markTheme();
}

function markTheme() {
  for (const button of byId('themes').children) button.setAttribute('aria-pressed', String(button.dataset.theme === theme.id));
}

function openThemes() {
  byId('themes').replaceChildren(...themes.map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.theme = option.id;
    button.innerHTML = `${renderCard(cards[index], index, cards.length, option)}<span>${option.name}</span>`;
    button.querySelector('svg').setAttribute('aria-hidden', 'true');
    button.addEventListener('click', () => setTheme(option));
    return button;
  }));
  markTheme();
  themeSheet.showModal();
  byId('themes').querySelector('[aria-pressed="true"]').scrollIntoView({ inline: 'center', block: 'nearest' });
}

async function renderImage(card, position) {
  const svg = new Blob([renderCard(card, position, cards.length, theme)], { type: 'image/svg+xml;charset=utf-8' });
  const source = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.drawImage(image, 0, 0);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('The browser could not encode the card.');
    return { png, name: `victory-lap-${card.year}-${card.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png` };
  } finally {
    URL.revokeObjectURL(source);
  }
}

async function exportCards(button, action) {
  const options = [...shareSheet.querySelectorAll('.option')];
  options.forEach(option => { option.disabled = true; });
  button.classList.add('working');
  errorMessage.hidden = true;
  try {
    await action();
  } catch (error) {
    showError(`Could not ${native ? 'share' : 'save'} your cards: ${error.message}`);
  } finally {
    shareSheet.close();
    button.classList.remove('working');
    options.forEach(option => { option.disabled = false; });
  }
}

function save({ png, name }) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(png);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const renderAll = () => Promise.all(cards.map(renderImage));
const send = images => native ? shareCards(images) : images.forEach(save);

fileInput.addEventListener('change', () => {
  startImport(fileInput.files[0]);
  fileInput.value = '';
});
drop.addEventListener('dragover', event => {
  event.preventDefault();
  if (!worker) drop.classList.add('dragging');
});
drop.addEventListener('dragleave', event => {
  if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging');
});
drop.addEventListener('drop', event => {
  event.preventDefault();
  drop.classList.remove('dragging');
  startImport(event.dataTransfer.files[0]);
});
cancel.addEventListener('click', () => {
  finishImport();
  fileInput.focus();
});
demo.addEventListener('click', () => {
  errorMessage.hidden = true;
  showResults(undefined, [demoSummary.year]);
});
leave.addEventListener('click', leaveResults);
refresh.addEventListener('click', refreshNow);
yearInput.addEventListener('change', () => refreshYear());
previous.addEventListener('click', () => navigate(-1));
next.addEventListener('click', () => navigate(1));
deck.addEventListener('scroll', () => {
  const position = Math.round(deck.scrollLeft / deck.clientWidth);
  if (position === index || !cards[position]) return;
  index = position;
  showPosition();
  if (!localStorage.getItem('swiped')) {
    localStorage.setItem('swiped', 'yes');
    byId('swipe-hint').hidden = true;
  }
}, { passive: true });
deck.addEventListener('animationend', event => { if (event.animationName === 'nudge') deck.classList.remove('nudge'); });
new ResizeObserver(() => deck.scrollTo({ left: index * deck.clientWidth, behavior: 'instant' })).observe(deck);
results.addEventListener('keydown', event => {
  if (event.target === yearInput || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
  event.preventDefault();
  navigate(event.key === 'ArrowLeft' ? -1 : 1);
});

byId('open-share').addEventListener('click', () => shareSheet.showModal());
byId('open-themes').addEventListener('click', openThemes);
byId('open-access').addEventListener('click', () => accessSheet.showModal());
byId('dismiss-missing').addEventListener('click', () => {
  localStorage.setItem('missing dismissed', missing.dataset.what);
  missing.hidden = true;
});
for (const [id, action] of [
  ['share-video', async () => shareCards(await renderAll(), `victory-lap-${cards[0].year}.mp4`)],
  ['share-card', async () => send([await renderImage(cards[index], index)])],
  ['share-all', async () => send(await renderAll())],
]) byId(id).addEventListener('click', event => exportCards(event.currentTarget, action));
for (const sheet of document.querySelectorAll('dialog')) {
  sheet.addEventListener('click', event => {
    const working = sheet.querySelector('.working');
    if (!working && (event.target === sheet || event.target.closest('[data-close]'))) sheet.close();
  });
}
errorMessage.addEventListener('click', () => { errorMessage.hidden = true; });

byId('check-access').addEventListener('click', async () => {
  await refreshHealth();
  // Still nothing: leave the steps on screen. Otherwise show what turned up.
  if (fitness && missing.hidden) accessSheet.close();
  if (!accessSheet.open) return;
  const button = byId('check-access');
  button.textContent = 'Nothing new yet';
  setTimeout(() => { button.textContent = 'Check again'; }, 2000);
});
connect.addEventListener('click', connectHealth);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !native || !fitness) return;
  if (accessSheet.open || Date.now() - lastRead > 600000) refreshHealth();
});
applyChrome();
if (native && localStorage.getItem('connected')) connectHealth();
