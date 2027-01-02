// Draws everything that moves on the lawn, straight from the battle's state, once per frame.
import { getSave } from '../save';
import { type Art, BOULDER, formName, cracksOf, GLASS_CHIP, madeOf, BURST_ART, DEBRIS, foeArt, GRAVE, GROUND_CRACK, GALE_WIND, GUARDIAN_ART, isPainted, LID, SOLDIER_ART, MUTINY_MARK, NUKE_ART, type Pose, shotOf, SKIN, type Strip, wornArt } from '../art';
import { type Build, BUILDS, type BugId, COLS, ENEMY_WINDUP, type EnemyId, formOf, isHybrid, windupOf, ZOMBIES } from '../game/data';
import type { Battle } from '../game/engine';
import { fitted, type Worn } from '../game/gear';
import { crackStage } from './cracks';
import { type Clash, defOf as fighterDef } from '../game/clash';
import { type Fx, FX_LIFE, GROUNDED, lifeOf, noise } from './fx';
import type { Pen, Place } from './pen';
import { attackClock, frameOf, GROUND, hasStrip, muzzleOf } from './Sprite';
import { onLawn, type Stage } from './stage';
import type { Bolt } from '../game/arms';
import { kindOf, tierOf } from '../game/gear';
import { type Dress, item, wornGear } from './worn';

/** How large each shot is drawn. */
const SHOT_SIZE: Partial<Record<BugId, number>> = {
  spitter: 72, 'web-weaver': 76, 'glow-scorpion': 74, 'thorn-cannon': 84, scorpwasp: 84, voltwasp: 88, 'crystal-scorpion': 88, 'venom-tanker': 92, 'twin-bombard': 96,
  'needle-mosquito': 50, 'leaf-archer': 60, 'boulder-dung': 88, 'stick-sniper': 104,
};
const ENEMY_SCALE: Record<EnemyId, number> = { fly: 0.95, 'crimson-hornet': 0.98, 'black-widow': 1.02, 'shield-termite': 1.05, 'stag-beetle': 1.08, 'armored-rhino': 1.22, 'spring-flea': 0.95, 'spike-locust': 1.08, 'tin-roach': 1.08, 'blood-tick': 1.12, gnat: 0.72, mite: 0.8, skater: 1, 'boss-hornet-queen': 1.75, 'boss-tyrant': 1.95, 'boss-goliath-stag': 1.95 };

/** How large a bug is drawn, in pixels. */
export const bodySize = (s: Stage) => (s.up ? Math.min(s.lawn.row * 1.2, s.lawn.cell * 1.5) : Math.min(s.lawn.row * 1.62, s.lawn.cell * 1.32)) * s.u;
/** Screen position of a point on the lawn; ground is the line a lane's bugs stand on. */
const spot = (s: Stage, lane: number, x: number) => {
  // Upright, a bug's feet are near the lower edge of its tile.
  const p = s.up ? onLawn(s, lane + 0.5, x - 0.4) : onLawn(s, lane + 0.9, x);
  return { left: p.x * s.u, ground: p.y * s.u };
};
/** Upright, the two sides stand a little apart, so that a biting bug and its victim can both be seen. */
const APART = 0.1;
/** Turns something painted to point right toward where the enemies come from. */
const ahead = (s: Stage) => (s.up ? -Math.PI / 2 : 0);
/** Upright, bugs painted from the side are turned to face the enemy, about the middle of their body. Both sides turn the same way: right becomes up, left becomes down. */
const TURN = -(75 * Math.PI) / 180;
const facing = (s: Stage, at: Place, size: number): Place => {
  if (!s.up) return at;
  const c = size * 0.5;
  return { ...at, x: at.x - c * Math.sin(TURN), y: at.y - c + c * Math.cos(TURN), rot: (at.rot ?? 0) + TURN };
};
/** Where a bug's shots leave it, from the point it stands on. */
const mouth = (s: Stage, id: BugId, level: number, size: number, flip = false) => {
  let m = muzzleOf(wornArt(id, level), size);
  if (m && flip) m = { ...m, dx: -m.dx };
  if (!m || !s.up) return m;
  const mid = size * (GROUND - 0.5), y = mid - m.up;
  return { dx: m.dx * Math.cos(TURN) - y * Math.sin(TURN), up: mid - m.dx * Math.sin(TURN) - y * Math.cos(TURN) };
};
const pulse = (since: number, length: number) => (since >= 0 && since < length ? Math.sin((since / length) * Math.PI) : 0);
/** Painted stages are already drawn bigger. One that borrows the earlier picture is enlarged here. */
const stageScale = (id: BugId, level: number) => (isHybrid(id) ? 1.12 : 1) * (isPainted(id, level) ? 1 : 1 + (level - 1) * 0.11);

/** How large a bug is drawn: one of the player's, at a level, or a wild one. */
export const sizeOf = (s: Stage, id: string, level?: number) => bodySize(s) * (level ? stageScale(id as BugId, level) : ENEMY_SCALE[id.replace('zombie-', '') as EnemyId] ?? 1);
const foeScale = (e: { id: EnemyId; build?: Build; was?: { id: BugId; level: number } }) => (e.build ? BUILDS[e.build].size : 1) * (e.was ? 1 + (e.was.level - 1) * 0.11 : ENEMY_SCALE[e.id]);

