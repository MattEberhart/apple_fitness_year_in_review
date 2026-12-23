import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';
import { createFitnessParser, summarize, yearsFor } from '../src/fitness.js';
import { importFitness } from '../src/import.js';
import { makeCards, renderCard } from '../src/cards.js';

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
  const svg = renderCard(cards[1], 1, cards.length);
  assert.match(svg, /width="1080" height="1920"/);
  assert.match(svg, />350<\/text>/);
});
