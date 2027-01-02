// The arena duel as it is shown: it runs the rules (game/arena.ts), turns what they report into sounds and effects,
// and paints the floor with the battlefield's pen. The bars, cards and buttons around it are in ArenaDuel.tsx.
import { type Art, artOf, CARDS, ENEMY_ART, GUARDIAN_ART, BURST_ART, type BurstId, burstOf, shotOf, type Strip } from '../../art';
import { attackSound, playSfx } from '../../audio/sfx';
import {
  type ArenaDeck, type ArenaEvent, FH, FIGHT_TIME, FORM_TIME, type Formation, formationOf, FW, HEARTS, kindOf, type Line, linesOf, Match, MID, PICK_TIME, PLAIN_LINES, POWER,
  SHAPES, type Side, type Step, type Unit, APEX, APEX_DOES, type Order, ORDERS, APEX_ID,
  plainId, type Rival,
} from '../../game/arena';
import { type BugId, GUARDIANS } from '../../game/data';
import { BACK } from '../packs/art';
import type { Pen } from '../pen';
import { testing } from '../../testing';
import { FLAG, GREEN, RED, ROYAL_ART, STUMP, UI } from './art';

export type ShapeName = 'rows' | 'wedge' | 'pincer' | 'draw';
const GROUND = 0.94; // how far down its frame a creature's feet are, as in Sprite.tsx
/** How large a creature of size 1 is drawn, in screen points of the 360 wide screen. */
const BODY = 46;
/** Creatures are shown close up: this large, with a card's leader larger than its helpers. */
const CLOSE = { body: 70, lead: 1.2, helper: 0.85 };
/** How far the camera moves in once the armies clash. */
const ZOOM = 1.3;
const STEP = 1 / 30;
const [X0, X1, Y0, Y1] = STUMP.floor;
/** Where the graveyard stones stand: the fallen fly there. */
export const STONE = { you: { x: 0, y: Y1 + 14 }, foe: { x: 296, y: Y0 - 36 } };
/** Where each side's Apex meter sits. */
export const METER = { you: { x: 306, y: 572 }, foe: { x: 306, y: 178 } };
/** A trial (koba has not judged it): with a fortress in each army's own corner, the graveyards and meters move to the other corners. */
export function clearCorners(on: boolean) {
  Object.assign(STONE.you, on ? { x: 296, y: Y1 + 14 } : { x: 0, y: Y1 + 14 }); Object.assign(STONE.foe, on ? { x: 0, y: 150 } : { x: 296, y: Y0 - 36 });
  Object.assign(METER.you, on ? { x: 306, y: 496 } : { x: 306, y: 572 }); Object.assign(METER.foe, on ? { x: 4, y: 212 } : { x: 306, y: 178 });
}
const hex = (a: number) => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
/** The soft shadow painted for the cards. */
const SOFT_SHADOW = CARDS[0].layers.find((l) => l.k === 'shadow')!.image;
const arts: Record<string, Art> = {};
/** A map boss wears its enemy pictures, which look left; a chief wears its own creature's. */
const bossArt = (kind: string) => (ENEMY_ART as Record<string, Art | undefined>)[kind];
/** An Apex Guardian runs in its charging pose and strikes in it too. */
const apexArt = (kind: string): Art | undefined => { const g = kindOf(kind)?.apex, a = g && GUARDIAN_ART[g]; return a ? { ...a, walk: a.charge, attack: a.charge } : undefined; };
const artFor = (kind: string) => (arts[kind] ??= bossArt(kind) ?? ROYAL_ART[kind] ?? apexArt(kind) ?? artOf(plainId(kind) as BugId, 1));
/** The creature whose sparks and sounds a kind uses. */
const actor = (kind: string) => (bossArt(kind) ? 'emberfang' : ROYAL_ART[kind] ? 'spitter' : kindOf(kind)?.apex ? 'rhino-beetle' : plainId(kind)) as BugId;
export const stillOf = (kind: string) => artFor(kind).still;

interface Fx { art: Strip; x: number; y: number; size: number; t: number }
interface Shot { ax: number; ay: number; bx: number; by: number; t: number; kind: string }
interface Bit { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; c: string; t: number; life: number }
interface Ghost { x: number; y: number; t: number; side: Side }
interface Fan { team: Side; kind: string; x: number; y: number; p: number; flag: boolean }
type Mood = 'idle' | 'cheer' | 'boo' | 'gasp' | 'stomp';

