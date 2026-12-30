import { html, useState } from '../lib.js';
import { dayKey, addDays, sumEntries, kcalByMacro } from '../calc.js';
import { state, entriesFor, addEntries, removeEntry, updateEntry, put } from '../store.js';
import { nav } from '../nav.js';
import { Icon, IconBtn, Menu, SheetHead, Field, NumInput, Seg, num, dayName, toast, portionName } from '../ui.js';
import { AddFood, Portion } from './addfood.js';
import { StepsRow } from './steps.js';
import { backupDue, saveBackup } from '../backup.js';
import { isIOS } from '../health.js';

export const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
export const mealName = (id) => MEALS.find((m) => m[0] === id)[1];
export const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 17 ? 'snacks' : h < 22 ? 'dinner' : 'snacks'; };
const copyOf = (list, meal) => list.map(({ id, at, ...e }) => ({ ...e, meal }));

// The day as a loaded bar: one plate per 100 kcal, coloured by macro, up to the collar at the goal.
function Barbell({ entries, goal }) {
  const by = kcalByMacro(entries), total = by.p + by.c + by.f + by.other;
  const scale = Math.max(goal, total);
  const plates = [['p', by.p], ['c', by.c], ['f', by.f], ['other', by.other]].flatMap(([k, v]) => {
    const out = []; for (let left = v; left > 0.5; left -= 100) out.push([k, Math.min(100, left)]); return out;
  });
  const over = total > goal;
  return html`<div class="barbell" role="img" aria-label=${`${num(total)} of ${num(goal)} kcal: protein ${num(by.p)}, carbs ${num(by.c)}, fat ${num(by.f)}${by.other >= 1 ? `, other ${num(by.other)}` : ''}`}>
    <div class="rod"></div><div class="shoulder"></div>
    <div class="sleeve"><div class="plates">${plates.map(([k, v], i) => html`<div key=${i} class=${`plate ${k}`} style=${{ width: (v / scale) * 100 + '%' }}><i></i></div>`)}</div>
      <div class="collar" style=${{ left: (goal / scale) * 100 + '%' }}><span>${over ? 'goal' : `goal ${num(goal)}`}</span></div></div>
  </div>`;
}
function Macro({ k, name, have, goal }) {
  const left = Math.round(goal - have);
  return html`<div class=${'macro ' + k}><span class="name"><i class="swatch"></i>${name}</span>
    <span class="amt">${num(have)}<small> / ${num(goal)} g</small></span>
    <span class="meter"><i style=${{ width: Math.min(100, (have / Math.max(1, goal)) * 100) + '%' }}></i></span>
    <span class="left">${left > 0 ? `${num(left)} g left` : left === 0 ? 'on goal' : `${num(-left)} g over`}</span></div>`;
}

export function EntryRow({ e, onClick }) {
  const amount = e.per100 ? (e.label ? `${portionName(e)} (${num(e.grams)} ${e.base})` : `${num(e.grams, 1)} ${e.base}`) : 'Quick add';
  return html`<div class="line"><button class="line-main" onClick=${onClick}><span><b>${e.name}</b><small>${e.brand ? `${e.brand}, ` : ''}${amount}</small></span><span class="val">${num(e.kcal)}</span></button></div>`;
}

