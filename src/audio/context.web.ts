// A browser's sound mixer that looks after itself. Unplugging headphones, a sleeping computer or a
// sound server that restarts can leave a page's mixer stopped for good; this notices and starts a new one.
const EVERY = 1500;

/** `reborn` is called after a new mixer replaced a dead one, to start whatever plays endlessly. */
export function liveContext(reborn: () => void) {
  let ctx: AudioContext | null = null;
  let quiet = false; // stopped on purpose
  let at = -1, stuck = 0;
  const wake = () => { if (ctx && !quiet && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); };
  const renew = () => {
    const old = ctx;
    ctx = null; at = -1; stuck = 0;
    old?.close().catch(() => {});
    reborn();
  };
  const get = () => {
    if (!ctx) {
      const mine = (ctx = new AudioContext());
      mine.addEventListener('statechange', () => { if (ctx === mine) wake(); });
    }
    return ctx;
  };
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, wake);
  document.addEventListener('visibilitychange', wake);
  setInterval(() => {
    if (!ctx || quiet || document.hidden) { at = -1; stuck = 0; return; }
    if (ctx.state === 'closed') { renew(); return; }
    if (ctx.state !== 'running') { wake(); return; }
    stuck = ctx.currentTime === at ? stuck + 1 : 0;
    at = ctx.currentTime;
    if (stuck >= 2) renew(); // says it is running, but its clock stands still
  }, EVERY);
  return { get, wake, renew, hush(on: boolean) { quiet = on; if (ctx) { if (on) ctx.suspend().catch(() => {}); else wake(); } } };
}
