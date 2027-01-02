import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, ImageSourcePropType, Pressable, View } from 'react-native';
import { musicFor, pauseMusic, setMusic } from '../../assets/music';
import { BURST_ART, madeOf, wornArt, burstOf, type BurstId, SKIN, TYPE_ICON, UI_ART, WordId } from '../art';
import { attackSound, playSfx, setAmbience, setRolling, soundFor, warmSfx } from '../audio/sfx';
import { noteNow } from '../game/tuned';
import { type BugDef, type BugId, BUGS, COLS, ENEMIES, formOf, kindsOf, LANES, POWER_IDS, POWERS, UNITS, UnitId } from '../game/data';
import { Battle, GameEvent, Mode } from '../game/engine';
import type { Lesson } from '../game/lessons';
import { COMBOS, comboOf } from '../game/combos';
import { type Level, LEVELS, starsFor } from '../game/campaign';
import type { Report } from '../game/kingdoms';
import { Stars } from './LevelScreen';
import { type Habitat, WEATHER } from '../game/types';
import { coinsForWave, LESSON_COINS, WIN_COINS } from '../game/shop';
import { EFFECTS } from '../game/shop';
import { wonBattle } from '../online/account';
import { giveRewards } from './rewards/give';
import { addCoins, winLevel, gainGear, getSave, passBattled, updateSave, useSave } from '../save';
import { BagScreen } from './BagScreen';
import { Coach, type Spot } from './Guide';
import { Sky, Tiles } from './Field';
import { type Fx, lifeOf, SHELL } from './fx';
import { type Drag, paintField } from './paint';
import { countFrame, spend, newBattleSpeed } from './speed';
import { paintsGround, Surface, type SurfaceHandle } from './Surface';
import { TEST_TOOLS, testing } from '../testing';
import { SpeedLabel, TestTools } from './TestTools';
import { quality, qualityOf } from '../quality';
import { buzz } from './buzz';
import { SettingsScreen } from './SettingsScreen';
import { gearName } from '../game/gear';
import { mergeShow, rarityOf } from './merges';
import { crackStage } from './cracks';
import { Button, Face, Label, GOLD, Panel, SHAPE, SILVER, Skin, STEEL, T, Word, CardWords, fitSize } from './kit';
import { PowerTray, trayOf } from './Powers';
import { carriedOver, Coins, ShopScreen } from './ShopScreen';
import { LiveIcon } from './Live';
import { groundKey, Lawn } from './Lawn';
import { BareLanes, RollOut } from './RollOut';
import { useBack, useLater } from './back';
import { steps } from '../audio/steps';
import { armFired, armHit, skinHit } from './skinhits';
import { barOf, onLawn, useStage } from './stage';

const STEP = 1 / 60;
/** How large each bug's hit is drawn, in tiles. */
export const IMPACT_SIZE: Partial<Record<BugId, number>> = {
  spitter: 0.95, 'web-weaver': 1.15, 'glow-scorpion': 1.15, 'thorn-cannon': 1.8, scorpwasp: 1.2, voltwasp: 1.5, 'crystal-scorpion': 1.35, 'venom-tanker': 2, 'twin-bombard': 2.1,
  'rhino-beetle': 0.9, 'ant-swarm': 0.7, 'spider-commander': 0.95, 'magmafrost-beetle': 1.1, 'dragon-emperor': 1.4,
  'needle-mosquito': 0.6, 'leaf-archer': 1, 'boulder-dung': 1.4, 'tide-strider': 1.3, 'stick-sniper': 1.6, 'frost-moth': 1.4, 'volt-dragonfly': 1.4,
  'digger-cricket': 0.8, 'toxic-caterpillar': 1.1, bombardier: 1.3, 'dune-antlion': 1.7, 'blade-centipede': 0.85, 'blade-mantis': 1.25, 'steel-stag': 1.2, 'magma-beetle': 1.3, jadehorn: 1.3, emberfang: 1.2, 'glacier-mammoth': 1.4, 'mantis-sovereign': 1.4, 'cataclysm-worm': 1.8, 'crystalline-behemoth': 1.6, 'solaris-monarch': 1.5, 'tempest-archon': 1.5,
};
export const HEAVY: BugId[] = ['thorn-cannon', 'boulder-dung', 'stick-sniper', 'dune-antlion', 'venom-tanker', 'twin-bombard'];

/** Steps in which a recharging card uncovers. */
const WIPE = 24;
/** Everything the bars show, as text. */
const barKey = (b: Battle) => [
  b.nectar, b.phase, b.wave, Math.round(b.waveProgress * 40), b.weather, b.rest === null ? '' : Math.ceil(b.rest), b.left, b.shots.some((s) => s.crushed) ? 'r' : '',
  b.units.map((x) => `${x.key}:${x.lane}:${x.x}:${Math.ceil((x.hp / x.maxHp) * 20)}`).join(), b.night, b.team.map((id) => Math.ceil(b.rechargeLeft(id) * WIPE)).join(),
  b.powers.map((p) => p && `${p.id}${p.with}${p.tier}`).join(), POWER_IDS.map((id) => (b.powerOn(id) ? `${b.active[id]!.tier}${Math.ceil(b.active[id]!.until - b.time)}` : '')).join(), b.guardians.map((g) => g.state).join(),
].join('|');

