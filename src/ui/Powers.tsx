// The power-ups being carried: tap one to use it, or drag it onto its twin to merge them.
import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, View } from 'react-native';
import { POWER_ICON, SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { type Power, type PowerId, POWER_IDS, POWERS } from '../game/data';
import type { Battle } from '../game/engine';
import { Button, GOLD, SHAPE, SILVER, Skin, T } from './kit';
import { dragOf, useStage } from './stage';

export const TRAY = { x: 440, y: 14, slot: 66, gap: 4 };
const ROMAN = ['I', 'II', 'III'];
const reach = TRAY.slot + TRAY.gap;

export function PowerTray({ battle, now }: { battle: Battle; now: number }) {
  const { u } = useStage();
  const [open, setOpen] = useState<number | null>(null);
  const p = open === null ? null : battle.powers[open];
  const twin = open === null ? -1 : battle.powerPartner(open);
  const active = POWER_IDS.filter((id) => battle.powerOn(id));
  return (
    <>
      {battle.powers.map((power, i) => (
        <Slot
          key={i} i={i} power={power} lit={open !== null && (i === open || i === twin)} shine={battle.powerPartner(i) >= 0 ? 0.5 + 0.5 * Math.sin(now * 5) : 0}
          onTap={() => { playSfx('ui_open'); setOpen(open === i ? null : i); }}
          onDrop={(to) => { setOpen(null); return battle.mergePowers(i, to); }}
        />
      ))}
      {active.map((id, i) => {
        const { tier, until } = battle.active[id]!;
        const left = until - now;
        return (
          <View key={id} pointerEvents="none" accessibilityLabel={`${POWERS[id].name}, ${Math.ceil(left)} seconds left`} style={{ position: 'absolute', left: (TRAY.x + i * 92) * u, top: 84 * u, flexDirection: 'row', alignItems: 'center', opacity: left < 2 ? 0.55 + 0.45 * Math.sin(now * 14) : 1 }}>
            <Image source={POWER_ICON[id][tier - 1]} style={{ width: 46 * u, height: 46 * u, transform: [{ rotate: id === 'auto-merge' ? `${now * 200}deg` : '0deg' }] }} />
            <T size={27} color={GOLD} shade>{Math.ceil(left)}</T>
          </View>
        );
      })}
      {p && open !== null ? (
        <View style={{ position: 'absolute', left: (TRAY.x - 40) * u, top: 86 * u, width: 400 * u, height: (400 / SHAPE.info) * u }}>
          <Skin art={SKIN['panel-info']}>
            <View style={{ flex: 1, paddingHorizontal: 44 * u, paddingTop: 58 * u }}>
              <T size={25} color={GOLD} lines={1}>{`${POWERS[p.id].name.toUpperCase()} ${ROMAN[p.tier - 1]}`}</T>
              <T size={19} bold={false} color={SILVER} lines={2}>{POWERS[p.id].blurb[p.tier - 1]}</T>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 * u, marginTop: 5 * u }}>
                <Button label="Use" w={132} size={21} onPress={() => { if (battle.usePower(open)) setOpen(null); else playSfx('place_denied'); }} />
                {twin >= 0 ? <Button label="Merge" w={132} size={21} art={SKIN['btn-wide-blue']} onPress={() => { battle.mergePowers(open, twin); setOpen(twin); }} /> : null}
              </View>
            </View>
          </Skin>
        </View>
      ) : null}
    </>
  );
}

function Slot({ i, power, lit, shine, onTap, onDrop }: { i: number; power: Power | null; lit: boolean; shine: number; onTap: () => void; onDrop: (to: number) => boolean }) {
  const stage = useStage();
  const { u } = stage;
  const [pull, setPull] = useState<{ x: number; y: number } | null>(null);
  const act = useRef({ onTap, onDrop, stage });
  act.current = { onTap, onDrop, stage };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => setPull(dragOf(act.current.stage, g)),
    onPanResponderRelease: (_, g) => {
      setPull(null);
      const d = dragOf(act.current.stage, g);
      if (Math.hypot(d.x, d.y) < 12) { act.current.onTap(); return; }
      const to = i + Math.round(d.x / reach);
      if (to !== i && Math.abs(d.y) < 60) act.current.onDrop(to);
    },
    onPanResponderTerminate: () => setPull(null),
  }), [i]);
  const box = { position: 'absolute', left: (TRAY.x + i * reach) * u, top: TRAY.y * u, width: TRAY.slot * u, height: TRAY.slot * u } as const;
  return (
    <>
      <View pointerEvents="none" style={[box, { padding: 7 * u }]}><View style={{ flex: 1, borderRadius: 40 * u, backgroundColor: '#0b0a08b0', borderWidth: 3 * u, borderColor: '#4c3a1c' }} /></View>
      {power ? (
        <View
          {...pan.panHandlers} testID={`power-${i}`} accessible accessibilityRole="button" accessibilityLabel={`${POWERS[power.id].name}, tier ${power.tier}`}
          style={[box, { zIndex: pull ? 5 : 0, transform: [{ translateX: (pull?.x ?? 0) * u }, { translateY: (pull?.y ?? 0) * u }, { scale: lit || pull ? 1.14 : 1 + shine * 0.05 }] }]}
        >
          {shine || lit ? <Image source={POWER_ICON[power.id][power.tier - 1]} tintColor="#8dff4a" style={{ position: 'absolute', width: '100%', height: '100%', opacity: lit ? 0.9 : shine * 0.8, transform: [{ scale: 1.1 }] }} /> : null}
          <Image source={POWER_ICON[power.id][power.tier - 1]} accessibilityLabel="" style={{ width: '100%', height: '100%' }} />
        </View>
      ) : null}
    </>
  );
}
export type { PowerId };
