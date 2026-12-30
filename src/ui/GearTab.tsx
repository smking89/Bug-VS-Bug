// The gear half of the team screen: every weapon and armor owned, put on the chosen bug or merged two into one.
import { useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { type UnitId, UNITS } from '../game/data';
import { ALL_GEAR, countWorn, equip, type Gear, gearName, gearNote, nextTier, slotOf, takeOff, tierOf, type Worn } from '../game/gear';
import { GEAR_ART } from '../gear.generated';
import { getSave, mergeOwned, updateSave, useSave } from '../save';
import { Button, GOLD, SHAPE, Skin, STEEL, T } from './kit';
import { useStage } from './stage';

/** An item's picture, whole, in a square box. */
export function GearPicture({ gear, size }: { gear: Gear; size: number }) {
  const { u } = useStage();
  return <Image source={GEAR_ART[gear].image} accessibilityLabel={gearName(gear)} resizeMode="contain" fadeDuration={0} style={{ width: size * u, height: size * u }} />;
}
/** What a bug carries, small, along the bottom of its slot. */
export function WornBadge({ worn, w }: { worn?: Worn; w: number }) {
  const { u } = useStage();
  if (!worn?.weapon && !worn?.armor) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.1 * u, right: w * 0.1 * u, bottom: w * 0.1 * u, flexDirection: 'row', justifyContent: 'space-between' }}>
      <View>{worn.weapon ? <GearPicture gear={worn.weapon} size={w * 0.3} /> : null}</View>
      <View>{worn.armor ? <GearPicture gear={worn.armor} size={w * 0.3} /> : null}</View>
    </View>
  );
}

const ORDER = [...ALL_GEAR].sort((a, b) => (slotOf(a) === slotOf(b) ? tierOf(b) - tierOf(a) : slotOf(a) === 'weapon' ? -1 : 1));

export function GearTab({ bug, top, foot, onChange }: { bug: UnitId; top: number; foot: number; /** After anything was put on, taken off or merged. */ onChange?: () => void }) {
  const { u, w, h } = useStage();
  const { gear, outfit } = useSave();
  const mine = ORDER.filter((g) => gear[g]);
  const [picked, setPicked] = useState<Gear | null>(null);
  const seen = picked && gear[picked] ? picked : mine[0] ?? null;
  const on = !!seen && outfit[bug]?.[slotOf(seen)] === seen;
  const canMerge = !!seen && !!nextTier(seen) && gear[seen]! >= 2;
  const cols = Math.floor((w - 40) / 158), cw = (w - 40) / cols;
  const put = () => {
    const now = getSave();
    playSfx(on ? 'remove_bug' : slotOf(seen!) === 'weapon' ? 'equip_weapon' : 'equip_armor');
    updateSave({ outfit: on ? takeOff(now.outfit, bug, slotOf(seen!)) : equip(now.outfit, now.gear, bug, seen!) });
    onChange?.();
  };
  const merge = () => {
    if (!mergeOwned(seen!)) return;
    playSfx('upgrade_material');
    setPicked(nextTier(seen!));
    onChange?.();
  };
  return (
    <>
      <FlatList
        key={cols} data={mine} numColumns={cols} keyExtractor={(g) => g} extraData={[seen, outfit, gear, bug]} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: 0, right: 0, top: top * u, height: (h - top - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 12 * u }}
        ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: 60 * u }}><T size={28}>No weapons or armor yet. Beat a boss, or look in the shop.</T></View>}
        renderItem={({ item }) => {
          const here = outfit[bug]?.[slotOf(item)] === item, spare = gear[item]! - countWorn(outfit, item);
          return (
            <Pressable
              testID={`gear-${item}`} accessibilityRole="button" accessibilityState={{ selected: seen === item }} accessibilityLabel={`${gearName(item)}, you have ${gear[item]}${here ? `, on your ${UNITS[bug].name}` : ''}`}
              onPress={() => { playSfx('card_select'); setPicked(item); }}
              style={({ pressed }) => ({ width: cw * u, alignItems: 'center', paddingVertical: 3 * u, transform: [{ scale: pressed ? 0.94 : seen === item ? 1.03 : 0.96 }] })}
            >
              <View style={{ width: cw * 0.94 * u, height: ((cw * 0.94) / SHAPE.card) * u }}>
                <Skin art={SKIN[seen === item ? 'team-slot' : 'team-slot-empty']}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><GearPicture gear={item} size={cw * 0.5} /></View>
                  {gear[item]! > 1 ? <View style={{ position: 'absolute', right: cw * 0.13 * u, top: cw * 0.09 * u }}><T size={24} color={GOLD} shade>{`x${gear[item]}`}</T></View> : null}
                </Skin>
              </View>
              <T size={20} lines={1} color={here ? GOLD : undefined}>{gearName(item)}</T>
              <T size={17} bold={false} color={STEEL} lines={1}>{here ? 'On this bug' : spare > 0 ? 'Ready to use' : 'On another bug'}</T>
            </Pressable>
          );
        }}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 12 * u, bottom: 0, height: foot * u, flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
        <View style={{ flex: 1 }}>
          <T size={26} color={GOLD} shade lines={1}>{seen ? gearName(seen).toUpperCase() : 'WEAPONS AND ARMOR'}</T>
          <T size={22} bold={false} lines={1}>{seen ? gearNote(seen) : 'Each bug carries one weapon and one armor.'}</T>
        </View>
        {canMerge ? <Button label="Merge two" onPress={merge} w={204} size={23} art={SKIN['btn-wide-blue']} /> : null}
        {seen ? <Button label={on ? 'Take off' : 'Put on'} onPress={put} w={204} size={25} art={SKIN[on ? 'btn-wide-red' : 'btn-wide-green']} /> : null}
      </View>
    </>
  );
}