export class Duel {
  readonly m: Match;
  /** Seconds since the duel began, for everything that moves. */
  clock = 0;
  /** The cards are hidden so the player can look at the armies. */
  hide = false;
  shapeName: ShapeName = 'rows';
  /** Lines drawn so far, and the one under the finger. */
  drawn: Line[] = [];
  drawing: Line | null = null;
  note = ''; private noteUntil = 0;
  /** The big word in the middle: a painted word or plain letters. */
  call: { word?: 'fight'; text?: string; at: number; ms: number } | null = null;
  /** The match is over and the crowd has had its moment. */
  ended = false;
  private busy = 0; private picks = 0; private endAt = 0; private ticked = 0; private chanted = false;
  private fx: Fx[] = []; private shots: Shot[] = []; private bits: Bit[] = []; private ghosts: Ghost[] = []; private fans: Fan[] = [];
  /** When each side's Royal last gave an order: it raises its banner. */
  ordered: Record<Side, number> = { you: -9, foe: -9 };
  private shake = 0; private mood: Record<Side, Mood> = { you: 'idle', foe: 'idle' }; private moodUntil = 0;
  /** How large creatures are drawn: a size 1 creature in screen points, and how much a card's leader and its helpers differ from it. */
  look = { ...CLOSE };
  /** The camera: how far it has moved in, and the point of the screen it looks at. */
  cam = { zoom: 1, x: 180, y: (Y0 + Y1) / 2 };
  private owed = 0; private flash = new Map<number, number>(); private mended = new Map<number, number>(); private heard: Record<string, number> = {};

  constructor(deck: ArenaDeck | string, seed: number, private readonly saveFormation?: (f: Formation) => void, rival?: { deck: ArenaDeck } & Rival) {
    this.m = new Match(seed, rival ? { you: deck, foe: rival.deck, rival } : { you: deck });
    const f = this.m.deck.you.formation;
    if (f) { this.shapeName = typeof f === 'string' ? f : 'draw'; if (typeof f !== 'string') this.drawn = linesOf(f) ?? []; }
    this.seat();
    this.react();
  }

  // ---------- what the bars show ----------
  get picking() { return this.m.phase === 'pick' && this.m.steps.length > 0; }
  get forming() { return this.m.phase === 'pick' && !this.m.steps.length; }
  /** The rival is taking its card. */
  get waiting() { return this.clock < this.busy; }
  /** The three cards on offer right now. */
  get step(): Step | null { return this.picking && !this.waiting ? this.m.steps[0] : null; }
  /** How much of the time for this part is left, from 0 to 1. */
  get timeLeft() { const m = this.m, all = this.picking ? PICK_TIME : this.forming ? FORM_TIME : m.phase === 'fight' ? FIGHT_TIME : 1; return m.phase === 'rest' || m.phase === 'over' ? 0 : Math.max(0, Math.min(1, m.left / all)); }
  get ask() {
    const s = this.m.steps[0];
    if (this.picking) return this.waiting ? 'RIVAL PICKS' : s.comeback ? 'COMEBACK CARD' : s.prize ? 'PRIZE PICK' : `PICK A CARD  ${s.n} OF 3`;
    if (this.forming) return this.shapeName === 'draw' ? `DRAW THE ${['FRONT', 'MIDDLE', 'BACK'][this.drawn.length % 3]} LINE` : 'SET YOUR FORMATION';
    return this.m.phase === 'fight' ? (this.m.royalUnit('you') ? (this.m.canOrder('you') ? 'GIVE YOUR ROYAL AN ORDER' : this.m.order.you ? '' : 'THE ORDER RECHARGES') : 'THE FIGHT PLAYS BY ITSELF') : '';
  }
  /** The graveyard's count, without those still on their way there. */
  buried(side: Side) { return Math.max(0, this.m.grave[side].length - this.ghosts.filter((g) => g.side === side).length); }
  get shownNote() { return this.clock < this.noteUntil ? this.note : ''; }
  /** Everything the bars show. They are redrawn only when this changes. */
  hudKey() {
    const m = this.m;
    return [m.phase, m.round, m.steps.length, this.picks, this.waiting, this.hide, this.shapeName, this.drawn.length, Math.ceil(this.timeLeft * 100), m.hearts.you, m.hearts.foe, this.buried('you'), this.buried('foe'), this.shownNote, this.call?.at, this.ended, m.canOrder('you'), m.order.you, Math.ceil(Math.max(0, m.orderWait.you)), this.apexShare('you'), this.apexShare('foe'), m.apexCame.you, m.apexCame.foe, !!m.royalUnit('you')].join('|');
  }
  /** How far a side's Apex has charged, in twentieths, so the bars redraw only now and then. */
  apexShare(side: Side) { return this.m.apex[side] ? Math.min(20, Math.floor((this.m.charge[side] / APEX.need) * 20)) : 0; }
  /** Your Royal's order, when it can give one. */
  command(order: Order) { if (this.m.command('you', order)) this.react(); }
  cardName(k: string) { const kind = kindOf(k); return kind ? `+${this.m.size(k)} ${kind.name}` : POWER[k as keyof typeof POWER].name; }

