const stepType = 'HKQuantityTypeIdentifierStepCount';
const distanceType = 'HKQuantityTypeIdentifierDistanceWalkingRunning';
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
    const day = days[date] ??= { steps: 0, distance: 0 };
    day[field] += Math.max(...sources.values());
  }
}

export function createFitnessParser() {
  const steps = new Map();
  const distance = new Map();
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
        if (workout || (!body.includes(stepType) && !body.includes(distanceType))) continue;
        const a = readAttributes(body);
        const start = localDate(a.startDate);
        const end = localDate(a.endDate);
        const device = /\bmodel:([^,>]+)/.exec(a.device ?? '')?.[1]?.trim();
        const source = intern(`${a.sourceName ?? ''}/${device ?? ''}`);
        if (a.type === stepType) addSample(steps, start, end, source, Number(a.value));
        if (a.type === distanceType) addSample(distance, start, end, source, meters(a.value, a.unit));
      } else if (kind === 'Workout') {
        const a = readAttributes(body);
        const duration = Number(a.duration) * { s: 1 / 60, min: 1, hr: 60 }[a.durationUnit];
        const start = absoluteDate(a.startDate);
        const end = absoluteDate(a.endDate);
        workout = {
          type: intern(a.workoutActivityType ?? ''),
          date: intern(a.startDate?.slice(0, 10) ?? ''),
          start,
          minutes: duration > 0 ? duration : Math.max(0, (end - start) / 60000),
          distance: meters(a.totalDistance, a.totalDistanceUnit) || 0,
          modernDistance: 0,
        };
        if (body.endsWith('/>')) closeWorkout();
      } else if (kind === 'WorkoutActivity' && workout && !body.endsWith('/>')) {
        activityDepth++;
      } else if (kind === '/WorkoutActivity' && activityDepth) {
        activityDepth--;
      } else if (kind === 'WorkoutStatistics' && workout && !activityDepth && body.includes(distanceType)) {
        const a = readAttributes(body);
        if (a.type === distanceType) workout.modernDistance += meters(a.sum, a.unit) || 0;
      } else if (kind === '/Workout') {
        closeWorkout();
      }
    }
  }

  function closeWorkout() {
    if (workout?.type && Number.isFinite(workout.start) && /^\d{4}-\d{2}-\d{2}$/.test(workout.date)) {
      if (workout.modernDistance > 0) workout.distance = workout.modernDistance;
      delete workout.modernDistance;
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

export function summarize({ days, workouts }, year) {
  const records = workouts.filter(workout => workout.date.startsWith(`${year}-`));
  const selectedDays = Object.entries(days).filter(([date]) => date.startsWith(`${year}-`));
  const runs = records.filter(({ type }) => type === runType);
  const walks = records.filter(({ type }) => type === walkType);
  const sum = (items, field) => items.reduce((total, item) => total + (item[field] || 0), 0);
  const months = Array(12).fill(0);
  const sports = new Map();
  for (const { type, date } of records) {
    months[Number(date.slice(5, 7)) - 1]++;
    sports.set(type, (sports.get(type) ?? 0) + 1);
  }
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
  return {
    year,
    workouts: records.length,
    hours: sum(records, 'minutes') / 60,
    workoutDays: workoutDays.length,
    longestStreak,
    steps: Math.round(selectedDays.reduce((total, [, day]) => total + day.steps, 0)),
    bestStepDay: Math.round(selectedDays.reduce((best, [, day]) => Math.max(best, day.steps), 0)),
    allDayMiles: selectedDays.reduce((total, [, day]) => total + day.distance, 0) / mile,
    runs: runs.length,
    runMiles: sum(runs, 'distance') / mile,
    longestRun: runs.reduce((longest, run) => Math.max(longest, run.distance), 0) / mile,
    walks: walks.length,
    walkMiles: sum(walks, 'distance') / mile,
    sports: [...sports].sort((a, b) => b[1] - a[1]).map(([type, count]) => ({
      name: type.replace(/^HKWorkoutActivityType/, '').replace(/([a-z])([A-Z])/g, '$1 $2'),
      count,
    })),
    months,
  };
}
