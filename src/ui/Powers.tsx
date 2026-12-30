// The power-ups being carried: tap one to use it, or drag it onto its twin to merge them.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, View } from 'react-native';
import { POWER_ICON, SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { kindsOf, type Power, type PowerId, POWER_IDS, powerName, POWERS } from '../game/data';
import type { Battle } from '../game/engine';
import { iconOf, LiveIcon } from './Live';
import { Pulse } from './motion';
import { Button, fitSize, GOLD, SHAPE, SILVER, Skin, T } from './kit';
import { dragOf, type Stage, useStage } from './stage';

/** Smaller on narrow tablets, where the top bar has less room. */
export const trayOf = (s: Stage) => { const slot = s.up || s.w >= 1420 ? 76 : 60; return { x: s.up ? 8 : 432, y: s.up ? 98 : 10, slot }; };
const MENU_MS = 3000;
/** A mixed power-up shows half of each. */
export function Icon({ power, size }: { power: Power; size: number }) {
  const { u } = useStage();
  if (!power.with) return <LiveIcon id={iconOf(power)} size={size} />;
  return (
    <View style={{ width: size * u, height: size * u }}>
      {kindsOf(power).map((id, i) => (
        <View key={id} style={{ position: 'absolute', left: (i ? size / 2 : 0) * u, top: 0, width: (size / 2) * u, height: size * u, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: (i ? -size / 2 : 0) * u }}><LiveIcon id={iconOf({ id, tier: power.tier })} size={size} /></View>
        </View>
      ))}
    </View>
  );
}

export function PowerTray({ battle }: { battle: Battle }) {
  const stage = useStage(), { u, up } = stage, tray = trayOf(stage);
  const [open, setOpen] = useState<number | null>(null);
  /** The slot whose partner is being chosen. */
  const [mixing, setMixing] = useState<number | null>(null);
  // Left alone, the little menu closes by itself.
  useEffect(() => {
    if (open === null && mixing === null) return;
    const id = setTimeout(() => { setOpen(null); setMixing(null); }, MENU_MS);
    return () => clearTimeout(id);
  }, [open, mixing]);
  const p = open === null ? null : battle.powers[open];
  const twin = open === null ? -1 : battle.powerPartner(open);
  const partners = mixing === null ? [] : battle.powerPartners(mixing);
  const others = open === null ? [] : battle.powerPartners(open).filter((i) => i !== twin);
  const active = POWER_IDS.filter((id) => battle.powerOn(id));
  return (
    <>
      {battle.powers.map((power, i) => (
        <Slot
          key={i} i={i} power={power} lit={(open !== null && (i === open || i === twin)) || i === mixing || partners.includes(i)} shine={battle.powerPartner(i) >= 0}
          onTap={() => {
            if (mixing !== null) { setMixing(null); if (battle.mergePowers(mixing, i)) { setOpen(i); return; } }
            playSfx('ui_open'); setOpen(open === i ? null : i);
          }}
          onDrop={(to) => { setOpen(null); return battle.mergePowers(i, to); }}
        />
      ))}
      {active.map((id, i) => {
        const { tier, until } = battle.active[id]!;
        const left = until - battle.time;
        return (
          <View key={id} pointerEvents="none" accessibilityLabel={`${POWERS[id].name}, ${Math.ceil(left)} seconds left`} style={{ position: 'absolute', left: (tray.x + i * 92) * u, top: (up ? 178 : 90) * u, flexDirection: 'row', alignItems: 'center' }}>
            <Pulse from={1} to={left < 2 ? 0.2 : 1} seconds={0.22} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <LiveIcon id={iconOf({ id, tier })} size={46} />
              <T size={27} color={GOLD} shade>{Math.ceil(left)}</T>
            </Pulse>
          </View>
        );
      })}
      {p && open !== null ? (
        <View style={{ position: 'absolute', left: (up ? 8 : tray.x - 40) * u, top: (up ? 176 : 88) * u, width: 500 * u, height: (500 / SHAPE.info) * u }}>
          <Skin art={SKIN['panel-info']}>
            <View style={{ flex: 1, paddingHorizontal: 54 * u, paddingTop: 84 * u }}>
              <T size={fitSize(powerName(p), 380, 29)} fit color={GOLD} lines={1}>{powerName(p).toUpperCase()}</T>
              <T size={24} bold={false} color={SILVER} lines={2}>{(p.id === 'nuke' && battle.nuked) || (p.id === 'wizard' && battle.wizarded) ? 'You already used one in this battle.' : p.with ? 'Does both at once.' : POWERS[p.id].blurb[p.tier - 1]}</T>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 * u, marginTop: 5 * u }}>
                <Button label="Use" w={twin >= 0 && others.length ? 124 : 140} onPress={() => { if (battle.usePower(open)) setOpen(null); else playSfx('place_denied'); }} />
                {twin >= 0 ? <Button label="Merge" w={others.length ? 124 : 140} art={SKIN['btn-wide-blue']} onPress={() => { battle.mergePowers(open, twin); setOpen(twin); }} /> : null}
                {others.length ? <Button label="Mix" w={twin >= 0 ? 124 : 140} art={SKIN['btn-wide-blue']} onPress={() => { playSfx('ui_confirm'); setOpen(null); setMixing(open); }} /> : null}
              </View>
            </View>
          </Skin>
        </View>
      ) : null}
    </>
  );
}

function Slot({ i, power, lit, shine, onTap, onDrop }: { i: number; power: Power | null; lit: boolean; shine: boolean; onTap: () => void; onDrop: (to: number) => boolean }) {
  const stage = useStage();
  const { u } = stage, SLOT = trayOf(stage).slot;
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
      const to = i + Math.round(d.x / trayOf(act.current.stage).slot);
      if (to !== i && Math.abs(d.y) < 60) act.current.onDrop(to);
    },
    onPanResponderTerminate: () => setPull(null),
  }), [i]);
  const box = { position: 'absolute', left: (trayOf(stage).x + i * SLOT) * u, top: trayOf(stage).y * u, width: SLOT * u, height: SLOT * u } as const;
  return (
    <>
      <View pointerEvents="none" style={[box, { padding: 7 * u }]}><View style={{ flex: 1, borderRadius: 40 * u, backgroundColor: '#0b0a08b0', borderWidth: 3 * u, borderColor: '#4c3a1c' }} /></View>
      {power ? (
        <View
          {...pan.panHandlers} testID={`power-${i}`} accessible accessibilityRole="button" accessibilityLabel={power.with ? `${powerName(power)}, mixed` : `${POWERS[power.id].name}, tier ${power.tier}`}
          style={[box, { zIndex: pull ? 5 : 0, transform: [{ translateX: (pull?.x ?? 0) * u }, { translateY: (pull?.y ?? 0) * u }, { scale: lit || pull ? 1.14 : 1 }] }]}
        >
          {shine || lit ? (
            <Pulse from={lit ? 0.9 : 0.05} to={lit ? 0.9 : 0.8} seconds={0.63} style={{ position: 'absolute', width: '100%', height: '100%' }}>
              <Image source={POWER_ICON[power.id][power.tier - 1]} tintColor="#8dff4a" style={{ width: '100%', height: '100%', transform: [{ scale: 1.1 }] }} />
            </Pulse>
          ) : null}
          <Icon power={power} size={SLOT} />
        </View>
      ) : null}
    </>
  );
}
export type { PowerId };
