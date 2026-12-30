import { html, useState, useMemo } from '../lib.js';
import { dayKey, addDays, weekStart, keyToDate, sumEntries, averageLogged, rollingAverage, bestOf, workingSets } from '../calc.js';
import { state, put, exercise, workoutList, latestWeight } from '../store.js';
import { nav } from '../nav.js';
import { LogSteps } from './steps.js';
import { BarChart, LineChart } from '../charts.js';
import { Seg, NumInput, Field, SheetHead, num, load, toUnit, fromUnit, unit, dayName, shortDate, bestText, toast } from '../ui.js';

function LogWeight({ date = dayKey() }) {
  const [d, setD] = useState(date), [kg, setKg] = useState(state.weights[date]?.kg ?? null);
  const had = state.weights[d], last = latestWeight();
  return html`<${SheetHead} title="Body weight" /><form class="stack" onSubmit=${async (e) => { e.preventDefault(); if (!kg) return toast('Enter your weight first'); put('weights', d, { kg }); await nav.back(); toast('Weight saved'); }}>
    <div class="row2"><${Field} label="Weight" suffix=${unit()}><${NumInput} value=${toUnit(kg)} digits=${1} placeholder=${last ? load(last.kg, 1) : ''} onChange=${(v) => setKg(fromUnit(v))} /><//>
      <${Field} label="Date"><input type="date" max=${dayKey()} value=${d} onChange=${(e) => { if (e.target.value) { setD(e.target.value); setKg(state.weights[e.target.value]?.kg ?? null); } }} /><//></div>
    <div class="actions">${had && html`<button type="button" class="btn quiet" onClick=${async () => { await nav.back(); put('weights', d, null); toast('Weight deleted', { label: 'Undo', do: () => put('weights', d, had) }); }}>Delete</button>`}<button class="btn">Save</button></div></form>`;
}

