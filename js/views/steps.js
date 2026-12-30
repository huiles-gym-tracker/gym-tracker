import { html, useState } from '../lib.js';
import { dayKey, parseSteps, mergeSteps } from '../calc.js';
import { state, put, putMany, setSettings } from '../store.js';
import { nav } from '../nav.js';
import { isIOS, pending, stepsLink, workoutLink, openLink, STEPS_SHORTCUT, WORKOUT_SHORTCUT } from '../health.js';
import { Icon, PageHead, SheetHead, Field, NumInput, num, dayName, toast } from '../ui.js';

export function LogSteps({ date = dayKey() }) {
  const [d, setD] = useState(date), [count, set] = useState(state.steps[date]?.count ?? null), had = state.steps[d];
  const save = async (e) => {
    e.preventDefault();
    if (count == null || count > 200000) return toast('Enter a step count up to 200,000');
    put('steps', d, { count: Math.round(count), src: 'manual' }); await nav.back(); toast('Steps saved');
  };
  return html`<${SheetHead} title="Steps" /><form class="stack" onSubmit=${save}>
    <div class="row2"><${Field} label="Steps"><${NumInput} value=${count} digits=${0} onChange=${set} /><//>
      <${Field} label="Date"><input type="date" max=${dayKey()} value=${d} onChange=${(e) => { if (e.target.value) { setD(e.target.value); set(state.steps[e.target.value]?.count ?? null); } }} /><//></div>
    <div class="actions">${had && html`<button type="button" class="btn quiet" onClick=${async () => { await nav.back(); put('steps', d, null); toast('Steps deleted', { label: 'Undo', do: () => put('steps', d, had) }); }}>Delete</button>`}<button class="btn">Save</button></div></form>`;
}

