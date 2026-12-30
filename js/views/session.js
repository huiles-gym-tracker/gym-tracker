import { html, useMemo, useEffect, useState } from '../lib.js';
import { lastSets, countSets } from '../calc.js';
import { state, put, setActive, exercise } from '../store.js';
import { nav } from '../nav.js';
import { Icon, IconBtn, PageHead, Confirm, Menu, NumInput, clock, toUnit, fromUnit, unit, setText, toast, useNow } from '../ui.js';
import { FitnessButton } from './steps.js';
import { PickExercises, blankSet, Stats, Records, SetList, saveAsRoutine } from './train.js';

const COLS = {
  weight: [['kg', () => unit(), 'Weight'], ['reps', () => 'Reps', 'Reps']],
  body: [['kg', () => `+${unit()}`, 'Added weight'], ['reps', () => 'Reps', 'Reps']],
  time: [['sec', () => 'Seconds', 'Seconds']],
  cardio: [['min', () => 'Min', 'Minutes'], ['km', () => 'km', 'Kilometres']],
};
const NEED = { weight: ['kg', 'reps'], body: ['reps'], time: ['sec'], cardio: ['min'] };

let audio; // must be created from a tap, or phones keep it muted
export const unlockAudio = () => { try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound available */ } };
export function restAlert() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  [0, 0.25, 0.5].forEach((d) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
    o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
  });
}
const Elapsed = ({ from }) => { const now = useNow(); return html`<span class="tnum muted">${clock((now - from) / 1000)}</span>`; };
function Rest({ rest }) {
  const now = useNow(250), left = Math.ceil((rest.end - now) / 1000);
  if (left <= 0) return null;
  const shift = (s) => setActive({ ...state.active, rest: { end: rest.end + s * 1000 } });
  return html`<div class="rest" role="timer" aria-label="Rest timer"><strong>${clock(left)}<small>rest</small></strong>
    <button onClick=${() => shift(-15)}>-15</button><button onClick=${() => shift(15)}>+15</button><button onClick=${() => setActive({ ...state.active, rest: null })}>Skip</button></div>`;
}

function ExerciseCard({ w, i, update, live }) {
  const ex = w.exercises[i], info = exercise(ex.exId), cols = COLS[info.type];
  const prev = useMemo(() => lastSets(Object.values(state.workouts), ex.exId, w.startedAt), [state.workouts, ex.exId]);
  const prevFor = (n) => { const warm = ex.sets[n].warm, idx = ex.sets.slice(0, n).filter((s) => s.warm === warm).length; return prev.filter((s) => !!s.warm === warm)[idx]; };
  // What an empty box suggests: same set last time, else the set just done, else the routine's rep target.
  const hint = (n, k) => prevFor(n)?.[k] ?? [...ex.sets.slice(0, n)].reverse().find((s) => s.done && !s.warm)?.[k]
    ?? ((k === 'reps' || k === 'sec' || k === 'min') && !ex.sets[n].warm ? parseInt(ex.target, 10) || null : null);
  const setEx = (patch) => update((o) => ({ ...o, exercises: o.exercises.map((e, j) => (j === i ? { ...e, ...patch(e) } : e)) }));
  const setSet = (n, patch) => setEx((e) => ({ sets: e.sets.map((s, j) => (j === n ? { ...s, ...patch } : s)) }));
  const move = (d) => update((o) => { const a = [...o.exercises]; [a[i], a[i + d]] = [a[i + d], a[i]]; return { ...o, exercises: a }; });
  const tick = (n) => {
    const s = ex.sets[n];
    if (s.done) return setSet(n, { done: false });
    const filled = {};
    for (const [k] of cols) if (s[k] == null && hint(n, k) != null) filled[k] = hint(n, k);
    const missing = NEED[info.type].find((k) => (filled[k] ?? s[k]) == null);
    if (missing) return toast(`Enter the ${{ kg: 'weight', reps: 'reps', sec: 'seconds', min: 'minutes' }[missing]} first`);
    setSet(n, { ...filled, done: true });
    if (live) { unlockAudio(); if (state.settings.restSec && info.type !== 'cardio') setActive({ ...state.active, rest: { end: Date.now() + state.settings.restSec * 1000 } }); }
  };
  const menu = () => nav.sheet(Menu, { title: info.name, items: [
    { icon: 'up', label: 'Move up', disabled: i === 0, do: () => move(-1) }, { icon: 'down', label: 'Move down', disabled: i === w.exercises.length - 1, do: () => move(1) },
    ex.sets.length > 1 && { icon: 'close', label: 'Remove last set', do: () => setEx((e) => ({ sets: e.sets.slice(0, -1) })) },
    { icon: 'trash', label: 'Remove exercise', danger: true, do: () => update((o) => ({ ...o, exercises: o.exercises.filter((_, j) => j !== i) })) }] });
  let nth = 0;
  return html`<section class="exercise"><div class="exercise-head"><h3>${info.name}</h3><${IconBtn} icon="more" label=${`${info.name} options`} onClick=${menu} /></div>
    <table class="sets"><colgroup><col style="width:48px" /><col />${cols.map(() => html`<col style=${{ width: cols.length > 1 ? '23%' : '34%' }} />`)}<col style="width:54px" /></colgroup>
      <thead><tr><th>Set</th><th>Last time</th>${cols.map((c) => html`<th>${c[1]()}</th>`)}<th>Done</th></tr></thead>
      <tbody>${ex.sets.map((s, n) => { const p = prevFor(n), no = s.warm ? 'Warm' : ++nth; return html`<tr key=${n} class=${s.done ? 'done' : ''}>
        <td><button class=${'set-n' + (s.warm ? ' warm' : '')} title="Switch between working set and warm-up" aria-label=${s.warm ? 'Warm-up set. Make it a working set' : `Set ${no}. Make it a warm-up`} onClick=${() => setSet(n, { warm: !s.warm })}>${no}</button></td>
        <td class="prev tnum">${p ? setText(info.type, p) : 'none'}</td>
        ${cols.map(([k, , label]) => { const c = k === 'kg' ? toUnit : (x) => x, back = k === 'kg' ? fromUnit : (x) => (x == null ? null : k === 'reps' || k === 'sec' ? Math.round(x) : x), h = hint(n, k);
          return html`<td><${NumInput} aria-label=${`${label}, set ${no}`} value=${c(s[k])} digits=${k === 'kg' && unit() === 'lb' ? 1 : 2} placeholder=${h == null ? '' : String(Math.round(c(h) * 100) / 100)} onChange=${(v) => setSet(n, { [k]: back(v) })} /></td>`; })}
        <td><button class="tick-btn" aria-pressed=${s.done} aria-label=${`Set ${no} done`} onClick=${() => tick(n)}><${Icon} name="check" /></button></td></tr>`; })}</tbody></table>
    <button class="btn quiet slim wide" onClick=${() => setEx((e) => ({ sets: [...e.sets, blankSet()] }))}>Add set</button></section>`;
}