  // ---------- what the player does ----------
  choose(i: number) {
    if (!this.step || !this.m.choose(i)) return;
    playSfx('card_select'); this.picks++; this.busy = this.clock + (this.m.steps.length ? 1.1 : 0.5); this.react();
  }
  toggleHide() { this.hide = !this.hide; playSfx('ui_tap'); }
  setShape(n: ShapeName) {
    if (this.m.phase !== 'pick') return;
    playSfx('ui_tap'); this.shapeName = n; this.drawn = []; this.drawing = null;
    this.m.shape(n === 'draw' ? PLAIN_LINES : SHAPES[n]);
    this.saveFormation?.(n === 'rows' ? null : n === 'draw' ? formationOf(PLAIN_LINES) : n);
  }
  fight() { if (this.m.phase !== 'pick') return; this.m.fight(); this.react(); }
  /** A finger on the screen, in its 360 by 780 points, while a line is drawn. */
  private mine(px: number, py: number): [number, number] { const [a, b, c, d, e, f] = LAY, u = (px - X0) / (X1 - X0) - c, v = (py - Y0) / (Y1 - Y0) - f, det = a * e - b * d, x = ((e * u - b * v) / det) * FW, y = ((a * v - d * u) / det) * FH; return [Math.max(10, Math.min(FW - 10, x)), Math.max(MID + 24, Math.min(FH - 8, y))]; }
  strokeStart(px: number, py: number) { if (!this.forming || this.shapeName !== 'draw') return; if (this.drawn.length >= 3) this.drawn = []; this.drawing = [this.mine(px, py)]; }
  strokeMove(px: number, py: number) { if (!this.drawing) return; const p = this.mine(px, py), l = this.drawing[this.drawing.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 7) this.drawing.push(p); }
  strokeEnd() {
    const line = this.drawing; this.drawing = null;
    if (!line || line.length < 2 || !this.forming) return;
    this.drawn.push(line);
    const lines = [0, 1, 2].map((i) => this.drawn[i] ?? PLAIN_LINES[i]);
    this.m.shape(lines); playSfx('place_bug'); this.saveFormation?.(formationOf(lines));
  }

