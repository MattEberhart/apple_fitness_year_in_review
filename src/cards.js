import { renderBackground } from './themes.js';

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const n = value => format.format(value);
const d = value => decimal.format(value);
const amount = value => value < 0.1 && value > 0 ? '<0.1' : d(value);
const miles = value => `${amount(value)} mi`;
const plural = (count, word) => `${n(count)} ${word}${Math.round(count) === 1 ? '' : 's'}`;
const share = (part, whole) => whole ? part / whole : 0;
const total = values => values.reduce((all, value) => all + value, 0);
const peak = values => values.indexOf(Math.max(...values));
const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const shortDate = date => `${monthNames[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8))}`;
const clockTime = hour => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
const duration = minutes => {
  const whole = Math.round(minutes);
  return whole < 60 ? `${whole} min` : `${Math.floor(whole / 60)}h ${String(whole % 60).padStart(2, '0')}m`;
};
const maxFunCards = 5;
const maxCards = 12;

export const demoSummary = {
  year: '2026', workouts: 214, hours: 176, workoutDays: 172, longestStreak: 11,
  steps: 2845196, stepDays: 361, bestStepDay: 24108, bestStepDate: '2026-10-11', tenKDays: 121, allDayMiles: 1098.7,
  flights: 3204, energy: 78400,
  runs: 87, runMiles: 412.6, longestRun: 13.1, walks: 73, walkMiles: 181.4,
  longestWorkout: { name: 'Running', minutes: 127, date: '2026-10-11' },
  sports: [{ name: 'Running', count: 87, minutes: 3720 }, { name: 'Walking', count: 73, minutes: 3650 },
    { name: 'Functional Strength Training', count: 38, minutes: 2280 }, { name: 'Yoga', count: 16, minutes: 910 }],
  months: [10, 14, 17, 15, 20, 22, 17, 19, 24, 21, 21, 14],
  stepMonths: [198204, 201877, 236410, 229051, 251338, 262904, 240117, 238760, 266325, 271902, 239144, 209164],
  weekdays: [38, 24, 36, 29, 31, 19, 37],
  clock: [0, 0, 0, 0, 0, 12, 48, 41, 19, 8, 5, 6, 9, 4, 3, 5, 11, 20, 14, 6, 2, 1, 0, 0],
  compare: { year: '2025', through: '-12-24', workouts: 214, previousWorkouts: 168, steps: 2845196, previousSteps: 2610044 },
};

const spans = clock => {
  const between = (from, to) => total(clock.slice(from, to));
  return [
    { id: 'morning', count: between(4, 11), headline: ['EARLY', 'BIRD.'] },
    { id: 'midday', count: between(11, 14), headline: ['LUNCH', 'BREAKER.'] },
    { id: 'afternoon', count: between(14, 17), headline: ['AFTERNOON', 'ATHLETE.'] },
    { id: 'evening', count: between(17, 21), headline: ['AFTER', 'HOURS.'] },
    { id: 'night', count: between(21, 24) + between(0, 4), headline: ['NIGHT', 'OWL.'] },
  ].sort((a, b) => b.count - a.count);
};

const landmarks = {
  miles: [[2197, 'THE APPALACHIAN TRAIL'], [874, 'THE LENGTH OF GREAT BRITAIN'], [277, 'THE GRAND CANYON'], [26.2, 'A MARATHON']],
  feet: [[29032, 'THE HEIGHT OF EVEREST'], [2717, 'THE BURJ KHALIFA'], [1083, 'THE EIFFEL TOWER'], [305, 'THE STATUE OF LIBERTY']],
};
const landmark = (list, value) => list.find(([size]) => value >= size);
const times = value => `${d(Math.floor(value * 10) / 10)}×`;