function Summary({ id }) {
  const w = state.workouts[id], [saved, setSaved] = useState(!!w.routineId);
  return html`<${PageHead} title="Workout done" /><div class="page-body"><h2>${w.name}</h2><${Stats} w=${w} /><${FitnessButton} w=${w} /><${Records} w=${w} /><${SetList} w=${w} />
    <div class="actions">${!saved && html`<button class="btn quiet" onClick=${() => { saveAsRoutine(w); setSaved(true); }}>Save as routine</button>`}<button class="btn" onClick=${() => nav.back()}>Close</button></div></div>`;
}
const prune = (w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length) });

// Runs the live workout, or edits a finished one when given its id.
export function Session({ id }) {
  const live = !id, w = live ? state.active : state.workouts[id];
  useEffect(() => { // keep the screen on between sets
    if (!live || !navigator.wakeLock) return;
    let lock, off = false;
    const get = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').then((l) => { if (off) l.release(); else lock = l; }).catch(() => {});
    get(); document.addEventListener('visibilitychange', get);
    return () => { off = true; lock?.release(); document.removeEventListener('visibilitychange', get); };
  }, []);
  if (!w) return null;
  const update = (f) => (live ? setActive(f(state.active)) : put('workouts', id, f(state.workouts[id])));
  const finish = () => {
    if (!w.exercises.some((e) => e.sets.some((s) => s.done))) return toast('Tick off at least one set first');
    if (!live) { put('workouts', id, prune(w)); return nav.back(); }
    const { rest, ...rec } = prune(state.active), done = { ...rec, name: w.name.trim() || 'Workout', finishedAt: Date.now() };
    const save = () => { put('workouts', done.id, done); setActive(null); nav.swap(Summary, { id: done.id }); };
    const open = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    if (open) nav.sheet(Confirm, { title: 'Finish now?', body: `${open} ${open === 1 ? 'set is' : 'sets are'} not ticked off and won't be saved.`, action: 'Finish workout', onYes: save }); else save();
  };
  const discard = () => nav.sheet(Confirm, { title: 'Discard this workout?', body: `${countSets(w)} finished sets will be lost.`, action: 'Discard', danger: true, onYes: async () => { await nav.back(); setActive(null); } });
  return html`<${PageHead} title=${live ? html`<${Elapsed} from=${w.startedAt} />` : 'Edit workout'}><button class="btn slim" onClick=${finish}>${live ? 'Finish' : 'Done'}</button><//>
    <div class="page-body" style="gap:14px"><input class="title-input" aria-label="Workout name" maxlength="50" value=${w.name} onInput=${(e) => { const name = e.target.value; update((o) => ({ ...o, name })); }} />
      ${w.exercises.map((e, i) => html`<${ExerciseCard} key=${e.exId + ':' + w.exercises.slice(0, i).filter((x) => x.exId === e.exId).length} w=${w} i=${i} update=${update} live=${live} />`)}
      <button class="btn quiet" onClick=${() => nav.page(PickExercises, { onPick: (ids) => update((o) => ({ ...o, exercises: [...o.exercises, ...ids.map((exId) => ({ exId, sets: [blankSet()] }))] })) })}><${Icon} name="plus" size=${20} />Add exercises</button>
      ${live && html`<button class="link is-danger" style="text-align:center" onClick=${discard}>Discard workout</button>`}</div>
    ${live && w.rest && html`<${Rest} rest=${w.rest} />`}`;
}
