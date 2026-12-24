const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const n = value => format.format(value);
const d = value => decimal.format(value);
const miles = value => value < 0.1 && value > 0 ? '<0.1 mi' : `${d(value)} mi`;
const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const demoSummary = {
  year: '2026', workouts: 214, hours: 176, workoutDays: 172, longestStreak: 11,
  steps: 2845196, bestStepDay: 24108, allDayMiles: 1098.7,
  runs: 87, runMiles: 412.6, longestRun: 13.1, walks: 73, walkMiles: 181.4,
  sports: [{ name: 'Running', count: 87 }, { name: 'Walking', count: 73 }, { name: 'Functional Strength Training', count: 54 }],
  months: [10, 14, 17, 15, 20, 22, 17, 19, 24, 21, 21, 14],
};

export function makeCards(s) {
  const cards = [];
  const add = (name, theme, headline, value, unit, stats, months) =>
    cards.push({ name, theme, headline, value, unit, stats, months, year: s.year });
  add('The year in motion', 'lime', ['THE YEAR', 'IN MOTION.'],
    n(s.workouts || s.steps || Math.round(s.allDayMiles)), s.workouts ? 'WORKOUTS LOGGED' : s.steps ? 'STEPS TAKEN' : 'MILES ON FOOT',
    s.workouts ? [['TRAINING TIME', `${d(s.hours)} hr`], ['WORKOUT DAYS', n(s.workoutDays)]]
      : [['BEST STEP DAY', s.steps ? n(s.bestStepDay) : '—'], ['ALL-DAY DISTANCE', s.allDayMiles ? miles(s.allDayMiles) : '—']]);
  if (s.runs) add('Running miles', 'lavender', ['BUILT TO', 'RUN.'],
    s.runMiles ? (s.runMiles < 0.1 ? '<0.1' : d(s.runMiles)) : n(s.runs), s.runMiles ? 'RUNNING MILES' : 'RUNS LOGGED',
    s.runMiles ? [['RUNS LOGGED', n(s.runs)], ['LONGEST RUN', miles(s.longestRun)]] : []);
  if (s.walks || s.allDayMiles) add('Walking & distance', 'peach', ['GO THE', 'DISTANCE.'],
    s.walkMiles ? (s.walkMiles < 0.1 ? '<0.1' : d(s.walkMiles)) : s.allDayMiles ? (s.allDayMiles < 0.1 ? '<0.1' : d(s.allDayMiles)) : n(s.walks),
    s.walkMiles ? 'WALK WORKOUT MILES' : s.allDayMiles ? 'ALL-DAY RUN + WALK MILES' : 'WALKS LOGGED',
    [...(s.walks ? [['WALKS LOGGED', n(s.walks)]] : []),
      ...(s.walkMiles && s.allDayMiles ? [['ALL-DAY RUN + WALK', miles(s.allDayMiles)]] : [])]);
  if (s.steps) add('Steps', 'sky', ['STEP', 'BY STEP.'], n(s.steps), 'STEPS TAKEN', [['BEST STEP DAY', n(s.bestStepDay)]]);
  if (s.workouts) {
    const topMonth = s.months.indexOf(Math.max(...s.months));
    add('Workout rhythm', 'lime', ['SHOWED', 'UP.'], n(s.longestStreak), 'DAYS IN YOUR BEST STREAK',
      [['BUSIEST MONTH', monthNames[topMonth]], ['MOST-LOGGED SPORT', s.sports[0].name]], s.months);
  }
  return cards;
}

const colors = { lime: '#dafa72', lavender: '#cfc0ff', peach: '#ffb49a', sky: '#a3e6fb' };
const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);

export function renderCard(card, index, length) {
  const bg = colors[card.theme];
  const text = (x, y, size, content, options = '') => `<text x="${x}" y="${y}" font-size="${size}" ${options}>${escape(content)}</text>`;
  const stats = card.stats.map(([label, value], i) => {
    const x = 70 + i * 477;
    return text(x, 1530, 28, label, 'letter-spacing="1.5"') +
      text(x, 1600, Math.min(60, Math.floor(429 / Math.max(1, value.length * 0.58))), value, 'font-weight="800"');
  }).join('');
  const chart = card.months ? card.months.map((count, i) => {
    const height = Math.round(count / Math.max(...card.months) * 112);
    const x = 70 + i * 79;
    return `<rect x="${x}" y="${1400 - height}" width="46" height="${height}" rx="7" fill="#171c17" opacity="${height === 112 ? 1 : 0.38}"/>` +
      text(x, 1435, 17, monthNames[i], 'letter-spacing="1"');
  }).join('') : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920" font-family="Arial, Helvetica, sans-serif">
    <rect width="1080" height="1920" fill="${bg}"/>
    <g fill="none" stroke="#181d18" stroke-width="2" opacity=".18">
      <ellipse cx="872" cy="650" rx="403" ry="514" transform="rotate(32 872 650)"/>
      <ellipse cx="872" cy="650" rx="355" ry="465" transform="rotate(32 872 650)"/>
      <ellipse cx="872" cy="650" rx="309" ry="418" transform="rotate(32 872 650)"/>
      <ellipse cx="872" cy="650" rx="261" ry="371" transform="rotate(32 872 650)"/>
      <ellipse cx="872" cy="650" rx="213" ry="324" transform="rotate(32 872 650)"/>
    </g>
    <g fill="#171c17">
      <path d="M74 161L98 137M78 137H98V157" fill="none" stroke="#171c17" stroke-width="6"/>
      ${text(122, 165, 38, 'VICTORY LAP', 'font-weight="800" letter-spacing="3"')}
      ${text(1010, 165, 38, card.year, 'font-weight="800" text-anchor="end" letter-spacing="3"')}
      <path d="M70 208H1010 M70 1490H1010 M70 1705H1010" fill="none" stroke="#171c17" stroke-width="2" opacity=".5"/>
      ${card.headline.map((line, i) => text(61, 460 + i * 145, 146, line, 'font-weight="900" letter-spacing="-8"')).join('')}
      ${text(60, 1100, Math.min(244, Math.floor(940 / (card.value.length * 0.59))), card.value, 'font-weight="900" letter-spacing="-9"')}
      ${text(72, 1182, 44, card.unit, 'font-weight="800" letter-spacing="2"')}
      ${chart}${stats}
      ${text(70, 1768, 29, 'FITNESS  /  YEAR IN REVIEW', 'font-weight="800" letter-spacing="3"')}
      ${text(1010, 1768, 29, `${String(index + 1).padStart(2, '0')} / ${String(length).padStart(2, '0')}`, 'font-weight="800" text-anchor="end"')}
    </g>
  </svg>`;
}