  // ---------- time ----------
  /** Moves everything on. While `held`, the rules wait and only the pictures move. */
  tick(dt: number, held = false) {
    this.clock += dt;
    const m = this.m;
    if (!held && m.phase !== 'over') {
      this.owed += dt;
      while (this.owed >= STEP) { m.step(STEP); this.owed -= STEP; }
      this.react();
      if (m.phase === 'pick' && m.left < 5.05 && Math.ceil(m.left) !== this.ticked) { this.ticked = Math.ceil(m.left); playSfx('countdown_tick'); }
    }
    if (this.endAt && this.clock >= this.endAt) this.ended = true;
    // The camera shows the whole arena for the picks and the formation, and moves in on the fight once the armies meet.
    const close = m.phase === 'fight' && m.t > 0.9 && m.units.length > 0, c = this.cam, ease = Math.min(1, dt * 2.2);
    let aim = (Y0 + Y1) / 2, across = 180;
    if (close) { let sx = 0, sy = 0; for (const u of m.units) { sx += u.x; sy += u.y; } const [x, y] = at(sx / m.units.length, sy / m.units.length); aim = Math.max(Y0 + 110, Math.min(Y1 - 110, y)); across = Math.max(180 - 40, Math.min(180 + 40, x)); }
    c.zoom += ((close ? ZOOM : 1) - c.zoom) * ease; c.y += (aim - c.y) * ease * (close ? 0.6 : 1); c.x += (across - c.x) * ease * (close ? 0.6 : 1);
    if (Math.abs(c.zoom - 1) < 0.002 && !close) { c.zoom = 1; c.y = aim; c.x = across; }
    if (this.shake > 0) this.shake -= dt;
    for (const e of this.fx) e.t += dt;
    this.fx = this.fx.filter((e) => e.t * e.art.fps < e.art.frames);
    for (const s of this.shots) s.t += dt / 0.16;
    this.shots = this.shots.filter((s) => s.t < 1);
    for (const g of this.ghosts) g.t += dt / 0.7;
    this.ghosts = this.ghosts.filter((g) => g.t < 1);
    for (const b of this.bits) { b.t += dt; if (b.t < 0) continue; b.vy += 90 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; }
    this.bits = this.bits.filter((b) => b.t < b.life);
  }
  /** A sound that many creatures make at once, at most this often. */
  private sound(name: string, gap: number) { if (this.clock - (this.heard[name] ?? -9) < gap) return; this.heard[name] = this.clock; playSfx(name); }
  private say(text: string, seconds = 1.5) { this.note = text; this.noteUntil = this.clock + seconds; }
  private shout(call: { word?: 'fight'; text?: string }, ms: number) { this.call = { ...call, at: this.clock, ms }; }
  private burst(art: BurstId, x: number, y: number, size: number) { if (this.fx.length < 40) this.fx.push({ art: BURST_ART[art], x, y, size: (size * this.look.body) / BODY, t: 0 }); }
  /** The crowd is heard only now: it cheers when you win and boos when you lose. */
  private crowd(won: boolean, big: boolean) {
    playSfx(`crowd_${won ? 'cheer' : 'boo'}_${big ? 'big' : 'small'}`);
    this.mood = { you: won ? 'cheer' : 'boo', foe: won ? 'boo' : 'cheer' }; this.moodUntil = this.clock + (big ? 3.8 : 2);
    // Petals from your fans when you win, dry leaves from the rival's when you lose.
    for (let i = 0, many = big ? 90 : 46; i < many; i++) this.bits.push({
      x: won ? -6 : 366, y: 150 + Math.random() * 420, vx: (won ? 1 : -1) * (60 + Math.random() * 150), vy: -70 - Math.random() * 90, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, s: 3 + Math.random() * 3,
      c: won ? ['#9be04a', '#ffe07a', '#ffffff', '#5fc02a'][i % 4] : ['#5a3a1c', '#7a5428', '#3c2a14'][i % 3], t: -Math.random() * 0.5, life: 1.6 + Math.random(),
    });
  }
  private react() {
    const m = this.m;
    let hits = 0;
    for (const e of m.events.splice(0) as ArenaEvent[]) switch (e.t) {
      case 'hit': case 'shot': {
        const [x, y] = at(e.x, e.y), u = m.units.find((v) => Math.abs(v.x - e.x) < 1 && Math.abs(v.y - e.y) < 1);
        if (u) this.flash.set(u.id, this.clock + 0.1);
        if (e.t === 'shot') { const [ax, ay] = at(e.fx, e.fy); if (this.shots.length < 60) this.shots.push({ ax, ay: ay - 12, bx: x, by: y - 10, t: 0, kind: actor(e.kind) }); this.sound(attackSound(actor(e.kind)) || 'attack_spitter', 0.14); }
        else if (hits++ < 3) { this.burst(burstOf('impact', actor(e.kind)), x + (Math.random() - 0.5) * 8, y - 8, e.hero ? 58 : 26); this.sound(e.hero ? 'weapon_cannon_hit' : 'enemy_bite', e.hero ? 0.3 : 0.11); }
        break;
      }
      case 'die': {
        const [x, y] = at(e.x, e.y), hero = !!kindOf(e.kind)?.hero;
        this.burst(e.side === 'you' ? 'death-unit' : 'death-enemy', x, y - 6, hero ? 90 : 38); this.sound('bug_lost', 0.12);
        if (!e.stays) this.ghosts.push({ x, y: y - 8, t: 0, side: e.side });
        // A fallen leader: the fans flinch, without a sound.
        if (hero) { this.shake = 0.4; this.mood = { you: 'gasp', foe: 'gasp' }; this.moodUntil = this.clock + 0.6; }
        break;
      }
      // A healed creature glows green for a moment, in its own shape.
      case 'heal': { const u = m.units.find((v) => Math.abs(v.x - e.x) < 1 && Math.abs(v.y - e.y) < 1); if (u) this.mended.set(u.id, this.clock + 0.35); this.sound('status_heal', 0.5); break; }
      case 'enter': { const [x, y] = at(e.x, e.y); this.burst('land', x, y, 40); break; }
      case 'rise': { const [x, y] = at(e.x, e.y); this.burst('land', x, y, 46); this.sound('trapdoor_open', 0.15); break; }
      case 'quake': { this.shake = 0.7; playSfx('earthquake'); const [x, y] = at(FW / 2, e.side === 'you' ? FH * 0.25 : FH * 0.75); this.burst('earthquake', x, y + 40, 240); break; }
      case 'rush': playSfx('buff_up'); break;
      case 'order': { this.ordered[e.side] = this.clock; playSfx('buff_up'); this.say(`${e.side === 'you' ? 'YOUR' : 'RIVAL'} ROYAL ORDERS: ${ORDERS[e.order].name.toUpperCase()}!`, 1.6); break; }
      case 'apex': { this.shake = 0.9; playSfx('earthquake'); const [x, y] = at(e.x, e.y); this.burst('land', x, y, 150); this.burst('earthquake', x, y + 10, 200); this.say(`${e.side === 'you' ? 'YOUR' : 'RIVAL'} APEX ARRIVES: ${GUARDIANS[e.id].name.toUpperCase()}`, 2); break; }
      case 'move': { this.shake = 0.6; playSfx(GUARDIANS[e.id].mends || GUARDIANS[e.id].nectar ? 'status_heal' : 'weapon_cannon_hit'); const [x, y] = at(FW / 2, (e.side === 'you') === !!(GUARDIANS[e.id].mends || GUARDIANS[e.id].nectar) ? FH * 0.75 : FH * 0.25); this.burst(GUARDIANS[e.id].mends || GUARDIANS[e.id].nectar ? 'merge-vortex' : 'earthquake', x, y + 30, 230); this.say(APEX_DOES[e.id].toUpperCase(), 2); break; }
      case 'drop': { const [x, y] = at(FW / 2, MID); this.burst('merge-vortex', x, y + 6, 70); playSfx('card_ready'); break; }
      case 'fight': this.shout({ word: 'fight' }, 1000); playSfx('countdown_go'); this.hide = false; break;
      case 'join': if (e.side === 'foe') this.say(`RIVAL TOOK +${e.n} ${kindOf(e.kind)!.name.toUpperCase()}`); break;
      case 'power': if (e.side === 'foe') this.say(`RIVAL TOOK ${POWER[e.power].name.toUpperCase()}`); break;
      case 'back': this.say(`${e.side === 'you' ? 'YOUR' : 'RIVAL'} GRAVEYARD GIVES BACK ${e.n}`, 1.8); playSfx('zombie_rise'); break;
      case 'prize': playSfx('token_gain'); this.say(e.side === 'you' ? (e.card ? 'YOU WON A CARD!' : 'EXTRA PICK NEXT ROUND!') : 'RIVAL TOOK THE PRIZE', 1.8); break;
      case 'end': {
        const won = e.who === 'you';
        this.shout({ text: e.who === 'draw' ? 'DRAW' : won ? 'ROUND WON' : 'ROUND LOST' }, 1700);
        // The last heart of a match is cheered at the end instead.
        if (e.who !== 'draw' && m.hearts.you > 0 && m.hearts.foe > 0) { this.crowd(won, false); playSfx(won ? 'wave_clear' : 'streak_break'); }
        break;
      }
      case 'round':
        this.hide = false; this.drawing = null; playSfx('card_ready');
        if (m.showdown && !this.chanted) { this.chanted = true; this.mood = { you: 'stomp', foe: 'stomp' }; this.moodUntil = this.clock + 4.2; this.shout({ text: 'SHOWDOWN' }, 1700); }
        break;
      case 'over': { const won = m.over!.who === 'you'; this.crowd(won, true); playSfx(won ? 'victory' : 'defeat'); this.endAt = this.clock + 1.5; break; }
      default:
    }
  }

