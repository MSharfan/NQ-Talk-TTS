export const creditRate = (voice) => voice?.creditsPerChar ?? 1;

export const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/** When the daily allowance resets, in the visitor's own time zone. */
export function resetInfo(iso) {
  const at = new Date(iso);
  const now = new Date();
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const sameDay = at.toDateString() === now.toDateString();
  const ms = Math.max(0, at - now);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return {
    when: `${sameDay ? 'today' : 'tomorrow'} at ${time}`,
    inText: h > 0 ? `${h} h ${m} min` : `${m} min`,
  };
}
