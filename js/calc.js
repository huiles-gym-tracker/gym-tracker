// Pure calculations. No DOM, no storage, so everything here is unit-tested.

export const LB = 2.2046226218;
export const round = (n, d = 0) => { const k = 10 ** d; return Math.round((n + Number.EPSILON) * k) / k; };

// Accepts "82.5" and "82,5". Returns null for blank, negative or nonsense input.
export function parseNum(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/* ---------- dates: always the user's local day, as YYYY-MM-DD ---------- */
export function dayKey(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export const keyToDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export function addDays(key, n) { const d = keyToDate(key); d.setDate(d.getDate() + n); return dayKey(d); }
export function weekStart(key) { return addDays(key, -((keyToDate(key).getDay() + 6) % 7)); } // Monday

/* ---------- nutrition ---------- */
export function portion(per100, grams) {
  const k = grams / 100;
  return { kcal: per100.kcal * k, p: per100.p * k, c: per100.c * k, f: per100.f * k };
}
export function sumEntries(entries = []) {
  return entries.reduce((t, e) => ({ kcal: t.kcal + (e.kcal || 0), p: t.p + (e.p || 0), c: t.c + (e.c || 0), f: t.f + (e.f || 0) }),
    { kcal: 0, p: 0, c: 0, f: 0 });
}
// Calories split by macro, always summing to the logged calories.
// Entries with calories but no macros (quick add) land in "other".
export function kcalByMacro(entries = []) {
  const out = { p: 0, c: 0, f: 0, other: 0 };
  for (const e of entries) {
    const p = 4 * (e.p || 0), c = 4 * (e.c || 0), f = 9 * (e.f || 0), sum = p + c + f, kcal = e.kcal || 0;
    if (!sum) { out.other += kcal; continue; }
    // Labels rarely match 4/4/9 exactly. Small gaps are scaled away, big ones shown as "other".
    const k = kcal < sum || kcal - sum < kcal * 0.15 ? kcal / sum : 1;
    out.p += p * k; out.c += c * k; out.f += f * k; out.other += Math.max(0, kcal - sum * k);
  }
  return out;
}

export const ACTIVITY = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };
// Mifflin-St Jeor resting energy, times activity, adjusted for the aim.
export function suggestGoals({ sex, age, heightCm, weightKg, activity, aim }) {
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  const maintain = bmr * ACTIVITY[activity];
  const minor = age < 18;
  const factor = minor ? 1 : { lose: 0.82, maintain: 1, gain: 1.1 }[aim];
  const floor = sex === 'male' ? 1500 : 1200;
  const kcal = Math.round(Math.max(floor, maintain * factor) / 10) * 10;
  // Protein from body weight, capped at the weight for BMI 27 so it stays sensible at higher body weights.
  const ref = Math.min(weightKg, 27 * (heightCm / 100) ** 2);
  const protein = Math.round(Math.min(ref * 1.8, (kcal * 0.35) / 4));
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { goals: { kcal, protein, carbs, fat }, maintain: Math.round(maintain / 10) * 10, minor };
}

/* ---------- training ---------- */
export const workingSets = (ex) => ex.sets.filter((s) => s.done && !s.warm);

// Epley. Only trusted up to 12 reps, where the estimate still holds up.
export function e1rm(kg, reps) {
  if (!kg || !reps || reps > 12) return 0;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}
// The one number used to compare performances of an exercise over time.
export function bestOf(type, sets) {
  const f = { weight: (s) => e1rm(s.kg, s.reps), body: (s) => s.reps || 0, time: (s) => s.sec || 0, cardio: (s) => s.min || 0 }[type];
  return sets.reduce((m, s) => Math.max(m, f(s)), 0);
}
export function volumeKg(workout) {
  return workout.exercises.reduce((t, ex) => t + workingSets(ex).reduce((u, s) => u + (s.kg || 0) * (s.reps || 0), 0), 0);
}
export const countSets = (workout) => workout.exercises.reduce((t, ex) => t + workingSets(ex).length, 0);

// Most recent earlier performance of an exercise.
export function lastSets(workouts, exId, before = Infinity) {
  let best = null;
  for (const w of workouts) {
    if (w.startedAt >= before || (best && w.startedAt <= best.at)) continue;
    const sets = w.exercises.filter((e) => e.exId === exId).flatMap((e) => e.sets.filter((s) => s.done));
    if (sets.length) best = { at: w.startedAt, sets };
  }
  return best?.sets ?? [];
}
// Exercises in this workout that beat every earlier workout. A first-ever performance is not a record.
export function records(workout, workouts, typeOf) {
  const out = [];
  for (const exId of new Set(workout.exercises.map((e) => e.exId))) {
    const type = typeOf(exId);
    const best = (w) => bestOf(type, w.exercises.filter((e) => e.exId === exId).flatMap(workingSets));
    const now = best(workout);
    const before = Math.max(0, ...workouts.filter((w) => w.startedAt < workout.startedAt && w.id !== workout.id).map(best));
    if (before > 0 && now > before + 1e-6) out.push({ exId, type, now, before });
  }
  return out;
}

/* ---------- trends ---------- */
// Trailing 7-day mean by date, so gaps in logging do not distort it.
export function rollingAverage(points, days = 7) {
  return points.map((pt) => {
    const from = addDays(pt.key, -(days - 1));
    const win = points.filter((q) => q.key >= from && q.key <= pt.key);
    return { ...pt, y: win.reduce((t, q) => t + q.y, 0) / win.length };
  });
}
// Mean of logged days only: an unlogged day is missing data, not a zero.
export function averageLogged(values) {
  const v = values.filter((x) => x > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}
export function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / count, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const out = [];
  for (let v = Math.floor(min / step) * step; ; v += step) { out.push(round(v, 6)); if (v >= max - 1e-9) break; }
  return out;
}

/* ---------- steps from Apple Health ---------- */
function stepNumber(text) {
  let t = text.replace(/[\s\u00a0\u202f']/g, '');
  // "8,432" and "8.432" are thousands in one locale or another; "8432.57" is a fraction.
  const grouped = t.replace(/[.,]/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(t) && Number(grouped) <= 100000) t = grouped;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 200000 ? Math.round(n) : null;
}
// Reads what the shortcut copies: one "2026-12-30 8432" per line, or a lone number meaning today.
export function parseSteps(text, today = dayKey()) {
  const out = {}, src = String(text ?? '').slice(0, 5000).trim(), num = "\\d[\\d.,'\\u00a0\\u202f ]*";
  for (const m of src.matchAll(new RegExp(`(\\d{4}-\\d{2}-\\d{2})(?:T[\\d:.]*(?:Z|[+-]\\d{2}:?\\d{2})?)?[^\\S\\n]*[:;,=]?[^\\S\\n]*(${num})(?=[^\\d-]|$)`, 'g'))) {
    const n = stepNumber(m[2].trim().replace(/[.,]$/, ''));
    if (n != null && m[1] <= today && dayKey(keyToDate(m[1])) === m[1]) out[m[1]] = Math.max(n, out[m[1]] ?? 0);
  }
  if (!Object.keys(out).length) {
    const m = src.match(new RegExp(`^(${num})\\s*(count|steps?)?$`, 'i')), n = m && stepNumber(m[1].trim());
    if (n != null) out[today] = n;
  }
  return out;
}
// A synced total only ever grows. The oldest day may be cut off part-way, so it never lowers a value either.
export function mergeSteps(current, incoming) {
  const keys = Object.keys(incoming).sort(), out = {};
  keys.forEach((k, i) => {
    const old = current[k], keep = old && (old.src === 'health' || (i === 0 && keys.length > 1)) && old.count >= incoming[k];
    if (!keep) out[k] = { count: incoming[k], src: 'health' };
  });
  return out;
}

/* ---------- weekly report ---------- */
// Everything for the week starting on `start` (a Monday), next to the week before.
export function weekReport({ workouts, days, steps, weights }, start, typeOf, gymGoal = 3) {
  const all = Object.values(workouts);
  const week = (from) => {
    const keys = Array.from({ length: 7 }, (_, i) => addDays(from, i)), inWeek = new Set(keys);
    const ws = all.filter((w) => inWeek.has(dayKey(w.startedAt)));
    const food = keys.map((k) => sumEntries(days[k]?.entries)).filter((t) => t.kcal > 0);
    const walked = keys.map((k) => steps[k]?.count).filter((n) => n > 0), kg = keys.map((k) => weights[k]?.kg).filter(Boolean);
    const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
    return { workouts: ws, gymDays: new Set(ws.map((w) => dayKey(w.startedAt))).size, sets: ws.reduce((t, w) => t + countSets(w), 0), volume: ws.reduce((t, w) => t + volumeKg(w), 0),
      minutes: ws.reduce((t, w) => t + Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000)), 0),
      foodDays: food.length, kcal: mean(food.map((t) => t.kcal)), protein: mean(food.map((t) => t.p)), steps: mean(walked), stepDays: walked.length, weight: mean(kg) };
  };
  const now = week(start), before = week(addDays(start, -7)), best = new Map();
  for (const w of now.workouts) for (const r of records(w, all, typeOf)) if (!(best.get(r.exId)?.now >= r.now)) best.set(r.exId, { ...r, before: Math.min(r.before, best.get(r.exId)?.before ?? Infinity) });
  let streak = 0;
  for (let s = start; ; s = addDays(s, -7)) {
    const keys = new Set(Array.from({ length: 7 }, (_, i) => addDays(s, i)));
    if (new Set(all.map((w) => dayKey(w.startedAt)).filter((k) => keys.has(k))).size < Math.max(1, gymGoal)) break;
    streak++;
  }
  return { start, end: addDays(start, 6), now, before, records: [...best.values()], streak, empty: !now.workouts.length && !now.foodDays && !now.stepDays && now.weight == null };
}
