// Each theme sets the card colors, type and background art. `chrome` is the app around the card, always dark.
// A card is [background, ink] or [gradient top, gradient bottom, ink]; cards take turns through the list.
const sans = 'Arial, Helvetica, sans-serif';
const mono = 'Menlo, Consolas, monospace';

const n = value => Math.round(value * 10) / 10;
const range = count => Array.from({ length: count }, (_, i) => i);

// A repeatable scatter, so the same card always looks the same.
function scatter(seed) {
  let state = seed * 7919 + 17;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function wavyLine(y, height, length, phase) {
  const points = range(28).map(i => `${i * 40} ${n(y + Math.sin((i * 40) / length + phase) * height)}`);
  return `M${points.join('L')}`;
}

const art = {
  orbits: ink => `<g fill="none" stroke="${ink}" stroke-width="2" opacity=".2">${range(5).map(i =>
    `<ellipse cx="872" cy="650" rx="${403 - i * 47}" ry="${514 - i * 47}" transform="rotate(32 872 650)"/>`).join('')}</g>`,

  lanes: ink => `<g fill="none" stroke="${ink}" stroke-width="5" opacity=".24">${range(7).map(i =>
    `<rect x="${430 + i * 62}" y="${-420 + i * 62}" width="1300" height="${1640 - i * 124}" rx="${650 - i * 62}"/>`).join('')}</g>`,

  contours: (ink, tone) => `<g fill="none" stroke="${ink}" stroke-width="3" opacity=".17">${range(11).map(ring => {
    const points = range(60).map(i => {
      const angle = (i / 60) * Math.PI * 2;
      const wobble = 1 + 0.16 * Math.sin(angle * 3 + tone) + 0.09 * Math.sin(angle * 5 + ring * 0.25);
      const radius = (60 + ring * 74) * wobble;
      return `${n(800 + Math.cos(angle) * radius)} ${n(560 + Math.sin(angle) * radius * 1.15)}`;
    });
    return `<path d="M${points.join('L')}Z"/>`;
  }).join('')}</g>`,

  waves: (ink, tone) => `<g fill="none" stroke="${ink}" stroke-width="4" opacity=".17">${range(16).map(i =>
    `<path d="${wavyLine(250 + i * 52, 14 + i * 2, 120, i * 0.55 + tone)}"/>`).join('')}</g>`,

  sun: (ink, tone, id) => `<defs><mask id="${id}m"><rect width="1080" height="1920" fill="#fff"/>${range(7).map(i =>
    `<rect y="${590 + i * 58}" width="1080" height="${8 + i * 6}" fill="#000"/>`).join('')}</mask></defs>
    <circle cx="730" cy="640" r="370" fill="#fff" opacity=".24" mask="url(#${id}m)"/>`,

  stars: (ink, tone) => {
    const next = scatter(tone + 3);
    return `<g fill="${ink}">${range(90).map(() =>
      `<circle cx="${n(next() * 1080)}" cy="${n(230 + next() * 1230)}" r="${n(1.5 + next() * 3.5)}" opacity="${n(0.2 + next() * 0.5)}"/>`).join('')}</g>
      <circle cx="905" cy="720" r="150" fill="${ink}" opacity=".13"/><circle cx="905" cy="720" r="215" fill="${ink}" opacity=".06"/>`;
  },

  grid: ink => `<g fill="none" stroke="${ink}"><path d="${range(18).map(i => `M${i * 60 + 30} 0V1920`).join('')}${range(32).map(i => `M0 ${i * 60 + 30}H1080`).join('')}" stroke-width="1.5" opacity=".13"/>
    <g stroke-width="3" opacity=".3"><circle cx="810" cy="690" r="240"/><circle cx="810" cy="690" r="120" stroke-dasharray="14 12"/><path d="M510 690H1080M810 390V990"/></g></g>`,

  pixels: (ink, tone) => {
    const next = scatter(tone + 11);
    return `<g fill="${ink}">${range(75).map(() => {
      const x = Math.floor(next() ** 0.6 * 18) * 60;
      return `<rect x="${x}" y="${240 + Math.floor(next() * 20) * 60}" width="60" height="60" opacity="${n(0.04 + next() * 0.12) || 0.05}"/>`;
    }).join('')}</g>`;
  },

  dots: ink => `<g fill="${ink}" opacity=".2">${range(15).map(row => range(12).map(column => {
    const x = 330 + column * 68 + (row % 2) * 34;
    const y = 250 + row * 60;
    const radius = 30 - Math.hypot(x - 900, y - 600) / 20;
    return radius > 2 ? `<circle cx="${x}" cy="${y}" r="${n(radius)}"/>` : '';
  }).join('')).join('')}</g>`,

  confetti: (ink, tone) => {
    const next = scatter(tone + 23);
    const colors = ['#ff3d7f', '#ffffff', '#ffd23f', '#2ec4b6', '#5b5bff'];
    return `<g opacity=".75">${range(46).map(i => {
      const x = n(next() * 1080);
      const y = n(230 + next() * 460);
      const turn = Math.floor(next() * 180);
      const fill = colors[i % colors.length];
      // Keep the pieces off the headline on the left.
      if (x < 790 && y > 300 && y < 720) return '';
      return i % 3 ? `<rect x="${x}" y="${y}" width="42" height="15" rx="7" fill="${fill}" transform="rotate(${turn} ${x} ${y})"/>`
        : `<circle cx="${x}" cy="${y}" r="12" fill="${fill}"/>`;
    }).join('')}</g>`;
  },

  rays: ink => `<g fill="${ink}" opacity=".1">${range(18).map(i => {
    const from = (i / 18) * Math.PI * 2;
    const to = from + Math.PI / 18;
    return `<path d="M860 640L${n(860 + Math.cos(from) * 1900)} ${n(640 + Math.sin(from) * 1900)}L${n(860 + Math.cos(to) * 1900)} ${n(640 + Math.sin(to) * 1900)}Z"/>`;
  }).join('')}</g>`,

  stripes: ink => `<g fill="${ink}" opacity=".12">${range(4).map(i =>
    `<path d="M${560 + i * 170} 0H${650 + i * 170}L${-60 + i * 170} 1920H${-150 + i * 170}Z"/>`).join('')}</g>`,
};

export const themes = [
  { id: 'classic', name: 'Classic', art: 'orbits', chrome: '#111312', accent: '#dafa72',
    cards: [['#dafa72', '#171c17'], ['#cfc0ff', '#171c17'], ['#ffb49a', '#171c17'], ['#a3e6fb', '#171c17']] },
  { id: 'sunset', name: 'Sunset', art: 'sun', chrome: '#1d0f1c', accent: '#ffb36b',
    cards: [['#ffc46b', '#ff7f7a', '#33091f'], ['#ff9a76', '#ef7fae', '#33091f'], ['#ffb3a0', '#c792ea', '#2c0b33'], ['#ffd98a', '#ff9466', '#33091f']] },
  { id: 'midnight', name: 'Midnight', art: 'stars', chrome: '#07080f', accent: '#8ef6e4',
    cards: [['#101331', '#1f1147', '#8ef6e4'], ['#0b1b33', '#112f4e', '#ffd86b'], ['#1c1036', '#3a1450', '#ff9ee5'], ['#07181f', '#0b3440', '#b8f77a']] },
  { id: 'track', name: 'Track day', art: 'lanes', chrome: '#1a0d09', accent: '#ff8a5c',
    cards: [['#b93a1e', '#ffffff'], ['#1d3f72', '#ffffff'], ['#1f6b43', '#ffffff'], ['#f2e6d5', '#7c2413']] },
  { id: 'trail', name: 'Trail', art: 'contours', chrome: '#10150f', accent: '#c9d99a',
    cards: [['#dfe3c3', '#24391f'], ['#2c4a34', '#f1ecd2'], ['#e3b778', '#3a2410'], ['#c4d6cf', '#17363a']] },
  { id: 'ocean', name: 'Ocean', art: 'waves', chrome: '#06141d', accent: '#7fe3f0',
    cards: [['#9feaf0', '#5fb8e8', '#05263d'], ['#0b4a6f', '#062c4d', '#c9f6ff'], ['#c4f5df', '#74d3cf', '#05323a'], ['#12627a', '#0a3d5c', '#fff3c9']] },
  { id: 'blueprint', name: 'Blueprint', art: 'grid', chrome: '#081527', accent: '#9cc8ff', font: mono, spacing: 0.75,
    cards: [['#123c7c', '#eaf3ff'], ['#0f2f63', '#ffe28a'], ['#eaf1fa', '#123c7c'], ['#17508f', '#ffffff']] },
  { id: 'arcade', name: 'Arcade', art: 'pixels', chrome: '#050505', accent: '#39ff88', font: mono, spacing: 0.75,
    cards: [['#0a0a0a', '#39ff88'], ['#12002b', '#ff6bf0'], ['#001a2e', '#4fe3ff'], ['#1c1400', '#ffd000']] },
  { id: 'newsprint', name: 'Newsprint', art: 'dots', chrome: '#141312', accent: '#f1ece0', font: 'Palatino, Georgia, serif', spacing: 0.6,
    cards: [['#f1ece0', '#1a1816'], ['#1a1816', '#f1ece0'], ['#e8503a', '#1a0a06'], ['#d9d2c1', '#1a1816']] },
  { id: 'party', name: 'Party', art: 'confetti', chrome: '#170c1c', accent: '#ff9ccf',
    cards: [['#ffd1e8', '#4a0d3a'], ['#c9f2ff', '#132a5e'], ['#fff0b8', '#4b2100'], ['#dcd0ff', '#2b1063']] },
  { id: 'champion', name: 'Champion', art: 'rays', chrome: '#0d0b07', accent: '#f0c75e', font: "Futura, 'Avenir Next', sans-serif", spacing: 0.5,
    cards: [['#17130a', '#2b220d', '#f0c75e'], ['#f3d27a', '#d9a63a', '#211804'], ['#0c0c0e', '#26262b', '#e6e8ee'], ['#e9ebf0', '#b9bec9', '#17181c']] },
  { id: 'varsity', name: 'Varsity', art: 'stripes', chrome: '#0e1016', accent: '#ffcb47', font: "Rockwell, 'Roboto Slab', Georgia, serif", spacing: 0.5,
    cards: [['#0f2350', '#ffcb47'], ['#7a1128', '#fff4e0'], ['#f5efdf', '#0f2350'], ['#12492f', '#fff4e0']] },
].map(theme => ({
  font: sans, spacing: 1, ...theme,
  cards: theme.cards.map(colors => ({ top: colors[0], bottom: colors.at(-2), ink: colors.at(-1) })),
}));

export const findTheme = id => themes.find(theme => theme.id === id) ?? themes[0];

export function renderBackground(theme, tone, id) {
  const { top, bottom, ink } = theme.cards[tone];
  const gradient = top === bottom ? '' : `<defs><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>`;
  return `${gradient}<rect width="1080" height="1920" fill="${gradient ? `url(#${id}g)` : top}"/>${art[theme.art](ink, tone, id)}`;
}
