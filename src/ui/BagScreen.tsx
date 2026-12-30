// The team and the inventory: six slots, and every bug you own to fill them with.
// Shown before a battle and, paused, in the middle of one.
import { memo, useCallback, useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { wornArt, type CardArt, CARDS, SKIN, TYPE_ICON } from '../art';
import { playSfx } from '../audio/sfx';
import { TEAM_SIZE, type UnitId, UNITS } from '../game/data';
import { Button, GOLD, SHAPE, Skin, STEEL, T, Word } from './kit';
import { useStage } from './stage';

const OWNED = CARDS.filter((c) => c.kind === 'bug' && c.stage === 1 && c.id in UNITS);
const RATIO = 720 / 1020;

export function BagScreen({ team, onSwap, onClose, onBattle, during }: {
  team: UnitId[]; onSwap: (slot: number, id: UnitId) => void; onClose: () => void; onBattle?: () => void;
  /** A battle is waiting underneath. */
  during?: boolean;
}) {
  const { u, w, h } = useStage();
  const [slot, setSlot] = useState(0);
  const [seen, setSeen] = useState<UnitId>(team[0]);
  const choose = useCallback((id: UnitId) => {
    setSeen(id);
    const at = team.indexOf(id);
    if (at >= 0) { playSfx('card_select'); setSlot(at); return; }
    playSfx('place_bug');
    onSwap(slot, id);
    setSlot((slot + 1) % TEAM_SIZE);
  }, [team, slot, onSwap]);
  const def = UNITS[seen];
  const slotW = 146, slotH = slotW / SHAPE.card;
  const cols = Math.floor((w - 40) / 138);
  const cardW = (w - 40) / cols;
  const top = 100 + slotH + 14, foot = 74;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: during ? '#050604ee' : '#050604c8' }} />
      <View style={{ height: 96 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 * u }}>
        <View style={{ width: 250 * u }}>{during ? null : <Button label="Back" onPress={onClose} w={200} size={27} art={SKIN['btn-wide-red']} />}</View>
        <Word word="team" text="Team" h={74} maxW={300} />
        <View style={{ width: 250 * u, alignItems: 'flex-end' }}>
          {onBattle ? <Button label="Battle!" onPress={onBattle} w={246} size={32} /> : <Button label={during ? 'Fight on' : 'Done'} onPress={onClose} w={230} size={29} />}
        </View>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 100 * u, flexDirection: 'row', justifyContent: 'center', gap: 8 * u }}>
        {team.map((id, i) => (
          <Pressable
            key={i} testID={`slot-${i}`} accessibilityRole="button" accessibilityState={{ selected: slot === i }} accessibilityLabel={`Slot ${i + 1}, ${UNITS[id].name}`}
            onPress={() => { playSfx('card_select'); setSlot(i); setSeen(id); }}
            style={{ width: slotW * u, height: slotH * u, opacity: slot === i ? 1 : 0.78, transform: [{ scale: slot === i ? 1.06 : 0.96 }] }}
          >
            <Skin art={SKIN[slot === i ? 'team-slot' : 'team-slot-empty']}>
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: slot === i ? undefined : '#0b0a08', marginHorizontal: slotW * 0.09 * u, marginVertical: slotH * 0.15 * u }}>
                <Image source={wornArt(id, 1).still} resizeMode="contain" fadeDuration={0} style={{ width: slotW * 0.72 * u, height: slotH * 0.72 * u }} />
              </View>
              <View style={{ position: 'absolute', left: 16 * u, top: 14 * u, flexDirection: 'row', alignItems: 'center' }}>
                <Image source={SKIN.nectar} style={{ width: 24 * u, height: 24 * u }} /><T size={24} color={GOLD} shade>{UNITS[id].cost}</T>
              </View>
            </Skin>
          </Pressable>
        ))}
      </View>
      <FlatList
        key={cols} data={OWNED} numColumns={cols} keyExtractor={(c) => c.id} extraData={team} initialNumToRender={cols * 3} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: 0, right: 0, top: top * u, height: (h - top - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 12 * u }}
        renderItem={({ item }) => <Owned card={item} w={cardW * u} used={team.includes(item.id as UnitId)} seen={seen === item.id} onPress={choose} />}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 24 * u, bottom: 0, height: foot * u, flexDirection: 'row', alignItems: 'center', gap: 14 * u }}>
        <T size={30} color={GOLD} shade>{def.name.toUpperCase()}</T>
        <View style={{ flexDirection: 'row' }}>{def.types.map((t) => <Image key={t} source={TYPE_ICON[t]} accessibilityLabel={t} style={{ width: 40 * u, height: 40 * u }} />)}</View>
        <View style={{ flex: 1 }}>
          <T size={24} bold={false} lines={1}>{def.blurb}</T>
          <T size={20} bold={false} color={STEEL} lines={1}>{during ? 'Pick a slot, then a bug. A bug you swap in has to recharge first.' : 'Pick a slot, then the bug you want in it.'}</T>
        </View>
      </View>
    </View>
  );
}

const Owned = memo(function Owned({ card, w, used, seen, onPress }: { card: CardArt; w: number; used: boolean; seen: boolean; onPress: (id: UnitId) => void }) {
  return (
    <Pressable
      testID={`owned-${card.id}`} accessibilityRole="button" accessibilityState={{ selected: used }} accessibilityLabel={`${card.name}${used ? ', in your team' : ''}`}
      onPress={() => onPress(card.id as UnitId)}
      style={({ pressed }) => ({ width: w, alignItems: 'center', paddingVertical: w * 0.03, transform: [{ scale: pressed ? 0.94 : seen ? 1.04 : 1 }] })}
    >
      <Image source={card.image} resizeMode="contain" fadeDuration={0} style={{ width: w * 0.93, height: (w * 0.93) / RATIO, opacity: used ? 0.55 : 1 }} />
      {used ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><T size={26} color={GOLD} shade>IN TEAM</T></View> : null}
    </Pressable>
  );
});
