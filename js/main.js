import { html, render, useState, useEffect, useRef } from './lib.js';
import { load, state, useStore, setSettings, setErrorHandler } from './store.js';
import { nav, useStack } from './nav.js';
import { Icon, Toasts, toast, clearToast, clock, useNow } from './ui.js';
import { Food } from './views/food.js';
import { Train } from './views/train.js';
import { Progress } from './views/progress.js';
import { Settings, Calculator, GoalReview, GoalFields, validGoals } from './views/settings.js';
import { Session, restAlert } from './views/session.js';
import { SyncSteps } from './views/steps.js';
import { pending } from './health.js';
import { reportDue, openReport } from './views/report.js';
import { autoBackup } from './backup.js';

const TABS = [['food', 'Food', Food], ['train', 'Train', Train], ['progress', 'Progress', Progress], ['settings', 'Settings', Settings]];

function Welcome() {
  const [res, setRes] = useState(null), [g, set] = useState(state.settings.goals), [manual, setManual] = useState(false);
  const done = () => { if (!validGoals(g)) return toast('Fill in all four numbers'); setSettings({ goals: g, onboarded: true }); scrollTo(0, 0); };
  return html`<main class="tab" style="padding-bottom:40px;padding-top:calc(env(safe-area-inset-top) + 28px)">
    <div class="stack" style="gap:8px"><h1 style="font-size:28px">${res || manual ? 'Your daily goals' : 'Set your daily goals'}</h1>
      ${!res && !manual && html`<p class="muted">Used only on this device to work out how much to eat. You can change it all later.</p>`}</div>
    ${res || manual ? html`<div class="stack" style="gap:18px">${res ? html`<${GoalReview} result=${res} g=${g} set=${set} />` : html`<${GoalFields} g=${g} set=${set} />`}
        <div class="actions"><button class="btn quiet" onClick=${() => { setRes(null); setManual(false); }}>Back</button><button class="btn" onClick=${done}>Start tracking</button></div></div>`
      : html`<${Calculator} action="Work out my goals" onResult=${(r, profile) => { setSettings({ profile }); setRes(r); set(r.goals); scrollTo(0, 0); }} /><button class="link" style="text-align:center" onClick=${() => setManual(true)}>I already know my numbers</button>`}</main>`;
}
function Banner() {
  const w = state.active, now = useNow(), rest = w.rest ? Math.ceil((w.rest.end - now) / 1000) : 0;
  return html`<button class="banner" onClick=${() => nav.page(Session, {})}><span>Resume ${w.name}</span><span class="tnum">${rest > 0 ? `rest ${clock(rest)}` : clock((now - w.startedAt) / 1000)}</span></button>`;
}
function Layer({ layer, top }) {
  const box = useRef();
  useEffect(() => { if (layer.kind === 'sheet') clearToast(); const before = document.activeElement; box.current.focus({ preventScroll: true }); return () => before?.focus?.({ preventScroll: true }); }, []);
  const body = html`<${layer.comp} ...${layer.props} />`;
  return html`<div class=${'layer is-' + layer.kind} inert=${!top}>${layer.kind === 'sheet'
    ? html`<div class="scrim" onClick=${() => nav.back()}></div><div class="sheet" role="dialog" aria-modal="true" tabindex="-1" ref=${box}>${body}</div>`
    : html`<main class="page" tabindex="-1" style="outline:0" ref=${box}>${body}</main>`}</div>`;
}
function App() {
  useStore();
  const stack = useStack(), [tab, setTab] = useState(() => TABS.find((t) => '#' + t[0] === location.hash)?.[0] ?? 'food');
  const theme = state.settings.theme, end = state.active?.rest?.end;
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { const dark = theme === 'dark' || (theme === 'auto' && mq.matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]').content = dark ? '#121416' : '#e9ecef'; };
    apply(); mq.addEventListener('change', apply); return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => { if (!end || end <= Date.now()) return; const t = setTimeout(restAlert, end - Date.now()); return () => clearTimeout(t); }, [end]);
  useEffect(() => { document.body.style.overflow = stack.length ? 'hidden' : ''; }, [stack.length]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && stack.length) nav.back(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [stack.length]);
  const [, refresh] = useState(0), open = useRef(); open.current = stack.length;
  useEffect(() => { // on start, and each time the app comes back into view
    if (pending.active && state.settings.onboarded) nav.sheet(SyncSteps, {}); // reloaded while Shortcuts was open
    pending.clear();
    const check = () => {
      if (document.visibilityState !== 'visible' || !state.settings.onboarded) return;
      refresh((n) => n + 1); // the date may have changed
      if (autoBackup()) toast('Daily backup saved to Downloads');
      if (!open.current && !state.active && reportDue()) openReport();
    };
    check(); document.addEventListener('visibilitychange', check); return () => document.removeEventListener('visibilitychange', check);
  }, []);
  if (!state.settings.onboarded) return html`<${Welcome} /><${Toasts} />`;
  const View = TABS.find((t) => t[0] === tab)[2];
  return html`<div inert=${stack.length > 0}><main><${View} key=${tab} /></main>${state.active && html`<${Banner} />`}
      <nav class="tabs" aria-label="Main">${TABS.map(([id, name]) => html`<button aria-current=${id === tab ? 'page' : null} onClick=${() => { history.replaceState({ depth: 0 }, '', '#' + id); setTab(id); scrollTo(0, 0); }}><${Icon} name=${id} size=${24} />${name}</button>`)}</nav></div>
    ${stack.map((l, i) => html`<${Layer} key=${l.id} layer=${l} top=${i === stack.length - 1} />`)}<${Toasts} />`;
}

setErrorHandler(() => toast('Could not save. Your device may be out of storage.'));
load().then(() => render(html`<${App} />`, document.getElementById('app'))).catch((e) => {
  console.error(e);
  document.getElementById('app').textContent = 'The app could not open its storage. Private browsing often blocks this, so try a normal window.';
});

// Offline support. Skipped on localhost so edits show up straight away; add ?sw to test it there.
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search.includes('sw'))) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (w) => w && had && toast('A new version is ready', { label: 'Update', do: () => w.postMessage('activate') });
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => w.state === 'installed' && offer(w)); });
  }).catch(console.error);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
}