/** How fast time runs during a rare merge. */
export const SLOW = 0.4;
const noDrag = () => {};
export function BattleScreen({ mode, level, onLevels, onMap, lesson, name, onNext, onSkip, team, onTeam, muted, onMute, onRestart, onQuit, onNight }: {
  /** Tells the view behind the lawn that it got dark or light. */ onNight: (night: boolean) => void;
  /** Set for one of the first battles, which the guide explains. */
  lesson?: Lesson; name: string; onNext: () => void;
  /** Ends the lessons for good. */ onSkip: () => void;
  mode: Mode; /** Set for a level of the campaign. */ level?: Level; onLevels: () => void;
  /** Set for a fight on the travel map, which keeps its own prizes and shows its own result: hears how it ended. */ onMap?: (how: Report) => void; team: UnitId[]; onTeam: (team: UnitId[]) => void; muted: boolean; onMute: () => void; onRestart: () => void; onQuit: () => void;
}) {
  const stage = useStage();
  const { u, w, h, up = false, lawn } = stage;
  const [battle] = useState(() => new Battle(mode, undefined, team, lesson, [...getSave().powers, { id: 'auto-merge', tier: 1 }], getSave().guard, getSave().outfit, level));
  const board = getSave().board ?? level?.board ?? null;
  const [prize, setPrize] = useState<ReturnType<typeof winLevel> | null>(null);
  // The speed check fills the lawn through this; nothing sets it in the game itself.
  useState(() => (globalThis as { benchBattle?: (b: Battle) => void }).benchBattle?.(battle));
  const [, redraw] = useState(0);
  /** The lawn is painted every frame; the bars around it only when something they show has changed. */
  const surface = useRef<SurfaceHandle>(null);
  const shown = useRef('');
  const [sway] = useState(() => new Animated.ValueXY());
  const [paused, setPaused] = useState(false);
  const [bag, setBag] = useState(false);
  const [shop, setShop] = useState(false);
  const { settings } = useSave();
  /** On phones the lawn and weather are part of the canvas. */
  const [canvas, setCanvas] = useState(paintsGround);
  const [tuning, setTuning] = useState(false);
  const [tools, setTools] = useState(false);
  /** Coins from this battle. */
  const won = useRef(0);
  const payOut = useCallback((n: number) => { won.current += n; addCoins(n); }, []);
  const [away, setAway] = useState(false);
  const [card, setCard] = useState<UnitId | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  // Android's Back button pauses and goes on again; after the battle it leaves.
  // A map fight is rated: on the lanes the Guardians stand for the army, and the leader lives while none has fallen.
  const mapReport = useCallback((): Report => { const kept = battle.guardians.filter((g) => g.state === 'ready').length; return { won: battle.phase === 'won', clean: battle.phase === 'won', half: kept * 2 >= LANES, quick: battle.time <= 45 * (battle.lastWave ?? 1), leader: kept === LANES }; }, [battle]);
  const leaving = useRef(false);
  useEffect(() => { if (battle.over && onMap && !leaving.current) { leaving.current = true; later(() => onMap(mapReport()), 1500); } });
  useBack(() => { if (battle.over) { if (onMap) { if (!leaving.current) onMap(mapReport()); } else (level ? onLevels : onQuit)(); } else { playSfx(paused ? 'ui_close' : 'ui_open'); setPaused(!paused); } });
  const pickedAt = useRef(0);
  useEffect(() => { pickedAt.current = battle.time; }, [battle, picked]);
  const drag = useRef<Drag | null>(null);
  const fx = useRef<Fx[]>([]);
  useEffect(newBattleSpeed, []);
  const metAlpha = useRef(false);
  const banner = useRef<{ text: string; until: number; word?: WordId; low?: boolean } | null>(null);
  const lastCall = useRef(0);
  /** The crack stage each glass bug last made a sound for. */
  const crackSeen = useRef(new WeakMap<object, number>());
  const nudge = useRef<{ text: string; until: number } | null>(null);

  /** Real-time pause on a heavy impact, in milliseconds. */
  const freeze = useRef(0);
  /** Battle time runs slower until then. */
  const slowUntil = useRef(0);
  const shake = useRef({ until: 0, size: 0 });

  const later = useLater();
  const react = useCallback((e: GameEvent) => {
    const made = e.type === 'unit-death' ? madeOf(e.unit, e.level) : e.type === 'enemy-bite' ? madeOf(e.prey, e.level) : null;
    if (!made) soundFor(e).forEach(playSfx);
    if (e.type === 'place') warmSfx(attackSound(e.unit));
    if (e.type === 'merge') warmSfx(attackSound(e.result));
    const at = battle.time;
    const add = (f: Fx) => { if (fx.current.length < (quality() === 'high' ? 90 : quality() === 'medium' ? 50 : 28)) fx.current.push(f); };
    const jolt = (size: number, seconds: number, hold = 0) => {
      if (at > shake.current.until || size >= shake.current.size) shake.current = { until: at + seconds, size };
      freeze.current = Math.max(freeze.current, hold);
      if (size >= 4) buzz(Math.min(400, size * 9));
    };
    const seed = at * 60;
    /** A death: pieces fly at the blow, then the body bursts as it collapses. */
    const burstApart = (side: 'enemy' | 'unit', lane: number, x: number, of: 'gold' | 'red', wait: number) => {
      const own = side === 'enemy' ? getSave().effect : null;
      add({ kind: 'bits', at, lane, x, seed, n: 5, of, power: 1 });
      add({ kind: 'burst', at: at + wait, lane, x, art: own ? EFFECTS[own].burst : `death-${side}`, scale: own ? 2.1 : 1.7 });
      add({ kind: 'bits', at: at + wait + 0.05, lane, x, seed: seed + 11, n: 7, of, power: 1.35 });
      later(() => playSfx('bug_burst'), wait * 1000);
    };
    switch (e.type) {
      case 'place':
        add({ kind: 'burst', at: at + 0.1, lane: e.lane, x: e.x, art: 'land', scale: 1.3 });
        break;
      case 'move': add({ kind: 'burst', at: at + 0.1, lane: e.lane, x: e.x, art: 'land', scale: 1.1 }); break;
      case 'boss': jolt(9, 1, 90); banner.current = { text: ENEMIES[e.enemy].name, until: at + 2.4 }; break;
      case 'alpha': jolt(5, 0.4, 40); if (!metAlpha.current) { metAlpha.current = true; banner.current = { text: 'Alpha bug!', until: at + 1.8 }; } break;
      case 'boss-call': jolt(5, 0.4); add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'boss-call', scale: 2.6 }); break;
      case 'recall': add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'dust', scale: 0.8 }); break;
      case 'strike': {
        if (!formOf(e.unit, e.level).shot && e.unit !== 'bombardier') break;
        const big = HEAVY.includes(e.unit);
        add({ kind: 'burst', at, lane: e.lane, x: e.x, art: burstOf('muzzle', e.unit), scale: (big ? 1.05 : 0.75) + e.level * 0.08, muzzle: { id: e.unit, level: e.level } });
        if (big) jolt(1.5, 0.1);
        break;
      }
      case 'arm': armFired(e, at, add); break;
      case 'arm-hit': armHit(e, battle.units.find((b) => b.key === e.key), at, add); break;
      case 'hit': {
        const x = e.x - 0.1;
        const def = formOf(e.by, e.level);
        skinHit(e, battle.units.find((b) => b.key === e.key), at, add);
        if (e.by === 'boulder-dung') {
          add({ kind: 'burst', at, lane: e.lane, x, art: 'impact-rhino-beetle', scale: 0.9 });
          jolt(2, 0.12);
        } else if (e.main) {
          add({ kind: 'burst', at, lane: e.lane, x, art: burstOf('impact', e.by), scale: (IMPACT_SIZE[e.by] ?? 1) * (0.9 + e.level * 0.12) });
          // Evolved fighters strike with every weapon they have.
          if (!def.shot) for (let k = 1; k < e.level; k++) add({ kind: 'burst', at: at + k * 0.09, lane: e.lane, x: x + (k % 2 ? 0.2 : -0.12), art: burstOf('impact', e.by), scale: (IMPACT_SIZE[e.by] ?? 1) * 0.95 });
          // The last stage of some bugs explodes on top of its usual hit.
          if (e.level === 3 && e.by === 'spitter') add({ kind: 'burst', at, lane: e.lane, x, art: 'explosion-small', scale: 1.5 });
          if (e.level === 3 && e.by === 'thorn-cannon') add({ kind: 'burst', at, lane: e.lane, x, art: 'explosion-big', scale: 2.6 });
          if (HEAVY.includes(e.by)) jolt(3 + e.level, 0.2);
        }
        if (!def.slow || HEAVY.includes(e.by)) add({ kind: 'bits', at, lane: e.lane, x, seed, n: e.matchup > 1 ? 5 : 3, of: e.metal ? 'gold' : 'red', power: 0.7 });
        if (e.matchup !== 1 && at - lastCall.current > 0.5) {
          lastCall.current = at;
          add({ kind: 'text', at, lane: e.lane, x: e.x, text: e.matchup > 1 ? 'STRONG' : 'RESISTED', color: e.matchup > 1 ? '#ffb347' : '#b9bdb8' });
        }
        break;
      }
      case 'mend':
        for (const v of e.healed) add({ kind: 'burst', at, lane: v.lane, x: v.x, art: 'impact-ladybug-medic', scale: 1.4 + e.level * 0.25 });
        break;
      case 'nectar-made': {
        for (let i = 0; i < e.level; i++) add({ kind: 'coin', at: at + i * 0.12, lane: e.lane, x: e.x + i * 0.12 });
        add({ kind: 'text', at, lane: e.lane, x: e.x, text: `+${e.amount}`, color: GOLD });
        break;
      }
      case 'shatter':
        add({ kind: 'burst', at, lane: e.lane, x: e.x, art: burstOf('impact', e.unit), scale: 1.2 + e.level * 0.2 });
        jolt(4, 0.2);
        break;
      case 'enemy-bite': {
        const prey = made && battle.units.find((b) => b.lane === e.lane && b.x === e.x);
        if (made) playSfx('enemy_bite');
        if (prey && made === 'glass') {
          const was = crackSeen.current.get(prey) ?? 0, is = crackStage(prey);
          crackSeen.current.set(prey, is);
          playSfx(is > was ? `glass_crack_${['small', 'medium', 'large'][is - 1]}` : 'glass_hit');
          if (is > was) { add({ kind: 'chips', at, lane: e.lane, x: e.x }); if (is === 3) jolt(1.5, 0.1); }
          break;
        }
        if (made === 'jelly') { playSfx('jelly_hit'); break; }
        add({ kind: 'bits', at, lane: e.lane, x: e.x + 0.25, seed, n: 3, of: 'gold', power: 0.6 });
        break;
      }
      case 'enemy-death':
        add({ kind: 'enemy-corpse', at, lane: e.lane, x: e.x, id: e.enemy, trampled: e.trampled, risen: e.risen, was: e.was, build: e.build });
        if (e.risen) { playSfx('zombie_groan'); if ('brain-pop' in BURST_ART) add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'brain-pop' as BurstId, scale: 1.1 }); }
        burstApart('enemy', e.lane, e.x, SHELL[e.enemy], e.trampled ? 0 : 0.5);
        add({ kind: 'coin', at: at + 0.15, lane: e.lane, x: e.x });
        add({ kind: 'text', at, lane: e.lane, x: e.x, text: `+${e.bounty}`, color: GOLD });
        if (e.trampled) jolt(9, 0.3, 45);
        else if (e.bounty >= 16) jolt(4, 0.2, 40);
        break;
      case 'rise':
        add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'zombie-rise' in BURST_ART ? 'zombie-rise' as BurstId : 'earthquake', scale: 1.6 });
        add({ kind: 'bits', at, lane: e.lane, x: e.x, seed, n: 6, of: 'gold', power: 1 });
        jolt(3, 0.25);
        later(() => playSfx('zombie_groan'), 700);
        break;
      case 'unit-death':
        add({ kind: 'unit-corpse', at, lane: e.lane, x: e.x, id: e.unit, level: e.level, gear: e.gear, beaten: e.beaten, life: made ? 0.9 : undefined });
        if (made) playSfx(made === 'glass' ? 'glass_shatter' : 'jelly_splat');
        else burstApart('unit', e.lane, e.x, 'gold', 0.5);
        jolt(4, 0.25);
        break;
      case 'merge': {
        const name = formOf(e.result, e.level).name;
        add({ kind: 'flyer', at, lane: e.from.lane, x: e.from.x, id: e.from.id, level: e.from.level, toLane: e.lane, toX: e.x });
        const show = mergeShow(rarityOf(e.result, e.level), at, e.lane, e.x);
        show.fx.forEach(add);
        slowUntil.current = Math.max(slowUntil.current, at + show.slow * SLOW);
        if (e.isNew) banner.current = { text: name, until: at + 2, low: !up && e.lane < 3 };
        else add({ kind: 'text', at: at + 0.2, lane: e.lane, x: e.x, text: name.toUpperCase(), color: GOLD });
        jolt(Math.max(show.jolt, e.isNew ? 7 : 0), 0.35 + show.jolt * 0.02, show.hold);
        break;
      }
      case 'blocked':
        add({ kind: 'bits', at, lane: e.lane, x: e.x + 0.35, seed, n: 5, of: 'gold', power: 0.7 });
        add({ kind: 'text', at, lane: e.lane, x: e.x, text: 'BLOCKED', color: SILVER });
        break;
      case 'gear-found':
        gainGear(e.gear);
        later(() => { banner.current = { text: `Found: ${gearName(e.gear)}`, until: battle.time + 2.2 }; }, 1900);
        break;
      case 'power-merged': if (!lesson) updateSave({ powers: carriedOver(battle) }); break;
      case 'won': {
        // The server decides whether the win earns a pack: each level once, and a few other wins a day.
        if (!lesson) void wonBattle(level && !onMap ? 'campaign' : 'win', level && !onMap ? `level-${level.n}` : undefined);
        if (onMap) break;
        if (!lesson) passBattled({ won: true });
        if (!level) { const n = lesson ? LESSON_COINS : WIN_COINS; won.current += n; giveRewards([{ type: 'coins', n }], { big: true }); break; }
        const prize = winLevel(level, starsFor(battle.guardians.filter((g) => g.state === 'ready').length));
        won.current += prize.coins;
        setPrize(prize);
        for (let i = 0; i < prize.stars; i++) later(() => playSfx('reveal_r'), 500 + i * 350);
        break;
      }
      // Map fights are counted where they are settled (App.tsx).
      case 'lost': if (!lesson && !onMap) passBattled({ won: false }); break;
      case 'combo': {
        const name = COMBOS.find((c) => c.id === e.combo)!.name.toUpperCase();
        if (e.hits) {
          add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'muzzle-volt-dragonfly', scale: 1.2 });
          e.hits.forEach((x, i) => add({ kind: 'burst', at: at + 0.06 + i * 0.08, lane: e.lane, x, art: 'impact-volt-dragonfly', scale: 1.3 }));
          later(() => playSfx('hit_electric'), 60);
        }
        if (e.amount) add({ kind: 'coin', at, lane: e.lane, x: e.x });
        add({ kind: 'text', at, lane: e.lane, x: e.x, text: e.amount ? `+${e.amount}` : e.combo === 'clear-shot' ? 'DOUBLE HIT' : name, color: e.amount ? GOLD : '#bfe8ff' });
        break;
      }
      case 'night': banner.current = { text: e.night ? 'Night falls' : 'The sun is up', until: at + 2 }; later(() => { if (!battle.over) banner.current = { text: WEATHER[battle.weather].name, until: battle.time + 2 }; }, 1900); break;
      case 'feat': {
        const { lane, x } = e, big = 0.9 + e.level * 0.12;
        const shout = (text: string, color: string) => { if (at - lastCall.current > 0.6) { lastCall.current = at; add({ kind: 'text', at, lane, x, text, color }); } };
        const here = (art: BurstId, scale: number, dx = 0, later = 0, l = lane) => add({ kind: 'burst', at: at + later, lane: l, x: x + dx, art, scale: scale * big });
        const chips = (n: number, of: 'gold' | 'red', power: number) => add({ kind: 'bits', at, lane, x, seed, n, of, power });
        switch (e.feat) {
          case 'double': shout('DOUBLE HIT', '#bfe8ff'); break;
          case 'stun': if (BUGS[e.unit].types.includes('snow')) { here('impact-frost-moth', 1.5); shout('FROZEN', '#bfe8ff'); } else here('dust', 1.1); break;
          case 'shatters': here('impact-crystal-scorpion', 1.3); chips(4, 'gold', 0.8); shout('SHATTER', '#bfe8ff'); break;
          case 'swallow': here('earthquake', 1.5); here('dust', 1.3, 0, 0.1); shout('GULP!', GOLD); jolt(6, 0.3, 50); break;
          case 'quake': for (const l of [lane - 1, lane, lane + 1]) if (l >= 0 && l < LANES && battle.isOpen(l)) { here('earthquake', 1.3, 0.8, 0, l); here('impact-toxic-caterpillar', 1.2, 1.9, 0.12, l); } jolt(7, 0.4); break;
          case 'storm': e.hits?.forEach((h, i) => { add({ kind: 'burst', at: at + i * 0.05, lane: h.lane, x: h.x, art: 'impact-voltwasp', scale: 1.7 }); }); jolt(2.5, 0.2); break;
          case 'trap': here('earthquake', 1.7); chips(8, 'gold', 1.3); shout('TRAPPED', GOLD); jolt(7, 0.35, 60); break;
          case 'strip': chips(6, 'gold', 1.1); shout('ARMOR OFF', GOLD); break;
          case 'leech': here('impact-ladybug-medic', 0.8); break;
          case 'soldier': here('dust', 1); break;
          case 'soldier-hit': here('impact-termite-soldier' in BURST_ART ? 'impact-termite-soldier' as BurstId : 'impact-ant-swarm', 0.7); break;
          case 'soldier-death': here('death-unit', 0.9); chips(4, 'gold', 0.8); break;
          case 'beam': add({ kind: 'beam', at, lane, x, id: e.unit, level: e.level, muzzle: { id: e.unit, level: e.level } }); jolt(2, 0.15); break;
          case 'cleave': for (const l of [lane - 1, lane, lane + 1]) if (l >= 0 && l < LANES) here(burstOf('impact', e.unit), 1.7, 1.1, Math.abs(l - lane) * 0.06, l); jolt(3, 0.2); break;
          case 'reflect': chips(3, 'red', 0.9); break;
          case 'blow': here('impact-gale-cicada', 1.4); break;
        }
        break;
      }
      case 'charge-ready':
        banner.current = { text: 'Brace yourself!', until: at + 1.5, low: up || e.lane < 3 };
        for (let i = 0; i < 3; i++) add({ kind: 'burst', at: at + i * 0.45, lane: e.lane, x: e.x + 0.7, art: 'dust', scale: 1.1 });
        jolt(3, 1.5);
        break;
      case 'charge':
        for (let i = 0; i < 6; i++) add({ kind: 'burst', at: at + i * 0.11, lane: e.lane, x: e.x + 0.8 - i * 0.48, art: 'dust', scale: 1.2 });
        jolt(8, 0.7, 40);
        break;
      case 'charge-hit':
        add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'impact-rhino-beetle', scale: 2 });
        add({ kind: 'bits', at, lane: e.lane, x: e.x, seed, n: 7, of: 'gold', power: 1.3 });
        jolt(10, 0.3, 70);
        break;
      case 'charge-stopped': add({ kind: 'text', at, lane: e.lane, x: e.x, text: 'CHARGE STOPPED', color: GOLD }); break;
      case 'power':
        if (!lesson) updateSave({ powers: carriedOver(battle) });
        // A mixed one says both names once.
        if (e.mix) banner.current = { text: kindsOf(e.mix).map((id) => POWERS[id].name).join(' + '), until: at + 1.6 };
        else if (at >= (banner.current?.until ?? 0) || !banner.current?.text.includes(' + ')) banner.current = { text: e.power === 'nuke' ? 'Take cover!' : `${POWERS[e.power].name}!`,  low: e.power === 'nuke', word: e.power === 'earthquake' ? 'earthquake' : undefined, until: at + 1.4 };
        if (e.power === 'earthquake') {
          jolt(9 + e.tier * 4, 0.7 + e.tier * 0.25, 60);
          for (let lane = 0; lane < LANES; lane++) {
            if (!battle.isOpen(lane)) continue;
            add({ kind: 'crack', at: at + 0.04 * lane, lane, x: COLS / 2 });
            for (let i = 0; i < 2 + e.tier; i++) add({ kind: 'burst', at: at + 0.1 + ((lane * 7 + i * 5) % 9) * 0.05, lane, x: ((lane * 2.3 + i * (COLS / (2 + e.tier)) + 1) % COLS), art: 'earthquake', scale: 1.5 });
          }
        }
        if (e.power === 'shockwave') {
          jolt(4 + e.tier * 2, 0.6);
          const front = battle.enemies.reduce((a, b) => (b.x < a.x ? b : a), battle.enemies[0]);
          for (let lane = 0; lane < LANES; lane++) if (battle.isOpen(lane) && (e.tier > 1 || lane === front?.lane)) add({ kind: 'gale', at: at + lane * 0.05, lane, x: e.tier > 1 ? 2.5 : Math.max(1.5, front.x - 1) });
        }
        if (e.power === 'nuke') add({ kind: 'bomb', at, lane: 2, x: COLS / 2 });
        if (e.power === 'all-directions') for (const b of battle.units) if (formOf(b.id, b.level).shot) add({ kind: 'burst', at, lane: b.lane, x: b.x, art: 'radial-burst', scale: 1.9 });
        if (e.power === 'mutiny') for (const m of battle.enemies) if ((m.mutinyUntil ?? 0) > at) add({ kind: 'burst', at, lane: m.lane, x: m.x, art: 'mutiny-take', scale: 1.4 });
        if (e.power === 'nectar-rush') for (let i = 0; i < 12; i++) add({ kind: 'coin', at: at + i * 0.05, lane: (i * 3) % LANES, x: (i * 2.7) % COLS });
        break;
      case 'nuke':
        fx.current = fx.current.filter((f) => f.kind === 'text' || f.kind === 'coin').slice(-20);
        add({ kind: 'mushroom', at, lane: 4, x: COLS / 2 });
        add({ kind: 'scorch', at: at + 0.1, lane: 0, x: 0 });
        jolt(26, 1.6, 120);
        later(() => playSfx('nuke_aftermath'), 2000);
        break;
      case 'traitor-bite': add({ kind: 'bits', at, lane: e.lane, x: e.x, seed, n: 4, of: 'red', power: 0.7 }); break;
      case 'weather': {
        const say = () => { banner.current = { text: WEATHER[e.weather].name, until: battle.time + 2.4 }; };
        // Not over the mushroom cloud.
        if (fx.current.some((f) => f.kind === 'mushroom')) later(say, 1400); else say();
        break;
      }
      case 'guardian':
        playSfx('guardian_charge');
        jolt(8, 1.2, 90);
        add({ kind: 'burst', at, lane: e.lane, x: 1.4, art: 'guardian-roar', scale: 3 });
        banner.current = { text: 'Apex Guardian!', word: 'apex-guardian', until: at + 1.6 };
        break;
      case 'wave-start': banner.current = { text: e.final ? 'Final wave!' : `Wave ${e.wave}`, until: at + 1.8 }; break;
      case 'wave-clear':
        if (!lesson) { payOut(coinsForWave(e.wave)); playSfx('coin_gain'); }
        banner.current = { text: `Wave ${e.wave} cleared`, until: at + 1.8 }; break;
    }
  }, [battle, lesson, level, onMap, payOut, up, later]);

  useEffect(() => {
    if (paused) return;
    let raf = 0, last = 0, owed = 0, shaking = false, turn = 0, barsAt = 0;
    const frame = (ms: number) => {
      countFrame(ms);
      // A slow frame slows the battle down instead of skipping ahead.
      const gap = last ? ms - last : 0;
      owed += Math.min(0.1, gap / 1000) * testing.speed * (battle.time < slowUntil.current ? SLOW : 1);
      last = ms;
      if (freeze.current > 0) { freeze.current -= gap; owed = 0; raf = requestAnimationFrame(frame); return; }
      let moved = false;
      const began = performance.now();
      while (owed >= STEP) { battle.step(STEP); owed -= STEP; moved = true; }
      if (moved) {
        battle.drainEvents().forEach(react);
        steps(battle.time, board, () => battle.enemies.filter((e) => !e.biting && e.hp > 0 && (e.stunUntil ?? 0) <= battle.time).map((e) => ({ id: e.id, big: !!ENEMIES[e.id] && (ENEMIES[e.id].hp >= 700 || e.build === 'alpha') })));
        fx.current = fx.current.filter((f) => battle.time - f.at < lifeOf(f));
        const ruled = performance.now();
        spend('rules', ruled - began);
        // The lowest graphics paint every other frame.
        if (quality() !== 'low' || (turn ^= 1)) surface.current?.draw();
        spend('paint', performance.now() - ruled);
        // The nuke's flash fills the canvas, so the lawn holds still until it fades.
        const blinding = fx.current.some((f) => f.kind === 'mushroom' && battle.time - f.at < 0.3);
        const t = battle.time, hard = !blinding && t < shake.current.until ? shake.current.size * Math.min(1, (shake.current.until - t) * 5) * u : 0;
        if (hard || shaking) sway.setValue({ x: Math.sin(t * 95) * hard, y: Math.cos(t * 71) * hard * 0.7 });
        shaking = hard > 0;
        // The bars are rebuilt at most eight times a second.
        if (ms - barsAt >= 120 || battle.over) {
        barsAt = ms;
        const key = barKey(battle) + (canvas ? '' : groundKey(battle.ground)) + (banner.current && t < banner.current.until ? banner.current.text : '') + (nudge.current && Date.now() < nudge.current.until ? nudge.current.text : '');
        if (key !== shown.current) { shown.current = key; redraw((n) => n + 1); }
        }
      }
      if (!battle.over) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [battle, paused, react, sway, u, canvas]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { setAway(s !== 'active'); if (s !== 'active' && battle.wave > 0) setPaused(true); });
    return () => sub.remove();
  }, [battle]);

  const weather = battle.weather, night = battle.night;
  useEffect(() => { if (mode === 'zombie') playSfx('night_fall'); }, [mode]);
  useEffect(() => { onNight(night); return () => onNight(false); }, [night, onNight]);
  const track = musicFor({ phase: battle.phase, wave: battle.wave, lastWave: battle.lastWave ?? undefined });
  useEffect(() => setMusic(track), [track]);
  useEffect(() => pauseMusic(paused || away), [paused, away]);
  useEffect(() => () => { pauseMusic(false); setMusic(null); }, []);
  const quiet = paused || away || battle.over;
  const rolling = !quiet && battle.shots.some((s) => s.crushed);
  useEffect(() => { setRolling(rolling); return () => setRolling(false); }, [rolling]);
  useEffect(() => {
    setAmbience(quiet ? null : weather, night);
    return () => setAmbience(null);
  }, [quiet, weather, night]);

  // Three ticks before a wave starts by itself.
  const tick = battle.rest !== null && battle.rest <= 3 ? Math.ceil(battle.rest) : 0;
  useEffect(() => { if (tick > 0) playSfx('countdown_tick'); }, [tick]);

  const say = useCallback((text: string) => {
    playSfx('place_denied');
    nudge.current = { text, until: Date.now() + 1400 };
  }, []);

  const [rolled, setRolled] = useState(false);
  const onRolled = useCallback(() => setRolled(true), []);

  const chooseCard = useCallback((id: UnitId) => {
    playSfx('card_select');
    setPicked(null);
    setCard((c) => (c === id ? null : id));
  }, []);

  const onTile = useCallback((lane: number, col: number) => {
    const here = battle.unitAt(lane, col);
    if (here && picked !== null && battle.merge(picked, here.key)) { setPicked(here.key); return; }
    if (here) { setCard(null); setPicked((p) => (p === here.key ? null : here.key)); return; }
    setPicked(null);
    // With a bug picked, a tap on a free tile moves it there.
    if (picked !== null && !card) { if (battle.move(picked, lane, col) === 'resting') say('Still digging in. Try again in a moment'); return; }
    if (!card) return;
    const result = battle.place(card, lane, col);
    if (result === 'ok') { if (!battle.canAfford(card)) setCard(null); }
    else if (result === 'poor') say(`${UNITS[card].name} costs ${UNITS[card].cost} Nectar`);
    else if (result === 'recharging') say(`${UNITS[card].name} is still recharging`);
  }, [battle, card, picked, say]);

  const onDrag = useCallback((from: { lane: number; col: number }, at: { x: number; lane: number } | null, drop?: boolean) => {
    const bug = drag.current ? battle.units.find((x) => x.key === drag.current!.key) : battle.unitAt(from.lane, from.col);
    if (!bug || !at || battle.over) { drag.current = null; surface.current?.draw(); return; }
    if (!drag.current) { playSfx('card_select'); setCard(null); }
    const lane = Math.round(at.lane), col = Math.floor(at.x);
    const to = lane >= 0 && lane < LANES && battle.isOpen(lane) && col >= 0 && col < COLS ? { lane, col } : null;
    if (!drop) { drag.current = { key: bug.key, x: at.x, lane: at.lane, to }; surface.current?.draw(); return; }
    drag.current = null;
    if (to) {
      const there = battle.unitAt(to.lane, to.col);
      if (there && there !== bug && battle.merge(bug.key, there.key)) setPicked(null);
      else if (battle.move(bug.key, to.lane, to.col) === 'resting') say('Still digging in. Try again in a moment');
    }
    redraw((n) => n + 1);
  }, [battle, say]);

  const now = battle.time;
  const unit = battle.units.find((x) => x.key === picked);
  let taken = '';
  for (let l = 0; l < LANES; l++) for (let c = 0; c < COLS; c++) taken += battle.unitAt(l, c) ? '1' : '0';
  const about: BugDef | null = unit ? formOf(unit.id, unit.level) : card ? UNITS[card] : null;
  /** What the weather or the hour does for the bug on the card right now. */
  const boon = card ? comboOf(card, weather)?.note ?? noteNow(card, battle) : undefined;

  const pill = up ? 196 : 212;
  const lefty = settings.hand === 'left', { infoW, infoH, goW: readyW, goH: readyH, cardW, cardH, cardsLeft, barY } = barOf(stage, battle.team.length, lefty);
  // Narrow tablets keep the smaller buttons, or the top bar would not fit.
  const nut = !up && w < 1420 ? 78 : 90;
  const left = battle.left;
  const waveText = battle.lastWave ? `Wave ${Math.max(1, battle.wave)}/${battle.lastWave}` : `Wave ${Math.max(1, battle.wave)}`;

  const tray = trayOf(stage);
  /** Where the guide's arrow points. */
  const point: Spot = (at) => {
    const on = (lane: number, x: number) => onLawn(stage, up ? lane + 0.5 : lane, up ? x + 0.5 : x);
    if (at === 'ready') return battle.phase === 'prep' ? { x: lefty ? readyW / 2 + 4 : w - readyW / 2 - 4, y: h - readyH } : null;
    if (at === 'power') return { x: tray.x + tray.slot / 2, y: tray.y + 140 };
    if (at === 'guardian') return up ? { x: lawn.x + lawn.row / 2, y: lawn.y + lawn.h + 20 } : { x: lawn.x - 50, y: lawn.y + lawn.row * 0.9 };
    if (at === 'tile') { for (const c of card === 'nectar-firefly' ? [0, 1] : [1, 2, 3]) if (!battle.unitAt(2, c)) return on(2, c + 0.5); return null; }
    if (at === 'unit') {
      const from = battle.units.find((x) => battle.partnersOf(x).length);
      const to = unit ? battle.partnersOf(unit)[0] : from;
      return to ? on(to.lane, to.x) : null;
    }
    const i = battle.team.indexOf(at.slice(5) as UnitId);
    if (card === battle.team[i]) return point('tile');
    return { x: cardsLeft + i * cardW + cardW / 2, y: barY };
  };

  const tiles = <Tiles placing={card} open={battle.open} taken={taken} onTile={onTile} onDrag={settings.drag ? onDrag : noDrag} />;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, transform: sway.getTranslateTransform() }}>
        {canvas ? null : <><Lawn ground={groundKey(battle.ground)} weather={weather} board={board} />
        {night ? <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: lawn.w * u, height: lawn.h * u, borderRadius: 6 * u, backgroundColor: '#07143370' }} /> : null}
        <BareLanes open={battle.open} /></>}
        {canvas ? null : tiles}
        <Surface scene={{ battle, night, board, quality: qualityOf(settings) }} onFail={() => setCanvas(false)} handle={surface} forms={battle.formsInReach(card)} paint={(pen) => paintField(pen, battle, fx.current, picked, pickedAt.current, stage, drag.current)} />
        {canvas ? tiles : <Sky weather={weather} night={night} />}
        {rolled ? null : <RollOut open={battle.open} onDone={onRolled} />}
      </Animated.View>

      {/* Top bar */}
      <Panel x={4} y={up ? 2 : 4} w={pill} h={pill / SHAPE.pill} art={SKIN['pill-resource']} style={{ justifyContent: 'center' }}>
        <Image source={SKIN.nectar} style={{ position: 'absolute', left: pill * 0.047 * u, top: pill * 0.108 * u, width: pill * 0.2 * u, height: pill * 0.2 * u }} />
        <View style={{ marginLeft: pill * 0.3 * u, marginRight: 20 * u, alignItems: 'center' }} accessibilityLabel={`${battle.nectar} Nectar`}><T size={up ? 32 : 36} color={GOLD} shade>{battle.nectar}</T></View>
      </Panel>
      <Panel x={pill + 6} y={up ? 2 : 4} w={pill} h={pill / SHAPE.pill} art={SKIN['pill-resource']} style={{ justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: pill * 0.052 * u, top: pill * 0.118 * u }}><LiveIcon id={`weather-${weather}`} size={pill * 0.19} /></View>
        <View style={{ marginLeft: pill * 0.3 * u, marginRight: 10 * u, alignItems: 'center' }} accessibilityLabel={`${WEATHER[weather].name}${night && mode !== 'zombie' ? ', night' : ''}`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * u }}><T size={up ? 25 : 28} color="#8dff4a" shade>+25%</T><Types types={WEATHER[weather].helps} size={up ? 30 : 34} /></View>
        </View>
      </Panel>
      {lesson && lesson.open < LANES ? null : <PowerTray battle={battle} />}
      <Panel x={up ? pill * 2 + 10 : w - nut * 2 - 220} y={up ? 2 : 6} w={up ? 214 : 214} h={214 / SHAPE.plaque} art={SKIN['plaque-title']} style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 214 / SHAPE.plaque * 0.24 * u }}>
        <T size={28} color={GOLD} shade>{waveText.toUpperCase()}</T>
        <View style={{ width: 130 * u, height: 6 * u, borderRadius: 3 * u, backgroundColor: '#000' }}>
          <View style={{ width: `${battle.waveProgress * 100}%`, height: '100%', borderRadius: 3 * u, backgroundColor: '#d8261a' }} />
        </View>
      </Panel>
      <Button label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={onMute} w={nut} h={nut / SHAPE.square} art={SKIN[muted ? 'btn-sound-off' : 'btn-sound-on']} style={{ position: 'absolute', left: (w - nut * (up ? 3 : 2) - 4) * u, top: (up ? 88 : 4) * u }}><View /></Button>
      {lesson ? null : <Button label="Change team" onPress={() => { playSfx('ui_open'); setPicked(null); setPaused(true); setBag(true); }} w={nut} h={nut / SHAPE.square} art={SKIN['btn-bag']} style={{ position: 'absolute', left: (up ? w - nut * 2 - 4 : w - nut * 3 - 224) * u, top: (up ? 88 : 4) * u }}><View /></Button>}
      {lesson ? null : <Button label="Shop" onPress={() => { playSfx('ui_open'); setPicked(null); setPaused(true); setShop(true); }} w={nut} h={nut / SHAPE.square} art={SKIN['btn-shop']} style={{ position: 'absolute', left: (up ? w - nut - 4 : w - nut * 4 - 224) * u, top: (up ? 88 : 4) * u }}><View /></Button>}
      <Button label="Pause" onPress={() => { playSfx('ui_open'); setPaused(true); }} w={nut} h={nut / SHAPE.square} art={SKIN['btn-pause']} style={{ position: 'absolute', left: (w - nut - 4) * u, top: (up ? 0 : 4) * u }}><View /></Button>

      {/* Bottom bar */}
      <Panel x={lefty ? w - infoW - 4 : 4} y={h - infoH - 4} w={infoW} h={infoH} art={SKIN['panel-info']} style={{ paddingLeft: infoW * 0.129 * u, paddingRight: infoW * 0.118 * u, paddingTop: infoW * (up ? 0.17 : 0.151) * u }}>
        {about ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * u }}>
              <View style={{ flex: 1 }}><T size={fitSize(about.name, infoW * 0.7 - 36 * about.types.length, 28)} fit color={GOLD} lines={1}>{about.name.toUpperCase()}</T></View>
              <Types types={about.types} size={34} />
            </View>
            {unit ? (
              <>
                {up ? <T size={23} color={STEEL} bold={false} lines={1}>{battle.partnersOf(unit).length ? 'Tap a glowing bug to merge' : `Health ${Math.ceil(unit.hp)}/${unit.maxHp}`}</T> : null}
                <Button label={`Recall for ${battle.refundFor(unit)}`} onPress={() => { battle.recall(unit.key); setPicked(null); }} w={up ? 232 : 210} h={(up ? 232 : 210) / 3.4} art={SKIN['btn-small-red']} style={{ alignSelf: 'center' }} />
              </>
            ) : <T size={up ? 26 : 23} color={boon ? '#8dff4a' : SILVER} bold={false} lines={3}>{boon || about.blurb}</T>}
          </>
        ) : (
          <T size={up ? 27 : 24} color={SILVER} bold={false} lines={3}>{battle.units.length ? 'Two of a kind evolve. Some pairs make hybrids.' : 'Pick a bug card, then tap a tile on the lawn.'}</T>
        )}
      </Panel>
      {battle.team.map((id, i) => (
        <Card key={id} id={id} x={cardsLeft + i * cardW} y={barY} w={cardW - 4} h={cardH} selected={card === id} poor={!battle.canAfford(id)} wait={Math.ceil(battle.rechargeLeft(id) * WIPE) / WIPE} onPress={chooseCard} />
      ))}
      <Button
        label={battle.phase === 'prep' ? 'Ready!' : 'Fight!'}
        main={battle.phase === 'prep'}
        onPress={() => { battle.startWave(); }}
        disabled={battle.phase !== 'prep'}
        w={readyW} h={battle.phase === 'prep' ? readyH : readyW / SHAPE.info}
        art={battle.phase === 'prep' ? SKIN['btn-ready-green'] : SKIN['panel-info']}
        style={{ position: 'absolute', left: (lefty ? 4 : w - readyW - 4) * u, bottom: 4 * u }}
      >
        <View style={{ alignItems: 'center', paddingTop: (battle.phase === 'prep' ? 0 : 8) * u }}>
          <Word word={battle.phase === 'prep' ? 'ready' : 'fight'} text={battle.phase === 'prep' ? 'Ready!' : 'Fight!'} h={battle.phase === 'prep' ? (up ? 62 : 50) : 46} maxW={readyW * 0.64} />
          <T size={24} shade>
            {battle.phase !== 'prep' ? left === 1 ? '1 bug left' : `${left} bugs left` : battle.rest === null ? 'Start wave 1' : `Next wave in ${Math.ceil(battle.rest)}`}
          </T>
        </View>
      </Button>

      {lesson && rolled && !paused && !battle.over ? <Coach onSkip={onSkip} lesson={lesson} name={name} now={{ battle, card, picked }} spot={point} /> : null}

      {/* Messages */}
      {banner.current && now < banner.current.until && !battle.over ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, width: lawn.w * u, top: (banner.current.low ? lawn.y + (up ? lawn.h * 0.42 : lawn.row * 3.1) : lawn.y + (up ? 4 : -60)) * u, alignItems: 'center' }}>
          <View style={{ width: 460 * u, height: (460 / SHAPE.plaque) * u }}>
            <Skin art={SKIN['plaque-title']}>
              {banner.current.word
                ? <Face plate="plaque-title"><Word word={banner.current.word} text={banner.current.text} h={74} maxW={330} /></Face>
                : <Label text={banner.current.text} plate="plaque-title" w={460} h={460 / SHAPE.plaque} most={46} color={GOLD} />}
            </Skin>
          </View>
        </View>
      ) : null}
      {nudge.current && Date.now() < nudge.current.until ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (barY - 58) * u, alignItems: 'center' }}>
          <View style={{ backgroundColor: '#12100de8', borderWidth: 2 * u, borderColor: '#c8321f', paddingHorizontal: 24 * u, paddingVertical: 6 * u, borderRadius: 10 * u }}><T size={30} color="#fff">{nudge.current.text}</T></View>
        </View>
      ) : null}

      {TEST_TOOLS ? <SpeedLabel /> : null}
      {tuning && !battle.over ? <SettingsScreen battle onClose={() => { playSfx('ui_close'); setTuning(false); }} /> : tools && !battle.over ? <TestTools battle={battle} onClose={() => { playSfx('ui_close'); setTools(false); setPaused(false); }} /> : shop && !battle.over ? <ShopScreen battle={battle} onClose={() => { playSfx('ui_close'); setShop(false); setPaused(false); }} /> : bag && !battle.over ? (
        <BagScreen
          during team={battle.team} onGear={() => { battle.wear(getSave().outfit); redraw((n) => n + 1); }}
          onSwap={(slot, id) => { if (battle.swap(slot, id)) { onTeam([...battle.team]); setCard(null); redraw((n) => n + 1); } }}
          onClose={() => { playSfx('ui_close'); setBag(false); setPaused(false); }}
        />
      ) : paused && !battle.over ? (
        <Overlay title="Paused" word="paused">
          <View style={{ flexDirection: 'row' }}>
            <Button label="Resume" word="resume" onPress={() => { playSfx('ui_close'); setPaused(false); }} w={270} />
            <Button label="Settings" word="settings" onPress={() => { playSfx('ui_open'); setTuning(true); }} w={270} art={SKIN['btn-wide-blue']} />
          </View>
          <View style={{ flexDirection: 'row' }}>
            <Button label="Restart" word="restart" onPress={onRestart} w={TEST_TOOLS ? 212 : 270} art={SKIN['btn-wide-blue']} />
            {TEST_TOOLS ? <Button label="Test tools" onPress={() => { playSfx('ui_open'); setTools(true); }} w={212} art={SKIN['btn-wide-blue']} /> : null}
            <Button label="Quit" word="quit" onPress={onQuit} w={TEST_TOOLS ? 212 : 270} art={SKIN['btn-wide-red']} />
          </View>
        </Overlay>
      ) : null}
      {battle.over && !onMap ? (
        <Overlay title={battle.phase === 'won' ? 'Victory' : 'Defeat'} word={battle.phase === 'won' ? 'victory' : 'defeat'} ribbon={SKIN[battle.phase === 'won' ? 'banner-victory' : 'banner-defeat']}>
          {prize ? <Stars n={prize.stars} size={76} pop /> : null}
          <T size={30} bold={false} style={{ textAlign: 'center' }}>
            {level ? battle.phase === 'won' ? `${level.name} is yours!${prize?.gear ? ` You also won: ${gearName(prize.gear)}` : ''}` : `They got through in wave ${battle.wave} of ${battle.lastWave}.\n${level.tip}` : lesson ? battle.phase === 'won' ? `Well fought, ${name || 'friend'}! ${lesson.open < LANES ? 'The next lawn is wider.' : 'You are ready for real battles.'}` : 'They got through. Try again, you nearly had it.' : `${battle.phase === 'won' ? night ? 'The sun is up. You lasted all night' : 'You held all 12 waves' : `You reached wave ${battle.wave}`} and beat ${battle.kills} bugs.\nApex Guardians left: ${battle.guardians.filter((g) => g.state === 'ready').length} of ${LANES}`}
          </T>
          {won.current ? <Coins n={won.current} /> : null}
          <View style={{ flexDirection: 'row' }}>
            <>
            {lesson && battle.phase === 'won' ? <Button label={lesson.open < LANES ? 'Next lesson' : 'Finish'} onPress={onNext} w={284} />
              : level && battle.phase === 'won' && level.n < LEVELS.length ? <Button label="Next level" onPress={onNext} w={284} />
              : <Button label="Play again" word="play-again" onPress={onRestart} w={284} />}
            {level ? <Button label="Levels" onPress={onLevels} w={284} art={SKIN['btn-wide-blue']} /> : <Button label="Menu" word="menu" onPress={onQuit} w={284} art={SKIN['btn-wide-blue']} />}
            </>
          </View>
        </Overlay>
      ) : null}
    </View>
  );
}