// Who you were this year. The iPhone app may replace these words with ones written by the on-device model.
export function personality(s) {
  const weekend = share(s.weekdays[0] + s.weekdays[6], s.workouts);
  const [when] = spans(s.clock);
  const often = share(when.count, s.workouts);
  const top = s.sports[0];
  if (s.workouts >= 5) {
    if (s.longestStreak >= 21) return ['Streak Machine', 'Rest days were more of a suggestion.'];
    if (weekend >= 0.55) return ['Weekend Warrior', 'Monday to Friday was just the warm-up.'];
    if (when.id === 'morning' && often >= 0.5) return ['Dawn Patrol', 'Done before most alarms went off.'];
    if (when.id === 'night' && often >= 0.35) return ['Night Shift', 'The day was not over until you said so.'];
    if (s.sports.length >= 6) return ['The All Rounder', 'Why pick one sport when you can have them all?'];
    if (share(s.runs, s.workouts) >= 0.5) return ['Road Runner', 'Pointed at the horizon and went.'];
    if (/Strength|Core|Cross Training/.test(top.name)) return ['Iron Regular', 'The weights know you by name.'];
    if (/Yoga|Pilates|Mind|Tai Chi|Flexibility/.test(top.name)) return ['Calm Force', 'Strong, steady and very hard to rattle.'];
    if (/Cycling/.test(top.name)) return ['Pedal Pusher', 'Two wheels and somewhere to be.'];
    if (when.id === 'evening' && often >= 0.5) return ['After Hours', 'Clocked out, then really got going.'];
    return ['Steady Mover', 'You kept showing up, and it adds up.'];
  }
  if (share(s.tenKDays, s.stepDays) >= 0.4) return ['Pavement Pro', 'The sidewalk practically knows your name.'];
  return ['Everyday Mover', 'No whistle, no jersey, still in motion.'];
}

// Plain facts for the on-device model. It writes words only; every number on a card is calculated here.
export function personaFacts(s) {
  const [when] = spans(s.clock);
  const facts = [];
  if (s.workouts >= 5) {
    facts.push(`Favorite workout: ${s.sports[0].name}`);
    if (s.sports[1]) facts.push(`Also does: ${s.sports.slice(1, 4).map(({ name }) => name).join(', ')}`);
    if (total(s.clock)) facts.push(`Usually works out in the ${when.id}`);
    facts.push(`Most active day: ${dayNames[peak(s.weekdays)]}`);
    if (s.longestStreak >= 7) facts.push('Had a long daily workout streak');
  } else {
    facts.push('Stays active mostly by walking');
  }
  if (s.steps) facts.push(share(s.tenKDays, s.stepDays) >= 0.3 ? 'Walks a lot, often past ten thousand steps a day' : 'Takes everyday steps');
  if (s.flights >= 2000) facts.push('Climbs many stairs');
  return facts;
}

