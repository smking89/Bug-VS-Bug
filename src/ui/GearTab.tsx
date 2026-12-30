// The gear half of the team screen: every weapon and armor owned, put on the chosen bug or merged two into one.
import { useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { type UnitId, UNITS } from '../game/data';
import { ALL_GEAR, countWorn, equip, EXTRA_WEAPON, type Gear, gearName, gearNote, isWorn, kindOf, nextTier, sideOf, type Slot, SLOT_NAME, SLOTS, slotOf, takeOff, tierOf, type Worn } from '../game/gear';
import { GEAR_SKINS, type GearSkinId } from '../game/gearskins';
import { GEAR_ART } from '../gear.generated';
import { SkinnedGear } from './GearLook';
import { getSave, mergeOwned, updateSave, useSave } from '../save';
import { Button, GOLD, SHAPE, Skin, STEEL, T } from './kit';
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
  const arms = SLOTS.slice(0, 3).flatMap((s) => worn?.[s] ?? []);
  if (!worn || (!arms.length && !worn.armor)) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.1 * u, right: w * 0.1 * u, bottom: w * 0.1 * u, flexDirection: 'row', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row' }}>{arms.map((g, i) => <View key={i} style={{ marginLeft: i ? -w * (arms.length > 2 ? 0.1 : 0.05) * u : 0 }}><GearPicture gear={g} size={w * (arms.length > 1 ? 0.25 : 0.3)} /></View>)}</View>
      <View>{worn.armor ? <GearPicture gear={worn.armor} size={w * 0.3} /> : null}</View>
    </View>
  );
}

const ORDER = [...ALL_GEAR].sort((a, b) => (slotOf(a) === slotOf(b) ? tierOf(b) - tierOf(a) : slotOf(a) === 'weapon' ? -1 : 1));

export function GearTab({ bug, top, foot, onChange }: { bug: UnitId; top: number; foot: number; /** After anything was put on, taken off or merged. */ onChange?: () => void }) {
  const { u, w, h, up } = useStage();
  const { gear, outfit, gearSkins, dressed } = useSave();
  /** The slot being filled. */
  const [slot, setSlot] = useState<Slot>('weapon'), side = sideOf(slot);
  const mine = ORDER.filter((g) => gear[g] && slotOf(g) === side);
  const [picked, setPicked] = useState<Gear | null>(null);
  const seen = picked && gear[picked] && slotOf(picked) === side ? picked : outfit[bug]?.[slot] ?? mine[0] ?? null;
  const on = !!seen && outfit[bug]?.[slot] === seen;
  const canMerge = !!seen && !!nextTier(seen) && gear[seen]! >= 2;
  // The four slots stand beside the list, or upright in a row above it.
  const rail = up ? 0 : 318, cols = Math.floor((w - rail - 30) / 172), cw = (w - rail - 30) / cols;
  const slotH = up ? ((w - 44) / 4) / SHAPE.card : Math.min(124, (h - top - foot) / 2 - 38), slotW = slotH * SHAPE.card;
  const from = up ? top + slotH + 42 : top;
  const put = () => {
    const now = getSave();
    playSfx(on ? 'remove_bug' : slotOf(seen!) === 'weapon' ? 'equip_weapon' : 'equip_armor');
    updateSave({ outfit: on ? takeOff(now.outfit, bug, slot) : equip(now.outfit, now.gear, bug, seen!, slot) });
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
        {SLOTS.map((s) => {
          const has = outfit[bug]?.[s], name = SLOT_NAME[s], on = slot === s, half = s === 'weapon2' || s === 'weapon3';
          return (
            <Pressable
              key={s} testID={`wear-${s}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${name} slot, ${has ? gearName(has) : 'empty'}`}
              onPress={() => { playSfx('card_select'); setSlot(s); setPicked(null); }} style={{ alignItems: 'center', opacity: on ? 1 : 0.8 }}
            >
              <T size={23} color={on ? GOLD : STEEL} shade>{name.toUpperCase()}</T>
              <View style={{ width: slotW * u, height: slotH * u, transform: [{ scale: on ? 1.04 : 0.96 }] }}>
                <Skin art={SKIN[on ? 'team-slot' : 'team-slot-empty']}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    {has ? <GearPicture gear={has} size={slotH * 0.66} /> : <><View style={{ position: 'absolute', opacity: 0.16 }}><GearPicture gear={s === 'armor' ? 'helmet-3' : s === 'weapon' ? 'scythe-3' : s === 'weapon2' ? 'cannon-3' : 'lance-3'} size={slotH * 0.62} /></View><T size={20} color={STEEL} shade>EMPTY</T>{half && !up ? <T size={16} bold={false} color={STEEL}>half power</T> : null}</>}
                  </View>
                </Skin>
              </View>
            </Pressable>
          );
        })}
      </View>
      <FlatList
        key={cols} data={mine} numColumns={cols} keyExtractor={(g) => g} extraData={[seen, outfit, gear, bug]} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: rail * u, right: 0, top: from * u, height: (h - from - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 15 * u, paddingBottom: 12 * u }}
        ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 60 * u }}><T size={28}>{side === 'weapon' ? 'No weapons yet.' : 'No armor yet.'} Beat a boss, or look in the shop.</T></View>}
        renderItem={({ item }) => {
          const here = outfit[bug]?.[slot] === item, mineToo = isWorn(outfit[bug], item), spare = gear[item]! - countWorn(outfit, item);
          return (
            <Pressable
              testID={`gear-${item}`} accessibilityRole="button" accessibilityState={{ selected: seen === item }} accessibilityLabel={`${gearName(item)}, you have ${gear[item]}${here ? `, on your ${UNITS[bug].name}` : ''}`}
              onPress={() => { if (seen === item && !here) { put(); return; } playSfx('card_select'); setPicked(item); }}
              style={({ pressed }) => ({ width: cw * u, alignItems: 'center', paddingVertical: 3 * u, transform: [{ scale: pressed ? 0.94 : seen === item ? 1.03 : 0.96 }] })}
            >
              <View style={{ width: cw * 0.94 * u, height: ((cw * 0.94) / SHAPE.card) * u }}>
                <Skin art={SKIN[seen === item ? 'team-slot' : 'team-slot-empty']}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><GearPicture gear={item} size={cw * 0.5} /></View>
                  {gear[item]! > 1 ? <View style={{ position: 'absolute', right: cw * 0.13 * u, top: cw * 0.09 * u }}><T size={24} color={GOLD} shade>{`x${gear[item]}`}</T></View> : null}
                </Skin>
              </View>
              <T size={20} lines={1} color={here ? GOLD : undefined}>{gearName(item)}</T>
              <T size={17} bold={false} color={STEEL} lines={1}>{here ? 'In this slot' : spare > 0 ? 'Ready to use' : mineToo ? 'In another slot' : 'On another bug'}</T>
            </Pressable>
          );
        }}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 12 * u, bottom: 0, height: foot * u, flexDirection: up ? 'column' : 'row', alignItems: up ? 'stretch' : 'center', justifyContent: 'center', gap: (up ? 2 : 10) * u }}>
        <View style={up ? null : { flex: 1 }}>
          <T size={26} color={GOLD} shade lines={1}>{seen ? gearName(seen).toUpperCase() : SLOT_NAME[slot].toUpperCase()}</T>
          <T size={24} bold={false} lines={up ? 2 : 1}>{seen ? gearNote(seen, slot === 'weapon' || side === 'armor' ? 1 : EXTRA_WEAPON) : 'Each bug carries three weapons and one armor.'}</T>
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
