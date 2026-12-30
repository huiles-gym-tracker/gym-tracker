import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../js/calc.js';
import { FOODS, searchFoods, fromOFF } from '../js/foods.js';
import { EXERCISES, PLANS } from '../js/exercises.js';
import { buildSW } from '../tools/build-sw.js';
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} is not close to ${b}`);

test('number entry accepts commas and rejects nonsense', () => {
  assert.equal(C.parseNum('82,5'), 82.5); assert.equal(C.parseNum(' 80. '), 80);
  for (const bad of ['', 'abc', '-5', '1,2,3', null]) assert.equal(C.parseNum(bad), null);
});
test('dates stay correct across months, years and clock changes', () => {
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(C.addDays('2028-03-01', -1), '2028-02-29');
  let k = '2026-01-01'; for (let i = 0; i < 365; i++) k = C.addDays(k, 1); assert.equal(k, '2027-01-01');
  assert.equal(C.weekStart('2026-12-30'), '2026-12-28'); assert.equal(C.weekStart('2027-01-03'), '2026-12-28');
  assert.equal(C.dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
test('portions scale and total', () => {
  const v = C.portion({ kcal: 165, p: 31, c: 0, f: 3.6 }, 150); near(v.kcal, 247.5); near(v.p, 46.5);
  near(C.sumEntries([v, v]).f, 10.8); assert.equal(C.sumEntries(undefined).kcal, 0);
});
test('calories by macro always add up to what was logged', () => {
  const entries = [{ kcal: 247, p: 46, c: 0, f: 5 }, { kcal: 300, p: 0, c: 0, f: 0 }, { kcal: 215, p: 2.5, c: 18, f: 0 }, { kcal: 20, p: 2, c: 4, f: 0 }];
  const m = C.kcalByMacro(entries); near(m.p + m.c + m.f + m.other, 782); assert.ok(m.other >= 300);
});
test('goal calculator', () => {
  const base = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, activity: 'moderate' };
  const { goals, maintain } = C.suggestGoals({ ...base, aim: 'maintain' }); // 1780 x 1.55
  assert.equal(maintain, 2760); assert.equal(goals.protein, 144); near(goals.protein * 4 + goals.carbs * 4 + goals.fat * 9, goals.kcal, 10);
  assert.ok(C.suggestGoals({ ...base, aim: 'lose' }).goals.kcal < 2760);
  assert.equal(C.suggestGoals({ sex: 'female', age: 70, heightCm: 150, weightKg: 42, activity: 'low', aim: 'lose' }).goals.kcal, 1200);
  assert.equal(C.suggestGoals({ ...base, age: 16, aim: 'lose' }).goals.kcal, C.suggestGoals({ ...base, age: 16, aim: 'maintain' }).goals.kcal);
});
const set = (kg, reps, x = {}) => ({ kg, reps, done: true, warm: false, ...x });
const w = (id, startedAt, sets) => ({ id, startedAt, exercises: [{ exId: 'bench-press', sets }] });
test('strength estimates, volume and records', () => {
  assert.equal(C.e1rm(100, 1), 100); near(C.e1rm(100, 5), 116.667); assert.equal(C.e1rm(50, 20), 0);
  const a = w('a', 1, [set(80, 5)]), b = w('b', 2, [set(200, 5, { warm: true }), set(82.5, 5), set(300, 5, { done: false })]);
  assert.equal(C.volumeKg(b), 412.5); assert.equal(C.countSets(b), 1);
  const type = () => 'weight';
  assert.equal(C.records(b, [a, b], type).length, 1); assert.equal(C.records(a, [a, b], type).length, 0);
  assert.equal(C.lastSets([a, b], 'bench-press', 2)[0].kg, 80); assert.equal(C.lastSets([b, a], 'bench-press').length, 2); assert.deepEqual(C.lastSets([a], 'x'), []);
});
test('averages skip unlogged days and trends ignore gaps', () => {
  assert.equal(C.averageLogged([2000, 0, 3000]), 2500); assert.equal(C.averageLogged([]), 0);
  const r = C.rollingAverage([{ key: '2026-01-01', y: 80 }, { key: '2026-01-02', y: 82 }, { key: '2026-02-01', y: 70 }]); assert.equal(r[1].y, 81); assert.equal(r[2].y, 70);
  const t = C.niceTicks(0, 2300); assert.equal(t[0], 0); assert.ok(t.at(-1) >= 2300); assert.ok(C.niceTicks(80, 80).length > 1);
});
test('built-in foods are plausible: calories match macros', () => {
  assert.equal(new Set(FOODS.map((f) => f.id)).size, FOODS.length);
  for (const { name, per100: n, servings } of FOODS) {
    assert.ok([n.kcal, n.p, n.c, n.f, servings[0].g].every(Number.isFinite), name); assert.ok(n.p + n.c + n.f <= 101, name);
    if (/beer|wine/i.test(name)) continue; // alcohol carries its own calories
    const est = 4 * n.p + 4 * n.c + 9 * n.f; assert.ok(Math.abs(est - n.kcal) < Math.max(16, n.kcal * 0.2), `${name}: ${n.kcal} kcal but macros give ${est}`);
  }
});
test('food search', () => {
  assert.equal(searchFoods(FOODS, 'banana')[0].name, 'Banana'); assert.match(searchFoods(FOODS, 'chick breast')[0].name, /Chicken breast/);
  assert.equal(searchFoods([{ name: 'Brânză', id: 1 }], 'branza').length, 1); assert.deepEqual(searchFoods(FOODS, '  '), []);
});
test('Open Food Facts products are cleaned up', () => {
  const ok = fromOFF({ code: '1', product_name: 'Bar', brands: ['xx:Acme'], serving_quantity: '40', nutriments: { 'energy-kj_100g': 1674, proteins_100g: '20', carbohydrates_100g: 40, fat_100g: 15 } });
  assert.equal(ok.brand, 'Acme'); near(ok.per100.kcal, 400, 0.2); assert.equal(ok.per100.p, 20); assert.equal(ok.servings[0].g, 40);
  assert.equal(fromOFF({ code: '1', product_name: 'No facts', nutriments: {} }), null);
  assert.equal(fromOFF({ code: '1', product_name: 'Impossible', nutriments: { 'energy-kcal_100g': 5000 } }), null);
});
test('steps copied from Apple Health', () => {
  const t = '2026-12-30', P = (x) => C.parseSteps(x, t);
  assert.deepEqual(P('2026-12-29 9120\n2026-12-30 8432'), { '2026-12-29': 9120, '2026-12-30': 8432 });
  assert.deepEqual(P('2026-12-30T00:00:00+02:00 8432.57'), { '2026-12-30': 8433 }); assert.deepEqual(P('2026-12-30T00:00:00Z 8.432'), { '2026-12-30': 8432 });
  assert.deepEqual(P('2026-12-29 12 345\r\n2026-12-30: 8,432 count'), { '2026-12-29': 12345, '2026-12-30': 8432 });
  assert.deepEqual(P('8,432'), { [t]: 8432 }); assert.deepEqual(P('8432 count'), { [t]: 8432 });
  for (const bad of ['', 'hello', 'call me on 0712 345 678', '2026-12-30', '2027-01-01 500', '2026-02-31 500', 'https://x.com/2026', '2026-12-30 999999', null]) assert.deepEqual(P(bad), {}, String(bad));
});
test('syncing steps never lowers a day because of a partial total', () => {
  const now = { a: { count: 9000, src: 'health' }, b: { count: 100, src: 'manual' }, c: { count: 5000, src: 'health' } };
  assert.deepEqual(C.mergeSteps(now, { a: 3000, b: 50, c: 6000, d: 10 }), { b: { count: 50, src: 'health' }, c: { count: 6000, src: 'health' }, d: { count: 10, src: 'health' } });
  assert.deepEqual(C.mergeSteps({ a: { count: 9000, src: 'manual' } }, { a: 3000, b: 1 }), { b: { count: 1, src: 'health' } });
});
test('weekly report', () => {
  const at = (k, h = 18) => +C.keyToDate(k) + h * 3600000, wo = (id, k, kg) => ({ ...w(id, at(k), [set(kg, 10), set(kg, 9), set(kg, 8)]), finishedAt: at(k) + 3600000 });
  const workouts = Object.fromEntries([wo('a', '2026-12-14', 65), wo('b', '2026-12-16', 65), wo('c', '2026-12-21', 70), wo('d', '2026-12-27', 72.5), wo('e', '2026-12-28', 80)].map((x) => [x.id, x]));
  const data = { workouts, days: { '2026-12-22': { entries: [{ kcal: 2000, p: 100 }] }, '2026-12-23': { entries: [{ kcal: 3000, p: 200 }] } }, steps: { '2026-12-21': { count: 5000 }, '2026-12-22': { count: 7000 } }, weights: { '2026-12-15': { kg: 81 }, '2026-12-21': { kg: 80 } } };
  const r = C.weekReport(data, '2026-12-21', () => 'weight', 2);
  assert.equal(r.end, '2026-12-27'); assert.equal(r.now.gymDays, 2); assert.equal(r.now.sets, 6); assert.equal(r.now.minutes, 120); assert.equal(r.now.volume, 27 * 142.5);
  assert.equal(r.now.kcal, 2500); assert.equal(r.now.protein, 150); assert.equal(r.now.steps, 6000); assert.equal(r.before.gymDays, 2); assert.equal(r.now.weight - r.before.weight, -1); assert.equal(r.streak, 2);
  assert.equal(r.records.length, 1); near(r.records[0].now, C.e1rm(72.5, 10)); near(r.records[0].before, C.e1rm(65, 10));
  assert.ok(C.weekReport(data, '2026-11-02', () => 'weight').empty); assert.equal(C.weekReport(data, '2026-12-21', () => 'weight', 3).streak, 0);
});
test('starter plans only use exercises that exist', () => { for (const p of PLANS) for (const r of p.routines) for (const e of r.exercises) assert.ok(EXERCISES[e.exId], e.exId); });
test('sw.js is up to date (run "npm run build" if this fails)', () => { assert.equal(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), buildSW()); });
