const slots = new Set(['morning', 'afternoon', 'evening']);

/** Check a calendar date against the sandbox's IST delivery window. */
export function validReattempt(date: string, slot: string, now = new Date()): boolean {
  if (!slots.has(slot) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1, day));
  if (target.getUTCFullYear() !== year || target.getUTCMonth() !== month - 1 || target.getUTCDate() !== day || target.getUTCDay() === 0) return false;
  const ist = new Date(now.getTime() + 330 * 60_000);
  const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  const delta = (target.getTime() - today) / 86_400_000;
  return delta >= 0 && delta <= 3;
}