interface Look { once?: boolean; flash?: boolean; /** Light around the outline. */ glow?: string; /** One larger shape behind instead, cheap enough for a whole team. */ rim?: string; glowAlpha?: number; /** Color over a poisoned or slowed bug. */ wash?: string; washAlpha?: number }
/** One bug in the square l, t, size measured from its place. */
function bug(pen: Pen, art: Art, pose: Pose, clock: number, size: number, at: Place, l: number, t: number, look: Look = {}) {
  const strip = art[pose];
  // Frames with extra room around the bug are drawn larger, with the feet kept on the ground line.
  const d = Math.round(size / (strip?.scale ?? 1));
  const moving = !!strip && pen.ready(strip, d, d);
  const still = pose === 'charge' && art.running ? art.running : art.still;
  const n = strip ? frameOf(strip, clock, look.once) : 0;
  const draw = (alpha: number, grow: number, tint?: string) => {
    const w = (moving ? d : size) * grow;
    const x = l + (size - w) / 2;
    const y = t + (moving ? (size - d) * GROUND : 0) - ((moving ? d : size) * (grow - 1)) / 2;
    const p = alpha === 1 ? at : { ...at, alpha: (at.alpha ?? 1) * alpha };
    if (moving) pen.frame(strip, n, p, x, y, w, w, tint); else pen.image(still, p, x, y, w, w, tint);
  };
  // A thin even edge: the shape in one color, nudged each way behind the bug.
  if (look.glow) {
    const e = size * 0.014, { x, y } = at;
    for (const [dx, dy] of [[-e, 0], [e, 0], [0, -e], [0, e]]) { at = { ...at, x: x + dx, y: y + dy }; draw(look.glowAlpha ?? 1, 1, look.glow); }
    at = { ...at, x, y };
  }
  if (look.rim && pen.cheapTint) draw(1, 1.055, look.rim);
  draw(1, 1);
  const over = look.flash ? '#fff' : look.wash;
  if (over) draw(look.flash ? 0.75 : look.washAlpha ?? 0.22, 1, over);
}

/** The cracks of a hurt glass bug, turned and carried along with its shell. */
function crackLines(pen: Pen, art: Art, pose: 'idle' | 'attack', clock: number, size: number, at: Place, c: ReturnType<typeof cracksOf>, stage: number) {
  const strip = art[pose];
  if (!stage || !c || !strip) return;
  const d = Math.round(size / (strip.scale ?? 1)), [sx, sy, turn] = c[pose][frameOf(strip, clock) % c[pose].length];
  if (!pen.ready(c.strip, d, d)) return;
  const px = (-d / 2 + sx * d) * (at.sx ?? 1), py = (-size + (size - d) * GROUND + sy * d) * (at.sy ?? 1), r = at.rot ?? 0;
  pen.frame(c.strip, stage - 1, { ...at, x: at.x + px * Math.cos(r) - py * Math.sin(r), y: at.y + px * Math.sin(r) + py * Math.cos(r), rot: r + ((turn - c.angle) * Math.PI) / 180 }, -c.pivot[0] * d, -c.pivot[1] * d, d, d);
}

const shadow = (pen: Pen, left: number, top: number, size: number) => pen.oval(left + size * 0.17, top + size * 0.895, size * 0.66, size * 0.08, '#0004');
function health(pen: Pen, left: number, top: number, size: number, ratio: number, color: string, u: number, always = false) {
  if (ratio >= 1 && !always) return;
  const x = left + size * 0.22, y = top + size * 0.25, w = size * 0.56;
  pen.box(x, y, w, 9 * u, 3 * u, '#1c120c');
  if (ratio > 0) pen.box(x + 2 * u, y + 2 * u, (w - 4 * u) * ratio, 5 * u, 2 * u, color);
}

