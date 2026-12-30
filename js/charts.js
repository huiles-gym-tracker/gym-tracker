import { html, useState, useRef, useLayoutEffect } from './lib.js';
import { niceTicks } from './calc.js';

const H = 190, PAD = { t: 14, r: 12, b: 24, l: 40 };
function useWidth() {
  const ref = useRef(), [w, set] = useState(320);
  useLayoutEffect(() => {
    const o = new ResizeObserver(([e]) => set(Math.max(200, e.contentRect.width)));
    o.observe(ref.current); return () => o.disconnect();
  }, []);
  return [ref, w];
}
// Shared frame: y grid, a few x labels, pointer/keyboard selection with tooltip, and a table fallback.
function Frame({ items, xs, w, y, ticks, fmt, label, tip, columns, children }) {
  const [at, setAt] = useState(null);
  const pick = (e) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let b = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[b] - x)) b = i; });
    setAt(b);
  };
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); setAt(Math.min(items.length - 1, Math.max(0, (at ?? items.length) + d))); }
    if (e.key === 'Escape' && at != null) { e.stopPropagation(); setAt(null); }
  };
  const sel = at != null && items[at] ? at : null;
  // Label the ends plus evenly spaced points in between, only as many as fit.
  const slots = Math.min(items.length, Math.floor((w - PAD.l) / 74));
  const shown = new Set(items.length === 1 ? [0] : Array.from({ length: Math.max(2, slots) }, (_, i) => Math.round((i * (items.length - 1)) / (Math.max(2, slots) - 1))));
  const placed = []; for (const i of [...shown].reverse()) if (placed.every((j) => Math.abs(xs[i] - xs[j]) > 52)) placed.push(i);
  return html`<div class="plot">
    <svg width=${w} height=${H} tabindex="0" role="img" aria-label=${label} onPointerMove=${pick} onPointerDown=${pick} onPointerLeave=${() => setAt(null)} onKeyDown=${key} onBlur=${() => setAt(null)}>
      ${ticks.map((t) => html`<g><line class="grid" x1=${PAD.l} x2=${w - PAD.r} y1=${y(t)} y2=${y(t)} /><text class="tick" x=${PAD.l - 8} y=${y(t) + 4} text-anchor="end">${fmt(t)}</text></g>`)}
      ${placed.map((i) => html`<text class="tick" x=${Math.min(Math.max(xs[i], PAD.l + 8), w - 22)} y=${H - 6} text-anchor="middle">${items[i].label}</text>`)}
      ${children(sel)}
    </svg>
    ${sel != null && html`<div class="tip" style=${{ left: Math.min(Math.max(xs[sel], 74), w - 74) + 'px' }}>${tip(items[sel])}</div>`}
    <details class="data-table"><summary>Show as table</summary><div><table><thead><tr>${columns.map((c) => html`<th>${c[0]}</th>`)}</tr></thead>
      <tbody>${[...items].reverse().map((d) => html`<tr>${columns.map((c) => html`<td>${c[1](d)}</td>`)}</tr>`)}</tbody></table></div></details>
  </div>`;
}
const topBar = (x, y, w, h) => { const r = Math.min(4, h, w / 2); return `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}z`; };

export function BarChart({ items, goal, goalLabel, fmt, label, tip, columns }) {
  const [ref, w] = useWidth();
  const ticks = niceTicks(0, Math.max(goal || 0, ...items.map((d) => d.y)) * 1.04 || 1);
  const y = (v) => H - PAD.b - (v / ticks.at(-1)) * (H - PAD.b - PAD.t);
  const band = (w - PAD.l - PAD.r) / items.length, bw = Math.max(2, Math.min(24, band - 2));
  const xs = items.map((_, i) => PAD.l + band * (i + 0.5));
  // The goal label sits at whichever end has fewer bars rising through it.
  const hits = (side) => items.filter((d, i) => d.y > goal && (side ? xs[i] > w - PAD.r - 84 : xs[i] < PAD.l + 84)).length, right = hits(1) <= hits(0);
  return html`<div ref=${ref}><${Frame} ...${{ items, xs, w, y, ticks, fmt, label, tip, columns }}>${(sel) => html`
    ${items.map((d, i) => d.y > 0 && html`<path class=${'bar' + (sel != null && sel !== i ? ' dim' : '')} d=${topBar(xs[i] - bw / 2, y(d.y), bw, y(0) - y(d.y))} />`)}
    ${goal > 0 && html`<line class="ref" x1=${PAD.l} x2=${w - PAD.r} y1=${y(goal)} y2=${y(goal)} /><text class="ref-label" x=${right ? w - PAD.r : PAD.l + 2} y=${y(goal) - 5} text-anchor=${right ? 'end' : 'start'}>${goalLabel}</text>`}`}<//></div>`;
}
// points: {t: number (time), y, trend?}. Dots are the readings; the line is the trend when given.
export function LineChart({ items, fmt, label, tip, columns }) {
  const [ref, w] = useWidth();
  const all = items.flatMap((d) => [d.y, d.trend ?? d.y]);
  const lo = Math.min(...all), hi = Math.max(...all), pad = Math.max((hi - lo) * 0.1, hi * 0.005);
  const ticks = niceTicks(Math.max(0, lo - pad), hi + pad);
  const y = (v) => H - PAD.b - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (H - PAD.b - PAD.t);
  const t0 = items[0].t, span = items.at(-1).t - t0;
  const xs = items.map((d) => (span ? PAD.l + 8 + ((d.t - t0) / span) * (w - PAD.l - PAD.r - 16) : (w + PAD.l) / 2));
  const line = items.map((d, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)} ${y(d.trend ?? d.y).toFixed(1)}`).join('');
  const trended = items[0].trend != null, dots = !trended && items.length <= 25;
  return html`<div ref=${ref}><${Frame} ...${{ items, xs, w, y, ticks, fmt, label, tip, columns }}>${(sel) => html`
    ${sel != null && html`<line class="cross" x1=${xs[sel]} x2=${xs[sel]} y1=${PAD.t} y2=${H - PAD.b} />`}
    ${trended && items.map((d, i) => html`<circle class="reading" cx=${xs[i]} cy=${y(d.y)} r="3" />`)}
    <path class="line" d=${line} />
    ${items.map((d, i) => (dots || i === items.length - 1 || i === sel) && html`<circle class="dot" cx=${xs[i]} cy=${y(i === sel && trended ? d.y : d.trend ?? d.y)} r=${i === sel ? 6 : 4} />`)}`}<//></div>`;
}