function funCards(s, room) {
  const found = [];
  const add = (score, name, headline, value, unit, stats = [], extra = {}) =>
    found.push({ score, card: { name, headline, value, unit, stats, ...extra } });
  const timed = total(s.clock);
  const [when] = spans(s.clock);
  const steps = s.workouts < 5;

  if (timed >= 10 && share(when.count, timed) >= 0.35) {
    add(50 + share(when.count, timed) * 60 + (when.id === 'night' ? 20 : 0), 'Your time of day', when.headline,
      `${Math.round(share(when.count, timed) * 100)}%`, `OF WORKOUTS IN THE ${when.id === 'midday' ? 'MIDDLE OF THE DAY' : when.id.toUpperCase()}`,
      [['FAVORITE START', clockTime(peak(s.clock))], ['WORKOUTS THEN', n(when.count)]],
      { bars: s.clock, labels: s.clock.map((_, hour) => hour % 6 ? '' : clockTime(hour)) });
  }
  const c = s.compare;
  const [now, before, noun] = c && c.previousWorkouts >= 20 ? [c.workouts, c.previousWorkouts, 'WORKOUTS']
    : c && c.previousSteps >= 200000 ? [c.steps, c.previousSteps, 'STEPS'] : [];
  if (before && now >= before * 1.05) {
    const growth = now / before - 1;
    add(70 + Math.min(40, growth * 60), 'Then and now', ['LEVEL', 'UP.'], growth >= 2 ? times(now / before) : `+${Math.round(growth * 100)}%`,
      growth >= 2 ? `YOUR ${c.year} ${noun}` : `MORE ${noun} THAN ${c.year}`, [c.year, s.year].map((of, i) => [`${of} BY ${shortDate(of + c.through)}`, n([before, now][i])]));
  }
  const distance = landmark(landmarks.miles, s.allDayMiles);
  if (distance) {
    add(62, 'Going places', ['GOING', 'PLACES.'], times(s.allDayMiles / distance[0]), distance[1],
      [['ON FOOT ALL YEAR', miles(s.allDayMiles)], ['ABOUT', `${n(s.allDayMiles / 26.2)} marathons`]].slice(0, distance[0] > 27 ? 2 : 1));
  }
  // Apple counts a flight as about 10 feet.
  const climb = landmark(landmarks.feet, s.flights * 10);
  if (climb) {
    add(climb[0] > 20000 ? 78 : 58, 'The climb', ['ONLY', 'WAY IS UP.'], times((s.flights * 10) / climb[0]), climb[1],
      [['FLIGHTS CLIMBED', n(s.flights)], ['FEET UP', n(s.flights * 10)]]);
  }
  const { longestWorkout: longest } = s;
  if (longest?.minutes >= 60 && s.workouts >= 5) {
    add(44 + Math.min(40, longest.minutes / 6), 'The big one', ['THE', 'BIG ONE.'], duration(longest.minutes), longest.name.toUpperCase(),
      [['THE DAY', shortDate(longest.date)], ['TYPICAL WORKOUT', duration((s.hours * 60) / s.workouts)]]);
  }
  if (s.workouts >= 20) {
    const top = peak(s.weekdays);
    const fraction = share(s.weekdays[top], s.workouts);
    add(30 + fraction * 130, 'Your day', [dayNames[top].toUpperCase(), 'PERSON.'],
      n(s.weekdays[top]), `${dayNames[top].toUpperCase()} WORKOUTS`,
      [['SHARE OF YOUR YEAR', `${Math.round(fraction * 100)}%`], ['QUIETEST DAY', dayNames[s.weekdays.indexOf(Math.min(...s.weekdays))]]],
      { bars: s.weekdays, labels: dayNames.map(name => name.slice(0, 3).toUpperCase()) });
  }
  if (s.energy >= 2000) {
    // 1 kcal is 1.163 Wh, and an iPhone battery holds about 15 Wh.
    add(56, 'Human power', ['HUMAN', 'POWER.'], n((s.energy * 1.163) / 15), 'IPHONE CHARGES OF ENERGY',
      [['WORKOUT CALORIES', n(s.energy)], ['PER WORKOUT', n(s.energy / s.workouts)]]);
  }
  if (s.tenKDays >= 5) {
    add(40 + share(s.tenKDays, s.stepDays) * 80 + (steps ? 15 : 0), 'Five figures', ['FIVE', 'FIGURES.'], n(s.tenKDays),
      s.tenKDays === 1 ? 'DAY OVER 10,000 STEPS' : 'DAYS OVER 10,000 STEPS',
      [['SHARE OF DAYS', `${Math.round(share(s.tenKDays, s.stepDays) * 100)}%`], ['DAILY AVERAGE', n(s.steps / s.stepDays)]]);
  }
  if (steps && s.bestStepDay >= 5000) {
    add(66, 'The big day', ['THE', 'BIG DAY.'], n(s.bestStepDay), `STEPS ON ${shortDate(s.bestStepDate)}`,
      [['YOUR AVERAGE DAY', n(s.steps / s.stepDays)], ['THAT DAY WAS', `${d(s.bestStepDay / (s.steps / s.stepDays))}× that`]]);
  }
  return found.sort((a, b) => b.score - a.score).slice(0, Math.min(maxFunCards, room)).map(({ card }) => card);
}

