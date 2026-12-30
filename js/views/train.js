import { html, useState, useMemo } from '../lib.js';
import { dayKey, addDays, weekStart, volumeKg, countSets, records } from '../calc.js';
import { state, put, setActive, uid, exercise, allExercises, workoutList } from '../store.js';
import { nav } from '../nav.js';
import { MUSCLES, TYPES, PLANS } from '../exercises.js';
import { Icon, IconBtn, PageHead, SheetHead, Confirm, Menu, Field, NumInput, Seg, num, load, unit, dayName, setsText, bestText, toast } from '../ui.js';
import { Session } from './session.js';
import { openReport } from './report.js';

export const minutes = (w) => Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000));
export const blankSet = () => ({ kg: null, reps: null, sec: null, min: null, km: null, done: false, warm: false });

export function startWorkout(routine) {
  const begin = () => {
    setActive({ id: uid(), name: routine?.name ?? 'Workout', routineId: routine?.id ?? null, startedAt: Date.now(),
      exercises: (routine?.exercises ?? []).map((e) => ({ exId: e.exId, target: e.reps, sets: Array.from({ length: e.sets }, blankSet) })) });
    nav.page(Session, {});
  };
  if (state.active) nav.sheet(Confirm, { title: 'A workout is already running', body: `Starting a new one discards "${state.active.name}" and the sets in it.`, action: 'Discard and start', danger: true, onYes: begin });
  else begin();
}

