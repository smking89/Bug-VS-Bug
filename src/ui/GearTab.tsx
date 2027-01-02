// The gear half of the team screen: every weapon and armor owned, put on the chosen bug or merged two into one.
import { useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { type GuardianId, GUARDIANS, UNITS } from '../game/data';
import { ALL_GEAR, ARMS, countWorn, equip, type Gear, gearName, gearNote, isWorn, kindOf, moveGear, nextTier, PLATES, roomFor, shareIn, sideOf, type Slot, SLOT_NAME, SLOTS, slotOf, takeOff, tierOf, type Wearer, type Worn } from '../game/gear';
import { GEAR_SKINS, type GearSkinId } from '../game/gearskins';
import { GEAR_ART } from '../gear.generated';
import { SkinnedGear } from './GearLook';
import { getSave, mergeOwned, updateSave, useSave } from '../save';
import { Button, GOLD, SHAPE, Skin, STEEL, T } from './kit';
import { Liftable, type Load, useHeld, useSpot } from './carry';
import { useStage } from './stage';

/** An item's picture, whole, in a square box. */
export function GearPicture({ gear, size }: { gear: Gear; size: number }) {
  const { u } = useStage(), skin = useSave().dressed[kindOf(gear)];
  if (skin) return <View accessibilityLabel={`${gearName(gear)}, ${GEAR_SKINS[skin].name}`}><SkinnedGear kind={kindOf(gear)} skin={skin} size={size * u} /></View>;
  return <Image source={GEAR_ART[gear].image} accessibilityLabel={gearName(gear)} resizeMode="contain" fadeDuration={0} style={{ width: size * u, height: size * u }} />;
}
/** What a bug carries, small, along the bottom of its slot. */
export function WornBadge({ worn, w }: { worn?: Worn; w: number }) {
  const { u } = useStage();
  const arms = ARMS.flatMap((s) => worn?.[s] ?? []), plates = PLATES.flatMap((s) => worn?.[s] ?? []);
  if (!arms.length && !plates.length) return null;
  const row = (all: Gear[], size: number, lap: number) => <View style={{ flexDirection: 'row' }}>{all.map((g, i) => <View key={i} style={{ marginLeft: i ? -w * lap * u : 0 }}><GearPicture gear={g} size={w * size} /></View>)}</View>;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.1 * u, right: w * 0.1 * u, bottom: w * 0.1 * u, flexDirection: 'row', justifyContent: 'space-between' }}>
      {row(arms, arms.length > 1 ? 0.25 : 0.3, [0, 0, 0.05, 0.1, 0.13][arms.length])}
      {row(plates, plates.length > 1 ? 0.25 : 0.3, 0.11)}
    </View>
  );
}

const ORDER = [...ALL_GEAR].sort((a, b) => (slotOf(a) === slotOf(b) ? tierOf(b) - tierOf(a) : slotOf(a) === 'weapon' ? -1 : 1));

