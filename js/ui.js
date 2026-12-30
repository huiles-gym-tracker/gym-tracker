import { html, useState, useEffect, useRef } from './lib.js';
import { parseNum, round, LB, dayKey, addDays, keyToDate } from './calc.js';
import { nav } from './nav.js';
import { state } from './store.js';

/* ---------- formatting ---------- */
export const num = (n, d = 0) => round(n || 0, d).toLocaleString('en-US', { maximumFractionDigits: d });
export const plain = (n, d = 2) => String(round(n, d));
export const unit = () => state.settings.units;
export const toUnit = (kg) => (kg == null ? null : unit() === 'lb' ? kg * LB : kg);
export const fromUnit = (v) => (v == null ? null : unit() === 'lb' ? v / LB : v);
export const load = (kg, d = unit() === 'lb' ? 1 : 2) => num(toUnit(kg), d);
export function dayName(key, long) {
  const today = dayKey();
  if (key === today) return 'Today';
  if (key === addDays(today, -1)) return 'Yesterday';
  if (key === addDays(today, 1)) return 'Tomorrow';
  const d = keyToDate(key), y = d.getFullYear() !== new Date().getFullYear();
  return d.toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: 'short', ...(y && { year: 'numeric' }) });
}
export const shortDate = (key) => keyToDate(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export function clock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
export function setText(type, s) {
  if (type === 'time') return clock(s.sec || 0);
  if (type === 'cardio') return `${num(s.min, 1)} min${s.km ? `, ${num(s.km, 2)} km` : ''}`;
  if (type === 'body') return `${s.reps || 0} reps${s.kg ? ` +${load(s.kg)}` : ''}`;
  return `${load(s.kg)} × ${s.reps || 0}`;
}
// "70 kg: 10, 9, 8" for sets that share a weight.
export function setsText(type, sets) {
  if (type === 'time' || type === 'cardio') return sets.map((s) => setText(type, s)).join(', ');
  const groups = [];
  for (const s of sets) { const g = groups.at(-1); if (g && g.kg === (s.kg || 0)) g.reps.push(s.reps || 0); else groups.push({ kg: s.kg || 0, reps: [s.reps || 0] }); }
  return groups.map((g) => (type === 'body' ? (g.kg ? `+${load(g.kg)} ${unit()}: ` : '') : `${load(g.kg)} ${unit()}: `) + g.reps.join(', ') + (type === 'body' && !g.kg ? ' reps' : '')).join('; ');
}
export function bestText(type, v) {
  return { weight: () => `${load(v, 1)} ${unit()}`, body: () => `${v} reps`, time: () => clock(v), cardio: () => `${num(v, 1)} min` }[type]();
}

export const portionName = ({ qty, label }) => (qty === 1 ? `1 ${label}` : `${num(qty, 2)} × ${label}`);

/* ---------- icons (24px, stroked) ---------- */
const PATHS = {
  food: 'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 1-3 3.500-3 6.500S15 14 17 14m0-11v18',
  train: 'M2 12h2m16 0h2M8 12h8M4 8.500v7M20 8.500v7M7.500 5.500v13M16.500 5.500v13',
  progress: 'M4 4v16h16M8 15l4-5 3 3 5-7',
  settings: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.500 4.500v5M8.500 14.500v5',
  plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500', close: 'M6 6l12 12M18 6L6 18',
  more: 'M5 12h.01M12 12h.01M19 12h.01', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8.500v7M12 8.500v7M16 8.500v7', search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
};
export const Icon = ({ name, size = 22 }) => html`<svg class=${'icon i-' + name} width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true"><path d=${PATHS[name]} /></svg>`;

/* ---------- controls ---------- */
export const IconBtn = ({ icon, label, ...rest }) => html`<button type="button" class="icon-btn" aria-label=${label} title=${label} ...${rest}><${Icon} name=${icon} /></button>`;

// Text input with a decimal keypad. Keeps what was typed while focused, so "82," is not erased mid-entry.
export function NumInput({ value, onChange, digits = 2, class: cls = '', ...rest }) {
  const [text, setText] = useState(null);
  const shown = text ?? (value == null ? '' : plain(value, digits));
  return html`<input type="text" inputmode="decimal" autocomplete="off" class=${'num ' + cls} value=${shown}
    onFocus=${(e) => { setText(shown); e.target.select(); }}
    onInput=${(e) => { setText(e.target.value); onChange(parseNum(e.target.value)); }}
    onBlur=${() => setText(null)} ...${rest} />`;
}
export const Field = ({ label, suffix, hint, children }) => html`<label class="field"><span class="field-label">${label}</span>
  <span class="field-box">${children}${suffix && html`<span class="suffix">${suffix}</span>`}</span>${hint && html`<span class="hint">${hint}</span>`}</label>`;
export const Seg = ({ value, options, onChange, label }) => html`<div class="seg" role="group" aria-label=${label}>
  ${options.map(([v, text]) => html`<button type="button" aria-pressed=${v === value} onClick=${() => onChange(v)}>${text}</button>`)}</div>`;

export function PageHead({ title, onBack = () => nav.back(), children }) {
  return html`<header class="page-head"><${IconBtn} icon="back" label="Back" onClick=${onBack} /><h1>${title}</h1><div class="head-actions">${children}</div></header>`;
}
export const SheetHead = ({ title, sub }) => html`<header class="sheet-head"><div><h2>${title}</h2>${sub && html`<p>${sub}</p>`}</div><${IconBtn} icon="close" label="Close" onClick=${() => nav.back()} /></header>`;

/* ---------- ready-made sheets ---------- */
export function Confirm({ title, body, action, danger, onYes }) {
  return html`<${SheetHead} title=${title} /><p class="sheet-body">${body}</p>
    <div class="actions"><button class="btn quiet" onClick=${() => nav.back()}>Cancel</button>
    <button class=${'btn' + (danger ? ' danger' : '')} onClick=${async () => { await nav.back(); onYes(); }}>${action}</button></div>`;
}
export function Menu({ title, items }) {
  return html`<${SheetHead} title=${title} /><div class="menu">${items.filter(Boolean).map((it) => html`<button class=${it.danger ? 'is-danger' : ''} disabled=${it.disabled}
    onClick=${async () => { await nav.back(); it.do(); }}><${Icon} name=${it.icon} />${it.label}</button>`)}</div>`;
}

/* ---------- toast ---------- */
let showToast = () => {};
export const toast = (text, action) => showToast({ text, action });
export const clearToast = () => showToast(null);
export function Toasts() {
  const [t, set] = useState(null);
  const timer = useRef();
  showToast = (x) => { clearTimeout(timer.current); set(x); if (x) timer.current = setTimeout(() => set(null), x.action ? 6000 : 3500); };
  return html`<div class="toast-area" role="status">${t && html`<div class="toast"><span>${t.text}</span>
    ${t.action && html`<button onClick=${() => { t.action.do(); set(null); }}>${t.action.label}</button>`}</div>`}</div>`;
}
export function useNow(ms = 1000, on = true) {
  const [now, set] = useState(Date.now());
  useEffect(() => { if (!on) return; set(Date.now()); const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, [ms, on]);
  return now;
}
