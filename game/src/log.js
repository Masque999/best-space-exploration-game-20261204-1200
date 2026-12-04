// Astra Surveyor — the discovery log. Every survey, event and warning lands
// here with its Sol time, and the panel on the right of the screen shows the
// newest entries first.
export function createLog() {
  return { entries: [] };
}

export function logAdd(log, clock, text, kind = 'info') {
  log.entries.push({ time: clock, text, kind });
  if (log.entries.length > 40) log.entries.shift();
}

export function logLatest(log, count) {
  return log.entries.slice(-count).reverse();
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `SOL ${mm}:${ss}`;
}
