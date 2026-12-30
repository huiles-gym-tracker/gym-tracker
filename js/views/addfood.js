import { html, useState, useEffect, useMemo, useRef } from '../lib.js';
import { portion, dayKey } from '../calc.js';
import { state, addEntries, updateEntry, recentFoods, put, uid } from '../store.js';
import { nav } from '../nav.js';
import { FOODS, searchFoods, searchOnline, lookupBarcode } from '../foods.js';
import { Icon, IconBtn, PageHead, SheetHead, Field, NumInput, Seg, num, toast, dayName, portionName } from '../ui.js';
import { MEALS, mealName, QuickAdd, deleteEntry } from './food.js';

const foodOf = (e) => ({ id: e.foodId, name: e.name, brand: e.brand, per100: e.per100, servings: e.servings, base: e.base, source: e.source });
const defaultPortion = (food) => (food.servings[0] ? { qty: 1, label: food.servings[0].label } : { qty: 100, label: null });
const gramsOf = (food, { qty, label }) => (qty || 0) * (label ? food.servings.find((s) => s.label === label)?.g ?? 0 : 1);
function makeEntry(food, meal, p) {
  const grams = gramsOf(food, p);
  return { meal, foodId: food.id, name: food.name, brand: food.brand, per100: food.per100, servings: food.servings, base: food.base, source: food.source, qty: p.qty, label: p.label, grams, ...portion(food.per100, grams) };
}
function logFood(date, food, meal, p) {
  if (food.source !== 'builtin' && !state.foods[food.id]) put('foods', food.id, food); // keep it for offline use
  const entry = makeEntry(food, meal, p), undo = addEntries(date, [entry]);
  toast(`Added ${num(entry.kcal)} kcal to ${mealName(meal).toLowerCase()}`, { label: 'Undo', do: undo });
}
const amountText = (food, p) => (p.label ? `${portionName(p)} (${num(gramsOf(food, p))} ${food.base})` : `${num(p.qty, 1)} ${food.base}`);

