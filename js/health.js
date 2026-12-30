// Web apps cannot read Apple Health. Two shortcuts the user makes in Apple's Shortcuts app do it instead:
// one copies daily step totals, the other logs a finished workout. This file only builds the links that run them.
export const STEPS_SHORTCUT = 'Gym Steps', WORKOUT_SHORTCUT = 'Gym Workout', BACKUP_SHORTCUT = 'Gym Backup';
export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const stepsLink = () => `shortcuts://run-shortcut?name=${encodeURIComponent(STEPS_SHORTCUT)}`;
export function workoutLink(w) {
  const d = new Date(w.startedAt), p = (n) => String(n).padStart(2, '0');
  const start = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  const minutes = Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000));
  return `shortcuts://run-shortcut?name=${encodeURIComponent(WORKOUT_SHORTCUT)}&input=text&text=${encodeURIComponent(JSON.stringify({ start, minutes }))}`;
}
export const openLink = (url) => { location.href = url; };

// iOS may reload the app while Shortcuts is open, so remember that a paste is expected.
const KEY = 'gym-tracker-steps-pending';
export const pending = {
  set() { try { localStorage.setItem(KEY, Date.now()); } catch { /* storage blocked */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } },
  get active() { try { return Date.now() - Number(localStorage.getItem(KEY)) < 5 * 60000; } catch { return false; } },
};
