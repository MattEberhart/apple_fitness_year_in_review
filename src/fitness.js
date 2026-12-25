const stepType = 'HKQuantityTypeIdentifierStepCount';
const distanceType = 'HKQuantityTypeIdentifierDistanceWalkingRunning';
const flightsType = 'HKQuantityTypeIdentifierFlightsClimbed';
const energyType = 'HKQuantityTypeIdentifierActiveEnergyBurned';
const runType = 'HKWorkoutActivityTypeRunning';
const walkType = 'HKWorkoutActivityTypeWalking';
const mile = 1609.344;
const attributes = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const tagStart = /<(Record\b|WorkoutStatistics\b|WorkoutActivity\b|\/WorkoutActivity(?=[\s>])|Workout\b|\/Workout(?=[\s>])|!--|!\[CDATA\[)/g;
const tagBody = /(?:[^"'<>]|"[^"]*"|'[^']*')*>/y;

function readAttributes(tag) {
  return Object.fromEntries(Array.from(tag.matchAll(attributes), ([, key, double, single]) => [key, double ?? single]));
}

function meters(value, unit) {
  const factor = { m: 1, km: 1000, mi: mile, ft: 0.3048 }[unit];
  return Number(value) * factor;
}

function kilocalories(value, unit) {
  return Number(value) * ({ kcal: 1, Cal: 1, kJ: 1 / 4.184 }[unit] ?? NaN) || 0;
}

function localDate(value) {
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(value ?? '');
  return match ? Date.parse(`${match[1]}T${match[2]}Z`) : NaN;
}

function absoluteDate(value) {
  return Date.parse(value?.replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T').replace(/ ([+-]\d{2})(\d{2})$/, '$1:$2'));
}

function addSample(buckets, start, end, source, value) {
  if (!Number.isFinite(start) || !(value > 0) || !Number.isFinite(value)) return;
  const span = end - start;
  const hour = 3600000;
  if (span > 86400000) return;
  const last = span > 0 ? end - 1 : start;
  for (let time = Math.floor(start / hour) * hour; time <= last; time += hour) {
    let sources = buckets.get(time);
    if (!sources) buckets.set(time, sources = new Map());
    const share = span > 0 ? (Math.min(end, time + hour) - Math.max(start, time)) / span : 1;
    sources.set(source, (sources.get(source) ?? 0) + share * value);
  }
}

function addDaily(buckets, days, field) {
  for (const [hour, sources] of buckets) {
    const date = new Date(hour).toISOString().slice(0, 10);
    const day = days[date] ??= { steps: 0, distance: 0, flights: 0 };
    day[field] += Math.max(...sources.values());
  }
}

export function createFitnessParser() {
  const steps = new Map();
  const distance = new Map();
  const flights = new Map();
  const workouts = [];
  const interned = new Map();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let workout;
  let activityDepth = 0;
  let pending = '';
  let skipUntil = '';

  function intern(value) {
    const existing = interned.get(value);
    if (existing !== undefined) return existing;
    // Keep identifiers without retaining the decoded XML chunk they came from.
    const compact = decoder.decode(encoder.encode(value));
    interned.set(compact, compact);
    return compact;
  }

  function push(chunk) {
    const text = pending + chunk;
    pending = '';
    let cursor = 0;
    while (cursor < text.length) {
      if (skipUntil) {
        const end = text.indexOf(skipUntil, cursor);
        if (end < 0) {
          pending = text.slice(Math.max(cursor, text.length - skipUntil.length + 1));
          return;
        }
        cursor = end + skipUntil.length;
        skipUntil = '';
      }
      tagStart.lastIndex = cursor;
      const match = tagStart.exec(text);
      if (!match) {
        const tail = text.lastIndexOf('<');
        if (tail >= cursor && text.length - tail < 24 && !text.slice(tail).includes('>')) {
          pending = text.slice(tail);
        }
        return;
      }
      const [token, kind] = match;
      cursor = match.index + token.length;
      if (kind === '!--' || kind === '![CDATA[') {
        skipUntil = kind === '!--' ? '-->' : ']]>';
        continue;
      }
      tagBody.lastIndex = cursor;
      const body = tagBody.exec(text)?.[0];
      if (!body) {
        if (text.length - match.index > 65536) throw new Error('The export contains a malformed fitness record.');
        pending = text.slice(match.index);
        return;
      }
      cursor += body.length;

      if (kind === 'Record') {
        if (workout || (!body.includes(stepType) && !body.includes(distanceType) && !body.includes(flightsType))) continue;
        const a = readAttributes(body);
        const start = localDate(a.startDate);
        const end = localDate(a.endDate);
        const device = /\bmodel:([^,>]+)/.exec(a.device ?? '')?.[1]?.trim();
        const source = intern(`${a.sourceName ?? ''}/${device ?? ''}`);
        if (a.type === stepType) addSample(steps, start, end, source, Number(a.value));
        if (a.type === flightsType) addSample(flights, start, end, source, Number(a.value));
        if (a.type === distanceType) addSample(distance, start, end, source, meters(a.value, a.unit));
      } else if (kind === 'Workout') {
        const a = readAttributes(body);
        const duration = Number(a.duration) * { s: 1 / 60, min: 1, hr: 60 }[a.durationUnit];
        const start = absoluteDate(a.startDate);
        const end = absoluteDate(a.endDate);
        workout = {
          type: intern(a.workoutActivityType ?? ''),
          date: intern(a.startDate?.slice(0, 10) ?? ''),
          hour: Number(a.startDate?.slice(11, 13)),
          start,
          minutes: duration > 0 ? duration : Math.max(0, (end - start) / 60000),
          distance: meters(a.totalDistance, a.totalDistanceUnit) || 0,
          energy: kilocalories(a.totalEnergyBurned, a.totalEnergyBurnedUnit),
          modernDistance: 0,
          modernEnergy: 0,
        };
        if (body.endsWith('/>')) closeWorkout();
      } else if (kind === 'WorkoutActivity' && workout && !body.endsWith('/>')) {
        activityDepth++;
      } else if (kind === '/WorkoutActivity' && activityDepth) {
        activityDepth--;
      } else if (kind === 'WorkoutStatistics' && workout && !activityDepth) {
        const a = readAttributes(body);
        if (a.type === distanceType) workout.modernDistance += meters(a.sum, a.unit) || 0;
        if (a.type === energyType) workout.modernEnergy += kilocalories(a.sum, a.unit);
      } else if (kind === '/Workout') {
        closeWorkout();
      }
    }
  }

  function closeWorkout() {
    if (workout?.type && Number.isFinite(workout.start) && /^\d{4}-\d{2}-\d{2}$/.test(workout.date)) {
      if (workout.modernDistance > 0) workout.distance = workout.modernDistance;
      if (workout.modernEnergy > 0) workout.energy = workout.modernEnergy;
      delete workout.modernDistance;
      delete workout.modernEnergy;
      workouts.push(workout);
    }
    workout = undefined;
    activityDepth = 0;
  }

  return {
    push,
    finish() {
      if (pending || skipUntil || workout) throw new Error('The export ended inside a fitness record.');
      const days = {};
      addDaily(steps, days, 'steps');
      addDaily(distance, days, 'distance');
      addDaily(flights, days, 'flights');
      return { days, workouts: deduplicateWorkouts(workouts) };
    },
  };
}

export function deduplicateWorkouts(workouts) {
  const unique = [];
  const latest = new Map();
  for (const workout of workouts.sort((a, b) => a.start - b.start)) {
    const previous = latest.get(workout.type);
    if (previous && workout.start - previous.start <= 60000
      && Math.abs(workout.minutes - previous.minutes) <= Math.min(2, previous.minutes * 0.15)) {
      if (!previous.distance && workout.distance) previous.distance = workout.distance;
      if (!previous.energy && workout.energy) previous.energy = workout.energy;
      continue;
    }
    unique.push(workout);
    latest.set(workout.type, workout);
  }
  return unique;
}

export function yearsFor({ days, workouts }) {
  return [...new Set([...Object.keys(days), ...workouts.map(({ date }) => date)].map(date => date.slice(0, 4)))].sort().reverse();
}

// In January, people want the year that just ended, not the few days since.
export function openingYear(years, today = new Date()) {
  const [latest, before] = years;
  const justStarted = today.getMonth() === 0 && latest === String(today.getFullYear());
  return justStarted && before === String(latest - 1) ? before : latest;
}

const sportName = type => type.replace(/^HKWorkoutActivityType/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
const weekday = date => new Date(Date.parse(date)).getUTCDay();

// Compares with the same dates a year earlier, and only when that whole period was recorded.
function compare({ days, workouts }, year) {
  const dates = [...Object.keys(days), ...workouts.map(({ date }) => date)].sort();
  const last = String(year - 1);
  if (!dates.length || dates[0] > `${last}-01-14`) return undefined;
  const through = dates.filter(date => date.startsWith(`${year}-`)).at(-1)?.slice(4);
  if (!through) return undefined;
  const inPeriod = of => date => date.startsWith(`${of}-`) && date.slice(4) <= through;
  const count = of => workouts.filter(({ date }) => inPeriod(of)(date)).length;
  const steps = of => Object.keys(days).filter(inPeriod(of)).reduce((total, date) => total + days[date].steps, 0);
  return {
    year: last,
    through,
    workouts: count(year), previousWorkouts: count(last),
    steps: Math.round(steps(year)), previousSteps: Math.round(steps(last)),
  };
}

export function summarize(data, year) {
  const { days, workouts } = data;
  const records = workouts.filter(workout => workout.date.startsWith(`${year}-`));
  const selectedDays = Object.entries(days).filter(([date]) => date.startsWith(`${year}-`));
  const runs = records.filter(({ type }) => type === runType);
  const walks = records.filter(({ type }) => type === walkType);
  const sum = (items, field) => items.reduce((total, item) => total + (item[field] || 0), 0);
  const largest = (items, field) => items.reduce((best, item) => (item[field] > (best?.[field] ?? 0) ? item : best), undefined);
  const months = Array(12).fill(0);
  const stepMonths = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  const clock = Array(24).fill(0);
  const sports = new Map();
  for (const { type, date, hour, minutes } of records) {
    months[Number(date.slice(5, 7)) - 1]++;
    weekdays[weekday(date)]++;
    if (hour >= 0 && hour < 24) clock[hour]++;
    const sport = sports.get(type) ?? { name: sportName(type), count: 0, minutes: 0 };
    sport.count++;
    sport.minutes += minutes || 0;
    sports.set(type, sport);
  }
  for (const [date, day] of selectedDays) stepMonths[Number(date.slice(5, 7)) - 1] += day.steps;
  const workoutDays = [...new Set(records.map(({ date }) => date))].sort();
  let longestStreak = 0;
  let streak = 0;
  let previous = -Infinity;
  for (const day of workoutDays) {
    const timestamp = Date.parse(day);
    streak = timestamp - previous === 86400000 ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = timestamp;
  }
  const dayRecords = selectedDays.map(([date, day]) => ({ date, ...day }));
  const bestDay = largest(dayRecords, 'steps');
  const longest = largest(records, 'minutes');
  return {
    year,
    workouts: records.length,
    hours: sum(records, 'minutes') / 60,
    workoutDays: workoutDays.length,
    longestStreak,
    steps: Math.round(sum(dayRecords, 'steps')),
    stepDays: dayRecords.filter(({ steps }) => steps > 0).length,
    bestStepDay: Math.round(bestDay?.steps ?? 0),
    bestStepDate: bestDay?.date,
    tenKDays: dayRecords.filter(({ steps }) => steps >= 10000).length,
    allDayMiles: sum(dayRecords, 'distance') / mile,
    flights: Math.round(sum(dayRecords, 'flights')),
    energy: sum(records, 'energy'),
    runs: runs.length,
    runMiles: sum(runs, 'distance') / mile,
    longestRun: (largest(runs, 'distance')?.distance ?? 0) / mile,
    walks: walks.length,
    walkMiles: sum(walks, 'distance') / mile,
    longestWorkout: longest && { name: sportName(longest.type), minutes: longest.minutes, date: longest.date },
    sports: [...sports.values()].sort((a, b) => b.count - a.count),
    months,
    stepMonths,
    weekdays,
    clock,
    compare: compare(data, year),
  };
}