/** A bug being carried to another tile: x is in tiles, lane in lanes, both measured to its feet. */
export interface Drag { key: number; x: number; lane: number; to: { lane: number; col: number } | null }
/** `pickedAt` is when the selected bug was tapped, in battle seconds. */
export function paintField(pen: Pen, battle: Battle, fx: readonly Fx[], selected: number | null, pickedAt: number, s: Stage, drag?: Drag | null) {
  const { u } = s;
  const now = battle.time;
  const base = bodySize(s);
  const chosen = selected === null ? undefined : battle.units.find((x) => x.key === selected);
  const partners = new Set(chosen ? battle.partnersOf(chosen).map((x) => x.key) : []);
  const layers: { z: number; draw: () => void }[] = [];
  /** What is lower on the screen is in front. `over` orders what stands in the same place. */
  const depth = (lane: number, x: number, over: number) => (s.up ? ((COLS - x) / COLS) * 5 + over * 0.2 : lane + over);

  for (const g of battle.guardians) {
    if (g.state === 'spent' || !battle.isOpen(g.lane)) continue;
    const charging = g.state === 'charging';
    layers.push({ z: depth(g.lane, charging ? g.x : 0, charging ? 0.9 : 0), draw: () => {
      const p = spot(s, g.lane, charging ? g.x : 0);
      const gs = Math.min(s.lawn.row * (s.up ? 1.12 : 1.5), 164) * u;
      if (s.up && !charging) p.ground = (s.lawn.y + s.lawn.h + 98) * u;
      const left = charging || s.up ? p.left - gs / 2 : (s.lawn.x + 12) * u - gs, top = p.ground - gs * GROUND;
      const art = GUARDIAN_ART[g.id];
      pen.key(`g${g.lane}`);
      if (charging) shadow(pen, left, top, gs);
      const beat = charging && !hasStrip(art, 'charge') ? Math.sin(now * 40) * 4 * u : 0;
      // Upright they stand off their pedestals and look up the lane, at what is coming.
      const ready = s.up && !charging, breath = ready ? Math.sin(now * 2 + g.lane) : 0;
      const at: Place = { x: left + gs / 2, y: top + gs / 2 + beat + breath * 2 * u, rot: s.up ? TURN - 0.4 + breath * 0.02 : charging ? 0.105 : 0, sx: charging ? 1.2 : 1, sy: charging ? 1.2 : 1 }, clock = ready ? 0 : charging ? now - g.startedAt : now;
      const dress: Dress = { skins: getSave().dressed, now, night: battle.night }, pose: Pose = ready || charging ? 'charge' : 'idle';
      wornGear(pen, 'apex', art, pose, clock, gs, at, -gs / 2, g.gear, false, false, true, dress);
      bug(pen, ready ? { ...art, still: art.running ?? art.still, idle: undefined } : art, charging ? 'charge' : 'idle', charging ? now - g.startedAt : now, gs, at, -gs / 2, -gs / 2);
      wornGear(pen, 'apex', art, pose, clock, gs, at, -gs / 2, g.gear, false, false, false, dress);
    } });
  }

  if (drag?.to) {
    const { cell, row } = s.lawn, p = onLawn(s, drag.to.lane, drag.to.col + (s.up ? 1 : 0));
    layers.push({ z: -1, draw: () => { pen.key('to'); pen.box(p.x * u, p.y * u, (s.up ? row : cell) * u, (s.up ? cell : row) * u, 8 * u, '#ffffff40'); } });
  }
  for (const b of battle.units) layers.push({ z: drag?.key === b.key ? 8 : depth(b.lane, b.x, 0.2), draw: () => {
    const p = drag?.key === b.key ? spot(s, drag.lane, drag.x) : spot(s, b.lane - (s.up ? APART : 0), b.x);
    const art = wornArt(b.id, b.level);
    const dress: Dress = { skins: getSave().dressed, now, night: battle.night, fame: b };
    const def = fitted(b.id, b.level, b.gear);
    const size = Math.round(base * stageScale(b.id, b.level));
    const attack = now - b.attackAt;
    const windup = windupOf(def);
    // Lean back, snap forward as the strike lands, then settle.
    const lean = attack < windup ? -Math.sin((attack / windup) * Math.PI * 0.5) : pulse(attack - windup, 0.2);
    const kick = art.attack?.hit ? 0 : attack < 0.6 ? lean * (def.shot ? 9 : 22) * u : 0;
    const age = now - b.bornAt;
    const fall = Math.max(0, 1 - age / 0.13);
    const land = pulse(age - 0.13, 0.22);
    const hurt = pulse(now - b.hitAt, 0.14);
    const breathe = hasStrip(art, 'idle') ? 1 : 1 + Math.sin(now * 3 + b.key) * 0.018;
    const strike = art.attack;
    const attacking = attack < (strike ? Math.min(strike.frames / strike.fps, def.every) : 0.3);
    const left = p.left - size / 2, top = p.ground - size * GROUND;
    // A tapped bug wobbles like jelly and settles. The ones it can merge with rock from side to side.
    const tapped = selected === b.key ? now - pickedAt : 9;
    const jelly = tapped < 0.9 ? Math.sin(tapped * 24) * Math.exp(-tapped * 4.5) * 0.24 : 0;
    const rock = partners.has(b.key) ? Math.sin(now * 7) * 0.07 : tapped < 0.9 ? Math.sin(tapped * 17) * Math.exp(-tapped * 4.5) * 0.12 : 0;
    pen.key(`u${b.key}`);
    shadow(pen, left, top, size);
    // Under its lid, a lurking spider is only a patch of ground.
    if (b.hidden && def.lurks && drag?.key !== b.key) { pen.image(LID, facing(s, { x: p.left, y: top + size }, size), -size / 2, -size, size, size); return; }
    const place = facing(s, { ...(b.hidden ? { alpha: 0.42 + Math.sin(now * 2 + b.key) * 0.06 } : null), x: p.left + (s.up ? kick * 0.3 : kick) - hurt * 7 * u, y: top + size - (s.up ? kick * 0.9 : 0) - fall * fall * 90 * u, rot: rock, sx: ((1 + land * 0.18 + hurt * 0.05) / breathe) * (1 + jelly), sy: (1 - land * 0.22 - hurt * 0.05) * breathe * (1 - jelly) }, size);
    wornGear(pen, formName(b.id, b.level), art, attacking ? 'attack' : 'idle', attacking ? attackClock(strike, attack, windup) : now + b.key * 0.37, size, place, -size, b.gear, false, false, true, dress);
    bug(pen, art, attacking ? 'attack' : 'idle', attacking ? attackClock(strike, attack, windup) : now + b.key * 0.37, size, place, -size / 2, -size,
      { flash: now - b.hitAt < 0.05 || (b.level > 1 && age < 0.12), glow: selected === b.key ? '#fff3c4' : partners.has(b.key) ? '#8dff4a' : undefined, glowAlpha: selected === b.key ? 1 : 0.6 + Math.sin(now * 5) * 0.3 });
    wornGear(pen, formName(b.id, b.level), art, attacking ? 'attack' : 'idle', attacking ? attackClock(strike, attack, windup) : now + b.key * 0.37, size, place, -size, b.gear, false, false, false, dress);
    if (madeOf(b.id, b.level) === 'glass') crackLines(pen, art, attacking ? 'attack' : 'idle', attacking ? attackClock(strike, attack, windup) : now + b.key * 0.37, size, place, cracksOf(b.id, b.level), crackStage(b));
    health(pen, left, top, size, b.hp / b.maxHp, '#5fd04a', u);
  } });

  for (const l of battle.pools) layers.push({ z: s.up ? -0.2 : l.lane - 0.05, draw: () => {
    // Bubbling poison, flat on the grass: two splashes out of step, so that it never stops.
    const p = spot(s, l.lane, l.x), fade = Math.min(1, (l.until - now) * 2), strip = BURST_ART['impact-toxic-caterpillar'], d = Math.round(base * 1.15), long = strip.frames / strip.fps;
    if (!pen.ready(strip, d, d)) return;
    for (const k of [0, 0.5]) {
      const c = ((now * 0.55) / long + k + l.key * 0.37) % 1;
      pen.key(`l${l.key}${k}`);
      pen.frame(strip, Math.min(strip.frames - 1, Math.floor(c * strip.frames)), { x: p.left, y: p.ground, sy: 0.42, alpha: Math.sin(c * Math.PI) * 0.9 * fade }, -d / 2, -d / 2, d, d);
    }
  } });
  for (const t of battle.troops) layers.push({ z: depth(t.lane, t.x, 0.35), draw: () => {
    // The queen's own soldiers, smaller than she is.
    const p = spot(s, t.lane - (s.up ? APART : 0), t.x), size = Math.round(base * (0.62 + t.level * 0.07)), art = SOLDIER_ART;
    const hit = now - t.attackAt, fights = hit < 0.5, top = p.ground - size * GROUND;
    pen.key(`t${t.key}`);
    shadow(pen, p.left - size / 2, top, size);
    bug(pen, art, fights ? 'attack' : 'walk', fights ? hit : t.marching ? now - t.bornAt : 0, size, facing(s, { x: p.left, y: top + size, alpha: Math.min(1, (now - t.bornAt) * 4) }, size), -size / 2, -size, { flash: now - t.hitAt < 0.05 });
    health(pen, p.left - size / 2, top, size, t.hp / t.maxHp, '#5fd04a', u);
  } });

  bolts(layers, pen, battle.bolts, s, now, base, battle.night, depth);
  for (const g of battle.graves) layers.push({ z: depth(g.lane, g.x, 0.15), draw: () => {
    // A mound that swells and glows, and shakes just before something comes out.
    const p = spot(s, g.lane, g.x), wait = Math.max(0, g.at - now), full = Math.min(1, (ZOMBIES.buried - wait) * 3);
    const soon = wait < 0.8, w = base * 0.95;
    pen.key(`v${g.key}`);
    pen.image(GRAVE, { x: p.left + (soon ? Math.sin(now * 55) * 3 * u : 0), y: p.ground + base * 0.05, sx: full * (soon ? 1.06 : 1), sy: full * (soon ? 1.2 + Math.sin(now * 40) * 0.08 : 1 + Math.sin(now * 5 + g.key) * 0.03) }, -w / 2, -w * 0.371, w, w * 0.371);
  } });

  for (const e of battle.enemies) layers.push({ z: depth(e.lane, e.x, 0.5), draw: () => {
    const es = base * foeScale(e);
    const p = spot(s, e.lane + (s.up ? APART : 0), e.x + (s.up ? 0.62 : 0));
    const { art, sick: green, flip } = foeArt(e);
    const attack = now - e.attackAt;
    // Climbs out of the ground, rocking.
    const out = e.risen ? Math.min(1, (now - e.bornAt) / ZOMBIES.climb) : 1;
    const swing = art.attack;
    const lunge = swing?.hit ? 0 : -pulse(attack - ENEMY_WINDUP, 0.28) * 20 * u;
    const flinch = pulse(now - e.hitAt, 0.13);
    // Goliath rears up and shakes, then runs with its head down.
    const wind = e.windAt === undefined ? 0 : Math.min(1, (now - e.windAt) / 0.4), run = !!e.ram;
    const mad = (e.mutinyUntil ?? 0) > now, stunned = (e.stunUntil ?? 0) > now;
    const slowed = e.slowUntil > now, sick = e.poisonUntil > now;
    const step = e.biting || out < 1 || hasStrip(art, 'walk') ? 0 : Math.abs(Math.sin((now - e.bornAt) * (slowed ? 4 : 8)));
    const biting = e.biting && attack < (swing ? swing.frames / swing.fps : 0.6);
    // A flea sails over the bug it hopped.
    const jump = now - (e.hopAt ?? -9) < 0.45 ? 1 - (now - e.hopAt!) / 0.45 : 0;
    if (s.up) p.ground -= jump * s.lawn.cell * u * 1.15; else p.left += jump * s.lawn.cell * u * 1.15;
    p.ground -= Math.sin(jump * Math.PI) * base * 0.75;
    // Bosses are wider than a lane, so in the outer ones they stay inside the screen.
    if (s.up) p.left = Math.min((s.w * u) - es * 0.42, Math.max(es * 0.42, p.left));
    const left = p.left - es / 2, top = p.ground - es * GROUND;
    pen.key(`e${e.key}`);
    shadow(pen, left, top, es);
    const pose: Pose = biting ? 'attack' : (wind || run) && art.charge ? 'charge' : hasStrip(art, 'walk') ? 'walk' : 'idle', clock = biting ? attack : e.biting || stunned || wind ? 0 : (now - e.bornAt) * (run ? 4 : 1);
    const at = facing(s, { x: p.left + (s.up ? lunge * 0.3 : lunge) + flinch * 9 * u + ((stunned && !e.frozen) || wind ? Math.sin(now * 60) * (2 + wind) * u : 0) + wind * 14 * u, y: top + es - (s.up ? lunge * 0.9 : 0) - step * 5 * u, rot: ((step * 3 + flinch * 5) * Math.PI) / 180 + (out < 1 ? Math.sin(now * 22) * 0.09 : 0) + wind * 0.13 - (run ? 0.12 : 0), sx: !!e.turned === !!flip ? 1 : -1, sy: (1 - flinch * 0.07) * (0.08 + 0.92 * out) }, es);
    bug(pen, art, pose, clock, es, at, -es / 2, -es,
      { flash: now - e.hitAt < 0.05, wash: stunned && e.frozen ? '#7fd4ff' : mad ? '#b34dff' : green ? '#3fae2a' : sick ? '#7dff2a' : slowed ? '#9fd8ff' : undefined, washAlpha: stunned && e.frozen ? 0.6 : green ? 0.45 : undefined, glow: wind || run || e.build === 'alpha' ? '#ff4a1c' : undefined, glowAlpha: 0.6 + Math.sin(now * 4 + e.key) * 0.3 });
    if (e.gear && !e.risen) wornGear(pen, e.id, art, pose, clock, es, at, -es, e.gear, true);
    if (mad) pen.image(MUTINY_MARK, { x: left + es * 0.32, y: top + es * 0.02 + Math.sin(now * 5 + e.key) * 3 * u }, 0, 0, es * 0.36, es * 0.36);
    if (out === 1) health(pen, left, top, es, e.hp / e.maxHp, '#e8382a', u);
  } });

  for (const shot of battle.shots) layers.push({ z: depth(Math.round(shot.lane), shot.x, shot.crushed ? 0.6 : 0.7), draw: () => {
    const p = spot(s, shot.lane, shot.x);
    pen.key(`s${shot.key}`);
    if (shot.crushed) {
      // A ball that turns exactly as far as it travels.
      const d = Math.round(base * (0.52 + shot.level * 0.07));
      const top = p.ground - d - Math.abs(Math.sin(shot.x * 5)) * 3 * u;
      shadow(pen, p.left - d / 2, top, d);
      pen.image(BOULDER, { x: p.left, y: top + d / 2, rot: (shot.x * s.lawn.cell * u) / (d / 2) }, -d / 2, -d / 2, d, d);
      return;
    }
    const vx = shot.vx ?? 1, vy = shot.vy ?? 0;
    const angle = s.up ? Math.atan2(-vx * s.lawn.cell, vy * s.lawn.row) : Math.atan2(vy * s.lawn.row, vx * s.lawn.cell);
    const ss = (SHOT_SIZE[shot.from] ?? 76) * (1 - (shot.level - 1) * 0.06) * u;
    // Leaves from the stinger or barrel, then settles to the lane's height.
    const settle = Math.max(0, 1 - (now - shot.firedAt) / 0.25);
    const muzzle = settle ? mouth(s, shot.from, shot.level, base * stageScale(shot.from, shot.level)) : null;
    const start = 0.35 * s.lawn.cell * u;
    const y = p.ground - base * 0.42 + (muzzle ? base * 0.42 - muzzle.up + (s.up ? start : 0) : 0) * settle;
    const x = p.left + (muzzle ? (s.up ? muzzle.dx - APART * s.lawn.row * u : muzzle.dx - start) : 0) * settle;
    const throb = 1 + Math.sin(now * 45 + shot.key) * 0.08;
    // Two fading copies behind the shot make its trail.
    // One shot for each stage, side by side: an evolved bug has more barrels.
    const gap = ss * 0.3;
    for (let k = 0; k < shot.level; k++) for (let i = 2; i >= 0; i--) {
      const off = (k - (shot.level - 1) / 2) * gap, lag = k % 2 ? ss * 0.22 : 0;
      const w = ss * (2 - throb) * (1 + i * 0.12), h = ss * throb * (1 - i * 0.16);
      pen.image(shotOf(shot.from), { x, y, rot: angle, alpha: [1, 0.35, 0.14][i] }, -ss * i * 0.34 - w / 2 - lag, -h / 2 + off, w, h);
    }
  } });

  fx.forEach((f, i) => {
    if (now < f.at) return;
    layers.push({ z: f.kind === 'dusk' ? -0.5 : f.kind === 'scorch' ? -1 : f.kind === 'bomb' || f.kind === 'mushroom' ? 8 : f.kind === 'text' || f.kind === 'coin' ? 9 : f.kind === 'crack' ? s.up ? 0 : f.lane + 0.1 : depth(f.lane, f.x, 0.8), draw: () => { pen.key(`${f.kind}${f.at}${i}`); effect(pen, f, now, base, s); } });
  });

  layers.sort((a, b) => a.z - b.z);
  for (const l of layers) l.draw();
}