/* ---------- pick exercises ---------- */
function NewExercise({ name, onDone }) {
  const [v, set] = useState({ name, muscle: 'Chest', type: 'weight' });
  return html`<${SheetHead} title="New exercise" /><form class="stack" onSubmit=${async (e) => { e.preventDefault(); if (!v.name.trim()) return toast('Give the exercise a name');
      const ex = { ...v, id: 'x-' + uid(), name: v.name.trim() }; put('exercises', ex.id, ex); await nav.back(); onDone(ex.id); }}>
    <${Field} label="Name"><input value=${v.name} maxlength="60" onInput=${(e) => set({ ...v, name: e.target.value })} /><//>
    <${Field} label="Muscle group"><select value=${v.muscle} onChange=${(e) => set({ ...v, muscle: e.target.value })}>${MUSCLES.map((m) => html`<option>${m}</option>`)}</select><//>
    <${Field} label="What each set records"><select value=${v.type} onChange=${(e) => set({ ...v, type: e.target.value })}>${Object.entries(TYPES).map(([k, t]) => html`<option value=${k}>${t}</option>`)}</select><//>
    <button class="btn">Create exercise</button></form>`;
}
export function PickExercises({ onPick }) {
  const [q, setQ] = useState(''), [muscle, setMuscle] = useState(null), [picked, setPicked] = useState([]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = allExercises().filter((e) => (!muscle || e.muscle === muscle) && words.every((w) => `${e.name} ${e.muscle}`.toLowerCase().includes(w)));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return html`<${PageHead} title="Add exercises"><button class="btn slim" disabled=${!picked.length} onClick=${async () => { await nav.back(); onPick(picked); }}>Add${picked.length ? ` ${picked.length}` : ''}</button><//>
    <div class="page-body"><div class="searchbar"><${Icon} name="search" /><input type="search" aria-label="Search exercises" placeholder="Search exercises" autocomplete="off" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      <div class="chips"><button aria-pressed=${!muscle} onClick=${() => setMuscle(null)}>All</button>${MUSCLES.map((m) => html`<button aria-pressed=${muscle === m} onClick=${() => setMuscle(muscle === m ? null : m)}>${m}</button>`)}</div>
      ${list.length > 0 && html`<div class="panel">${list.map((e) => html`<div class="line" key=${e.id}><button class="line-main" aria-pressed=${picked.includes(e.id)} onClick=${() => toggle(e.id)}><span><b>${e.name}</b><small>${e.muscle}</small></span>${picked.includes(e.id) && html`<${Icon} name="check" />`}</button></div>`)}</div>`}
      <button class="btn quiet" onClick=${() => nav.sheet(NewExercise, { name: q.trim(), onDone: (id) => setPicked((p) => [...p, id]) })}>${q.trim() && !list.length ? `Create "${q.trim()}"` : 'Create your own exercise'}</button></div>`;
}

/* ---------- routines ---------- */
function EditRoutine({ routine }) {
  const [r, set] = useState(routine ?? { id: uid(), name: '', exercises: [] });
  const patch = (i, x) => set((o) => ({ ...o, exercises: o.exercises.map((e, j) => (j === i ? { ...e, ...x } : e)) }));
  const move = (i, d) => set((o) => { const a = [...o.exercises]; [a[i], a[i + d]] = [a[i + d], a[i]]; return { ...o, exercises: a }; });
  const save = async () => {
    if (!r.exercises.length) return toast('Add at least one exercise');
    put('routines', r.id, { ...r, name: r.name.trim() || 'Routine', exercises: r.exercises.map((e) => ({ ...e, sets: Math.min(20, Math.max(1, Math.round(e.sets || 1))) })), order: r.order ?? Date.now() });
    await nav.back(); toast('Routine saved');
  };
  return html`<${PageHead} title=${routine ? 'Edit routine' : 'New routine'}><button class="btn slim" onClick=${save}>Save</button><//><div class="page-body">
    <${Field} label="Name"><input value=${r.name} maxlength="50" onInput=${(e) => set({ ...r, name: e.target.value })} /><//>
    ${r.exercises.map((e, i) => html`<div class="exercise" key=${e.exId + i}><div class="exercise-head"><h3>${exercise(e.exId).name}</h3>
        <${IconBtn} icon="more" label=${`${exercise(e.exId).name} options`} onClick=${() => nav.sheet(Menu, { title: exercise(e.exId).name, items: [
          { icon: 'up', label: 'Move up', disabled: i === 0, do: () => move(i, -1) }, { icon: 'down', label: 'Move down', disabled: i === r.exercises.length - 1, do: () => move(i, 1) },
          { icon: 'trash', label: 'Remove', danger: true, do: () => set((o) => ({ ...o, exercises: o.exercises.filter((_, j) => j !== i) })) }] })} /></div>
      <div class="row2"><${Field} label="Sets"><${NumInput} value=${e.sets} digits=${0} onChange=${(sets) => patch(i, { sets })} /><//>
        <${Field} label=${{ time: 'Target seconds', cardio: 'Target minutes' }[exercise(e.exId).type] ?? 'Target reps'}><input value=${e.reps} maxlength="8" onInput=${(x) => patch(i, { reps: x.target.value })} /><//></div></div>`)}
    <button class="btn quiet" onClick=${() => nav.page(PickExercises, { onPick: (ids) => set((o) => ({ ...o, exercises: [...o.exercises, ...ids.map((exId) => ({ exId, sets: exercise(exId).type === 'cardio' ? 1 : 3, reps: { time: '45', cardio: '20' }[exercise(exId).type] ?? '8-12' }))] })) })}><${Icon} name="plus" size=${20} />Add exercises</button>
  </div>`;
}
function PlanPicker() {
  const use = async (plan) => { plan.routines.forEach((r, i) => { const id = uid(); put('routines', id, { ...r, id, order: Date.now() + i }); }); await nav.back(); toast(`Added ${plan.routines.length} routines`); };
  return html`<${PageHead} title="Starter plans" /><div class="page-body"><p class="muted">Adds these routines to your list. You can change every exercise, set and rep target afterwards.</p>
    ${PLANS.map((pl) => html`<section class="panel pad"><div><h2>${pl.name}</h2><p class="muted small">${pl.days}</p></div>
      ${pl.routines.map((r) => html`<div><h3>${r.name}</h3><p class="muted small">${r.exercises.map((e) => exercise(e.exId).name).join(', ')}</p></div>`)}
      <button class="btn" onClick=${() => use(pl)}>Use this plan</button></section>`)}</div>`;
}

/* ---------- finished workouts ---------- */
export function Records({ w }) {
  const prs = records(w, Object.values(state.workouts), (id) => exercise(id).type);
  if (!prs.length) return null;
  return html`<section class="block"><h2>New records</h2><div class="panel">${prs.map((p) => html`<div class="line"><div class="line-main"><span><b>${exercise(p.exId).name}</b><small>${p.type === 'weight' ? 'Estimated 1-rep max' : 'Best set'}, was ${bestText(p.type, p.before)}</small></span><span class="val">${bestText(p.type, p.now)}</span></div></div>`)}</div></section>`;
}
export const Stats = ({ w }) => html`<div class="stats"><div><b>${minutes(w)}</b><span>minutes</span></div><div><b>${countSets(w)}</b><span>working sets</span></div><div><b>${num(Number(load(volumeKg(w), 0).replace(/,/g, '')))}</b><span>${unit()} lifted</span></div></div>`;
export function SetList({ w }) {
  return html`${w.exercises.map((e) => html`<section class="panel pad" style="gap:6px"><h3>${exercise(e.exId).name}</h3>${[[false, ''], [true, ' warm-up']].map(([warm, note]) => { const sets = e.sets.filter((s) => s.done && !!s.warm === warm); return sets.length > 0 && html`<div class="tnum">${setsText(exercise(e.exId).type, sets)}<span class="muted">${note}</span></div>`; })}</section>`)}`;
}
export function saveAsRoutine(w) {
  const id = uid();
  put('routines', id, { id, name: w.name, order: Date.now(), exercises: w.exercises.map((e) => {
    const work = e.sets.filter((s) => s.done && !s.warm), t = exercise(e.exId).type;
    return { exId: e.exId, sets: Math.max(1, work.length), reps: String(e.target ?? (t === 'time' ? work[0]?.sec : t === 'cardio' ? work[0]?.min : work[0]?.reps) ?? '8-12') };
  }) });
  toast('Saved to your routines');
}
function WorkoutDetail({ id }) {
  const w = state.workouts[id];
  if (!w) return null;
  const del = () => nav.sheet(Confirm, { title: 'Delete this workout?', body: 'Its sets also disappear from your progress and records.', action: 'Delete', danger: true,
    onYes: async () => { await nav.back(); put('workouts', id, null); toast('Workout deleted', { label: 'Undo', do: () => put('workouts', id, w) }); } });
  return html`<${PageHead} title=${w.name}><${IconBtn} icon="more" label="Workout options" onClick=${() => nav.sheet(Menu, { title: w.name, items: [
      { icon: 'settings', label: 'Edit sets', do: () => nav.page(Session, { id }) }, { icon: 'train', label: 'Do this workout again', do: async () => { await nav.back(); startWorkout({ id: w.routineId, name: w.name, exercises: w.exercises.map((e) => ({ exId: e.exId, reps: e.target, sets: e.sets.length })) }); } },
      { icon: 'copy', label: 'Save as routine', do: () => saveAsRoutine(w) }, { icon: 'trash', label: 'Delete workout', danger: true, do: del }] })} /><//>
    <div class="page-body"><p class="muted">${dayName(dayKey(w.startedAt), true)}</p><${Stats} w=${w} /><${Records} w=${w} /><${SetList} w=${w} /></div>`;
}

export function Train() {
  const [limit, setLimit] = useState(10);
  const history = workoutList(), today = dayKey(), monday = weekStart(today);
  const days = useMemo(() => new Set(history.map((w) => dayKey(w.startedAt))), [state.workouts]);
  const gymDays = [...Array(7)].filter((_, i) => days.has(addDays(monday, i))).length;
  const routines = Object.values(state.routines).sort((a, b) => a.order - b.order);
  const lastDone = (r) => history.find((w) => w.routineId === r.id);
  const del = (r) => { put('routines', r.id, null); toast('Routine deleted', { label: 'Undo', do: () => put('routines', r.id, r) }); };
  return html`<div class=${'tab' + (state.active ? ' has-banner' : '')}>
    <div class="tab-head"><h1>Train</h1></div>
    <div class="week" role="img" aria-label=${`${gymDays} training days this week`}>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => { const k = addDays(monday, i); return html`<div class=${(days.has(k) ? 'on ' : '') + (k === today ? 'now' : '')}><i>${days.has(k) && html`<${Icon} name="check" size=${18} />`}</i>${d}</div>`; })}</div>
    <div class="week-foot"><span class="tnum"><b>${gymDays}</b> of ${state.settings.gymDays} gym days</span><button class="link small" onClick=${() => openReport(gymDays ? monday : null)}>Weekly report</button></div>
    <button class="btn" onClick=${() => startWorkout()}><${Icon} name="plus" size=${20} />Log a workout</button>
    <section class="block"><div class="block-head"><h2>Routines</h2>${routines.length > 0 && html`<button class="link small" onClick=${() => nav.page(EditRoutine, {})}>New routine</button>`}</div>
      ${routines.length ? html`<div class="panel">${routines.map((r) => { const l = lastDone(r); return html`<div class="line" key=${r.id}><button class="line-main" onClick=${() => startWorkout(r)}><span><b>${r.name}</b><small>${r.exercises.map((e) => exercise(e.exId).name).join(', ')}</small><small>${l ? `Last done ${dayName(dayKey(l.startedAt)).toLowerCase()}` : 'Not done yet'}</small></span><span class="val">Start</span></button>
          <${IconBtn} icon="more" label=${`${r.name} options`} onClick=${() => nav.sheet(Menu, { title: r.name, items: [{ icon: 'settings', label: 'Edit routine', do: () => nav.page(EditRoutine, { routine: r }) }, { icon: 'trash', label: 'Delete routine', danger: true, do: () => del(r) }] })} /></div>`; })}</div>`
        : html`<div class="panel pad"><p>A routine is a workout you repeat. Start one and it shows what you lifted last time, set by set.</p><button class="btn" onClick=${() => nav.page(PlanPicker, {})}>Pick a starter plan</button><button class="btn quiet" onClick=${() => nav.page(EditRoutine, {})}>Build my own</button></div>`}
      ${routines.length > 0 && html`<button class="btn quiet" onClick=${() => nav.page(PlanPicker, {})}>Starter plans</button>`}</section>
    <section class="block"><h2>History</h2>${history.length ? html`<div class="panel">${history.slice(0, limit).map((w) => html`<div class="line" key=${w.id}><button class="line-main" onClick=${() => nav.page(WorkoutDetail, { id: w.id })}><span><b>${w.name}</b><small>${dayName(dayKey(w.startedAt))}, ${minutes(w)} min, ${countSets(w)} sets</small></span><${Icon} name="next" size=${18} /></button></div>`)}</div>
      ${history.length > limit && html`<button class="btn quiet" onClick=${() => setLimit(limit + 20)}>Show more</button>`}` : html`<div class="panel empty">Finished workouts show up here.</div>`}</section></div>`;
}
