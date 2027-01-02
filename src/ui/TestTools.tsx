// Test tools: everything unlocked, any power-up, wave, enemy or weather, to try each part of the game.
// Shown only when TEST_TOOLS is on. Inside a battle it also changes that battle.
import { Fragment, type ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { endClash, evolveFighters, fillClash, guardianAgain, healFighters, hurtFighters, isRivalAwake, lastSeconds, offerNow, sendFighter, setScore, takeClashPower, wakeRival, setNight, tryBug, beatWave, evolveBugs, fillNectar, healBugs, hurtBugs, jumpToWave, loseNow, newGuardians, sendEnemy, setWeather, takePower, winNow } from '../game/cheats';
import { type BugId, BUGS, ENEMIES, type EnemyId, isBoss, isComing, isSolo } from '../game/data';
import type { Battle } from '../game/engine';
import { CLASH, type Clash, type Side } from '../game/clash';
import { LEVELS } from '../game/campaign';
import { LESSONS } from '../game/lessons';
import { ALL_GEAR, STARTER_GEAR } from '../game/gear';
import { BOARD_IDS, COAT_IDS, POWER_STOCK, SKIN_IDS } from '../game/shop';
import { WEATHER, WEATHERS } from '../game/types';
import { addCoins, updateSave, useSave } from '../save';
import { giveRewards } from './rewards/give';
import { testing } from '../testing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearSpeed, loadsLine, onSpeed, setSpeedOn, speedLine, speedOn, speedReport } from './speedLog';
import { drawnWith } from './Surface';
import { iconOf, LiveIcon } from './Live';
import { Button, GOLD, Skin, T } from './kit';
import { battleSpeed } from './speed';
import { GEAR_SKIN_IDS } from '../game/gearskins';
import { useBack } from './back';
import { useStage } from './stage';
import { TestCards } from './online/TestCards';
import { GUARDIAN_IDS, type GuardianId, type UnitId } from '../game/data';
import { LAYOUTS_MAX } from '../game/gear';
import { getSave } from '../save';
import { givePacks, PACK_IDS } from '../testkit';

export function TestTools({ battle, clash, onClose }: { battle?: Battle; /** A team deathmatch. */ clash?: Clash; onClose: () => void }) {
  const { u, h, up } = useStage();
  useBack(onClose);
  const save = useSave();
  const [said, setSaid] = useState('Pick anything. Changes work right away.');
  const [, redraw] = useState(0);
  const act = (name: string, change: () => void) => () => { playSfx('ui_confirm'); change(); setSaid(name); redraw((n) => n + 1); };
  const B = ({ label, on, does, leave }: { label: string; on?: boolean; does: () => void; /** Goes straight back to the battle to watch it. */ leave?: boolean }) => (
    <Button label={label} onPress={act(`${label}: done`, () => { does(); if (leave) onClose(); })} w={up ? 224 : 236} art={SKIN[on ? 'btn-wide-green' : 'btn-wide-blue']} />
  );
  const [cards, setCards] = useState(false);
  const all = { skins: SKIN_IDS, gearSkins: GEAR_SKIN_IDS, boards: BOARD_IDS, coats: COAT_IDS };
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604ee' }} />
      <View style={{ height: 92 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 * u }}>
        <Button label={battle || clash ? 'Fight on' : 'Back'} onPress={onClose} w={190} art={SKIN[battle || clash ? 'btn-wide-green' : 'btn-wide-red']} />
        <T size={42} color={GOLD} shade>TEST TOOLS</T>
        <View style={{ width: (up ? 220 : 300) * u, alignItems: 'flex-end' }}><T size={20} bold={false} lines={2}>{said}</T></View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} style={{ height: (h - 92) * u }} contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 30 * u }}>
        <Part title="Reward shows">
          <B label="Coins" does={() => { onClose(); giveRewards([{ type: 'coins', n: 250 }]); }} />
          <B label="Nectar" does={() => { onClose(); giveRewards([{ type: 'nectar', n: 120 }]); }} />
          <B label="Crystals" does={() => { onClose(); giveRewards([{ type: 'crystals', n: 8 }]); }} />
          <B label="Pack and card" does={() => { onClose(); giveRewards([{ type: 'pack', kind: 'booster' }, { type: 'card', id: 'rhino-beetle' }]); }} />
          <B label="Battle win" does={() => { onClose(); giveRewards([{ type: 'coins', n: 900 }, { type: 'nectar', n: 300 }, { type: 'crystals', n: 12 }, { type: 'pack', kind: 'booster' }], { big: true }); }} />
        </Part>
        <Part title={`Player: ${save.coins.toLocaleString('en-US')} coins`}>
          <B label="+10k coins" does={() => addCoins(10000)} />
          <B label="No coins" does={() => updateSave({ coins: 0 })} />
          <B label="Own everything" on={save.skins.length === SKIN_IDS.length && save.gearSkins.length === GEAR_SKIN_IDS.length} does={() => updateSave(all)} />
          <B label="Own nothing" does={() => updateSave({ skins: [], wearing: {}, gearSkins: [], dressed: {}, boards: [], board: null, coats: [], coat: null, powers: [] })} />
          <B label="All gear x4" does={() => { updateSave({ gear: Object.fromEntries(ALL_GEAR.map((g) => [g, 4])) }); }} />
          <B label="Starter gear" does={() => { updateSave({ gear: STARTER_GEAR, outfit: {} }); battle?.wear({}); }} />
          {battle || clash ? null : <B label="All levels" does={() => updateSave({ campaign: LEVELS.map((_, i) => save.campaign[i] || 1) })} />}
          {battle || clash ? null : <B label="Campaign again" does={() => updateSave({ campaign: [] })} />}
          {battle || clash ? null : <B label="Tutorial again" does={() => updateSave({ lessons: 0 })} />}
          {battle || clash ? null : <B label="Skip tutorial" does={() => updateSave({ lessons: LESSONS.length })} />}
        </Part>
        {battle || clash ? null : (
          <Part title="Cards, packs and decks, on this device only">
            <B label="Test packs" does={() => setCards(true)} />
            <B label="10 of each pack" does={() => PACK_IDS.forEach((p) => givePacks(p, 10))} />
            {DECKS.map((d) => <B key={d.name} label={`Deck: ${d.name}`} on={save.layouts[save.layout]?.name === d.name} does={() => giveDeck(d)} />)}
          </Part>
        )}
        <Part title="Battle speed">
          {[0.5, 1, 2, 4].map((s) => <B key={s} label={s === 1 ? 'Normal' : `${s}x`} on={testing.speed === s} does={() => { testing.speed = s; }} />)}
          <B label="Show frames" on={testing.showSpeed} does={() => { testing.showSpeed = !testing.showSpeed; }} />
        </Part>
        <Part title="Speed of every screen">
          <B label="Speed line" on={speedOn()} does={() => keepSpeedOn(!speedOn())} />
          <B label="Plain creatures" on={testing.plain} does={() => { testing.plain = !testing.plain; }} />
          <B label="Start over" does={clearSpeed} />
          <View style={{ width: '100%', marginTop: 8 * u }}>
            {(speedOn() ? [...speedReport(), loadsLine(), drawnWith()] : ['Turn the speed line on, play the slow screens, then come back here and take a screenshot.']).map((l) => <T key={l} size={22} bold={false}>{l}</T>)}
          </View>
        </Part>
        {clash ? <MatchTools clash={clash} B={B} take={(name, does) => act(name, does)()} /> : !battle ? <T size={22} bold={false} style={{ marginTop: 16 * u }}>Start a battle and press Pause, then Test tools, for power-ups, waves, enemies and weather.</T> : (
          <>
            <Part title="Power-ups">
              {POWER_STOCK.map((p) => (
                <Pressable key={iconOf(p)} accessibilityRole="button" accessibilityLabel={`Take ${iconOf(p)}`} onPress={act(`${iconOf(p)}: in your slots`, () => takePower(battle, p))} style={({ pressed }) => ({ width: 92 * u, height: 92 * u, margin: 4 * u, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
                  <LiveIcon id={iconOf(p)} size={92} />
                </Pressable>
              ))}
            </Part>
            <Part title="Your bugs">
              <B label="Full Nectar" does={() => fillNectar(battle)} />
              <B label="Endless Nectar" on={battle.testRich} does={() => { battle.testRich = !battle.testRich; }} />
              <B label="Can't be beaten" on={battle.testUndying} does={() => { battle.testUndying = !battle.testUndying; }} />
              <B label="Evolve all" leave does={() => evolveBugs(battle)} />
              <B label="Hurt all 25%" leave does={() => hurtBugs(battle)} />
              <B label="Heal all" does={() => healBugs(battle)} />
              <B label="New Guardians" does={() => newGuardians(battle)} />
            </Part>
            <Part title={`Wave ${battle.wave}`}>
              {[1, 4, 6, 8, 11, 12, ...(battle.lastWave ? [] : [18, 24])].filter((n) => !battle.lastWave || n <= battle.lastWave).map((n) => <B key={n} label={`Wave ${n}${n % 6 ? '' : ', boss'}`} leave does={() => jumpToWave(battle, n)} />)}
              <B label="Beat this wave" leave does={() => beatWave(battle)} />
              {battle.lastWave ? <B label="Win" leave does={() => winNow(battle)} /> : null}
              <B label="Lose" leave does={() => loseNow(battle)} />
            </Part>
            <Part title="New bugs, still in borrowed pictures">
              {(Object.keys(BUGS) as BugId[]).filter(isComing).map((id) => <B key={id} label={BUGS[id].name} does={() => tryBug(battle, id)} />)}
              <B label="Merge new URs" on={battle.testNew} does={() => { battle.testNew = !battle.testNew; }} />
            </Part>
            <Part title="Day and night">
              <B label="Day" on={battle.testNight === false} leave does={() => setNight(battle, false)} />
              <B label="Night" on={battle.testNight === true} leave does={() => setNight(battle, true)} />
              <B label="By itself" on={battle.testNight === null} does={() => setNight(battle, null)} />
            </Part>
            <Part title="Weather">{WEATHERS.map((w) => <B key={w} label={WEATHER[w].name} on={battle.weather === w} leave does={() => setWeather(battle, w)} />)}</Part>
            <Part title="Send an enemy">
              {(Object.keys(ENEMIES) as EnemyId[]).map((id) => <B key={id} label={ENEMIES[id].name} does={() => sendEnemy(battle, id)} />)}
              {(['stag-beetle', 'armored-rhino'] as const).map((id) => <B key={`a${id}`} label={`Alpha ${ENEMIES[id].name}`} does={() => sendEnemy(battle, id, 'alpha')} />)}
            </Part>
          </>
        )}
      </ScrollView>
      {cards ? <TestCards onClose={() => { playSfx('ui_close'); setCards(false); }} /> : null}
    </View>
  );
}

/** Finished teams to try: six bugs and five Guardians each. */
const DECKS: { name: string; team: UnitId[]; guard: GuardianId[] }[] = [
  { name: 'Swarm', team: ['nectar-firefly', 'glow-grub', 'pebble-pillbug', 'cinder-flea', 'leafhopper-scout', 'ant-swarm'], guard: GUARDIAN_IDS.slice(0, 5) },
  { name: 'Frost wall', team: ['nectar-firefly', 'pebble-pillbug', 'frostbite-weevil', 'permafrost-earwig', 'frost-moth', 'glacier-mammoth'], guard: GUARDIAN_IDS.slice(2, 7) },
  { name: 'Storm', team: ['nectar-firefly', 'static-cricket', 'lantern-beetle', 'volt-dragonfly', 'eclipse-moth', 'storm-termite-queen'], guard: GUARDIAN_IDS.slice(5, 10) },
  { name: 'Poison', team: ['nectar-firefly', 'blight-roach', 'toxic-caterpillar', 'mire-leech', 'glow-scorpion', 'acid-bombardier'], guard: GUARDIAN_IDS.slice(7, 12) },
  { name: 'Legends', team: ['nectar-firefly', 'jadehorn', 'emberfang', 'sunburst-wasp', 'blade-mantis', 'trapdoor-spider'], guard: GUARDIAN_IDS.slice(-5) },
];
/** Puts the deck into the saved teams and into use. With all places taken it replaces the last one. */
function giveDeck(deck: (typeof DECKS)[number]) {
  const { layouts } = getSave(), at = layouts.findIndex((l) => l.name === deck.name), to = at >= 0 ? at : Math.min(layouts.length, LAYOUTS_MAX - 1);
  const next = [...layouts];
  next[to] = { name: deck.name, team: deck.team, guard: deck.guard, outfit: {} };
  updateSave({ layouts: next, layout: to, team: deck.team, guard: deck.guard, outfit: {} });
}

type ToolButton = (p: { label: string; on?: boolean; does: () => void; leave?: boolean }) => ReactNode;
/** What can be tried in the middle of a team deathmatch. */
function MatchTools({ clash, B, take }: { clash: Clash; B: ToolButton; take: (name: string, does: () => void) => void }) {
  const { u } = useStage();
  const [side, setSide] = useState<Side>('blue');
  return (
    <>
      <Part title="Power-ups">
        {POWER_STOCK.filter((p) => !isSolo(p.id)).map((p) => (
          <Pressable key={iconOf(p)} accessibilityRole="button" accessibilityLabel={`Take ${iconOf(p)}`} onPress={() => take(`${iconOf(p)}: in your slots`, () => takeClashPower(clash, p))} style={({ pressed }) => ({ width: 92 * u, height: 92 * u, margin: 4 * u, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
            <LiveIcon id={iconOf(p)} size={92} />
          </Pressable>
        ))}
        {B({ label: 'Offer two now', leave: true, does: () => offerNow(clash) })}
      </Part>
      <Part title="Your bugs">
        {B({ label: 'Full Nectar', does: () => fillClash(clash) })}
        {B({ label: 'Endless Nectar', on: clash.testRich, does: () => { clash.testRich = !clash.testRich; } })}
        {B({ label: 'Evolve all', leave: true, does: () => evolveFighters(clash) })}
        {B({ label: 'Hurt all 25%', leave: true, does: () => hurtFighters(clash) })}
        {B({ label: 'Heal all', does: () => healFighters(clash) })}
        {B({ label: 'Guardian again', does: () => guardianAgain(clash) })}
      </Part>
      <Part title={`Match: ${clash.score.blue} to ${clash.score.red}`}>
        {B({ label: 'Red team plays', on: isRivalAwake(clash), does: () => wakeRival(clash, !isRivalAwake(clash)) })}
        {B({ label: 'Green match point', leave: true, does: () => setScore(clash, CLASH.goal - 1, clash.score.red) })}
        {B({ label: 'Red match point', leave: true, does: () => setScore(clash, clash.score.blue, CLASH.goal - 1) })}
        {B({ label: 'Score 0 to 0', does: () => setScore(clash, 0, 0) })}
        {B({ label: 'Last 30 seconds', leave: true, does: () => lastSeconds(clash) })}
        {B({ label: 'Win', leave: true, does: () => endClash(clash, 'blue') })}
        {B({ label: 'Lose', leave: true, does: () => endClash(clash, 'red') })}
      </Part>
      <Part title="Send a bug, new ones too">
        {B({ label: 'For green', on: side === 'blue', does: () => setSide('blue') })}
        {B({ label: 'For red', on: side === 'red', does: () => setSide('red') })}
        <View style={{ width: '100%', height: 6 * u }} />
        {(Object.keys(BUGS) as BugId[]).map((id) => <Fragment key={id}>{B({ label: BUGS[id].name, does: () => sendFighter(clash, side, id) })}</Fragment>)}
      </Part>
    </>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  const { u } = useStage();
  return (
    <View style={{ marginTop: 10 * u }}>
      <T size={27} color={GOLD} shade>{title.toUpperCase()}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>{children}</View>
    </View>
  );
}

/** Frames per second, over a battle. */
export function SpeedLabel() {
  const { u } = useStage();
  const [line, setLine] = useState('');
  useEffect(() => { const id = setInterval(() => setLine(testing.showSpeed ? battleSpeed() : ''), 1000); return () => clearInterval(id); }, []);
  return line ? <View pointerEvents="none" style={{ position: 'absolute', left: 8 * u, top: 96 * u, backgroundColor: '#000a', paddingHorizontal: 8 * u }}><T size={20}>{line}</T></View> : null;
}

const SPEED_KEY = 'rumble-kingdom-speed-line';
/** The speed line stays on through restarts, so the start of the game is counted too. */
export function keepSpeedOn(v: boolean) { setSpeedOn(v); AsyncStorage.setItem(SPEED_KEY, v ? '1' : '').catch(() => {}); }
export function recallSpeedOn() { AsyncStorage.getItem(SPEED_KEY).then((v) => { if (v) setSpeedOn(true); }).catch(() => {}); }
/** One small line at the top of every screen: the screen's name, frames a second, the longest stop of the last second. */
export function SpeedLine() {
  const { u, w } = useStage();
  const [, again] = useState(0);
  useEffect(() => onSpeed(() => again((n) => n + 1)), []);
  return speedOn() ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w * u, alignItems: 'center' }}><View style={{ backgroundColor: '#000c', paddingHorizontal: 8 * u }}><T size={18} bold={false}>{speedLine()}</T></View></View> : null;
}