export function QuickAdd({ date, meal, entry }) {
  const [v, set] = useState(entry ?? { name: '', kcal: null, p: null, c: null, f: null, meal });
  const up = (k) => (x) => set((o) => ({ ...o, [k]: x }));
  const fromMacros = 4 * (v.p || 0) + 4 * (v.c || 0) + 9 * (v.f || 0);
  const kcal = v.kcal ?? (fromMacros || null);
  const save = async (ev) => {
    ev.preventDefault();
    if (!kcal) return toast('Enter the calories first');
    const e = { meal: v.meal, name: v.name.trim() || 'Quick add', kcal, p: v.p || 0, c: v.c || 0, f: v.f || 0 };
    if (entry) updateEntry(date, entry.id, e); else addEntries(date, [e]);
    await nav.back();
    toast(entry ? 'Saved' : `Added ${num(kcal)} kcal to ${mealName(v.meal).toLowerCase()}`);
  };
  return html`<${SheetHead} title=${entry ? 'Edit quick add' : 'Quick add'} sub="For when you only know the numbers." />
    <form class="stack" onSubmit=${save}>
      <${Field} label="Calories" suffix="kcal" hint=${v.kcal == null && fromMacros ? `${num(fromMacros)} from the macros below` : null}><${NumInput} value=${v.kcal} digits=${0} onChange=${up('kcal')} /><//>
      <div class="row3">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, n]) => html`<${Field} label=${n} suffix="g"><${NumInput} value=${v[k]} digits=${1} onChange=${up(k)} /><//>`)}</div>
      <${Field} label="Name (optional)"><input value=${v.name === 'Quick add' ? '' : v.name} onInput=${(e) => up('name')(e.target.value)} maxlength="80" /><//>
      <${Seg} label="Meal" value=${v.meal} options=${MEALS} onChange=${up('meal')} />
      <div class="actions">${entry && html`<button type="button" class="btn quiet" onClick=${() => deleteEntry(date, entry)}>Delete</button>`}<button class="btn">${entry ? 'Save' : 'Add'}</button></div>
    </form>`;
}
export async function deleteEntry(date, entry) {
  await nav.back();
  const undo = removeEntry(date, entry.id);
  toast(`Deleted ${entry.name}`, { label: 'Undo', do: undo });
}

function Meal({ id, name, date }) {
  const list = entriesFor(date).filter((e) => e.meal === id), t = sumEntries(list);
  const prev = entriesFor(addDays(date, -1)).filter((e) => e.meal === id);
  const copy = (items, to) => { const undo = addEntries(to, copyOf(items, id)); toast(`Copied to ${dayName(to).toLowerCase()}`, { label: 'Undo', do: undo }); };
  const today = dayKey();
  const menu = () => nav.sheet(Menu, { title: name, items: [
    date !== today && { icon: 'copy', label: 'Copy to today', do: () => copy(list, today) },
    { icon: 'copy', label: `Copy to ${date === today ? 'tomorrow' : dayName(addDays(date, 1)).toLowerCase()}`, do: () => copy(list, addDays(date, 1)) },
    { icon: 'trash', label: 'Delete all entries', danger: true, do: () => {
      const before = state.days[date];
      put('days', date, before.entries.length > list.length ? { entries: before.entries.filter((e) => e.meal !== id) } : null);
      toast(`Cleared ${name.toLowerCase()}`, { label: 'Undo', do: () => put('days', date, before) });
    } },
  ] });
  return html`<section class="block">
    <div class="block-head"><h2>${name}</h2>${list.length > 0 && html`<span class="muted small tnum">${num(t.kcal)} kcal, ${num(t.p)} g protein</span>`}</div>
    <div class="panel">
      ${list.map((e) => html`<${EntryRow} key=${e.id} e=${e} onClick=${() => (e.per100 ? nav.sheet(Portion, { entry: e, date }) : nav.sheet(QuickAdd, { entry: e, date }))} />`)}
      <div class="meal-foot"><button onClick=${() => nav.page(AddFood, { date, meal: id })}><${Icon} name="plus" size=${20} />Add food</button>
        ${!list.length && prev.length > 0 && html`<button onClick=${() => copy(prev, date)}><${Icon} name="copy" size=${20} />Same as ${date === today ? 'yesterday' : 'day before'}</button>`}
        ${list.length > 0 && html`<button style="flex:none" aria-label=${`${name} options`} onClick=${menu}><${Icon} name="more" /></button>`}</div>
    </div></section>`;
}

// iPhones need a tap before a web app may save a file, so the daily backup is offered once a day.
let hiddenOn = null;
function BackupCard() {
  const [, redraw] = useState(0);
  if (!isIOS || !backupDue() || hiddenOn === dayKey()) return null;
  const save = () => saveBackup().then((m) => m && toast(m)).catch(() => toast('The backup could not be saved'));
  return html`<div class="note"><p>Today's backup isn't saved yet.</p><div class="actions"><button class="btn quiet slim" onClick=${() => { hiddenOn = dayKey(); redraw((n) => n + 1); }}>Not today</button><button class="btn slim" onClick=${save}>Save to Files</button></div></div>`;
}

let viewed = null; // null follows today, even if the app stays open past midnight
export function Food() {
  const [, redraw] = useState(0);
  const today = dayKey(), date = viewed ?? today;
  const go = (n) => { const d = addDays(date, n); viewed = d === today ? null : d; redraw((x) => x + 1); };
  const entries = entriesFor(date), t = sumEntries(entries), g = state.settings.goals, left = Math.round(g.kcal - t.kcal);
  return html`<div class=${'tab' + (state.active ? ' has-banner' : '')} style="gap:20px">
    <div class="date-nav"><${IconBtn} icon="back" label="Previous day" onClick=${() => go(-1)} />
      <h1>${dayName(date)}</h1><${IconBtn} icon="next" label="Next day" onClick=${() => go(1)} /></div>
    <${BackupCard} />
    <section class="stack" aria-label="Day summary">
      <div class="headline"><div><div class="big">${num(Math.abs(left))}</div><div class="big-label">${left >= 0 ? 'kcal left' : 'kcal over goal'}</div></div>
        <div class="eaten">${num(t.kcal)} eaten<br />${num(g.kcal)} goal</div></div>
      <${Barbell} entries=${entries} goal=${g.kcal} />
      <div class="macros"><${Macro} k="p" name="Protein" have=${t.p} goal=${g.protein} /><${Macro} k="c" name="Carbs" have=${t.c} goal=${g.carbs} /><${Macro} k="f" name="Fat" have=${t.f} goal=${g.fat} /></div>
      <${StepsRow} date=${date} />
    </section>
    ${MEALS.map(([id, name]) => html`<${Meal} key=${id} id=${id} name=${name} date=${date} />`)}
  </div>`;
}
