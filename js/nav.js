// A stack of full pages and bottom sheets above the current tab, tied to browser history
// so the phone's back button or swipe closes the top one.
import { useState, useEffect } from './lib.js';
let stack = [], n = 0;
const subs = new Set(), waiting = [];
const emit = () => subs.forEach((f) => f());
history.replaceState({ depth: 0 }, '');
addEventListener('popstate', (e) => {
  stack = stack.slice(0, Math.min(stack.length, e.state?.depth ?? 0));
  emit();
  waiting.splice(0).forEach((f) => f());
});
const add = (kind) => (comp, props = {}) => {
  stack = [...stack, { id: ++n, comp, props, kind }];
  history.pushState({ depth: stack.length }, '');
  emit();
};
export const nav = {
  page: add('page'),
  sheet: add('sheet'),
  back: (count = 1) => new Promise((ok) => {
    count = Math.min(count, stack.length);
    if (!count) return ok();
    waiting.push(ok);
    history.go(-count);
  }),
  home: () => nav.back(stack.length),
  swap: (comp, props = {}) => { stack = [...stack.slice(0, -1), { id: ++n, comp, props, kind: 'page' }]; emit(); },
};
export function useStack() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((x) => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return stack;
}
