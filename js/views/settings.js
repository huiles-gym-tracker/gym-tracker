import { html, useState } from '../lib.js';
import { suggestGoals, dayKey, ACTIVITY, LB } from '../calc.js';
import { state, setSettings, put, latestWeight, readBackup, replaceAll } from '../store.js';
import { nav } from '../nav.js';
import { isIOS, BACKUP_SHORTCUT, openLink } from '../health.js';
import { saveBackup } from '../backup.js';
import { openReport } from './report.js';
import { HealthSetup } from './steps.js';
import { Field, NumInput, Seg, PageHead, Confirm, num, unit, toUnit, fromUnit, dayName, toast } from '../ui.js';

const ACT = { low: 'Mostly sitting, little exercise', light: 'Exercise 1 to 3 days a week', moderate: 'Exercise 3 to 5 days a week', high: 'Hard exercise 6 or 7 days a week' };
const macroKcal = (g) => 4 * (g.protein || 0) + 4 * (g.carbs || 0) + 9 * (g.fat || 0);

export function GoalFields({ g, set }) {
  const up = (k) => (v) => set({ ...g, [k]: v }), diff = macroKcal(g) - (g.kcal || 0);
  return html`<div class="stack"><${Field} label="Calories" suffix="kcal"><${NumInput} value=${g.kcal} digits=${0} onChange=${up('kcal')} /><//>
    <div class="row3">${[['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']].map(([k, n]) => html`<${Field} label=${n} suffix="g"><${NumInput} value=${g[k]} digits=${0} onChange=${up(k)} /><//>`)}</div>
    ${g.kcal > 0 && Math.abs(diff) > g.kcal * 0.05 && html`<p class="hint">These macros add up to ${num(macroKcal(g))} kcal, ${num(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the calorie goal.</p>`}</div>`;
}
export const validGoals = (g) => g.kcal >= 500 && g.protein != null && g.carbs != null && g.fat != null;

export function Calculator({ onResult, action }) {
  const [v, set] = useState(() => ({ sex: null, age: null, heightCm: null, activity: 'light', aim: 'maintain', ...state.settings.profile, weightKg: latestWeight()?.kg ?? null }));
  const up = (k) => (x) => set((o) => ({ ...o, [k]: x })), lb = unit() === 'lb', inches = v.heightCm == null ? null : v.heightCm / 2.54;
  const [ft, setFt] = useState(inches == null ? null : Math.floor(Math.round(inches) / 12)), [inch, setInch] = useState(inches == null ? null : Math.round(inches) % 12);
  const imperial = (f, i) => { setFt(f); setInch(i); up('heightCm')(f ? (f * 12 + (i || 0)) * 2.54 : null); };
  const go = (e) => {
    e.preventDefault();
    if (!v.sex) return toast('Choose male or female for the formula');
    if (!(v.age >= 13 && v.age <= 100)) return toast('Enter an age between 13 and 100');
    if (!(v.heightCm >= 120 && v.heightCm <= 230)) return toast('Check the height');
    if (!(v.weightKg >= 30 && v.weightKg <= 300)) return toast('Check the weight');
    const { weightKg, ...profile } = v;
    if (Math.abs((latestWeight()?.kg ?? 0) - weightKg) > 0.05) put('weights', dayKey(), { kg: weightKg });
    onResult(suggestGoals(v), profile);
  };
  return html`<form class="stack" style="gap:18px" onSubmit=${go}>
    <${Seg} label="Units" value=${unit()} options=${[['kg', 'kg and cm'], ['lb', 'lb and feet']]} onChange=${(units) => setSettings({ units })} />
    <div class="block"><span class="field-label">Sex, used by the energy formula</span><${Seg} label="Sex" value=${v.sex} options=${[['male', 'Male'], ['female', 'Female']]} onChange=${up('sex')} /></div>
    <div class="row2"><${Field} label="Age" suffix="years"><${NumInput} value=${v.age} digits=${0} onChange=${up('age')} /><//><${Field} label="Weight" suffix=${unit()}><${NumInput} value=${toUnit(v.weightKg)} digits=${1} onChange=${(x) => up('weightKg')(fromUnit(x))} /><//></div>
    ${lb ? html`<div class="row2"><${Field} label="Height" suffix="ft"><${NumInput} value=${ft} digits=${0} onChange=${(x) => imperial(x, inch)} /><//><${Field} label="Inches" suffix="in"><${NumInput} value=${inch} digits=${0} onChange=${(x) => imperial(ft, x)} /><//></div>`
      : html`<${Field} label="Height" suffix="cm"><${NumInput} value=${v.heightCm} digits=${0} onChange=${up('heightCm')} /><//>`}
    <${Field} label="Activity"><select value=${v.activity} onChange=${(e) => up('activity')(e.target.value)}>${Object.keys(ACTIVITY).map((k) => html`<option value=${k}>${ACT[k]}</option>`)}</select><//>
    <div class="block"><span class="field-label">Aim</span><${Seg} label="Aim" value=${v.aim} options=${[['lose', 'Lose fat'], ['maintain', 'Maintain'], ['gain', 'Build muscle']]} onChange=${up('aim')} /></div>
    <button class="btn">${action}</button></form>`;
}
export function GoalReview({ result, g, set }) {
  return html`<p>${result.minor ? `This is about what your body uses in a day. Under 18, the app doesn't suggest eating less or more than that, because you are still growing.` : `Your body uses about ${num(result.maintain)} kcal a day. This is an estimate: if your weight trend isn't moving the way you want after two or three weeks, adjust the calories by 100 to 200.`}</p><${GoalFields} g=${g} set=${set} />`;
}
function Goals() {
  const [g, set] = useState(state.settings.goals), [calc, setCalc] = useState(false), [res, setRes] = useState(null);
  const save = async () => { if (!validGoals(g)) return toast('Fill in all four numbers'); setSettings({ goals: g }); await nav.back(); toast('Goals saved'); };
  return html`<${PageHead} title="Daily goals" /><div class="page-body">
    ${calc ? html`<${Calculator} action="Calculate" onResult=${(r, profile) => { setSettings({ profile }); setRes(r); set(r.goals); setCalc(false); }} />`
      : html`${res ? html`<${GoalReview} result=${res} g=${g} set=${set} />` : html`<${GoalFields} g=${g} set=${set} />`}<button class="btn" onClick=${save}>Save goals</button><button class="btn quiet" onClick=${() => setCalc(true)}>Calculate from my stats</button>`}</div>`;
}

let installEvent = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;

const backup = () => saveBackup().then((m) => m && toast(m)).catch(() => toast('The backup could not be saved'));
async function restore(e) {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const b = readBackup(await file.text());
    nav.sheet(Confirm, { title: 'Replace everything on this device?', body: `The backup from ${b.exported} has ${b.days} days of food and ${b.workouts} workouts. What is in the app now will be overwritten.`, action: 'Restore backup', danger: true,
      onYes: () => replaceAll(b.data).then(() => toast('Backup restored')).catch(() => toast('Restoring failed. Your data was not changed.')) });
  } catch (err) { toast(err.message); }
}
function BackupSetup() {
  return html`<${PageHead} title="Backup shortcut" /><div class="page-body"><p>With this shortcut, the daily backup goes straight to Files without asking where. You still start it with one tap, because iPhones don't let web apps save files on their own.</p>
    <section class="panel pad"><ol class="steps-list"><li>Create a shortcut named <b>${BACKUP_SHORTCUT}</b>.</li><li>Add <b>Text</b> and insert the variable <b>Shortcut Input</b>.</li>
      <li>Add <b>Save File</b>, using that Text. Turn off <b>Ask Where to Save</b> and pick a folder.</li>
      <li>In Subpath, type <b>gym-tracker-</b>, insert <b>Current Date</b> with Date Format <b>ISO 8601</b> and no time, then type <b>.txt</b>.</li><li>Turn on <b>Overwrite If File Exists</b>.</li></ol>
      <div class="actions"><button class="btn quiet" onClick=${() => openLink('shortcuts://create-shortcut')}>New shortcut</button><button class="btn" onClick=${() => { const on = !state.settings.backupShortcut; setSettings({ backupShortcut: on }); toast(on ? 'Backups now use the shortcut' : 'Backups use the share menu again'); }}>${state.settings.backupShortcut ? 'Stop using it' : 'Use the shortcut'}</button></div></section>
    <p class="muted small">After the first backup, open Files and check that the file is there.</p></div>`;
}
export function Settings() {
  const s = state.settings, g = s.goals;
  return html`<div class=${'tab' + (state.active ? ' has-banner' : '')}><div class="tab-head"><h1>Settings</h1></div>
    <section class="block"><div class="block-head"><h2>Daily goals</h2><button class="link small" onClick=${() => nav.page(Goals, {})}>Change</button></div>
      <div class="panel pad"><p class="tnum">${num(g.kcal)} kcal, with ${num(g.protein)} g protein, ${num(g.carbs)} g carbs and ${num(g.fat)} g fat</p></div></section>
    <section class="block"><h2>Gym week</h2><div class="panel pad"><div class="block"><span class="field-label">Gym days I aim for</span><${Seg} label="Gym days a week" value=${s.gymDays} options=${[1, 2, 3, 4, 5, 6, 7].map((n) => [n, String(n)])} onChange=${(gymDays) => setSettings({ gymDays })} /></div>
      <div class="block"><span class="field-label">Show my report every Monday</span><${Seg} label="Weekly report" value=${s.weeklyReport} options=${[[true, 'On'], [false, 'Off']]} onChange=${(weeklyReport) => setSettings({ weeklyReport })} /></div>
      <button class="btn quiet" onClick=${() => openReport()}>Open last week's report</button></div></section>
    <section class="block"><h2>Steps</h2><div class="panel pad"><${Field} label="Daily step goal" suffix="steps"><${NumInput} value=${s.stepGoal} digits=${0} onChange=${(v) => v >= 100 && v <= 100000 && setSettings({ stepGoal: Math.round(v) })} /><//>
      <button class="btn quiet" onClick=${() => nav.page(HealthSetup, {})}>Connect Apple Health and Fitness</button></div></section>
    <section class="block"><h2>Preferences</h2><div class="panel pad">
      <div class="block"><span class="field-label">Weights in</span><${Seg} label="Units" value=${s.units} options=${[['kg', 'Kilograms'], ['lb', 'Pounds']]} onChange=${(units) => setSettings({ units })} /></div>
      <div class="block"><span class="field-label">Rest timer after each set</span><${Seg} label="Rest timer" value=${s.restSec} options=${[[0, 'Off'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00']]} onChange=${(restSec) => setSettings({ restSec })} /></div>
      <div class="block"><span class="field-label">Appearance</span><${Seg} label="Appearance" value=${s.theme} options=${[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']]} onChange=${(theme) => setSettings({ theme })} /></div></div></section>
    ${!installed() && html`<section class="block"><h2>Install on your phone</h2><div class="panel pad"><p>${isIOS ? 'In Safari, tap Share, then Add to Home Screen. Do this before you start logging, because the installed app keeps its own data.' : installEvent ? 'Install it to open full screen and work offline.' : 'On Android, open the browser menu and choose Add to Home screen. On iPhone, open this page in Safari, tap Share, then Add to Home Screen.'}</p>
      ${installEvent && html`<button class="btn" onClick=${() => { installEvent.prompt(); installEvent = null; }}>Install app</button>`}</div></section>`}
    <section class="block"><h2>Your data</h2><div class="panel pad"><p>Everything is stored only on this device. If you lose the phone or clear the browser's data, it's gone, so save a backup now and then.</p>
      <p class="muted small">${s.lastBackup ? `Last backup: ${dayName(s.lastBackup).toLowerCase()}` : 'No backup yet'}</p>
      <div class="block"><span class="field-label">${isIOS ? 'Remind me to save one every day' : 'Save one to Downloads every day'}</span><${Seg} label="Daily backup" value=${s.dailyBackup} options=${[[true, 'On'], [false, 'Off']]} onChange=${(dailyBackup) => setSettings({ dailyBackup })} /></div>
      ${isIOS && html`<button class="link" onClick=${() => nav.page(BackupSetup, {})}>Skip the folder picker with a shortcut</button>`}
      <div class="actions"><button class="btn quiet" onClick=${() => document.getElementById('restore').click()}>Restore</button><button class="btn" onClick=${backup}>Save backup</button></div>
      <input id="restore" type="file" accept="application/json,.json,text/plain,.txt" hidden onChange=${restore} />
      <p class="muted small">When you search or scan a product, only that search text or barcode number is sent to Open Food Facts, the free database that supplies product data (Open Database License).</p></div></section></div>`;
}