export function Portion({ food: given, entry, date, meal, last }) {
  const food = given ?? foodOf(entry);
  const [p, setP] = useState(entry ? { qty: entry.qty, label: entry.label } : last ?? defaultPortion(food));
  const [to, setTo] = useState(entry?.meal ?? meal);
  const grams = gramsOf(food, p), v = portion(food.per100, grams);
  const save = async (ev) => {
    ev.preventDefault();
    if (!grams) return toast('Enter an amount first');
    if (entry) { updateEntry(date, entry.id, makeEntry(food, to, p)); await nav.back(); toast('Saved'); }
    else { await nav.back(); logFood(date, food, to, p); }
  };
  // Switching unit keeps the same actual amount of food.
  const setUnit = (label) => { const g = label ? food.servings.find((s) => s.label === label).g : 1; setP({ label, qty: Math.round((grams / g) * (label ? 100 : 1)) / (label ? 100 : 1) || 1 }); };
  return html`<${SheetHead} title=${food.name} sub=${food.brand} />
    <form class="stack" onSubmit=${save}>
      <div class="row2"><${Field} label="Amount"><${NumInput} value=${p.qty} onChange=${(qty) => setP({ ...p, qty })} /><//>
        <${Field} label="Unit"><select value=${p.label ?? ''} onChange=${(e) => setUnit(e.target.value || null)}>
          <option value="">${food.base === 'ml' ? 'millilitres' : 'grams'}</option>${food.servings.map((s) => html`<option value=${s.label}>${s.label} (${num(s.g, 1)} ${food.base})</option>`)}</select><//></div>
      <div class="portion-macros"><div><b>${num(v.kcal)}</b><span>kcal</span></div>
        ${[['p', 'protein'], ['c', 'carbs'], ['f', 'fat']].map(([k, n]) => html`<div class=${k}><b>${num(v[k], 1)} g</b><span><i class="swatch"></i>${n}</span></div>`)}</div>
      <${Seg} label="Meal" value=${to} options=${MEALS} onChange=${setTo} />
      <div class="actions">${entry && html`<button type="button" class="btn quiet" onClick=${() => deleteEntry(date, entry)}>Delete</button>`}<button class="btn">${entry ? 'Save' : 'Add'}</button></div>
      ${food.source === 'custom' && state.foods[food.id] && html`<button type="button" class="link" onClick=${async () => { await nav.back(); nav.page(FoodForm, { food: state.foods[food.id] }); }}>Edit this food's nutrition</button>`}
    </form>`;
}

export function FoodForm({ food, barcode, date, meal, name = '' }) {
  const [v, set] = useState(() => (food ? { name: food.name, brand: food.brand ?? '', basis: 100, ...food.per100, serving: food.servings[0]?.g ?? null } : { name, brand: '', basis: 100, kcal: null, p: null, c: null, f: null, serving: null }));
  const [per, setPer] = useState('100');
  const up = (k) => (x) => set((o) => ({ ...o, [k]: x }));
  const est = 4 * (v.p || 0) + 4 * (v.c || 0) + 9 * (v.f || 0);
  const save = async (ev) => {
    ev.preventDefault();
    if (!v.name.trim()) return toast('Give the food a name');
    if (per === 'serving' && !v.serving) return toast('Enter what one serving weighs');
    const kcal = v.kcal ?? est;
    if (v.kcal == null && !est) return toast('Enter the calories');
    const k = per === 'serving' ? 100 / v.serving : 1;
    const out = { id: food?.id ?? 'c:' + uid(), name: v.name.trim(), brand: v.brand.trim(), base: food?.base ?? 'g', source: 'custom', barcode: food?.barcode ?? barcode ?? null,
      per100: { kcal: kcal * k, p: (v.p || 0) * k, c: (v.c || 0) * k, f: (v.f || 0) * k }, servings: v.serving ? [{ label: 'serving', g: v.serving }] : [] };
    put('foods', out.id, out);
    await nav.back();
    if (food) toast('Saved. Past entries keep their old values.'); else nav.sheet(Portion, { food: out, date, meal });
  };
  return html`<${PageHead} title=${food ? 'Edit food' : 'New food'} /><form class="page-body" onSubmit=${save}>
    ${barcode && html`<p class="note">That barcode isn't in the database with nutrition facts. Copy them from the label once and scanning will find it from now on.</p>`}
    <${Field} label="Name"><input value=${v.name} onInput=${(e) => up('name')(e.target.value)} maxlength="80" /><//>
    <${Field} label="Brand (optional)"><input value=${v.brand} onInput=${(e) => up('brand')(e.target.value)} maxlength="60" /><//>
    <div class="block"><span class="field-label">Nutrition values are for</span><${Seg} label="Basis" value=${per} options=${[['100', '100 g'], ['serving', 'One serving']]} onChange=${setPer} /></div>
    <${Field} label=${per === 'serving' ? 'One serving weighs' : 'Serving size (optional)'} suffix="g"><${NumInput} value=${v.serving} digits=${1} onChange=${up('serving')} /><//>
    <${Field} label="Calories" suffix="kcal" hint=${v.kcal == null && est ? `${num(est)} from the macros below` : null}><${NumInput} value=${v.kcal} digits=${1} onChange=${up('kcal')} /><//>
    <div class="row3">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, n]) => html`<${Field} label=${n} suffix="g"><${NumInput} value=${v[k]} digits=${1} onChange=${up(k)} /><//>`)}</div>
    <button class="btn wide">Save food</button></form>`;
}

let zxing; // the scanner is about 1 MB, so it loads only when first used
const loadScanner = () => zxing ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = new URL('../../vendor/zxing-reader.js', import.meta.url).href;
  s.onload = () => { window.ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => new URL('../../vendor/zxing_reader.wasm', import.meta.url).href } }); ok(window.ZXingWASM); };
  s.onerror = () => { zxing = null; no(new Error('scanner')); };
  document.head.append(s);
});
const bare = (code) => String(code ?? '').replace(/^0+/, '');
export function Scan({ date, meal }) {
  const video = useRef(), busy = useRef(false);
  const [msg, setMsg] = useState('Point the camera at the barcode.'), [code, setCode] = useState(''), [cam, setCam] = useState(true);
  const find = async (value) => {
    if (busy.current) return; busy.current = true;
    setMsg(`Looking up ${value}`);
    try {
      const food = Object.values(state.foods).find((f) => f.barcode && bare(f.barcode) === bare(value)) ?? await lookupBarcode(value);
      if (food) { await nav.back(); nav.sheet(Portion, { food, date, meal }); } else nav.swap(FoodForm, { barcode: value, date, meal });
    } catch { busy.current = false; setMsg('Could not reach the food database. Check your connection and try again.'); }
  };
  useEffect(() => {
    let stream, stop = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream; await video.current.play();
      } catch { setCam(false); setMsg('No camera available. Allow camera access, or type the number under the barcode.'); return; }
      try {
        const lib = await loadScanner(), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
        while (!stop) {
          const v = video.current;
          if (v?.videoWidth && !busy.current) {
            canvas.width = v.videoWidth; canvas.height = v.videoHeight; ctx.drawImage(v, 0, 0);
            const [hit] = await lib.readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), { formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'], maxNumberOfSymbols: 1 });
            if (hit?.text && !stop) { navigator.vibrate?.(60); await find(hit.text); }
          }
          await new Promise((r) => setTimeout(r, 180));
        }
      } catch (e) { console.error(e); setMsg('The scanner did not load. Type the number under the barcode instead.'); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return html`<${PageHead} title="Scan barcode" /><div class="page-body">
    ${cam && html`<div class="scanner"><video ref=${video} playsinline muted></video></div>`}
    <p role="status">${msg}</p>
    <form class="stack" onSubmit=${(e) => { e.preventDefault(); const c = code.replace(/\D/g, ''); if (c.length < 8) toast('A barcode has 8 to 13 digits'); else find(c); }}>
      <${Field} label="Or type the number"><input inputmode="numeric" value=${code} onInput=${(e) => setCode(e.target.value)} /><//><button class="btn quiet">Look up</button></form></div>`;
}

