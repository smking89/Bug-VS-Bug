// Test tools: everything unlocked, any power-up, wave, enemy or weather, to try each part of the game.
// Shown only when TEST_TOOLS is on. Inside a battle it also changes that battle.
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { setNight, tryBug, beatWave, evolveBugs, fillNectar, healBugs, hurtBugs, jumpToWave, loseNow, newGuardians, sendEnemy, setWeather, takePower, winNow } from '../game/cheats';
import { type BugId, BUGS, ENEMIES, type EnemyId, isBoss, isComing } from '../game/data';
import type { Battle } from '../game/engine';
import { LEVELS } from '../game/campaign';
import { LESSONS } from '../game/lessons';
import { ALL_GEAR, STARTER_GEAR } from '../game/gear';
import { BOARD_IDS, COAT_IDS, POWER_STOCK, SKIN_IDS } from '../game/shop';
import { WEATHER, WEATHERS } from '../game/types';
import { addCoins, updateSave, useSave } from '../save';
import { testing } from '../testing';
import { iconOf, LiveIcon } from './Live';
import { Button, GOLD, Skin, T } from './kit';
import { battleSpeed } from './speed';
import { useStage } from './stage';

export function TestTools({ battle, onClose }: { battle?: Battle; onClose: () => void }) {
  const { u, h, up } = useStage();
  const save = useSave();
  const [said, setSaid] = useState('Pick anything. Changes work right away.');
  const [, redraw] = useState(0);
  const act = (name: string, change: () => void) => () => { playSfx('ui_confirm'); change(); setSaid(name); redraw((n) => n + 1); };
  const B = ({ label, on, does, leave }: { label: string; on?: boolean; does: () => void; /** Goes straight back to the battle to watch it. */ leave?: boolean }) => (
    <Button label={label} onPress={act(`${label}: done`, () => { does(); if (leave) onClose(); })} w={up ? 224 : 236} size={19} art={SKIN[on ? 'btn-wide-green' : 'btn-wide-blue']} />
  );
  const all = { skins: SKIN_IDS, boards: BOARD_IDS, coats: COAT_IDS };
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604ee' }} />
      <View style={{ height: 92 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 * u }}>
        <Button label={battle ? 'Fight on' : 'Back'} onPress={onClose} w={190} size={25} art={SKIN[battle ? 'btn-wide-green' : 'btn-wide-red']} />
        <T size={42} color={GOLD} shade>TEST TOOLS</T>
        <View style={{ width: (up ? 220 : 300) * u, alignItems: 'flex-end' }}><T size={20} bold={false} lines={2}>{said}</T></View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} style={{ height: (h - 92) * u }} contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 30 * u }}>
        <Part title={`Player: ${save.coins.toLocaleString('en-US')} coins`}>
          <B label="+10,000 coins" does={() => addCoins(10000)} />
          <B label="No coins" does={() => updateSave({ coins: 0 })} />
          <B label="Own everything" on={save.skins.length === SKIN_IDS.length} does={() => updateSave(all)} />
          <B label="Own nothing" does={() => updateSave({ skins: [], wearing: {}, boards: [], board: null, coats: [], coat: null, powers: [] })} />
          <B label="All gear, 4 each" does={() => { updateSave({ gear: Object.fromEntries(ALL_GEAR.map((g) => [g, 4])) }); }} />
          <B label="Starter gear" does={() => { updateSave({ gear: STARTER_GEAR, outfit: {} }); battle?.wear({}); }} />
          {battle ? null : <B label="Open all levels" does={() => updateSave({ campaign: LEVELS.map((_, i) => save.campaign[i] || 1) })} />}
          {battle ? null : <B label="Campaign again" does={() => updateSave({ campaign: [] })} />}
          {battle ? null : <B label="Tutorial again" does={() => updateSave({ lessons: 0 })} />}
          {battle ? null : <B label="Skip tutorial" does={() => updateSave({ lessons: LESSONS.length })} />}
        </Part>
        <Part title="Battle speed">
          {[0.5, 1, 2, 4].map((s) => <B key={s} label={s === 1 ? 'Normal' : `${s}x`} on={testing.speed === s} does={() => { testing.speed = s; }} />)}
          <B label="Show frames" on={testing.showSpeed} does={() => { testing.showSpeed = !testing.showSpeed; }} />
        </Part>
        {!battle ? <T size={22} bold={false} style={{ marginTop: 16 * u }}>Start a battle and press Pause, then Test tools, for power-ups, waves, enemies and weather.</T> : (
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
    </View>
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