  // ---------- the crowd: your fans on the left, the rival's on the right ----------
  private seat() {
    const kinds = (s: Side) => { const c = this.m.deck[s].creatures.filter((k) => kindOf(k)); return c.length ? c : ['ant-swarm']; };
    for (const team of ['you', 'foe'] as const) for (let i = 0, k = kinds(team); i < 14; i++) {
      const second = i % 2;
      this.fans.push({ team, kind: k[(i * 5) % k.length], x: team === 'you' ? 7 + second * 9 : 353 - second * 9, y: Y0 + 26 + (i / 13) * (Y1 - Y0 - 44), p: i * 1.7 + (team === 'you' ? 0 : 0.9), flag: i % 3 === 1 });
    }
  }
  private paintFans(pen: Pen, k: number, ox: number, oy: number, K: number, q: number) {
    const live = this.clock < this.moodUntil, t = this.clock;
    for (const f of this.fans) {
      const mood = live ? this.mood[f.team] : 'idle', home = f.team === 'you' ? 1 : -1;
      let dx = 0, dy = Math.sin(t * 2 + f.p) * 0.8, pose: 'idle' | 'attack' = 'idle', face = home, wave = 2.5, lift = 0;
      if (mood === 'cheer') { dy = -Math.abs(Math.sin(t * 9 + f.p)) * 7; pose = 'attack'; wave = 11; lift = 6; }
      else if (mood === 'boo') { dx = Math.sin(t * 24 + f.p) * 1.2; dy = 1.5; face = -home; wave = 1; lift = -5; }
      else if (mood === 'gasp') dy = -4;
      else if (mood === 'stomp') { dy = -Math.abs(Math.sin(t * 7.85)) * 4; wave = 8; lift = 3; }
      const x = f.x + dx, y = f.y + dy;
      if (f.flag) {
        // A painted banner on a black and gold pole, in the team's color; it flies towards the arena.
        const flag = FLAG[f.team], h = 34 * k, w = (h * 94) / 96, px = x - home * 5, top = y - 36 - lift;
        pen.frame(flag, Math.floor((t * wave * 5.6 + f.p * 3) % flag.frames), { x: px * k + ox, y: top * k + oy, sx: home }, -w * 0.19, 0, w, h);
      }
      body(pen, artFor(f.kind), pose, t + f.p, Math.round(30 * K), { x: x * k + ox, y: y * k + oy, sx: face * q, sy: q, alpha: mood === 'boo' ? 0.8 : 1 });
    }
  }