// 30 days: one bar per day. 90 days: weekly averages. A year: monthly averages.
function dailyBars(range, valueOf) {
  const today = dayKey();
  const keys = Array.from({ length: range }, (_, i) => addDays(today, i - range + 1));
  if (range === 30) return keys.map((k) => ({ key: k, label: shortDate(k), name: dayName(k), y: valueOf(k) }));
  const groups = new Map();
  for (const k of keys) { const g = range === 90 ? weekStart(k) : k.slice(0, 7); if (!groups.has(g)) groups.set(g, []); if (k !== today) groups.get(g).push(valueOf(k)); }
  return [...groups].map(([g, v]) => ({ key: g, y: averageLogged(v), ...(range === 90 ? { label: shortDate(g), name: `Week of ${shortDate(g)}` }
    : { label: keyToDate(g + '-01').toLocaleDateString('en-GB', { month: 'short' }), name: keyToDate(g + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }) }));
}
let chosen = null;
export function Progress() {
  const [range, setRange] = useState(30), [ex, setEx] = useState(chosen);
  const today = dayKey(), from = addDays(today, -range + 1), g = state.settings.goals;
  const bars = useMemo(() => dailyBars(range, (k) => sumEntries(state.days[k]?.entries).kcal), [state.days, range]);
  const stepBars = useMemo(() => dailyBars(range, (k) => state.steps[k]?.count ?? 0), [state.steps, range]), stepGoal = state.settings.stepGoal;
  const avgSteps = averageLogged(Array.from({ length: range - 1 }, (_, i) => state.steps[addDays(today, -i - 1)]?.count ?? 0));
  const past = Array.from({ length: range - 1 }, (_, i) => state.days[addDays(today, -i - 1)]?.entries).filter(Boolean).map(sumEntries);
  const avg = averageLogged(past.map((t) => t.kcal)), avgP = averageLogged(past.map((t) => t.p));

  const weights = useMemo(() => {
    const pts = Object.keys(state.weights).sort().map((key) => ({ key, y: toUnit(state.weights[key].kg), t: +keyToDate(key) }));
    const tr = rollingAverage(pts); return pts.map((p, i) => ({ ...p, trend: tr[i].y, label: shortDate(p.key) })).filter((p) => p.key >= from);
  }, [state.weights, range, unit()]);
  const history = workoutList();
  const done = useMemo(() => { const n = new Map(); for (const w of history) for (const e of w.exercises) n.set(e.exId, (n.get(e.exId) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([id]) => id); }, [state.workouts]);
  const sel = done.includes(ex) ? ex : done[0], type = sel && exercise(sel).type;
  const lift = !sel ? [] : [...history].reverse().filter((w) => dayKey(w.startedAt) >= from).map((w) => {
    const v = bestOf(type, w.exercises.filter((e) => e.exId === sel).flatMap(workingSets)), key = dayKey(w.startedAt);
    return { key, t: w.startedAt, label: shortDate(key), y: type === 'weight' ? toUnit(v) : v, raw: v };
  }).filter((p) => p.raw > 0).reduce((out, p) => { // one point per day: that day's best
    const same = out.at(-1)?.key === p.key ? out.pop() : null; out.push(same && same.raw > p.raw ? same : p); return out;
  }, []);
  const muscles = useMemo(() => { const m = {}, wk = weekStart(today); for (const w of history) if (dayKey(w.startedAt) >= wk) for (const e of w.exercises) { const k = exercise(e.exId).muscle; m[k] = (m[k] || 0) + workingSets(e).length; } return Object.entries(m).filter((x) => x[1]).sort((a, b) => b[1] - a[1]); }, [state.workouts, today]);
  const change = weights.length > 1 ? weights.at(-1).trend - weights[0].trend : null;
  const metric = { weight: 'Estimated 1-rep max from your best set', body: 'Most reps in one set', time: 'Longest hold', cardio: 'Longest session' }[type];
  return html`<div class=${'tab' + (state.active ? ' has-banner' : '')}><div class="tab-head"><h1>Progress</h1></div>
    <${Seg} label="Time range" value=${range} options=${[[30, '30 days'], [90, '90 days'], [365, 'Year']]} onChange=${setRange} />
    <section class="block"><div class="block-head"><h2>Body weight</h2><button class="link small" onClick=${() => nav.sheet(LogWeight, {})}>Log weight</button></div>
      <div class="panel pad" style="overflow:visible">${weights.length ? html`<div class="figure"><b>${num(weights.at(-1).trend, 1)} ${unit()}</b><span class="muted small">${change == null ? '7-day average' : `7-day average, ${Math.abs(change) < 0.05 ? 'no change' : `${change > 0 ? 'up' : 'down'} ${num(Math.abs(change), 1)} ${unit()}`}`}</span></div>
        <${LineChart} items=${weights} fmt=${(v) => num(v, 1)} label="Body weight over time" tip=${(d) => html`<b>${num(d.y, 1)} ${unit()}</b>${dayName(d.key)}, avg ${num(d.trend, 1)}`} columns=${[['Date', (d) => dayName(d.key)], ['Weight', (d) => num(d.y, 1)], ['7-day average', (d) => num(d.trend, 1)]]} />
        <p class="muted small">Dots are weigh-ins, the line is the 7-day average.</p>` : html`<p class="muted">Weigh in a few times a week and the trend line smooths out the daily ups and downs.</p>`}</div></section>
    <section class="block"><h2>Calories</h2><div class="panel pad" style="overflow:visible">${avg || bars.some((b) => b.y) ? html`<div class="figure"><b>${avg ? num(avg) : 'No'} ${avg ? 'kcal' : 'average yet'}</b><span class="muted small">${avg ? `average, ${num(avgP)} g protein` : 'needs one full day'}</span></div>
      <${BarChart} items=${bars} goal=${g.kcal} goalLabel=${`goal ${num(g.kcal)}`} fmt=${(v) => num(v)} label=${`Calories compared with the goal of ${num(g.kcal)}`} tip=${(d) => html`<b>${d.y ? `${num(d.y)} kcal` : 'Not logged'}</b>${d.name}, goal ${num(g.kcal)}`} columns=${[[range === 30 ? 'Day' : 'Period', (d) => d.name], ['kcal', (d) => (d.y ? num(d.y) : 'not logged')], ['Goal', () => num(g.kcal)]]} />
      <p class="muted small">${range === 30 ? 'One bar per day.' : range === 90 ? 'Each bar is a weekly average.' : 'Each bar is a monthly average.'} Averages skip today and days with nothing logged.</p>` : html`<p class="muted">Log some food and your daily calories appear here.</p>`}</div></section>
    <section class="block"><div class="block-head"><h2>Steps</h2><button class="link small" onClick=${() => nav.sheet(LogSteps, {})}>Log steps</button></div><div class="panel pad" style="overflow:visible">${stepBars.some((b) => b.y) || avgSteps ? html`<div class="figure"><b>${avgSteps ? num(avgSteps) : num(state.steps[today]?.count)}</b><span class="muted small">${avgSteps ? 'average a day' : 'today so far'}</span></div>
      <${BarChart} items=${stepBars} goal=${stepGoal} goalLabel=${`goal ${num(stepGoal)}`} fmt=${(v) => (v ? `${num(v / 1000, 1)}K` : '0')} label=${`Steps compared with the goal of ${num(stepGoal)}`} tip=${(d) => html`<b>${d.y ? `${num(d.y)} steps` : 'No steps logged'}</b>${d.name}, goal ${num(stepGoal)}`} columns=${[[range === 30 ? 'Day' : 'Period', (d) => d.name], ['Steps', (d) => (d.y ? num(d.y) : 'none logged')], ['Goal', () => num(stepGoal)]]} />
      <p class="muted small">${range === 30 ? 'One bar per day.' : range === 90 ? 'Each bar is a weekly average.' : 'Each bar is a monthly average.'}</p>` : html`<p class="muted">Add your steps on the Food page, or sync them from Apple Health on an iPhone.</p>`}</div></section>
    <section class="block"><h2>Strength</h2><div class="panel pad" style="overflow:visible">${sel ? html`<${Field} label="Exercise"><select value=${sel} onChange=${(e) => { chosen = e.target.value; setEx(chosen); }}>${done.map((id) => html`<option value=${id}>${exercise(id).name}</option>`)}</select><//>
      ${lift.length ? html`<div class="figure"><b>${bestText(type, lift.at(-1).raw)}</b><span class="muted small">latest, best here ${bestText(type, Math.max(...lift.map((l) => l.raw)))}</span></div>
        <${LineChart} items=${lift} fmt=${(v) => num(v, 1)} label=${`${exercise(sel).name}: ${metric}`} tip=${(d) => html`<b>${bestText(type, d.raw)}</b>${dayName(d.key)}`} columns=${[['Date', (d) => dayName(d.key)], ['Best', (d) => bestText(type, d.raw)]]} /><p class="muted small">${metric}${type === 'weight' ? ' of 12 reps or fewer' : ''}.</p>`
        : html`<p class="muted">Nothing to plot for this exercise in this range.</p>`}` : html`<p class="muted">Finish a workout and your lifts show up here.</p>`}</div></section>
    ${muscles.length > 0 && html`<section class="block"><h2>Working sets this week</h2><div class="panel pad" style="gap:10px">${muscles.map(([m, n]) => html`<div class="hbar"><span>${m}</span><i style=${{ width: (n / muscles[0][1]) * 100 + '%' }}></i><b>${n}</b></div>`)}</div></section>`}
  </div>`;
}
