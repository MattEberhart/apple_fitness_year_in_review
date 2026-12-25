import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';
import { createFitnessParser, openingYear, summarize, yearsFor } from '../src/fitness.js';
import { importFitness } from '../src/import.js';
import { demoSummary, describeCard, makeCards, personaFacts, renderCard } from '../src/cards.js';
import { themes } from '../src/themes.js';

const year = '2026';
const steps = 'HKQuantityTypeIdentifierStepCount';
const distance = 'HKQuantityTypeIdentifierDistanceWalkingRunning';
const at = (hours, date = '2026-01-01') => `${date} ${hours}:00 -0600`;
const sample = (type, value, source, start, end, unit = 'count') =>
  `<Record type="${type}" value="${value}" sourceName="${source}" startDate="${start}" endDate="${end}" unit="${unit}"/>`;
const workout = (type, start, { extra = '', date, miles } = {}) => {
  const attributes = `workoutActivityType="HKWorkoutActivityType${type}" startDate="${at(start, date)}" duration="30" durationUnit="min"`;
  return miles === undefined ? `<Workout ${attributes}>${extra}</Workout>`
    : `<Workout ${attributes} totalDistance="${miles}" totalDistanceUnit="mi"/>`;
};
const xml = `<HealthData>
  ${sample(steps, 120, 'Watch', at('23:30'), at('00:30', '2026-01-02'))}
  ${sample(steps, 20, 'Phone', at('23:30'), at('23:40'))}
  ${sample(steps, 50, 'Watch', at('10:00', '2025-12-31'), at('10:15', '2025-12-31'))}
  ${sample(distance, 1609.344, 'Watch', at('09:00'), at('09:15'), 'm')}
  <!-- ${sample(steps, 9000, 'Watch', at('08:00'), at('08:09'))} -->
  ${sample('HKQuantityTypeIdentifierBodyMass', 67, 'Scale', at('08:00'), at('08:00'), 'kg')}
  ${workout('Running', '10:00', { extra: `
    <WorkoutStatistics type="${distance}" sum="4828.032" unit="m"/>
    <WorkoutActivity><WorkoutStatistics type="${distance}" sum="4828.032" unit="m"/></WorkoutActivity>
    ${sample(steps, 300, 'Watch', at('10:00'), at('10:20'))}` })}
  ${workout('Running', '10:00', { miles: 3 })}
  ${workout('Walking', '11:00', { date: '2026-01-02', miles: 2 })}
</HealthData>`;

test('streams split tags and summarizes only fitness data without duplicate records', () => {
  const parser = createFitnessParser();
  for (const char of xml) parser.push(char);
  const data = parser.finish();
  assert.deepEqual(yearsFor(data), ['2026', '2025']);
  const summary = summarize(data, year);
  assert.equal(summary.steps, 120);
  assert.equal(summary.bestStepDay, 60);
  assert.equal(summary.allDayMiles, 1);
  assert.equal(summary.workouts, 2);
  assert.equal(summary.runs, 1);
  assert.equal(summary.runMiles, 3);
  assert.equal(summary.walkMiles, 2);
  assert.equal(summary.longestStreak, 2);
  assert.equal(summarize(data, '2025').steps, 50);
});

test('extracts only export.xml from a Health ZIP and rejects unrelated archives', async () => {
  const writer = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await writer.add('apple_health_export/export_cda.xml', new TextReader('<NotTheExport/>'));
  await writer.add('apple_health_export/export.xml', new TextReader(xml));
  const file = new File([await writer.close()], 'export.zip');
  const fitness = await importFitness(file);
  assert.equal(summarize(fitness, year).runMiles, 3);

  const unrelated = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await unrelated.add('other.xml', new TextReader(xml));
  await assert.rejects(importFitness(new File([await unrelated.close()], 'wrong.zip')), /No export.xml/);
});

test('shows only stories for available data and generates vertical export artwork', async () => {
  const fitness = await importFitness(new File([
    `<HealthData>${sample(steps, 350, 'Watch', at('10:00'), at('10:15'))}</HealthData>`,
  ], 'export.xml'));
  const cards = makeCards(summarize(fitness, year));
  assert.deepEqual(cards.map(({ name }) => name), ['The year in motion', 'Steps']);
  const svg = renderCard(cards[1], 1, cards.length, themes[0]);
  assert.match(svg, /width="1080" height="1920"/);
  assert.match(svg, />350<\/text>/);
});