function FoodRow({ food, last, date, meal }) {
  const p = last ?? defaultPortion(food), v = portion(food.per100, gramsOf(food, p));
  return html`<div class="line"><button class="line-main" onClick=${() => nav.sheet(Portion, { food, last, date, meal })}>
    <span><b>${food.name}</b><small>${food.brand ? `${food.brand}, ` : ''}${amountText(food, p)}, ${num(v.p)} g protein</small></span><span class="val">${num(v.kcal)}</span></button>
    <${IconBtn} icon="plus" label=${`Add ${food.name}`} onClick=${() => logFood(date, food, meal, p)} /></div>`;
}

export function AddFood({ date, meal: first }) {
  const [meal, setMeal] = useState(first), [q, setQ] = useState('');
  const [web, setWeb] = useState({ q: '', items: [], status: 'idle' });
  const query = q.trim();
  const recent = useMemo(recentFoods, [state.days]);
  const lastOf = useMemo(() => new Map(recent.map((r) => [r.entry.foodId, { qty: r.entry.qty, label: r.entry.label }])), [recent]);
  const pool = useMemo(() => {
    const m = new Map(FOODS.map((f) => [f.id, f]));
    for (const r of recent) if (!m.has(r.entry.foodId)) m.set(r.entry.foodId, foodOf(r.entry));
    for (const f of Object.values(state.foods)) m.set(f.id, f);
    return [...m.values()];
  }, [recent, state.foods]);
  const local = useMemo(() => {
    const hits = searchFoods(pool, query);
    return [...hits.filter((f) => lastOf.has(f.id)), ...hits.filter((f) => !lastOf.has(f.id))].slice(0, 12); // foods you eat come first
  }, [pool, query, lastOf]);
  useEffect(() => {
    if (query.length < 3) { setWeb({ q: '', items: [], status: 'idle' }); return; }
    const ctl = new AbortController();
    setWeb((w) => ({ ...w, status: 'loading' }));
    const t = setTimeout(() => searchOnline(query, ctl.signal).then((items) => setWeb({ q: query, items, status: 'done' }))
      .catch((e) => e.name !== 'AbortError' && setWeb({ q: query, items: [], status: 'error' })), 450);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [query]);
  const online = web.items.filter((f) => !state.foods[f.id]);
  const mine = recent.slice(0, 25).map((r) => state.foods[r.entry.foodId] ?? foodOf(r.entry));
  const row = (food) => html`<${FoodRow} key=${food.id} food=${food} last=${lastOf.get(food.id)} date=${date} meal=${meal} />`;
  return html`<${PageHead} title=${date === dayKey() ? 'Add food' : `Add food, ${dayName(date).toLowerCase()}`}><button class="btn slim" onClick=${() => nav.back()}>Done</button><//>
    <div class="page-body">
      <${Seg} label="Meal" value=${meal} options=${MEALS} onChange=${setMeal} />
      <div class="searchbar"><${Icon} name="search" /><input type="search" enterkeyhint="search" autocomplete="off" aria-label="Search foods" placeholder="Search foods or brands" value=${q} onInput=${(e) => setQ(e.target.value)} />
        <${IconBtn} icon="scan" label="Scan barcode" onClick=${() => nav.page(Scan, { date, meal })} /></div>
      ${!query && html`<div class="panel"><div class="meal-foot"><button onClick=${() => nav.sheet(QuickAdd, { date, meal })}><${Icon} name="bolt" size=${20} />Quick add</button><button onClick=${() => nav.page(FoodForm, { date, meal })}><${Icon} name="plus" size=${20} />New food</button></div></div>
        ${mine.length ? html`<section class="block"><h2>Your foods</h2><div class="panel">${mine.map(row)}</div></section>`
          : html`<section class="block"><h2>Common foods</h2><div class="panel">${FOODS.filter((f) => /^(Egg, whole|Chicken breast, cooked|White rice, cooked|Oats|Banana|Greek yogurt, 2|Whey|Potato, boiled|Olive oil|Milk, semi)/.test(f.name)).map(row)}</div></section>`}`}
      ${query && html`
        ${local.length > 0 && html`<section class="block"><h2>Basic and saved foods</h2><div class="panel">${local.map(row)}</div></section>`}
        ${query.length >= 3 && html`<section class="block"><div class="block-head"><h2>Products</h2>${web.status === 'loading' && html`<span class="muted small" role="status">Searching</span>`}</div>
          ${online.length > 0 ? html`<div class="panel">${online.map(row)}</div>`
            : web.status === 'error' ? html`<p class="muted">Product search needs a connection. Basic and saved foods still work offline.</p>`
            : web.status === 'done' && html`<p class="muted">No products match "${web.q}".</p>`}</section>`}
        <button class="btn quiet" onClick=${() => nav.page(FoodForm, { date, meal, name: query })}>Create "${query}"</button>`}
    </div>`;
}