export function GearTab({ bug, top, foot, onChange, give }: { bug: Wearer; top: number; foot: number; /** An item was dropped on someone along the top. */ give: (g: Gear, to: string) => void; /** After anything was put on, taken off or merged. */ onChange?: () => void }) {
  const { u, w, h, up } = useStage();
  const { gear, outfit, gearSkins, dressed } = useSave();
  /** The slot being filled. */
  const [slot, setSlot] = useState<Slot>('weapon'), side = sideOf(slot);
  const mine = ORDER.filter((g) => gear[g]).sort((a, b) => Number(slotOf(b) === side) - Number(slotOf(a) === side));
  const apex = bug in GUARDIANS, who = apex ? `${GUARDIANS[bug as GuardianId].name} Guardian` : UNITS[bug as keyof typeof UNITS].name;
  const [picked, setPicked] = useState<Gear | null>(null);
  const seen = picked && gear[picked] ? picked : outfit[bug]?.[slot] ?? mine[0] ?? null;
  const on = !!seen && outfit[bug]?.[slot] === seen;
  const canMerge = !!seen && !!nextTier(seen) && gear[seen]! >= 2;
  // The six slots stand beside the list, or upright in a row above it.
  const slotH = up ? ((w - 56) / 6) / SHAPE.card : Math.min(124, (h - top - foot) / 2 - 38), slotW = slotH * SHAPE.card;
  const rail = up ? 0 : slotW * 3 + 44, cols = Math.floor((w - rail - 30) / 172), cw = (w - rail - 30) / cols;
  const from = up ? top + slotH + 42 : top;
  /** Shows an item, and goes to a slot it fits. */
  const pick = (g: Gear) => { setPicked(g); if (slotOf(g) !== sideOf(slot)) setSlot(roomFor(outfit[bug], g)); };
  /** Puts an item where it was dropped: in a slot of this bug, or on another one along the top. */
  const drop = (g: Gear, to: string | null, from?: Slot) => {
    const now = getSave();
    if (!to) {
      // Pulled out of its slot and let go: off it comes.
      if (!from) return;
      playSfx('remove_bug');
      updateSave({ outfit: takeOff(now.outfit, bug, from) });
    } else {
      playSfx(slotOf(g) === 'weapon' ? 'equip_weapon' : 'equip_armor');
      if (to.startsWith('wear-')) {
        const s = to.slice(5) as Slot;
        updateSave({ outfit: from ? moveGear(now.outfit, bug, from, s) : equip(now.outfit, now.gear, bug, g, s) });
        setSlot(s);
      } else {
        if (from) updateSave({ outfit: takeOff(now.outfit, bug, from) });
        give(g, to);
      }
      setPicked(from ? null : g);
    }
    onChange?.();
  };
  const carry = (g: Gear, from?: Slot): Load => ({
    picture: <GearPicture gear={g} size={96} />, size: 104, from: from && `wear-${from}`, loose: !!from, drop: (to) => drop(g, to, from),
    fits: (to) => (to.startsWith('wear-') ? sideOf(to.slice(5) as Slot) === slotOf(g) && to !== `wear-${from}` : true),
  });
  const put = () => {
    const now = getSave();
    playSfx(on ? 'remove_bug' : slotOf(seen!) === 'weapon' ? 'equip_weapon' : 'equip_armor');
    updateSave({ outfit: on ? takeOff(now.outfit, bug, slot) : equip(now.outfit, now.gear, bug, seen!, sideOf(slot) === slotOf(seen!) ? slot : roomFor(now.outfit[bug], seen!)) });
    onChange?.();
  };
  const merge = () => {
    if (!mergeOwned(seen!)) return;
    playSfx('upgrade_material');
    setPicked(nextTier(seen!));
    onChange?.();
  };
  const look = seen ? dressed[kindOf(seen)] : undefined;
  /** The next skin owned, then none. */
  const dress = () => {
    const kind = kindOf(seen!), all: (GearSkinId | undefined)[] = [undefined, ...gearSkins], next = all[(all.indexOf(look) + 1) % all.length], { [kind]: _, ...rest } = getSave().dressed;
    playSfx('equip_armor');
    updateSave({ dressed: next ? { ...rest, [kind]: next } : rest });
  };
  return (
    <>
      <View style={{ position: 'absolute', left: (up ? 0 : 16) * u, top: top * u, width: (up ? w : rail - 16) * u, height: (up ? from - top : h - top - foot) * u, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', columnGap: 6 * u, rowGap: 8 * u }}>
        {SLOTS.map((s) => (
          <WearSlot key={s} s={s} worn={outfit[bug]} on={slot === s} h={slotH} load={() => { const g = getSave().outfit[bug]?.[s]; return g ? carry(g, s) : null; }} onPress={() => { playSfx('card_select'); setSlot(s); setPicked(null); }} />
        ))}
      </View>
      <FlatList
        scrollEnabled={!useHeld()} key={cols} data={mine} numColumns={cols} keyExtractor={(g) => g} extraData={[seen, outfit, gear, bug]} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: rail * u, right: 0, top: from * u, height: (h - from - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 15 * u, paddingBottom: 12 * u }}
        ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 60 * u }}><T size={28}>No weapons or armor yet. Beat a boss, or look in the shop.</T></View>}
        renderItem={({ item }) => {
          const here = outfit[bug]?.[slot] === item, mineToo = isWorn(outfit[bug], item), spare = gear[item]! - countWorn(outfit, item);
          return (
            <Liftable load={() => carry(item)}><Pressable
              testID={`gear-${item}`} accessibilityRole="button" accessibilityState={{ selected: seen === item }} accessibilityLabel={`${gearName(item)}, you have ${gear[item]}${here ? `, on your ${who}` : ''}`}
              onPress={() => { if (seen === item && !here) { put(); return; } playSfx('card_select'); pick(item); }}
              style={({ pressed }) => ({ width: cw * u, alignItems: 'center', paddingVertical: 3 * u, transform: [{ scale: pressed ? 0.94 : seen === item ? 1.03 : 0.96 }] })}
            >
              <View style={{ width: cw * 0.94 * u, height: ((cw * 0.94) / SHAPE.card) * u }}>
                <Skin art={SKIN[seen === item ? 'team-slot' : 'team-slot-empty']}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><GearPicture gear={item} size={cw * 0.5} /></View>
                  {gear[item]! > 1 ? <View style={{ position: 'absolute', right: cw * 0.13 * u, top: cw * 0.09 * u }}><T size={24} color={GOLD} shade>{`x${gear[item]}`}</T></View> : null}
                </Skin>
              </View>
              <T size={20} lines={1} color={here ? GOLD : undefined}>{gearName(item)}</T>
              <T size={17} bold={false} color={STEEL} lines={1}>{here ? 'In this slot' : spare > 0 ? 'Ready to use' : mineToo ? 'In another slot' : 'On someone else'}</T>
            </Pressable></Liftable>
          );
        }}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 12 * u, bottom: 0, height: foot * u, flexDirection: up ? 'column' : 'row', alignItems: up ? 'stretch' : 'center', justifyContent: 'center', gap: (up ? 2 : 10) * u }}>
        <View style={up ? null : { flex: 1 }}>
          <T size={26} color={GOLD} shade lines={1}>{`${seen ? gearName(seen) : SLOT_NAME[slot]}  \u00b7  ${who}`.toUpperCase()}</T>
          <T size={24} bold={false} lines={up ? 2 : 1}>{seen ? gearNote(seen, sideOf(slot) === slotOf(seen) ? shareIn(outfit[bug], slot) : 1, apex) : 'Everyone carries four weapons and two pieces of armor. Drag them into the slots.'}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 * u }}>
        {seen && gearSkins.length ? <Button label={`Skin: ${look ? GEAR_SKINS[look].name : 'none'}`} onPress={dress} w={up ? 210 : 200} art={SKIN['btn-wide-blue']} testID="gear-skin" /> : null}
        {canMerge ? <Button label="Merge two" onPress={merge} w={226} art={SKIN['btn-wide-blue']} /> : null}
        {seen ? <Button label={on ? 'Take off' : 'Put on'} onPress={put} w={226} art={SKIN[on ? 'btn-wide-red' : 'btn-wide-green']} /> : null}
        </View>
      </View>
    </>
  );
}

