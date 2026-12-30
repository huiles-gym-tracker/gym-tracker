import { html, useState } from '../lib.js';
import { weekReport, weekStart, dayKey, addDays, workingSets } from '../calc.js';
import { state, exercise, setSettings } from '../store.js';
import { nav } from '../nav.js';
import { IconBtn, PageHead, num, load, unit, shortDate, bestText, toast } from '../ui.js';

export const reportFor = (start) => weekReport(state, start, (id) => exercise(id).type, state.settings.gymDays);
export const lastWeek = () => addDays(weekStart(dayKey()), -7);
export const reportDue = () => state.settings.weeklyReport && state.settings.lastReport !== lastWeek() && !reportFor(lastWeek()).empty;
const hours = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

function reportText(r) {
  const { now, before } = r, s = state.settings, out = [`My week, ${shortDate(r.start)} to ${shortDate(r.end)}`, ''];
  out.push(`Gym: ${days(now.gymDays)} of ${s.gymDays} planned (week before: ${before.gymDays})`);
  if (now.workouts.length) out.push(`Training: ${hours(now.minutes)}, ${now.sets} sets, ${load(now.volume, 0)} ${unit()} lifted`);
  if (r.streak > 1) out.push(`Streak: ${r.streak} weeks on target`);
  for (const p of r.records) out.push(`New record: ${exercise(p.exId).name} ${bestText(p.type, p.now)} (was ${bestText(p.type, p.before)})`);
  if (now.kcal) out.push(`Food: ${num(now.kcal)} kcal and ${num(now.protein)} g protein a day, logged ${days(now.foodDays)}`);
  if (now.steps) out.push(`Steps: ${num(now.steps)} a day`);
  if (now.weight) out.push(`Weight: ${load(now.weight, 1)} ${unit()}${before.weight ? ` (${signed(now.weight - before.weight)})` : ''}`);
  return out.join('\n');
}
const signed = (kg) => (Math.abs(kg) < 0.05 ? 'no change' : `${kg > 0 ? '+' : '-'}${load(Math.abs(kg), 1)} ${unit()}`);
const Line = ({ name, note, value }) => html`<div class="line"><div class="line-main"><span><b>${name}</b>${note && html`<small>${note}</small>`}</span><span class="val">${value}</span></div></div>`;
const versus = (now, before, show) => (before ? `Week before: ${show(before)}` : null);

export function WeeklyReport({ start: first = lastWeek() }) {
  const [start, setStart] = useState(first), r = reportFor(start), { now, before } = r, s = state.settings, running = start === weekStart(dayKey());
  const share = async () => {
    const text = reportText(r);
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Report copied'); } } catch (e) { if (e.name !== 'AbortError') toast('The report could not be shared'); }
  };
  const muscles = {};
  for (const w of now.workouts) for (const e of w.exercises) { const m = exercise(e.exId).muscle, n = workingSets(e).length; if (n) muscles[m] = (muscles[m] || 0) + n; }
  const top = Object.entries(muscles).sort((a, b) => b[1] - a[1]);
  return html`<${PageHead} title="Weekly report"><button class="btn slim" disabled=${r.empty} onClick=${share}>Share</button><//><div class="page-body">
    <div class="date-nav"><${IconBtn} icon="back" label="Week before" onClick=${() => setStart(addDays(start, -7))} /><h2>${shortDate(r.start)} to ${shortDate(r.end)}</h2>
      <button class="icon-btn" aria-label="Week after" disabled=${running} onClick=${() => setStart(addDays(start, 7))}><svg class="icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button></div>
    ${r.empty ? html`<p class="muted">Nothing logged this week.</p>` : html`
    <section><div class="big">${now.gymDays}<span class="big-of"> of ${s.gymDays}</span></div><div class="big-label">gym days${running ? ' so far' : ''}</div>
      <p class="muted">${r.streak > 1 ? `${r.streak} weeks in a row on target. ` : ''}${before.gymDays ? `${days(before.gymDays)} the week before.` : ''}</p></section>
    ${now.workouts.length > 0 && html`<section class="block"><h2>Training</h2><div class="panel">
      <${Line} name="Time" value=${hours(now.minutes)} note=${versus(now.minutes, before.minutes, hours)} />
      <${Line} name="Working sets" value=${num(now.sets)} note=${versus(now.sets, before.sets, num)} />
      <${Line} name="Weight lifted" value=${`${load(now.volume, 0)} ${unit()}`} note=${versus(now.volume, before.volume, (v) => `${load(v, 0)} ${unit()}`)} /></div></section>`}
    ${r.records.length > 0 && html`<section class="block"><h2>New records</h2><div class="panel">${r.records.map((p) => html`<${Line} name=${exercise(p.exId).name} note=${`${p.type === 'weight' ? 'Estimated 1-rep max' : 'Best set'}, was ${bestText(p.type, p.before)}`} value=${bestText(p.type, p.now)} />`)}</div></section>`}
    ${top.length > 0 && html`<section class="block"><h2>Sets per muscle</h2><div class="panel pad" style="gap:10px">${top.map(([m, n]) => html`<div class="hbar"><span>${m}</span><i style=${{ width: (n / top[0][1]) * 100 + '%' }}></i><b>${n}</b></div>`)}</div></section>`}
    ${(now.kcal || now.steps || now.weight) && html`<section class="block"><h2>Food and body</h2><div class="panel">
      ${now.kcal && html`<${Line} name="Calories a day" note=${`Goal ${num(s.goals.kcal)}, logged ${days(now.foodDays)}`} value=${num(now.kcal)} /><${Line} name="Protein a day" note=${`Goal ${num(s.goals.protein)} g`} value=${`${num(now.protein)} g`} />`}
      ${now.steps && html`<${Line} name="Steps a day" note=${`Goal ${num(s.stepGoal)}`} value=${num(now.steps)} />`}
      ${now.weight && html`<${Line} name="Average weight" note=${before.weight ? `Compared with the week before: ${signed(now.weight - before.weight)}` : null} value=${`${load(now.weight, 1)} ${unit()}`} />`}</div></section>`}`}
  </div>`;
}
export function openReport(start) { setSettings({ lastReport: lastWeek() }); nav.page(WeeklyReport, start ? { start } : {}); }