  // ---------- painting ----------
  /** Paints the floor and everything on it. `k` is the size of one of the screen's 360 points. */
  private real = 1;
  paint(pen: Pen, real: number) {
    this.real = real;
    const m = this.m, t = this.clock, k = real * this.cam.zoom, jolt = this.shake > 0 ? 7 * this.shake * k : 0;
    const ox = (180 - this.cam.x * this.cam.zoom) * real + (Math.random() - 0.5) * jolt, oy = ((Y0 + Y1) / 2 - this.cam.y * this.cam.zoom) * real + (Math.random() - 0.5) * jolt;
    // Pictures are made for the closest view and drawn smaller until the camera is there: a browser copies them fastest at their own size.
    const K = real * ZOOM, q = Math.abs(k / K - 1) < 0.004 ? 1 : k / K;
    this.paintFans(pen, k, ox, oy, K, q);
    // Your formation lines, while you set them.
    if (this.forming) {
      const lines = this.drawing ? [...this.drawn, this.drawing] : m.form.you;
      if (lines) for (const l of lines) dots(l, 6, (x, y, i) => { const [sx, sy] = at(x, y), on = Math.floor(i - t * 2.4) % 2 === 0; pen.box((sx - 3) * k + ox, (sy - 3) * k + oy, 6 * k, 6 * k, 3 * k, '#140c0490'); if (on) pen.box((sx - 1.5) * k + ox, (sy - 1.5) * k + oy, 3 * k, 3 * k, 1.5 * k, '#ffd86a'); });
    }
    if (m.drop && m.phase === 'fight') { const [x, y] = at(m.drop.x, m.drop.y); pen.image(BACK, { x: x * k + ox, y: (y + Math.sin(t * 4) * 2) * k + oy }, -15 * k, -38 * k, 30 * k, 42.5 * k); }
    const order = m.units.length > 1 ? [...m.units].sort(turned() ? (a, b) => at(a.x, a.y)[1] - at(b.x, b.y)[1] : (a, b) => a.y - b.y) : m.units;
    for (const u of order) this.paintUnit(pen, u, k, ox, oy, K, q);
    // An Apex still to come has its pictures made ready now, so its entrance does not stutter.
    for (const side of ['you', 'foe'] as const) if (m.apex[side] && !m.apexCame[side]) { const kind = APEX_ID + m.apex[side], a = artFor(kind), full = Math.round(this.look.body * kindOf(kind)!.size * K); for (const strip of [a.idle, a.walk]) if (strip) pen.ready(strip, Math.round(full / (strip.scale ?? 1)), Math.round(full / (strip.scale ?? 1))); }
    for (const s of this.shots) {
      const x = s.ax + (s.bx - s.ax) * s.t, y = s.ay + (s.by - s.ay) * s.t - Math.sin(s.t * Math.PI) * 10;
      pen.image(shotOf(s.kind as BugId), { x: x * k + ox, y: y * k + oy, rot: Math.atan2(s.by - s.ay, s.bx - s.ax) }, -8 * k, -8 * k, 16 * k, 16 * k);
    }
    for (const e of this.fx) { const d = e.size * k; pen.frame(e.art, Math.min(e.art.frames - 1, Math.floor(e.t * e.art.fps)), { x: e.x * k + ox, y: e.y * k + oy }, -d / 2, -d * 0.62, d, d); }
    // The fallen fly to their graveyard as small stones.
    for (const g of this.ghosts) {
      const to = STONE[g.side], q = g.t * g.t, x = g.x + (to.x + 32 - g.x) * q, y = g.y + (to.y + 30 - g.y) * q - Math.sin(g.t * Math.PI) * 26, d = (16 - q * 6) * k;
      pen.image(UI.grave, { x: x * k + ox, y: y * k + oy, alpha: 0.85 * (1 - q * 0.5) }, -d / 2, -d / 2, d, d, g.side === 'you' ? '#b8ffb0' : '#ffc0b0');
    }
    for (const b of this.bits) if (b.t >= 0) { const w = (Math.abs(Math.cos(b.r)) * 1.6 + 0.5) * b.s * k, h = b.s * 0.75 * k; pen.oval(b.x * k + ox - w / 2, b.y * k + oy - h / 2, w, h, b.c + hex((b.life - b.t) * 2)); }
  }
  private paintUnit(pen: Pen, u: Unit, k: number, ox: number, oy: number, K: number, q: number) {
    const fancy = pen.cheapTint && !testing.plain, kind = kindOf(u.kind)!, [x, y] = at(u.x, u.y), t = this.clock, you = u.side === 'you';
    if (u.under) { const d = 0.65 * this.look.body * k, dust = BURST_ART.dust; pen.frame(dust, Math.floor((t + u.id) * dust.fps) % dust.frames, { x: x * k + ox, y: y * k + oy }, -d / 2, -d * 0.62, d, d); return; }
    const chief = !!(kind.hero || kind.royal || kind.apex), grow = chief ? 1 : u.lead ? this.look.lead : this.look.helper, scale = kind.size * grow, full = Math.round(this.look.body * scale * K), size = full * q, up = kind.move === 'fly' ? 7 + Math.sin(t * 3 + u.id) * 2 : 0;
    const look = turned() ? (u.target && u.target.side !== u.side ? (at(u.target.x, u.target.y)[0] >= x ? 1 : -1) : you ? 1 : -1) : u.moving || u.swing > 0 ? u.face : you ? 1 : -1;
    const face = look * (bossArt(u.kind) ? -1 : 1), place = { x: x * k + ox, y: (y - up) * k + oy, sx: face * q, sy: q };
    const once = u.swing > 0 || (!!kind.royal && t - this.ordered[u.side] < 1.5), since = kind.royal ? t - this.ordered[u.side] : 9, raise = since < 1.5;
    const art = raise ? { ...artFor(u.kind), attack: ROYAL_ART[u.kind].order } : artFor(u.kind), pose = raise || u.swing > 0 ? 'attack' : u.moving ? 'walk' : 'idle', clock = raise ? since / 1.5 : u.swing > 0 ? 1 - u.swing / 0.4 : t + u.id * 0.37;
    // Its shadow: on phones its own shape laid flat on the ground. A browser paints a shape in one color slowly, so there it is a soft painted one.
    if (fancy) body(pen, art, pose, clock, full, { x: place.x + size * 0.04, y: y * k + oy + size * 0.015, sx: face * q, sy: 0.26 * q, alpha: 0.3 }, '#140a02', 1, once);
    else { const w = Math.round(full * 0.78); pen.image(SOFT_SHADOW, { x: place.x, y: y * k + oy - size * 0.06, sx: q, sy: q, alpha: 0.8 }, -w / 2, -w * 0.09, w, Math.round(w * 0.18)); }
    if (fancy) body(pen, art, pose, clock, full, place, you ? GREEN : RED, 1.07, once);
    body(pen, art, pose, clock, full, place, undefined, 1, once);
    const glow = (this.mended.get(u.id) ?? 0) - t;
    if (glow > 0 && (fancy || u.lead || kind.hero)) body(pen, art, pose, clock, full, { ...place, alpha: Math.min(0.55, glow * 2) }, '#8dff4a', 1, once);
    if (fancy && (this.flash.get(u.id) ?? 0) > t) body(pen, art, pose, clock, full, { ...place, alpha: 0.3 }, '#ffffff', 1, once);
    // A leader's health, in the same stone plate as the timer.
    if (chief && u.hp < u.max) { const w = size * 0.56, h = (w * 60) / 544, left = place.x - w / 2, top = Math.max(96 * this.real, place.y - size * 0.8); pen.image(UI.bar, { x: left, y: top }, 0, 0, w, h); pen.box(left + w * 0.035, top + h * 0.3, w * 0.93 * Math.max(0, u.hp / u.max), h * 0.4, 0, you ? '#6fdc2a' : '#ee4a38'); }
  }
}

