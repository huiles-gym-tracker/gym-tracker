// All data lives in this browser (IndexedDB). Everything is loaded into memory at start-up
// and each change writes only the record it touched.
import { useState, useEffect } from './lib.js';
import { dayKey } from './calc.js';
import { EXERCISES } from './exercises.js';

const DEFAULTS = {
  units: 'kg', theme: 'auto', restSec: 90, onboarded: false, lastBackup: null, profile: null,
  goals: { kcal: 2200, protein: 140, carbs: 240, fat: 70 }, stepGoal: 8000, gymDays: 3, dailyBackup: true, backupShortcut: false, weeklyReport: true, lastReport: null, healthSteps: false, healthWorkouts: false,
};
export const state = { settings: { ...DEFAULTS }, days: {}, weights: {}, steps: {}, workouts: {}, routines: {}, foods: {}, exercises: {}, active: null };
const COLLECTIONS = ['days', 'weights', 'steps', 'workouts', 'routines', 'foods', 'exercises'];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const subs = new Set();
const emit = () => subs.forEach((f) => f());
export function useStore() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => subs.delete(f); }, []);
  return state;
}
let onError = () => {};
export const setErrorHandler = (f) => { onError = f; };

/* ---------- database ---------- */
let db;
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('gym-tracker', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
function write(work) {
  return new Promise((ok, no) => {
    const t = db.transaction('kv', 'readwrite');
    work(t.objectStore('kv'));
    t.oncomplete = ok;
    t.onerror = t.onabort = () => no(t.error);
  }).catch((e) => { console.error(e); onError(); throw e; });
}
const save = (key, value) => write((s) => (value == null ? s.delete(key) : s.put(value, key))).catch(() => {});

function hydrate(pairs) {
  for (const c of COLLECTIONS) state[c] = {};
  state.settings = { ...DEFAULTS }; state.active = null;
  for (const [key, value] of pairs) {
    const i = key.indexOf(':');
    if (i < 0) state[key] = key === 'settings' ? { ...DEFAULTS, ...value } : value;
    else if (COLLECTIONS.includes(key.slice(0, i))) state[key.slice(0, i)][key.slice(i + 1)] = value;
  }
}
export async function load() {
  db = await open();
  const s = db.transaction('kv').objectStore('kv');
  const get = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const [keys, values] = await Promise.all([get(s.getAllKeys()), get(s.getAll())]);
  hydrate(keys.map((k, i) => [k, values[i]]));
  navigator.storage?.persist?.().catch(() => {});
}

/* ---------- changes ---------- */
export function put(collection, id, value) {
  const next = { ...state[collection] };
  if (value == null) delete next[id]; else next[id] = value;
  state[collection] = next;
  save(`${collection}:${id}`, value);
  emit();
}
export function putMany(collection, values) {
  state[collection] = { ...state[collection], ...values };
  write((s) => { for (const [id, v] of Object.entries(values)) s.put(v, `${collection}:${id}`); }).catch(() => {});
  emit();
}
export function setSettings(patch) { state.settings = { ...state.settings, ...patch }; save('settings', state.settings); emit(); }
export function setActive(w) { state.active = w; save('active', w); emit(); }

export const entriesFor = (key) => state.days[key]?.entries ?? [];
const setEntries = (key, entries) => put('days', key, entries.length ? { entries } : null);
export function addEntries(key, list) {
  const added = list.map((e) => ({ ...e, id: uid(), at: Date.now() }));
  setEntries(key, [...entriesFor(key), ...added]);
  return () => setEntries(key, entriesFor(key).filter((e) => !added.some((a) => a.id === e.id)));
}
export const updateEntry = (key, id, patch) => setEntries(key, entriesFor(key).map((e) => (e.id === id ? { ...e, ...patch } : e)));
export function removeEntry(key, id) {
  const before = entriesFor(key), i = before.findIndex((e) => e.id === id), gone = before[i];
  setEntries(key, before.filter((e) => e.id !== id));
  return () => { const now = [...entriesFor(key)]; now.splice(i, 0, gone); setEntries(key, now); };
}

/* ---------- lookups ---------- */
export const exercise = (id) => state.exercises[id] ?? EXERCISES[id] ?? { id, name: 'Deleted exercise', muscle: 'Other', type: 'weight' };
export const allExercises = () => [...Object.values(EXERCISES), ...Object.values(state.exercises)].sort((a, b) => a.name.localeCompare(b.name));
export const workoutList = () => Object.values(state.workouts).sort((a, b) => b.startedAt - a.startedAt);
export function latestWeight() { const k = Object.keys(state.weights).sort().pop(); return k ? { key: k, kg: state.weights[k].kg } : null; }

// Foods eaten in the last 90 days, most often eaten first, with the portion used last time.
export function recentFoods() {
  const seen = new Map();
  for (const key of Object.keys(state.days).sort().reverse().slice(0, 90)) {
    for (const e of [...state.days[key].entries].reverse()) {
      if (!e.per100) continue;
      const hit = seen.get(e.foodId);
      if (hit) hit.count++; else seen.set(e.foodId, { entry: e, count: 1, key });
    }
  }
  return [...seen.values()].sort((a, b) => b.count - a.count || (a.key < b.key ? 1 : -1));
}

/* ---------- backup ---------- */
export function exportData() {
  const data = { settings: state.settings };
  if (state.active) data.active = state.active;
  for (const c of COLLECTIONS) for (const [id, v] of Object.entries(state[c])) data[`${c}:${id}`] = v;
  return JSON.stringify({ app: 'gym-tracker', version: 1, exported: dayKey(), data });
}
export function readBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error('That file is not a backup from this app.'); }
  if (file?.app !== 'gym-tracker' || typeof file.data !== 'object' || !file.data) throw new Error('That file is not a backup from this app.');
  if (file.version > 1) throw new Error('This backup was made by a newer version of the app. Update the app first.');
  const ok = (k, v) => v && typeof v === 'object' && (k === 'settings' || k === 'active' || COLLECTIONS.includes(k.split(':')[0]))
    && (!k.startsWith('days:') || Array.isArray(v.entries))
    && (!(k.startsWith('workouts:') || k.startsWith('routines:') || k === 'active') || Array.isArray(v.exercises));
  if (!Object.entries(file.data).every(([k, v]) => ok(k, v))) throw new Error('This backup is damaged, so nothing was changed.');
  const n = (c) => Object.keys(file.data).filter((k) => k.startsWith(c + ':')).length;
  return { data: file.data, exported: file.exported, days: n('days'), workouts: n('workouts') };
}
export async function replaceAll(data) {
  await write((s) => { s.clear(); for (const [k, v] of Object.entries(data)) s.put(v, k); });
  hydrate(Object.entries(data));
  emit();
}