// `words` is an optional { name, line } from the on-device model for the last card.
export function makeCards(s, words) {
  const cards = [];
  const add = (name, headline, value, unit, stats, extra) => cards.push({ name, headline, value, unit, stats, ...extra });
  add('The year in motion', ['THE YEAR', 'IN MOTION.'],
    n(s.workouts || s.steps || Math.round(s.allDayMiles)), s.workouts ? 'WORKOUTS LOGGED' : s.steps ? 'STEPS TAKEN' : 'MILES ON FOOT',
    s.workouts ? [['TRAINING TIME', `${d(s.hours)} hr`], ['WORKOUT DAYS', n(s.workoutDays)]]
      : [['BEST STEP DAY', s.steps ? n(s.bestStepDay) : '—'], ['ALL-DAY DISTANCE', s.allDayMiles ? miles(s.allDayMiles) : '—']]);
  if (s.sports.length > 1) {
    cards.push({ name: 'The lineup', headline: ['THE', 'LINEUP.'], value: n(s.sports.length), unit: 'KINDS OF WORKOUT', stats: [],
      list: s.sports.slice(0, 5).map(({ name, count }) => ({ name, count })) });
  }
  if (s.runs) {
    add('Running miles', ['BUILT TO', 'RUN.'], s.runMiles ? amount(s.runMiles) : n(s.runs), s.runMiles ? 'RUNNING MILES' : 'RUNS LOGGED',
      s.runMiles ? [['RUNS LOGGED', n(s.runs)], ['LONGEST RUN', miles(s.longestRun)]] : []);
  }
  const other = s.sports.find(({ name }) => !['Running', 'Walking', 'Other'].includes(name));
  if (other?.count >= 5) {
    add('Your thing', ['THIS IS', 'YOUR THING.'], n(other.count), `${other.name.toUpperCase()} SESSIONS`,
      [['TIME PUT IN', `${d(other.minutes / 60)} hr`], ['PER SESSION', duration(other.minutes / other.count)]]);
  }
  if (s.walks || s.allDayMiles) {
    add('Walking & distance', ['GO THE', 'DISTANCE.'], s.walkMiles ? amount(s.walkMiles) : s.allDayMiles ? amount(s.allDayMiles) : n(s.walks),
      s.walkMiles ? 'WALK WORKOUT MILES' : s.allDayMiles ? 'MILES ON FOOT' : 'WALKS LOGGED',
      [...(s.walks ? [['WALKS LOGGED', n(s.walks)]] : []),
        ...(s.walkMiles && s.allDayMiles ? [['ALL MILES ON FOOT', miles(s.allDayMiles)]] : [])]);
  }
  if (s.steps) {
    add('Steps', ['STEP', 'BY STEP.'], n(s.steps), 'STEPS TAKEN',
      [['BEST STEP DAY', n(s.bestStepDay)], ['DAILY AVERAGE', n(s.steps / s.stepDays)]], { bars: s.stepMonths, labels: monthNames });
  }
  if (s.workouts) {
    add('Workout rhythm', ['SHOWED', 'UP.'], n(s.longestStreak), `${s.longestStreak === 1 ? 'DAY' : 'DAYS'} IN YOUR BEST STREAK`,
      [['BUSIEST MONTH', monthNames[peak(s.months)]], ['MOST-LOGGED SPORT', s.sports[0].name]], { bars: s.months, labels: monthNames });
  }
  cards.push(...funCards(s, maxCards - 1 - cards.length));
  if (s.workouts >= 5 || s.stepDays >= 30) {
    const [name, line] = words ? [words.name, words.line] : personality(s);
    cards.push({ name: 'Your type', kicker: `YOUR ${s.year} TYPE`, headline: name.toUpperCase().split(' '), line, value: '', unit: '',
      stats: s.workouts >= 5 ? [['WORKOUTS', n(s.workouts)], s.steps ? ['STEPS', n(s.steps)] : ['TRAINING TIME', `${d(s.hours)} hr`]]
        : [['STEPS', n(s.steps)], ['DISTANCE', miles(s.allDayMiles)]] });
  }
  return cards.map(card => ({ ...card, year: s.year }));
}

export const describeCard = card => [
  card.line ? `${card.year} ${card.name}: ${card.headline.join(' ').toLowerCase()}. ${card.line}`
    : `${card.year} ${card.name}: ${card.value} ${card.unit.toLowerCase()}`,
  ...(card.list ?? []).map(({ name, count }) => plural(count, `${name.toLowerCase()} workout`)),
  ...card.stats.map(([label, value]) => `${label.toLowerCase()}: ${value}`),
].join('. ');

const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);

let measuring;
function textWidth(content, size, font, spacing) {
  measuring ??= globalThis.document?.createElement('canvas').getContext('2d') ?? {};
  let width = content.length * size * 0.66;
  if (measuring.measureText) {
    measuring.font = `900 100px ${font}`;
    width = (measuring.measureText(content).width * size) / 100;
  }
  return width + content.length * spacing * size;
}

function wrap(line, limit) {
  const lines = [''];
  for (const word of line.split(' ')) {
    if (`${lines.at(-1)} ${word}`.length > limit) lines.push(word);
    else lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
  }
  // Even out the lines so the last one is never a single leftover word.
  const narrower = limit > 12 && lines.length > 1 ? wrap(line, limit - 1) : [];
  return narrower.length === lines.length ? narrower : lines;
}

let rendered = 0;