const GHOST: Record<Slot, Gear> = { weapon: 'scythe-3', weapon2: 'cannon-3', weapon3: 'lance-3', weapon4: 'dagger-3', armor: 'helmet-3', armor2: 'shell-3' };
/** One of the six places to put something. */
function WearSlot({ s, worn, on, h, load, onPress }: { s: Slot; worn?: Worn; on: boolean; h: number; load: () => Load | null; onPress: () => void }) {
  const { u, up } = useStage(), { ref, lit, open, empty } = useSpot(`wear-${s}`), has = worn?.[s], name = SLOT_NAME[s], bright = on || lit;
  return (
    <Liftable load={load}>
      <Pressable
        ref={ref} testID={`wear-${s}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${name} slot, ${has ? gearName(has) : 'empty'}`}
        onPress={onPress} style={{ alignItems: 'center', opacity: bright || open ? 1 : 0.8 }}
      >
        <T size={up ? 21 : 23} color={bright ? GOLD : STEEL} shade>{name.toUpperCase()}</T>
        <View style={{ width: h * SHAPE.card * u, height: h * u, transform: [{ scale: lit ? 1.14 : on ? 1.04 : 0.96 }] }}>
          <Skin art={SKIN[bright ? 'team-slot' : 'team-slot-empty']}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', opacity: empty ? 0.25 : 1 }}>
              {has ? <GearPicture gear={has} size={h * 0.66} /> : <><View style={{ position: 'absolute', opacity: 0.16 }}><GearPicture gear={GHOST[s]} size={h * 0.62} /></View><T size={up ? 18 : 20} color={STEEL} shade>EMPTY</T>{shareIn(worn, s) < 1 && !up ? <T size={16} bold={false} color={STEEL}>{s.startsWith('w') ? 'half as often' : 'half power'}</T> : null}</>}
            </View>
          </Skin>
        </View>
      </Pressable>
    </Liftable>
  );
}