function importSteps(text) {
  const found = parseSteps(text), days = Object.keys(found).length;
  if (!days) return null;
  putMany('steps', mergeSteps(state.steps, found));
  pending.clear();
  setSettings({ healthSteps: true });
  const today = found[dayKey()];
  return `Synced ${days} ${days === 1 ? 'day' : 'days'}. ${today == null ? 'Nothing for today yet.' : `Today: ${num(today)} steps`}`;
}
export function SyncSteps() {
  const [msg, setMsg] = useState(null), [box, setBox] = useState(false);
  const take = async (text) => {
    const done = importSteps(text);
    if (done) { await nav.back(); toast(done); } else setMsg('The clipboard has no step counts in it. Run the shortcut, then paste again.');
  };
  const paste = async () => {
    let text;
    try { text = await navigator.clipboard.readText(); } catch { setBox(true); return setMsg('Paste into the box below instead.'); }
    take(text);
  };
  return html`<${SheetHead} title="Sync steps" sub="From Apple Health, using your shortcut" />
    <ol class="steps-list"><li>Run the shortcut. It copies your daily totals.</li><li>Come back here and paste them.</li></ol>
    ${msg && html`<p class="note" role="status">${msg}</p>`}
    ${box && html`<${Field} label="Paste here"><input autocomplete="off" onPaste=${(e) => { e.preventDefault(); take(e.clipboardData.getData('text')); }} /><//>`}
    <div class="actions"><button class="btn quiet" onClick=${() => { pending.set(); openLink(stepsLink()); }}>Run shortcut</button><button class="btn" onClick=${paste}>Paste steps</button></div>
    <button class="link" onClick=${async () => { await nav.back(); nav.page(HealthSetup, {}); }}>Shortcut not working? See the setup</button>`;
}
export const syncOrSetup = () => (state.settings.healthSteps ? nav.sheet(SyncSteps, {}) : nav.page(HealthSetup, {}));

export function StepsRow({ date }) {
  const n = state.steps[date]?.count, goal = state.settings.stepGoal;
  return html`<div class="panel steps-row"><button class="line-main" onClick=${() => nav.sheet(LogSteps, { date })}>
      <span class="steps-figure"><span class="name">Steps</span><span class="amt">${n == null ? html`<small>Tap to add</small>` : html`${num(n)}<small> / ${num(goal)}</small>`}</span>
        <span class="meter ink"><i style=${{ width: Math.min(100, ((n ?? 0) / Math.max(1, goal)) * 100) + '%' }}></i></span></span></button>
    ${isIOS && html`<button class="btn quiet slim" onClick=${syncOrSetup}>Sync</button>`}</div>`;
}

export function HealthSetup() {
  const make = html`<button class="btn quiet" disabled=${!isIOS} onClick=${() => openLink('shortcuts://create-shortcut')}>New shortcut</button>`;
  const test = { startedAt: Date.now() - 60000, finishedAt: Date.now() };
  return html`<${PageHead} title="Apple Health and Fitness" /><div class="page-body">
    <p>Apple only lets App Store apps read Health directly. Its free Shortcuts app can do it for this one. You build each shortcut once.</p>
    ${!isIOS && html`<p class="note">This part works on an iPhone. Open Gym Tracker there to set it up.</p>`}
    <section class="panel pad"><div><h2>Steps</h2><p class="muted small">Brings in the last 7 days each time you sync.</p></div>
      <ol class="steps-list">
        <li>Create a shortcut named <b>${STEPS_SHORTCUT}</b>. The name must match exactly.</li>
        <li>Add <b>Find Health Samples</b>. Set Type to <b>Steps</b>, Start Date to <b>is in the last 7 days</b>, and Group by to <b>Day</b>.</li>
        <li>Add <b>Repeat with Each</b>. It should use the Health Samples from the action above.</li>
        <li>Inside the repeat, add <b>Text</b>. Insert the variable <b>Repeat Item</b>, type a space, then insert <b>Repeat Item</b> again.</li>
        <li>Tap the first Repeat Item and choose <b>Start Date</b>, with Date Format <b>ISO 8601</b>. Tap the second and choose <b>Value</b>.</li>
        <li>After End Repeat, add <b>Combine Text</b>, joining Repeat Results with <b>New Lines</b>.</li>
        <li>Add <b>Copy to Clipboard</b>.</li>
      </ol>
      <p class="muted small">The first run asks to read your steps. Allow it. Then compare today's number with the Health app: if it is too high, add a filter in Find Health Samples so Source is only your watch or only your iPhone.</p>
      <div class="actions">${make}<button class="btn" onClick=${() => nav.sheet(SyncSteps, {})}>Try the sync</button></div></section>
    <section class="panel pad"><div><h2>Workouts in Apple Fitness</h2><p class="muted small">Optional. Skip it if you already record gym sessions on an Apple Watch, or they will count twice.</p></div>
      <ol class="steps-list">
        <li>Create a shortcut named <b>${WORKOUT_SHORTCUT}</b>.</li>
        <li>Add <b>Get Dictionary from Input</b>, using <b>Shortcut Input</b>.</li>
        <li>Add <b>Get Dictionary Value</b> for the key <b>start</b>.</li>
        <li>Add another <b>Get Dictionary Value</b> for the key <b>minutes</b>, reading from the same Dictionary.</li>
        <li>Add <b>Log Workout</b>. Choose <b>Traditional Strength Training</b>, set Date to the start value and Duration to the minutes value, in <b>minutes</b>. Leave calories and distance empty.</li>
      </ol>
      <div class="actions">${make}<button class="btn quiet" disabled=${!isIOS} onClick=${() => openLink(workoutLink(test))}>Test it</button></div>
      <button class="btn" onClick=${() => { const on = !state.settings.healthWorkouts; setSettings({ healthWorkouts: on }); toast(on ? 'Finished workouts now offer Add to Apple Fitness' : 'Turned off'); }}>${state.settings.healthWorkouts ? 'Turn off the Fitness button' : 'Show a Fitness button after workouts'}</button></section></div>`;
}
export const FitnessButton = ({ w }) => isIOS && state.settings.healthWorkouts && html`<button class="btn quiet" onClick=${() => openLink(workoutLink(w))}><${Icon} name="train" size=${20} />Add to Apple Fitness</button>`;