export const Card = memo(function Card({ id, x, y, w, h, selected, poor, wait, onPress }: {
  id: UnitId; x: number; y: number; w: number; h: number; selected: boolean; poor: boolean; wait: number; onPress: (id: UnitId) => void;
}) {
  const { u } = useStage();
  const def = UNITS[id];
  return (
    <Pressable
      testID={`card-${id}`}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: poor || wait > 0 }}
      accessibilityLabel={`${def.name}, ${def.cost} Nectar`}
      onPress={() => onPress(id)}
      style={{ position: 'absolute', left: x * u, top: (y - (selected ? 14 : 0)) * u, width: w * u, height: h * u }}
    >
      <Skin art={SKIN[selected ? 'bug-card-selected' : 'bug-card']}>
        <View style={{ position: 'absolute', left: 8 * u, right: 8 * u, top: h * 0.07 * u, height: h * 0.45 * u, alignItems: 'center', overflow: 'hidden' }}>
          <Image source={wornArt(id, 1).still} resizeMode="contain" style={{ width: h * 0.7 * u, height: h * 0.7 * u, marginTop: -h * 0.2 * u, opacity: poor ? 0.7 : 1 }} />
        </View>
        <View style={{ position: 'absolute', left: w * 0.05 * u, top: h * 0.07 * u, flexDirection: 'row', alignItems: 'center' }}>
          <Image source={SKIN.nectar} style={{ width: 26 * u, height: 26 * u }} />
          <T size={29} color={poor ? '#ff7a63' : GOLD} shade>{def.cost}</T>
        </View>
        <CardWords name={def.name} w={w} h={h} />
        {wait > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.05 * u, right: w * 0.05 * u, top: h * 0.06 * u, height: `${wait * 47}%`, backgroundColor: '#000b' }} /> : null}
      </Skin>
    </Pressable>
  );
});

