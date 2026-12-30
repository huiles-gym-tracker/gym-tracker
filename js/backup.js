// Backups as files. iPhones only let a web app save a file after a tap; other devices can do it unprompted.
import { state, exportData, setSettings } from './store.js';
import { dayKey } from './calc.js';
import { isIOS, BACKUP_SHORTCUT, openLink } from './health.js';

export const hasData = () => ['days', 'weights', 'steps', 'workouts'].some((c) => Object.keys(state[c]).length > 0);
export const backupDue = () => state.settings.dailyBackup && state.settings.lastBackup !== dayKey() && hasData();
const makeFile = () => new File([exportData()], `gym-tracker-${dayKey()}.json`, { type: 'application/json' });
function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Resolves to a message, or null when the person cancelled.
export async function saveBackup() {
  if (isIOS && state.settings.backupShortcut) {
    await navigator.clipboard.writeText(exportData());
    setSettings({ lastBackup: dayKey() });
    openLink(`shortcuts://run-shortcut?name=${encodeURIComponent(BACKUP_SHORTCUT)}&input=clipboard`);
    return 'Sent to your backup shortcut';
  }
  const file = makeFile();
  try {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else download(file);
  } catch (e) { if (e.name === 'AbortError') return null; throw e; }
  setSettings({ lastBackup: dayKey() });
  return 'Backup saved';
}
export function autoBackup() {
  if (isIOS || !backupDue()) return false;
  download(makeFile()); setSettings({ lastBackup: dayKey() });
  return true;
}
