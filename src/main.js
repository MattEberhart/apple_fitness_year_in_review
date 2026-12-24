import './style.css';
import { demoSummary, makeCards, renderCard } from './cards.js';
import { deduplicateWorkouts, summarize, yearsFor } from './fitness.js';
import { native, readHealth, shareCards } from './native.js';

const byId = id => document.getElementById(id);
const landing = byId('landing');
const results = byId('results');
const fileInput = byId('file');
const yearInput = byId('year');
const status = byId('status');
const errorMessage = byId('error');
const cancel = byId('cancel');
const demo = byId('demo');
const story = byId('story');
const drop = byId('drop');
const previous = byId('previous');
const next = byId('next');
const download = byId('download');
const shareVideo = byId('share-video');
const shareAll = byId('share-all');
const connect = byId('connect');
let worker;
let fitness;
let cards = [];
let index = 0;

byId('preview').innerHTML = renderCard(makeCards(demoSummary)[0], 0, 5);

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

async function connectHealth() {
  if (connect.disabled) return;
  errorMessage.hidden = true;
  connect.disabled = true;
  demo.disabled = true;
  status.textContent = 'Reading Apple Health…';
  status.hidden = false;
  try {
    const { days, workouts } = await readHealth();
    const data = { days, workouts: deduplicateWorkouts(workouts) };
    const years = yearsFor(data);
    if (years.length) {
      localStorage.setItem('connected', 'yes');
      showResults(data, years);
    } else {
      // Apple does not tell apps whether read access was denied, so cover both causes.
      showError('No activity found. If you have workouts or steps in Apple Health, open Settings > Apps > Health > Data Access & Devices > Victory Lap, turn everything on, then try again.');
    }
  } catch (error) {
    showError(`Could not read Apple Health: ${error.message}`);
  } finally {
    connect.disabled = false;
    demo.disabled = false;
    status.hidden = true;
  }
}

function showResults(data, years) {
  fitness = data;
  yearInput.replaceChildren(...years.map(year => new Option(year, year)));
  byId('dataset').textContent = data ? 'YOUR FITNESS RECAP' : 'SAMPLE DATA / FITNESS RECAP';
  landing.hidden = true;
  results.hidden = false;
  refreshYear();
  byId('results-title').focus();
}

function refreshYear() {
  cards = makeCards(fitness ? summarize(fitness, yearInput.value) : demoSummary);
  index = 0;
  renderStory();
}

function renderStory() {
  const card = cards[index];
  story.innerHTML = renderCard(card, index, cards.length);
  story.setAttribute('aria-label', [
    `${card.year} ${card.name}: ${card.value} ${card.unit.toLowerCase()}`,
    ...card.stats.map(([label, value]) => `${label.toLowerCase()}: ${value}`),
  ].join('. '));
  byId('position').textContent = `STORY ${index + 1} / ${cards.length}`;
  byId('story-name').textContent = card.name;
  previous.disabled = index === 0;
  next.disabled = index === cards.length - 1;
}

function navigate(delta) {
  const target = index + delta;
  if (target < 0 || target >= cards.length) return;
  errorMessage.hidden = true;
  index = target;
  renderStory();
}

async function renderImage(card, position) {
  const svg = new Blob([renderCard(card, position, cards.length)], { type: 'image/svg+xml;charset=utf-8' });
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

async function exportCards(action) {
  const buttons = [download, shareVideo, shareAll];
  buttons.forEach(button => { button.disabled = true; });
  errorMessage.hidden = true;
  try {
    await action();
  } catch (error) {
    showError(`Could not ${native ? 'share' : 'save'} your cards: ${error.message}`);
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

async function saveStory() {
  const image = await renderImage(cards[index], index);
  if (native) {
    await shareCards([image]);
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(image.png);
  link.download = image.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const renderAll = () => Promise.all(cards.map(renderImage));

async function shareSlideshow() {
  const label = shareVideo.textContent;
  shareVideo.textContent = 'Making your video…';
  try {
    await shareCards(await renderAll(), `victory-lap-${cards[0].year}.mp4`);
  } finally {
    shareVideo.textContent = label;
  }
}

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
byId('reset').addEventListener('click', () => {
  fitness = undefined;
  cards = [];
  story.replaceChildren();
  results.hidden = true;
  errorMessage.hidden = true;
  landing.hidden = false;
  fileInput.focus();
});
yearInput.addEventListener('change', refreshYear);
previous.addEventListener('click', () => navigate(-1));
next.addEventListener('click', () => navigate(1));
download.addEventListener('click', () => exportCards(saveStory));
shareVideo.addEventListener('click', () => exportCards(shareSlideshow));
shareAll.addEventListener('click', () => exportCards(async () => shareCards(await renderAll())));
let touch;
story.addEventListener('touchstart', ({ touches }) => {
  touch = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : undefined;
}, { passive: true });
story.addEventListener('touchend', ({ changedTouches }) => {
  if (!touch) return;
  const x = changedTouches[0].clientX - touch.x;
  const y = changedTouches[0].clientY - touch.y;
  touch = undefined;
  if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) navigate(x < 0 ? 1 : -1);
});
connect.addEventListener('click', connectHealth);
if (native && localStorage.getItem('connected')) connectHealth();
results.addEventListener('keydown', event => {
  if (event.target === yearInput) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    navigate(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