/** Team deathmatch: ours face the enemy's side, theirs face ours and glow red at the edges. */
export function paintClash(pen: Pen, clash: Clash, fx: readonly Fx[], s: Stage) {
  const { u } = s, now = clash.time, base = bodySize(s);
  const layers: { z: number; draw: () => void }[] = [];
  const depth = (lane: number, x: number, over: number) => (s.up ? ((COLS - x) / COLS) * 5 + over * 0.2 : lane + over);
  const width = s.w * u;
  for (const f of clash.fighters) layers.push({ z: depth(f.lane, f.x, f.side === 'blue' ? 0.2 : 0.4), draw: () => {
    const red = f.side === 'red', dir = red ? 1 : -1, p = spot(s, f.lane + (s.up ? APART * dir : 0), f.x + (s.up && red ? 0.4 : 0));
    const beast = f.id === 'guardian', id = f.id as BugId, art = beast ? GUARDIAN_ART[f.guardian!] : wornArt(id, f.level);
    // A turned bug keeps the clothes it came in.
    const dress: Dress | undefined = red === (f.turnedUntil === undefined) ? undefined : { skins: getSave().dressed, now, night: false, fame: f };
    const def = fighterDef(f), size = Math.round(base * (beast ? 1.25 : stageScale(id, f.level)));
    const windup = windupOf(def), attack = now - f.attackAt, strike = beast ? undefined : art.attack, age = now - f.bornAt;
    const lean = attack < windup ? -Math.sin((attack / windup) * Math.PI * 0.5) : pulse(attack - windup, 0.2);
    const kick = strike?.hit ? 0 : attack < 0.6 ? lean * (def.shot ? 9 : 22) * u : 0;
    const hurt = pulse(now - f.hitAt, 0.14), grow = Math.min(1, 0.4 + age * 3), attacking = attack < (strike ? Math.min(strike.frames / strike.fps, def.every) : 0.3) && !beast;
    // Bugs are painted standing; on the march they bob. Never turned or stretched here: a browser copies a level picture much faster.
    const step = f.walking ? Math.abs(Math.sin((age + f.key) * 8)) : 0, stunned = (f.stunUntil ?? 0) > now;
    p.left = Math.min(width - size * 0.3, Math.max(size * 0.3, p.left));
    const left = p.left - size / 2, top = p.ground - size * GROUND, clock = attacking ? attackClock(strike, attack, windup) : (f.walking ? 1.6 : 1) * now + f.key * 0.37;
    const pose: Pose = attacking ? 'attack' : beast && f.walking ? 'charge' : 'idle';
    pen.key(`f${f.key}`);
    shadow(pen, left, top, size);
    const at = facing(s, { x: p.left - dir * (s.up ? kick * 0.3 : kick) + dir * hurt * 7 * u + (stunned ? Math.sin(now * 60) * 2 * u : 0), y: top + size - (s.up ? -dir * kick * 0.9 : 0) - step * 6 * u, sx: (red ? -1 : 1) * grow, sy: grow }, size);
    const form = beast ? 'apex' : formName(id, f.level), shown = beast && pose === 'charge' ? 'charge' : attacking ? 'attack' : 'idle';
    wornGear(pen, form, art, shown, clock, size, at, -size, f.gear, false, false, true, dress);
    bug(pen, art, pose, clock, size, at, -size / 2, -size, {
      flash: now - f.hitAt < 0.05 || (f.level > 1 && age < 0.12), wash: f.turnedUntil !== undefined ? '#b34dff' : f.poisonUntil > now ? '#7dff2a' : f.slowUntil > now ? '#9fd8ff' : undefined,
      rim: red ? '#ff2a1c' : undefined,
    });
    wornGear(pen, form, art, shown, clock, size, at, -size, f.gear, false, false, false, dress);
    health(pen, left, top, size, f.hp / f.maxHp, red ? '#e8382a' : '#5fd04a', u, true);
  } });
  bolts(layers, pen, clash.bolts, s, now, base, false, depth);
  for (const shot of clash.shots) layers.push({ z: depth(shot.lane, shot.x, 0.7), draw: () => {
    const red = shot.side === 'red', p = spot(s, shot.lane, shot.x), ss = (SHOT_SIZE[shot.from] ?? 76) * (1 - (shot.level - 1) * 0.06) * u, settle = Math.max(0, 1 - (now - shot.firedAt) / 0.25);
    const muzzle = settle ? mouth(s, shot.from, shot.level, base * stageScale(shot.from, shot.level), red) : null, y = p.ground - base * 0.42 - (muzzle ? (muzzle.up - base * 0.42) * settle : 0), x = p.left;
    pen.key(`s${shot.key}`);
    for (let k = 0; k < shot.level; k++) for (let i = 1; i >= 0; i--) {
      const off = (k - (shot.level - 1) / 2) * ss * 0.3, w = ss * (1 + i * 0.12), h = ss * (1 - i * 0.16);
      pen.image(shotOf(shot.from), { x, y, rot: ahead(s) + (red ? Math.PI : 0), alpha: i ? 0.3 : 1 }, -ss * i * 0.34 - w / 2 - (k % 2 ? ss * 0.22 : 0), -h / 2 + off, w, h);
    }
  } });
  fx.forEach((f, i) => { if (now >= f.at) layers.push({ z: f.kind === 'dusk' ? -0.5 : f.kind === 'text' || f.kind === 'coin' ? 9 : f.kind === 'crack' ? (s.up ? 0 : f.lane + 0.1) : depth(f.lane, f.x, 0.8), draw: () => { pen.key(`${f.kind}${f.at}${i}`); effect(pen, f, now, base, s); } }); });
  layers.sort((a, b) => a.z - b.z);
  for (const l of layers) l.draw();
}

