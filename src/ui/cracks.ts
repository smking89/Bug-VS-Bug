// How cracked each glass bug is: 0 whole, then 1 to 3 at three quarters, half and a quarter of its health.
const AT = [0.75, 0.5, 0.25];
/** Healing has to pass a mark by this much before the glass closes up again, so cracks don't flicker. */
const SPARE = 0.08;
const stages = new WeakMap<object, number>();
export function crackStage(b: { hp: number; maxHp: number }) {
  const left = b.hp / b.maxHp, was = stages.get(b) ?? 0;
  const worse = AT.filter((a) => left <= a).length, better = AT.filter((a) => left <= a + SPARE).length;
  const now = worse > was ? worse : Math.min(was, better);
  if (now !== was) stages.set(b, now);
  return now;
}