const summaryOf = ({ days = {}, workouts = [] }, of = year) => summarize({ days, workouts }, of);
const session = (type, date, hour, extra) => ({ type: `HKWorkoutActivityType${type}`, date, hour, minutes: 40, distance: 0, energy: 300, ...extra });
const january = day => `2026-01-${String(day).padStart(2, '0')}`;
const names = cards => cards.map(({ name }) => name);

test('reads workout energy, start hour and flights from an export', () => {
  const parser = createFitnessParser();
  parser.push(`<HealthData>${sample('HKQuantityTypeIdentifierFlightsClimbed', 4, 'Phone', at('08:00'), at('08:10'))}
    ${workout('Yoga', '06:30', { extra: '<WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="418.4" unit="kJ"/>' })}</HealthData>`);
  const summary = summarize(parser.finish(), year);
  assert.equal(summary.flights, 4);
  assert.equal(Math.round(summary.energy), 100);
  assert.equal(summary.clock[6], 1);
});

test('picks fun cards that match the data', () => {
  const early = summaryOf({ workouts: Array.from({ length: 24 }, (_, i) => session('Yoga', january(i + 1), 6)) });
  const cards = makeCards(early);
  assert.deepEqual(cards.find(({ name }) => name === 'Your time of day').headline, ['EARLY', 'BIRD.']);
  assert.equal(cards.find(({ name }) => name === 'Your thing').unit, 'YOGA SESSIONS');
  assert.ok(!names(cards).includes('The climb') && !names(cards).includes('Then and now'));

  const days = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [january(i + 1), { steps: i === 13 ? 20000 : 11000, distance: 8000, flights: 40 }]));
  const walker = makeCards(summaryOf({ days }));
  assert.ok(['Five figures', 'The big day', 'The climb', 'Your type'].every(name => names(walker).includes(name)));
  assert.equal(walker.find(({ name }) => name === 'The big day').unit, 'STEPS ON JAN 14');
  assert.ok(walker.length <= 12 && makeCards(demoSummary).length <= 12);
});

test('compares only the same dates of a fully recorded previous year', () => {
  const workouts = [
    ...Array.from({ length: 20 }, (_, i) => session('Running', `2025-01-${String(i + 1).padStart(2, '0')}`, 18)),
    session('Running', '2025-11-01', 18),
    ...Array.from({ length: 25 }, (_, i) => session('Running', january(i + 1), 18)),
  ];
  assert.equal(summaryOf({ workouts }).compare.previousWorkouts, 20);
  assert.equal(makeCards(summaryOf({ workouts })).find(({ name }) => name === 'Then and now').value, '+25%');
  assert.equal(summaryOf({ workouts: workouts.slice(20) }).compare, undefined);
});

test('uses on-device words on the last card and gives the model no figures', () => {
  const card = makeCards(demoSummary, { name: 'Sunrise Chaser', line: 'Always moving.' }).at(-1);
  assert.deepEqual(card.headline, ['SUNRISE', 'CHASER']);
  assert.match(describeCard(card), /sunrise chaser\. Always moving\./);
  assert.doesNotMatch(personaFacts(demoSummary).join(), /\d/);
});

test('every theme draws every card with readable text', () => {
  const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const cards = makeCards(demoSummary);
  for (const theme of themes) {
    for (const { top, bottom, ink } of theme.cards) {
      for (const background of [top, bottom]) {
        const [a, b] = [light(background), light(ink)].sort((x, y) => y - x);
        assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${theme.name}: ${ink} on ${background}`);
      }
    }
    cards.forEach((card, i) => assert.doesNotMatch(renderCard(card, i, cards.length, theme), /NaN|undefined/));
  }
});

test('opens on the year that just ended during January', () => {
  const years = ['2027', '2026', '2025'];
  assert.equal(openingYear(years, new Date(2027, 0, 1)), '2026');
  assert.equal(openingYear(years, new Date(2027, 0, 31)), '2026');
  assert.equal(openingYear(years, new Date(2027, 1, 1)), '2027');
  assert.equal(openingYear(years.slice(1), new Date(2027, 0, 1)), '2026');
  assert.equal(openingYear(['2027'], new Date(2027, 0, 1)), '2027');
});