function play(pen: Pen, strip: Strip, clock: number, at: Place, l: number, t: number, d: number, once?: boolean) {
  if (pen.ready(strip, d, d)) pen.frame(strip, frameOf(strip, clock, once), at, l, t, d, d);
}

const BALL: BugId[] = ['boulder-dung', 'boulder-dung', 'thorn-cannon', 'crystal-scorpion', 'volt-dragonfly'];
/** Cannonballs, blades and lances on their way. */
function bolts(layers: { z: number; draw: () => void }[], pen: Pen, all: Bolt[], s: Stage, now: number, base: number, night: boolean, depth: (lane: number, x: number, over: number) => number) {
  for (const b of all) layers.push({ z: depth(b.lane, b.x, 0.7), draw: () => {
    const kind = kindOf(b.gear), tier = tierOf(b.gear), age = now - b.firedAt, p = spot(s, b.lane, b.x), y = p.ground - base * 0.5, way = ahead(s) + (b.dir < 0 ? Math.PI : 0);
    const dress: Dress | undefined = b.dir < 0 ? undefined : { skins: getSave().dressed, now, night };
    pen.key(`a${b.key}`);
    if (kind === 'cannon') {
      const w = base * (0.3 + tier * 0.025), rolls = tier < 3;
      for (let i = 1; i >= 0; i--) pen.image(shotOf(BALL[tier - 1]), { x: p.left - (s.up ? 0 : b.dir * i * w * 0.4), y: y + (s.up ? b.dir * i * w * 0.4 : 0), rot: rolls ? age * 9 * b.dir : way, alpha: i ? 0.3 : 1 }, -w / 2, -w / 2, w * (rolls ? 1 : 1.5), w);
    } else item(pen, b.gear, { x: p.left, y, rot: kind === 'dagger' ? age * 20 * b.dir : way }, base * (kind === 'dagger' ? 0.34 : 0.62), dress);
  } });
}

