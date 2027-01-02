// Team deathmatch: tap a bug, tap a lane, and it marches at the red team. First to 50 points.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Pressable, View } from 'react-native';
import { pauseMusic, setMusic } from '../../assets/music';
import { type BurstId, burstOf, madeOf, SKIN } from '../art';
import { attackSound, playSfx, setAmbience, soundFor, warmSfx } from '../audio/sfx';
import { Clash, CLASH, type ClashEvent, DIFFICULTIES, DIFFICULTY, type Difficulty, LOST_COINS, rivalGuard, rivalOutfit, rivalTeam } from '../game/clash';
import { COLS, formOf, LANES, POWER_IDS, POWERS, UNITS, type UnitId } from '../game/data';
import type { GameEvent } from '../game/engine';
import { wonBattle } from '../online/account';
import { getSave, useSave } from '../save';
import { giveRewards } from './rewards/give';
import { quality, qualityOf } from '../quality';
import { TEST_TOOLS, testing } from '../testing';
import { Card, HEAVY, IMPACT_SIZE, Overlay, SLOW, Types } from './BattleScreen';
import { buzz } from './buzz';
import { Tiles } from './Field';
import { type Fx, lifeOf } from './fx';
import { Button, fitSize, GOLD, Panel, SHAPE, SILVER, Skin, T, Word } from './kit';
import { groundKey, Lawn } from './Lawn';
import { iconOf, Live, LiveIcon } from './Live';
import { mergeShow, rarityOf } from './merges';
import { Pulse } from './motion';
import { paintClash } from './paint';
import { Icon } from './Powers';
import { SettingsScreen } from './SettingsScreen';
import { Coins } from './ShopScreen';
import { countFrame, newBattleSpeed, spend } from './speed';
import { useBack, useLater } from './back';
import { steps } from '../audio/steps';
import { armFired, armHit, skinHit } from './skinhits';
import { barOf, type Stage, useStage } from './stage';
import { paintsGround, Surface, type SurfaceHandle } from './Surface';
import { SpeedLabel, TestTools } from './TestTools';

const STEP = 1 / 60, noDrag = () => {}, FREE = '0'.repeat(LANES * COLS);
/** Everything the bars show. They are redrawn only when this changes. */
const barKey = (c: Clash) => [
  c.nectar.blue, c.score.blue, c.score.red, Math.ceil(c.left), c.guardianUsed.blue, c.teams.blue.map((id) => Math.ceil(c.rechargeLeft('blue', id) * 20)).join(),
  c.powers.blue.map((p) => p && p.id + p.tier).join(), c.offer.blue && Math.ceil(c.offer.blue.until - c.time), POWER_IDS.map((id) => (c.powerOn('blue', id) ? Math.ceil(c.active.blue[id]!.until - c.time) : '')).join(),
].join('|');
const clockOf = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
/** Where the scoreboard and the power-ups go. */
const placesOf = ({ up, w }: Stage) => { const board = up ? 412 : Math.min(500, w - 840); return { board, boardX: up ? 204 : (w - board) / 2 + 10, trayX: up ? 10 : 222, trayY: up ? 100 : 12, slot: up ? 74 : 76 }; };

export function ClashScreen({ team, onRestart, onQuit }: { team: UnitId[]; onRestart: () => void; onQuit: () => void }) {
  const [level, setLevel] = useState<Difficulty | null>(null);
  useBack(level ? undefined : onQuit);
  return level ? <Match key={level} level={level} team={team} onRestart={onRestart} onQuit={onQuit} /> : (
    <Overlay title="Team deathmatch" head={<Live name="mode-team-deathmatch" w={290} />}>
      <T size={25} bold={false} style={{ textAlign: 'center' }}>Tap a bug, then a lane, and it marches. First to 50 points wins.</T>
      <View style={{ flexDirection: 'row' }}>{DIFFICULTIES.map((d) => <Choice key={d} d={d} onPress={() => { playSfx('ui_confirm'); setLevel(d); }} />)}</View>
      <Button label="Back" onPress={() => { playSfx('ui_close'); onQuit(); }} w={190} art={SKIN['btn-wide-blue']} />
    </Overlay>
  );
}
function Choice({ d, onPress }: { d: Difficulty; onPress: () => void }) {
  const x = DIFFICULTY[d];
  return (
    <View style={{ alignItems: 'center' }}>
      <Button label={x.name} onPress={onPress} w={206} art={SKIN[d === 'hard' ? 'btn-wide-red' : 'btn-wide-green']} />
      <T size={23} bold={false} lines={1}>{x.note}</T>
      <Coins n={x.coins} size={30} />
    </View>
  );
}