export function renderCard(card, index, length, theme) {
  const tone = index % theme.cards.length;
  const { ink } = theme.cards[tone];
  const { font } = theme;
  const text = (x, y, size, content, options = '') => `<text x="${x}" y="${y}" font-size="${size}" ${options}>${escape(content)}</text>`;
  // Shrinks a line until it fits. Spacing is a share of the size, tightened less for wide or serif type.
  const fit = (x, y, largest, width, content, spacing, weight = 900) => {
    const space = spacing * (spacing < 0 ? theme.spacing : 1);
    const size = Math.floor(Math.min(largest, (largest * width) / textWidth(content, largest, font, space)));
    return text(x, y, size, content, `font-weight="${weight}" letter-spacing="${(space * size).toFixed(1)}"`);
  };
  const headlineSize = (largest, width) => Math.floor(Math.min(...card.headline.map(line =>
    Math.min(largest, (largest * width) / textWidth(line, largest, font, -0.055 * theme.spacing)))));
  const headline = (y, largest) => {
    const size = headlineSize(largest, 950);
    return card.headline.map((line, i) => text(62, y + i * size, size, line,
      `font-weight="900" letter-spacing="${(-0.055 * theme.spacing * size).toFixed(1)}"`)).join('');
  };

  let body;
  if (card.line) {
    const size = headlineSize(230, 950);
    const lines = wrap(card.line, 32);
    const start = 760 - ((card.headline.length - 1) * size) / 2;
    body = text(70, 330, 40, card.kicker, 'font-weight="800" letter-spacing="3"') + headline(start, 230) +
      lines.map((line, i) => fit(70, start + card.headline.length * size + 40 + i * 72, 54, 940, line, 0, 700)).join('');
  } else if (card.list) {
    const most = card.list[0].count;
    body = headline(460, 146) + card.list.map(({ name, count }, i) => {
      const y = 790 + i * 136;
      return fit(70, y, 50, 760, name, 0, 800) + text(1010, y, 50, n(count), 'font-weight="800" text-anchor="end"') +
        `<rect x="70" y="${y + 24}" width="940" height="16" rx="8" opacity=".16"/>` +
        `<rect x="70" y="${y + 24}" width="${Math.max(16, Math.round((count / most) * 940))}" height="16" rx="8"/>`;
    }).join('');
  } else {
    body = headline(460, 146) + fit(60, 1100, 244, 950, card.value, -0.037) + fit(72, 1182, 44, 930, card.unit, 0.045, 800);
  }

  const most = Math.max(1, ...(card.bars ?? []));
  const slot = 940 / (card.bars?.length ?? 1);
  const bars = (card.bars ?? []).map((count, i) => {
    const height = Math.max(4, Math.round((count / most) * 112));
    const x = 70 + i * slot;
    return `<rect x="${x.toFixed(1)}" y="${1400 - height}" width="${(slot * 0.62).toFixed(1)}" height="${height}" rx="${Math.min(7, height / 2)}" opacity="${count === most ? 1 : 0.38}"/>` +
      text(x.toFixed(1), 1438, 20, card.labels[i], 'font-weight="700"');
  }).join('');
  const stats = card.stats.map(([label, value], i) => {
    const x = 70 + i * 487;
    return fit(x, 1550, 28, 440, label, 0.05, 700) + fit(x, 1630, 62, 440, value, 0, 800);
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920" font-family="${font}">
    ${renderBackground(theme, tone, `c${++rendered}`)}
    <g fill="${ink}">
      <path d="M74 161L98 137M78 137H98V157" fill="none" stroke="${ink}" stroke-width="6"/>
      ${text(122, 165, 38, 'VICTORY LAP', 'font-weight="800" letter-spacing="3"')}
      ${text(1010, 165, 38, card.year, 'font-weight="800" text-anchor="end" letter-spacing="3"')}
      <path d="M70 208H1010${card.stats.length ? 'M70 1490H1010' : ''}M70 1705H1010" fill="none" stroke="${ink}" stroke-width="2" opacity=".5"/>
      ${body}${bars}${stats}
      ${text(70, 1768, 29, 'FITNESS  /  YEAR IN REVIEW', 'font-weight="800" letter-spacing="2"')}
      ${text(1010, 1768, 29, `${String(index + 1).padStart(2, '0')} / ${String(length).padStart(2, '0')}`, 'font-weight="800" text-anchor="end"')}
    </g>
  </svg>`;
}