const blastSize = (s: Stage) => Math.round((s.up ? s.lawn.w * 1.5 : s.lawn.h * 1.25) * s.u);
export const galeWidth = (s: Stage) => s.lawn.cell * (s.up ? 3 : 4) * s.u;
function effect(pen: Pen, f: Fx, now: number, size: number, s: Stage) {
  const { u } = s;
  const t = Math.min(1, Math.max(0, (now - f.at) / lifeOf(f)));
  const out = f.muzzle && mouth(s, f.muzzle.id, f.muzzle.level, size, f.flip);
  const { left: bx, ground } = spot(s, f.lane, f.x);
  const x = (out ? bx + out.dx : f.muzzle ? bx + size * (f.flip ? -0.4 : 0.4) : bx) - (s.up && f.muzzle ? APART * s.lawn.row * u : 0);
  const mid = ground - (out ? out.up : size * 0.4);
  switch (f.kind) {
    case 'burst': {
      const strip = BURST_ART[f.art];
      const d = Math.round(size * (f.scale ?? 0.6));
      // Muzzle blasts point right, so they turn with the shots.
      const blast = f.art.startsWith('muzzle');
      play(pen, strip, t * (strip.frames / strip.fps), { x, y: GROUNDED.includes(f.art) ? ground - d * 0.43 : mid, rot: blast ? ahead(s) : 0, sx: blast && f.flip ? -1 : 1, alpha: 1 - t ** 6 }, blast ? -d * 0.06 : -d / 2, -d / 2, d, true);
      return;
    }
    case 'swing': {
      // The scythe itself, swept from high behind to low in front, with its own trail.
      const turn = f.flip ? -1 : 1, w = size * 0.85, far = s.lawn.cell * (s.up ? 0.75 : 0.62) * u, face = ahead(s) + (f.flip ? Math.PI : 0);
      for (let i = 2; i >= 0; i--) {
        const k = Math.max(0, t - i * 0.1), a = (-1.5 + k * k * (3 - 2 * k) * 2.7) * turn, way = face + a;
        item(pen, f.gear, { x: x + Math.cos(way) * far, y: mid + Math.sin(way) * far, rot: way + 0.5 * turn, sy: turn, alpha: (i ? 0.28 : 1) * (1 - t ** 5) }, w, f.flip ? undefined : { skins: getSave().dressed, now, night: false });
      }
      return;
    }
    case 'chips': { const d = Math.round(size * 1.1); play(pen, GLASS_CHIP, t * (GLASS_CHIP.frames / GLASS_CHIP.fps), { x, y: ground - size * 0.4 }, -d / 2, -d / 2, d, true); return; }
    case 'beam': {
      // The bug's own shot, drawn out along the lane; it swells, burns and thins away.
      const w = (s.lawn.cell * (COLS - f.x) + 40) * u, thick = size * 0.55 * Math.sin(Math.min(1, t * 1.6 + 0.25) * Math.PI) ** 0.6;
      for (const [k, a] of [[1, 0.45], [0.55, 0.9], [0.25, 1]]) pen.image(shotOf(f.id), { x, y: mid, rot: ahead(s), alpha: a * (1 - t ** 3) }, -w * 0.04, (-thick * k) / 2, w * 1.04, thick * k);
      return;
    }
    case 'dusk': {
      const { x: l, y: top, w, h } = s.lawn, a = Math.round(Math.min(1, t * 6, (1 - t) * 3) * 190).toString(16).padStart(2, '0');
      pen.box(l * u, top * u, w * u, h * u, 6 * u, f.color + a);
      return;
    }
    case 'crack': {
      const w = size * 6.2, open = Math.min(1, t * 7);
      pen.image(GROUND_CRACK, { x, y: ground - w * 0.03, rot: ahead(s), sx: open, sy: 0.5 + open * 0.5, alpha: t < 0.6 ? 1 : (1 - t) / 0.4 }, -w * 0.525, -w * 0.1, w * 1.05, w * 0.2);
      return;
    }
    case 'gale': {
      const w = galeWidth(s), h = w / 2, go = (1 - (1 - t) ** 2) * s.lawn.cell * 3 * u;
      if (pen.ready(GALE_WIND, w, h)) pen.frame(GALE_WIND, frameOf(GALE_WIND, t * (GALE_WIND.frames / GALE_WIND.fps), true), { x: s.up ? x : x + go, y: s.up ? ground - go : ground - h * 0.44, rot: ahead(s), alpha: t > 0.75 ? (1 - t) * 4 : 1 }, -w / 2, -h / 2, w, h);
      return;
    }
    case 'bomb': {
      const w = Math.min(s.lawn.row, 110) * 1.7 * u, h = w * 2, floor = (s.lawn.y + s.lawn.h * 0.9) * u, d = blastSize(s);
      pen.ready(NUKE_ART.blast, d, d); // on its way while the bomb falls
      if (pen.ready(NUKE_ART.drop, w, h)) pen.frame(NUKE_ART.drop, frameOf(NUKE_ART.drop, now), { x, y: -h + (floor + h * 0.03) * t * t, sx: 1, sy: 1 }, -w / 2, 0, w, h);
      return;
    }
    case 'mushroom': {
      const { lawn } = s, d = blastSize(s);
      if (t < 0.22) pen.box(lawn.x * u - lawn.w * u, -lawn.h * u, lawn.w * 3 * u, lawn.h * 4 * u, 0, `#ffffff${Math.round((1 - t / 0.22) * 255).toString(16).padStart(2, '0')}`);
      if (pen.ready(NUKE_ART.blast, d, d)) pen.frame(NUKE_ART.blast, frameOf(NUKE_ART.blast, t * (NUKE_ART.blast.frames / NUKE_ART.blast.fps), true), { x: (lawn.x + lawn.w / 2) * u, y: (lawn.y + lawn.h * 0.96) * u, alpha: t > 0.85 ? (1 - t) / 0.15 : 1 }, -d / 2, -d * 0.9, d, d);
      return;
    }
    case 'scorch': pen.image(NUKE_ART.scorch, { x: s.lawn.x * u, y: (s.lawn.y + (s.up ? s.lawn.h : 0)) * u, rot: ahead(s), alpha: Math.min(1, (1 - t) * 1.6) }, 0, 0, (s.up ? s.lawn.h : s.lawn.w) * u, (s.up ? s.lawn.w : s.lawn.h) * u); return;
    case 'text': {
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.2, (t - 0.15) * 2);
      pen.text(f.text, x, ground - size * 0.95 - t * 34 * u, 30 * u, pop, f.color, 1 - t ** 4);
      return;
    }
    case 'bits': {
      const sec = t * FX_LIFE.bits;
      for (let i = 0; i < f.n; i++) {
        const a = noise(f.seed + i), b = noise(f.seed + i * 3.7 + 1), c = noise(f.seed + i * 7.3 + 2);
        const vx = (a - 0.3) * 330 * f.power, vy = -(120 + b * 230) * f.power;
        const y = vy * sec + 520 * sec * sec; // gravity
        const d = Math.round((22 + c * 30) * u * Math.min(1.4, 0.55 + f.power * 0.5));
        play(pen, DEBRIS[f.of], Math.floor(b * 8) + 0.5, { x: x + vx * sec * u, y: mid + Math.min(y * u, size * 0.36), rot: ((a - 0.5) * 1400 * sec * Math.PI) / 180, alpha: 1 - t ** 4 }, -d / 2, -d / 2, d);
      }
      return;
    }
    case 'flyer': {
      const q = spot(s, f.toLane, f.toX), k = t * t, g = 1 - t * 0.45;
      bug(pen, wornArt(f.id, f.level), 'idle', 0, size, { x: x + (q.left - x) * k, y: ground + (q.ground - ground) * k - size * (GROUND - 0.5) - Math.sin(t * Math.PI) * 50 * u, rot: (t * 200 * Math.PI) / 180, sx: g, sy: g, alpha: 1 - t * 0.4 }, -size / 2, -size / 2);
      return;
    }
    case 'coin': {
      // The bounty flies to the Nectar counter in the top corner.
      const k = t * t * (3 - 2 * t), d = 40 * u;
      if (t <= 0.95) pen.image(SKIN.nectar, { x: x + (44 * u - x) * k, y: mid + (46 * u - mid) * k - Math.sin(t * Math.PI) * 40 * u }, -d / 2, -d / 2, d, d);
      return;
    }
    case 'enemy-corpse': { const { art, flip } = foeArt(f); corpse(pen, art, 1, f.trampled, t, Math.round(size * foeScale(f)), x, ground, u, flip, 0, '', undefined, s.up); return; }
    case 'unit-corpse': corpse(pen, wornArt(f.id, f.level), f.flip ? 1 : -1, false, t, size, x, ground, u, f.flip, lifeOf(f), formName(f.id, f.level), f.gear, s.up, f.flip ? undefined : { skins: getSave().dressed, now, night: false, fame: { beaten: f.beaten } });
  }
}