/** A point of the floor on the screen's 360 by 780 points. */
function at(x: number, y: number): [number, number] { const fx = x / FW, fy = y / FH, [a, b, c, d, e, f] = LAY; return [X0 + (a * fx + b * fy + c) * (X1 - X0), Y0 + (d * fx + e * fy + f) * (Y1 - Y0)]; }
/** How the floor lies on the screen: across = a*x + b*y + c, down = d*x + e*y + f, each from 0 to 1.
 *  The fight runs diagonally (koba's choice, 2027-01-02): you start at the bottom left and the rival at the top right, so creatures painted from the side face each other. */
let LAY = [0.62, -0.38, 0.38, 0.2, 0.8, 0];
/** For comparisons only: 'upright' is the first layout, rival above and you below; 'sides' puts you left and the rival right. */
export function layFloor(how: 'upright' | 'slant' | 'sides') { LAY = how === 'slant' ? [0.62, -0.38, 0.38, 0.2, 0.8, 0] : how === 'sides' ? [0, -1, 1, 1, 0, 0] : [1, 0, 0, 0, 1, 0]; }
const turned = () => LAY[1] !== 0;
/** Calls `put` every `gap` floor units along a line. */
function dots(line: Line, gap: number, put: (x: number, y: number, i: number) => void) {
  let n = 0, left = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], d = Math.hypot(bx - ax, by - ay);
    for (let s = left; s <= d; s += gap) put(ax + ((bx - ax) * s) / (d || 1), ay + ((by - ay) * s) / (d || 1), n++);
    left = gap - ((d - left) % gap);
  }
}
/** One creature, standing on the place. With `tint` only its shape is painted, in that color and a little larger. */
function body(pen: Pen, art: Art, pose: 'idle' | 'walk' | 'attack', clock: number, size: number, place: { x: number; y: number; sx?: number; sy?: number; alpha?: number }, tint?: string, grow = 1, once = false) {
  const strip = art[pose] ?? art.idle ?? art.walk, d = Math.round(size / (strip?.scale ?? 1));
  if (!strip || !pen.ready(strip, d, d)) { const w = size * grow; pen.image(art.still, place, -w / 2, -size * GROUND - (w - size) / 2, w, w, tint); return; }
  // A strike starts near the frame where it lands, since the rules have just dealt it.
  const n = once ? Math.min(strip.frames - 1, Math.floor(((strip.hit ?? 0) * 0.6 + clock * strip.frames) % strip.frames)) : Math.floor(clock * strip.fps) % strip.frames, w = d * grow;
  pen.frame(strip, n, place, -w / 2, -d * GROUND - (w - d) / 2, w, w, tint);
}

/** For the speed check: fills both sides far past what a match reaches. */
export function pack(duel: Duel, each = 60) {
  const m = duel.m;
  for (const s of ['you', 'foe'] as const) { const c = m.deck[s].creatures.filter((k) => kindOf(k)); for (let i = m.roster[s].length; i < each; i += 3) m.add(s, c[(i / 3) % c.length | 0], 3); }
  m.lineUp();
}
export { HEARTS };