function Match({ level, team, onRestart, onQuit }: { level: Difficulty; team: UnitId[]; onRestart: () => void; onQuit: () => void }) {
  const stage = useStage(), { u, w, h, up = false, lawn } = stage;
  const [clash] = useState(() => { const red = rivalTeam(), guard = rivalGuard(), { outfit, guard: ours } = getSave(); return new Clash({ blue: team, red }, undefined, level, { red: level }, { blue: outfit, red: rivalOutfit(red, team, outfit, guard, ours) }, { blue: ours, red: guard }); });
  useState(() => (globalThis as { benchClash?: (c: Clash) => void }).benchClash?.(clash));
  const { settings } = useSave();
  const [, redraw] = useState(0);
  const [paused, setPaused] = useState(false), [away, setAway] = useState(false), [tuning, setTuning] = useState(false), [tools, setTools] = useState(false);
  useBack(() => { if (clash.over) onQuit(); else { playSfx(paused ? 'ui_close' : 'ui_open'); setPaused(!paused); } });
  const [canvas, setCanvas] = useState(paintsGround);
  const [card, setCard] = useState<UnitId | 'guardian' | null>(null);
  const surface = useRef<SurfaceHandle>(null), shown = useRef(''), fx = useRef<Fx[]>([]);
  const [sway] = useState(() => new Animated.ValueXY());
  const banner = useRef<{ text: string; until: number } | null>(null), nudge = useRef<{ text: string; until: number } | null>(null), lastCall = useRef(0);
  const freeze = useRef(0), slowUntil = useRef(0), shake = useRef({ until: 0, size: 0 });
  useEffect(newBattleSpeed, []);

  const later = useLater();
  const react = useCallback((e: ClashEvent) => {
    const at = clash.time, seed = at * 60, red = 'side' in e && e.side === 'red';
    const add = (f: Fx) => { if (fx.current.length < (quality() === 'high' ? 90 : quality() === 'medium' ? 50 : 28)) fx.current.push(f); };
    const jolt = (size: number, seconds: number, hold = 0) => { if (at > shake.current.until || size >= shake.current.size) shake.current = { until: at + seconds, size }; freeze.current = Math.max(freeze.current, hold); if (size >= 4) buzz(Math.min(400, size * 9)); };
    const say = (text: string, seconds = 1.8) => { banner.current = { text, until: at + seconds }; };
    const burst = (lane: number, x: number, art: BurstId, scale: number, wait = 0) => add({ kind: 'burst', at: at + wait, lane, x, art, scale });
    switch (e.type) {
      case 'score': playSfx('score_up'); add({ kind: 'text', at, lane: e.lane, x: e.x, text: `+${e.points}`, color: red ? '#ff7a63' : '#8dff4a' }); return;
      case 'breach': jolt(5, 0.3); burst(e.lane, red ? 0.4 : COLS - 0.4, 'radial-burst', 1.8); say(red ? 'They broke through!' : 'Breakthrough!', 1.2); return;
      case 'double': playSfx('wave_final'); say('Double points!', 2.2); return;
      case 'match-point': playSfx('match_point'); say('Match point!', 2); return;
      case 'offer': if (!red) playSfx('card_ready'); return;
      case 'clash-over': {
        const won = e.winner === 'blue';
        playSfx(won ? 'victory' : 'defeat');
        giveRewards([{ type: 'coins', n: won ? DIFFICULTY[level].coins : LOST_COINS }], { big: won });
        if (won) { later(() => playSfx('coin_gain'), 900); void wonBattle('win'); }
        return;
      }
      default:
    }
    const made = e.type === 'unit-death' ? madeOf(e.unit, e.level) : null;
    // The other side picking and merging power-ups is its own business.
    if (!(red && ['power-earned', 'power-merged', 'power-over', 'nectar-made'].includes(e.type)) && !made) soundFor(e as GameEvent).forEach(playSfx);
    switch (e.type) {
      case 'place': warmSfx(attackSound(e.unit)); burst(e.lane, e.x, 'land', 1.3, 0.1); break;
      case 'guardian': playSfx('guardian_charge'); jolt(8, 0.9, 70); burst(e.lane, red ? COLS - 0.5 : 0.5, 'guardian-roar', 2.8); say(red ? 'Enemy Guardian!' : 'Apex Guardian!'); break;
      case 'strike': {
        if (!formOf(e.unit, e.level).shot && e.unit !== 'bombardier') break;
        const big = HEAVY.includes(e.unit);
        add({ kind: 'burst', at, lane: e.lane, x: e.x, flip: red, art: burstOf('muzzle', e.unit), scale: (big ? 1.05 : 0.75) + e.level * 0.08, muzzle: { id: e.unit, level: e.level } });
        break;
      }
      case 'arm': armFired(e, at, add, red); break;
      case 'arm-hit': armHit(e, clash.fighters.find((b) => b.key === e.key), at, add, red); break;
      case 'hit':
        if (!red) skinHit(e, clash.fighters.find((f) => f.key === e.key), at, add);
        if (e.main) burst(e.lane, e.x, burstOf('impact', e.by), (IMPACT_SIZE[e.by] ?? 1) * (0.9 + e.level * 0.12));
        add({ kind: 'bits', at, lane: e.lane, x: e.x, seed, n: 3, of: red ? 'gold' : 'red', power: 0.7 });
        if (HEAVY.includes(e.by) && e.main) jolt(2 + e.level, 0.2);
        if (e.matchup !== 1 && at - lastCall.current > 0.7) { lastCall.current = at; add({ kind: 'text', at, lane: e.lane, x: e.x, text: e.matchup > 1 ? 'STRONG' : 'RESISTED', color: e.matchup > 1 ? '#ffb347' : '#b9bdb8' }); }
        break;
      case 'unit-death':
        add({ kind: 'unit-corpse', at, lane: e.lane, x: e.x, id: e.unit, level: e.level, gear: e.gear, beaten: e.beaten, flip: red, life: made ? 0.9 : undefined });
        if (made) playSfx(made === 'glass' ? 'glass_shatter' : 'jelly_splat'); else burst(e.lane, e.x, red ? 'death-enemy' : 'death-unit', 1.6, 0.45);
        add({ kind: 'bits', at, lane: e.lane, x: e.x, seed, n: 6, of: red ? 'red' : 'gold', power: 1.1 });
        jolt(e.level * 1.5, 0.2);
        break;
      case 'nectar-made': if (!red) { add({ kind: 'coin', at, lane: e.lane, x: e.x }); add({ kind: 'text', at, lane: e.lane, x: e.x, text: `+${e.amount}`, color: GOLD }); } break;
      case 'merge': {
        const show = mergeShow(rarityOf(e.result, e.level), at, e.lane, e.x);
        show.fx.forEach(add);
        add({ kind: 'text', at: at + 0.2, lane: e.lane, x: e.x, text: formOf(e.result, e.level).name.toUpperCase(), color: red ? '#ff7a63' : GOLD });
        // Only our own merges stop the clock for a moment.
        if (red) jolt(show.jolt * 0.5, 0.25); else { slowUntil.current = Math.max(slowUntil.current, at + show.slow * SLOW); jolt(show.jolt, 0.35, show.hold); }
        break;
      }
      case 'power': {
        say(`${red ? 'Red' : 'Green'}: ${POWERS[e.power].name}!`, 1.6);
        const foes = clash.fighters.filter((f) => f.side !== e.side);
        if (e.power === 'earthquake') { jolt(9 + e.tier * 4, 0.7, 60); for (let l = 0; l < LANES; l++) { add({ kind: 'crack', at: at + l * 0.04, lane: l, x: COLS / 2 }); } for (const f of foes) burst(f.lane, f.x, 'earthquake', 1.5, 0.1); }
        if (e.power === 'shockwave') { jolt(6, 0.6); for (const l of new Set(foes.map((f) => f.lane))) if (red) burst(l, 1.5, 'impact-gale-cicada', 2.4); else add({ kind: 'gale', at, lane: l, x: 2.2 }); }
        if (e.power === 'mutiny') for (const f of clash.fighters) if (f.turnedUntil) burst(f.lane, f.x, 'mutiny-take', 1.4);
        if (e.power === 'all-directions') for (const f of clash.fighters) if (f.side === e.side && f.id !== 'guardian' && UNITS[f.id as UnitId]?.shot) burst(f.lane, f.x, 'radial-burst', 1.7);
        if (e.power === 'nectar-rush' && !red) for (let i = 0; i < 10; i++) add({ kind: 'coin', at: at + i * 0.05, lane: (i * 3) % LANES, x: (i * 2.7) % 5 });
        break;
      }
    }
  }, [clash, level, later]);

  useEffect(() => {
    if (paused || away) return;
    let raf = 0, last = 0, owed = 0, barsAt = 0, turn = 0, shaking = false;
    const frame = (ms: number) => {
      countFrame(ms);
      const gap = last ? ms - last : 0;
      owed += Math.min(0.1, gap / 1000) * testing.speed * (clash.time < slowUntil.current ? SLOW : 1);
      last = ms;
      if (freeze.current > 0) { freeze.current -= gap; owed = 0; raf = requestAnimationFrame(frame); return; }
      const began = performance.now(); let moved = false;
      while (owed >= STEP) { clash.step(STEP); owed -= STEP; moved = true; }
      if (moved) {
        clash.drainEvents().forEach(react);
        steps(clash.time, getSave().board, () => clash.fighters.filter((f) => f.walking && f.hp > 0).map((f) => ({ id: f.id, big: f.id === 'guardian' || f.maxHp >= 1200 })));
        fx.current = fx.current.filter((f) => clash.time - f.at < lifeOf(f));
        const ruled = performance.now(); spend('rules', ruled - began);
        if (quality() !== 'low' || (turn ^= 1)) surface.current?.draw();
        spend('paint', performance.now() - ruled);
        const t = clash.time, hard = t < shake.current.until ? shake.current.size * Math.min(1, (shake.current.until - t) * 5) * u : 0;
        if (hard || shaking) sway.setValue({ x: Math.sin(t * 95) * hard, y: Math.cos(t * 71) * hard * 0.7 });
        shaking = hard > 0;
        if (ms - barsAt >= 120 || clash.over) {
          barsAt = ms;
          const key = barKey(clash) + (canvas ? '' : groundKey(clash.ground)) + (banner.current && t < banner.current.until ? banner.current.text : '') + (nudge.current && Date.now() < nudge.current.until ? nudge.current.text : '');
          if (key !== shown.current) { shown.current = key; redraw((n) => n + 1); }
        }
      }
      if (!clash.over) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [clash, paused, away, react, sway, u, canvas]);

  useEffect(() => { playSfx('match_found'); banner.current = { text: 'Fight!', until: 1.4 }; const sub = AppState.addEventListener('change', (s) => { setAway(s !== 'active'); if (s !== 'active') setPaused(true); }); return () => sub.remove(); }, []);
  const quiet = paused || away || clash.over, track = clash.over ? null : clash.double ? 'final' : 'battle';
  useEffect(() => setMusic(track), [track]);
  useEffect(() => pauseMusic(paused || away), [paused, away]);
  useEffect(() => { setAmbience(quiet ? null : 'clear', false); return () => setAmbience(null); }, [quiet]);
  useEffect(() => () => { pauseMusic(false); setMusic(null); }, []);
  const tick = clash.left <= 5 && !clash.over ? Math.ceil(clash.left) : 0;
  useEffect(() => { if (tick) playSfx('countdown_tick'); }, [tick]);

  const say = useCallback((text: string) => { playSfx('place_denied'); nudge.current = { text, until: Date.now() + 1400 }; redraw((n) => n + 1); }, []);
  const choose = useCallback((id: UnitId | 'guardian') => { playSfx('card_select'); setCard((c) => (c === id ? null : id)); }, []);
  const onTile = useCallback((lane: number) => {
    if (!card) { say('Pick a bug card first'); return; }
    const name = card === 'guardian' ? 'The Guardian' : UNITS[card].name, cost = card === 'guardian' ? CLASH.guardianCost : UNITS[card].cost;
    const did = clash.send('blue', card, lane);
    // The card stays picked, so that sending another takes one tap.
    if (did === 'ok') { if (card === 'guardian') setCard(null); redraw((n) => n + 1); }
    else if (did === 'poor') say(`${name} costs ${cost} Nectar`); else if (did === 'recharging') say(`${name} is still recharging`);
  }, [card, clash, say]);

  const { board, boardX, trayX, trayY, slot } = placesOf(stage), now = clash.time, k = board / 1600;
  const pill = up ? 196 : 212, nut = 90, lefty = settings.hand === 'left', { infoW, infoH, goW: sendW, goH: sendH, cardW, cardH, cardsLeft, barY } = barOf(stage, team.length, lefty);
  const about = card && card !== 'guardian' ? UNITS[card] : null, offer = clash.offer.blue, used = clash.guardianUsed.blue;
  const number = (box: number[], text: string, size: number, color = '#fff') => (
    <View style={{ position: 'absolute', left: box[0] * k * u, top: box[1] * k * u, width: box[2] * k * u, height: box[3] * k * u, alignItems: 'center', justifyContent: 'center' }}><T size={size} fit color={color} shade lines={1}>{text}</T></View>
  );
  const active = POWER_IDS.filter((id) => clash.powerOn('blue', id));
  const tiles = <Tiles placing={card} open={LANES} taken={FREE} onTile={onTile} onDrag={noDrag} />;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, transform: sway.getTranslateTransform() }}>
        {canvas ? null : <Lawn ground={groundKey(clash.ground)} weather="clear" board={getSave().board} />}
        {canvas ? null : tiles}
        <Surface scene={{ battle: clash, night: false, board: getSave().board, quality: qualityOf(settings) }} onFail={() => setCanvas(false)} handle={surface} forms={clash.forms()} paint={(pen) => paintClash(pen, clash, fx.current, stage)} />
        {canvas ? tiles : null}
      </Animated.View>

      {/* Top bar */}
      <Panel x={4} y={up ? 2 : 4} w={pill} h={pill / SHAPE.pill} art={SKIN['pill-resource']} style={{ justifyContent: 'center' }}>
        <Image source={SKIN.nectar} style={{ position: 'absolute', left: pill * 0.047 * u, top: pill * 0.108 * u, width: pill * 0.2 * u, height: pill * 0.2 * u }} />
        <View style={{ marginLeft: pill * 0.3 * u, marginRight: 20 * u, alignItems: 'center' }} accessibilityLabel={`${clash.nectar.blue} Nectar`}><T size={up ? 32 : 36} color={GOLD} shade>{Math.floor(clash.nectar.blue)}</T></View>
      </Panel>
      <View accessibilityLabel={`Green ${clash.score.blue}, red ${clash.score.red}, ${clockOf(clash.left)} left`} style={{ position: 'absolute', left: boardX * u, top: (up ? -4 : -10) * u, width: board * u, height: board * 0.25 * u }}>
        <Live name="scoreboard" w={board} />
        {number([266, 130, 330, 160], `${clash.score.blue}`, up ? 34 : 46)}
        {number([1004, 130, 330, 160], `${clash.score.red}`, up ? 34 : 46)}
        {number([660, 105, 280, 180], clash.left > 0 ? clockOf(clash.left) : 'LAST', up ? 33 : 42, clash.double ? '#ff7a63' : GOLD)}
      </View>
      <Button label="Pause" onPress={() => { playSfx('ui_open'); setPaused(true); }} w={nut} h={nut / SHAPE.square} art={SKIN['btn-pause']} style={{ position: 'absolute', left: (w - nut - 4) * u, top: (up ? 0 : 4) * u }}><View /></Button>

      {/* Power-ups: those in hand, and the two on offer */}
      {clash.powers.blue.map((p, i) => (
        <View key={i} style={{ position: 'absolute', left: (trayX + i * slot) * u, top: trayY * u, width: slot * u, height: slot * u }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: 7 * u, top: 7 * u, right: 7 * u, bottom: 7 * u, borderRadius: 40 * u, backgroundColor: '#0b0a08b0', borderWidth: 3 * u, borderColor: '#4c3a1c' }} />
          {p ? <Pressable testID={`power-${i}`} accessibilityRole="button" accessibilityLabel={`Use ${POWERS[p.id].name}, tier ${p.tier}`} onPress={() => { if (clash.use('blue', i)) redraw((n) => n + 1); else say('No enemies to use it on'); }}><Icon power={p} size={slot - 2} /></Pressable> : null}
        </View>
      ))}
      {active.map((id, i) => (
        <View key={id} pointerEvents="none" style={{ position: 'absolute', left: (up ? 12 + i * 74 : trayX + i * 90) * u, top: (up ? 182 : 92) * u, flexDirection: 'row', alignItems: 'center' }}>
          <LiveIcon id={iconOf({ id, tier: clash.active.blue[id]!.tier })} size={44} /><T size={26} color={GOLD} shade>{Math.ceil(clash.active.blue[id]!.until - now)}</T>
        </View>
      ))}
      {offer && !clash.over ? (
        <View style={{ position: 'absolute', left: (up ? 300 : boardX + board + 2) * u, top: (up ? 92 : 2) * u, flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
          <View style={{ width: (up ? 100 : 66) * u, alignItems: 'center' }}><T size={24} color={GOLD} shade style={{ textAlign: 'center' }}>{up ? 'PICK ONE' : 'PICK\nONE'}</T><T size={24} shade>{Math.max(1, Math.ceil(offer.until - now))}</T></View>
          {offer.two.map((p, i) => (
            <Pressable key={i} testID={`offer-${i}`} accessibilityRole="button" accessibilityLabel={`Take ${POWERS[p.id].name}, tier ${p.tier}`} onPress={() => { if (clash.pick('blue', i)) redraw((n) => n + 1); }} style={{ alignItems: 'center', width: (up ? 146 : 122) * u }}>
              <Pulse from={0.9} to={1} seconds={0.6}><Icon power={p} size={up ? 60 : 66} /></Pulse>
              <T size={fitSize(POWERS[p.id].name, (up ? 146 : 122) * 1.08, 25)} fit lines={1} shade>{POWERS[p.id].name}</T>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Bottom bar */}
      <Panel x={lefty ? w - infoW - 4 : 4} y={h - infoH - 4} w={infoW} h={infoH} art={SKIN['panel-info']} style={{ paddingLeft: infoW * 0.129 * u, paddingRight: infoW * 0.118 * u, paddingTop: infoW * (up ? 0.17 : 0.151) * u }}>
        {about ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * u }}>
              <View style={{ flex: 1 }}><T size={fitSize(about.name, infoW * 0.7 - 36 * about.types.length, 28)} fit color={GOLD} lines={1}>{about.name.toUpperCase()}</T></View>
              <Types types={about.types} size={34} />
            </View>
            <T size={23} color={SILVER} bold={false} lines={3}>{about.makes ? 'Stays at home and makes Nectar.' : 'Tap a lane to send it. Twins merge.'}</T>
          </>
        ) : <T size={up ? 27 : 24} color={SILVER} bold={false}>{card ? 'Tap a lane. Your Guardian marches once per match.' : 'First to 50 points. Reach the red side for 2.'}</T>}
      </Panel>
      {team.map((id, i) => (
        <Card key={id} id={id} x={cardsLeft + i * cardW} y={barY} w={cardW - 4} h={cardH} selected={card === id} poor={clash.nectar.blue < UNITS[id].cost} wait={Math.ceil(clash.rechargeLeft('blue', id) * 20) / 20} onPress={choose} />
      ))}
      <Button label={`Apex Guardian, ${CLASH.guardianCost} Nectar`} disabled={used} onPress={() => choose('guardian')} w={sendW} h={sendH} art={SKIN[card === 'guardian' ? 'btn-ready-green' : 'btn-ready-red']} style={{ position: 'absolute', left: (lefty ? 4 : w - sendW - 4) * u, top: (h - sendH - 2) * u, opacity: used ? 0.5 : 1 }}>
        <View style={{ alignItems: 'center', paddingTop: 8 * u }}>
          <Word word="apex-guardian" text="Apex Guardian" h={up ? 48 : 40} maxW={sendW * 0.64} />
          <T size={25} color={!used && clash.nectar.blue < CLASH.guardianCost ? '#ff7a63' : GOLD} shade>{used ? 'Already sent' : `${CLASH.guardianCost} Nectar`}</T>
        </View>
      </Button>

      {banner.current && now < banner.current.until && !clash.over ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, width: lawn.w * u, top: (up ? lawn.y + 4 : lawn.y - 4) * u, alignItems: 'center' }}>
          <View style={{ width: 380 * u, height: (380 / SHAPE.plaque) * u }}>
            <Skin art={SKIN['plaque-title']}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 54 * u, paddingBottom: 12 * u }}><T size={banner.current.text.length > 14 ? 27 : 37} color={GOLD} shade lines={1}>{banner.current.text.toUpperCase()}</T></View></Skin>
          </View>
        </View>
      ) : null}
      {nudge.current && Date.now() < nudge.current.until ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (barY - 58) * u, alignItems: 'center' }}>
          <View style={{ backgroundColor: '#12100de8', borderWidth: 2 * u, borderColor: '#c8321f', paddingHorizontal: 24 * u, paddingVertical: 6 * u, borderRadius: 10 * u }}><T size={30} color="#fff">{nudge.current.text}</T></View>
        </View>
      ) : null}

      {TEST_TOOLS ? <SpeedLabel /> : null}
      {tuning && !clash.over ? <SettingsScreen battle onClose={() => { playSfx('ui_close'); setTuning(false); }} /> : tools && !clash.over ? <TestTools clash={clash} onClose={() => { playSfx('ui_close'); setTools(false); setPaused(false); }} /> : paused && !clash.over ? (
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
      {clash.over ? (
        <Overlay title={clash.winner === 'blue' ? 'Victory' : 'Defeat'} word={clash.winner === 'blue' ? 'victory' : 'defeat'} ribbon={SKIN[clash.winner === 'blue' ? 'banner-victory' : 'banner-defeat']}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 * u }}><T size={58} color="#8dff4a" shade>{clash.score.blue}</T><T size={30} color={GOLD} shade>TO</T><T size={58} color="#ff5a45" shade>{clash.score.red}</T></View>
          <T size={25} bold={false} style={{ textAlign: 'center' }}>{clash.winner === 'blue' ? `Green wins! You beat ${clash.kills.blue} bugs.` : `Red wins this one. You beat ${clash.kills.blue} bugs.\nMerged bugs are worth more, but they hold a lane.`}</T>
          <Coins n={clash.winner === 'blue' ? DIFFICULTY[level].coins : LOST_COINS} />
          <View style={{ flexDirection: 'row' }}>
            <Button label="Play again" word="play-again" onPress={onRestart} w={284} />
            <Button label="Menu" word="menu" onPress={onQuit} w={284} art={SKIN['btn-wide-blue']} />
          </View>
        </Overlay>
      ) : null}
    </View>
  );
}