function corpse(pen: Pen, art: Art, side: 1 | -1, thrown: boolean, t: number, size: number, x: number, ground: number, u: number, flip?: boolean, life = 0, form = '', gear?: Worn, up = false, dress?: Dress) {
  const s = t * (thrown || !art.death ? FX_LIFE['enemy-corpse'] : Math.max(FX_LIFE['enemy-corpse'], life));
  const played = !!art.death && !thrown;
  const turn = thrown ? s * 900 : played ? 0 : side * t * 80;
  const at: Place = { x: x + side * (thrown ? 420 : 40) * s * u, y: ground - size * (GROUND - 0.5) + (thrown ? (-620 * s + 900 * s * s) * u : 0), rot: (turn * Math.PI) / 180 + (up ? TURN : 0), sx: flip ? -1 : 1, alpha: played ? 1 : 1 - t ** 3 };
  if (played && gear) wornGear(pen, form, art, 'death', s, size, { ...at, alpha: Math.max(0, 1 - t * 1.3) }, -size / 2, gear, false, true, true, dress);
  bug(pen, art, thrown ? 'idle' : 'death', s, size, at, -size / 2, -size / 2, { once: true, flash: s < 0.06 });
  if (played && gear) wornGear(pen, form, art, 'death', s, size, { ...at, alpha: Math.max(0, 1 - t * 1.3) }, -size / 2, gear, false, true, false, dress);
}