export function Overlay({ title, word, head, ribbon, children }: { title: string; word?: WordId; /** Instead of the word. */ head?: React.ReactNode; ribbon?: ImageSourcePropType; children: React.ReactNode }) {
  const { u, w } = useStage(), wide = Math.min(720, w - 8);
  return (
    <View style={{ position: 'absolute', left: -400 * u, right: -400 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#050604d0', alignItems: 'center', justifyContent: 'center' }}>
      <View accessibilityViewIsModal style={{ width: wide * u, height: (wide / SHAPE.dialog) * u }}>
        <Skin art={SKIN['panel-dialog']}>
          {ribbon && word ? (
            <View style={{ position: 'absolute', left: (wide - 420) / 2 * u, top: -40 * u, width: 420 * u, height: (420 / SHAPE.banner) * u }}>
              <Skin art={ribbon}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 66 * u }}><Word word={word} text={title} h={92} maxW={300} rim={word === 'victory' ? '#ffe08a' : undefined} /></View></Skin>
            </View>
          ) : null}
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 * u, paddingTop: 160 * u, paddingBottom: 46 * u, paddingHorizontal: 40 * u }}>
            {head ?? (ribbon || !word ? null : <Word word={word} text={title} h={78} maxW={300} />)}
            {children}
          </View>
        </Skin>
      </View>
    </View>
  );
}

export function Types({ types, size }: { types: readonly Habitat[]; size: number }) {
  const { u } = useStage();
  return (
    <View accessibilityLabel={types.join(' and ')} style={{ flexDirection: 'row', gap: 2 * u }}>
      {types.map((t) => <Image key={t} source={TYPE_ICON[t]} style={{ width: size * u, height: size * u }} />)}
    </View>
  );
}
