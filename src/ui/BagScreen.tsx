// The team and the inventory: six slots, and every bug you own to fill them with.
// Shown before a battle and, paused, in the middle of one.
import { memo, useCallback, useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { GUARDIAN_ART, wornArt, type CardArt, CARDS, SKIN, TYPE_ICON } from '../art';
import { playSfx } from '../audio/sfx';
import { type GuardianId, GUARDIANS, LANES, TEAM_SIZE, type UnitId, UNITS } from '../game/data';
import { updateSave, useSave } from '../save';
import { Button, CardName, GOLD, Head, headOf, SHAPE, Skin, STEEL, T, Word } from './kit';
import { GearTab, WornBadge } from './GearTab';
import { COMBOS } from '../game/combos';
import { LayoutsTab } from './LayoutsTab';
import { useBack } from './back';
import { useStage } from './stage';

const OWNED = CARDS.filter((c) => c.kind === 'bug' && c.stage === 1 && c.id in UNITS);
const GUARD = CARDS.filter((c) => c.kind === 'guardian' && c.stage === 1 && c.id in GUARDIANS);
const RATIO = 720 / 1020;

type Tab = 'bugs' | 'gear' | 'guard' | 'layouts';
const TABS: [Tab, string][] = [['bugs', 'Bugs'], ['gear', 'Gear'], ['guard', 'Guardians'], ['layouts', 'Layouts']];

export function BagScreen({ team, onSwap, onClose, onBattle, during, onGear }: {
  /** The bugs' weapons or armor changed. */ onGear?: () => void;
  team: UnitId[]; onSwap: (slot: number, id: UnitId) => void; onClose: () => void; onBattle?: () => void;
  /** A battle is waiting underneath. */
  during?: boolean;
}) {
  const { u, w, h, up } = useStage();
  useBack(onClose);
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
  const [tab, setTab] = useState<Tab>('bugs');
  /** Choosing the Guardian of each lane instead of the bugs. */
  const guarding = tab === 'guard';
  const { guard, outfit } = useSave();
  const [lane, setLane] = useState(0);
  const post = useCallback((id: GuardianId) => {
    const at = guard.indexOf(id);
    playSfx(at >= 0 ? 'card_select' : 'place_bug');
    // Someone already on duty trades places.
    updateSave({ guard: guard.map((g, i) => (i === lane ? id : i === at ? guard[lane] : g)) });
    setLane((lane + 1) % LANES);
  }, [guard, lane]);
  const def = guarding ? { ...GUARDIANS[guard[lane]], types: [] } : UNITS[seen];
  const slotW = up ? Math.min(146, (w - 50) / TEAM_SIZE) : 146, slotH = slotW / SHAPE.card;
  const cols = Math.floor((w - 40) / 215);
  const cardW = (w - 40) / cols;
  const head = headOf({ up }) + 4, top = head + slotH + 14, foot = up ? 176 : 84, list = tab === 'gear' ? (up ? 184 : 104) : foot;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: during ? '#050604ee' : '#050604c8' }} />
      <Head
        left={during ? undefined : <Button label="Back" onPress={onClose} w={200} art={SKIN['btn-wide-red']} />}
        title={during ? <Word word="team" text="Team" h={66} maxW={220} /> : null}
        tabs={TABS.filter(([id]) => !during || id === 'bugs' || id === 'gear').map(([id, label]) => (
          <Button key={id} label={label} onPress={() => { playSfx('ui_confirm'); setTab(id); }} w={up ? 176 : 206} art={SKIN[tab === id ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: tab === id ? 1 : 0.75 }} />
        ))}
        right={onBattle ? <Button label="Battle!" onPress={onBattle} w={230} /> : <Button label={during ? 'Fight on' : 'Done'} onPress={onClose} w={230} />}
      />
      {tab === 'layouts' ? <LayoutsTab top={head + 4} foot={up ? 112 : 104} /> : <>
      <View style={{ position: 'absolute', left: 0, right: 0, top: head * u, flexDirection: 'row', justifyContent: 'center', gap: (up ? 4 : 8) * u }}>
        {guarding ? guard.map((id, i) => (
          <Pressable
            key={i} testID={`post-${i}`} accessibilityRole="button" accessibilityState={{ selected: lane === i }} accessibilityLabel={`Lane ${i + 1}, ${GUARDIANS[id].name}`}
            onPress={() => { playSfx('card_select'); setLane(i); }}
            style={{ width: slotW * u, height: slotH * u, opacity: lane === i ? 1 : 0.78, transform: [{ scale: lane === i ? 1.06 : 0.96 }] }}
          >
            <Skin art={SKIN[lane === i ? 'team-slot' : 'team-slot-empty']}>
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: lane === i ? undefined : '#0b0a08', marginHorizontal: slotW * 0.09 * u, marginVertical: slotH * 0.15 * u }}>
                <Image source={GUARDIAN_ART[id].still} resizeMode="contain" fadeDuration={0} style={{ width: slotW * 0.72 * u, height: slotH * 0.72 * u }} />
              </View>
              <View style={{ position: 'absolute', left: 18 * u, top: 12 * u }}><T size={20} color={GOLD} shade>{`LANE ${i + 1}`}</T></View>
            </Skin>
          </Pressable>
        )) : team.map((id, i) => (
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
              <WornBadge worn={outfit[id]} w={slotW} />
            </Skin>
          </Pressable>
        ))}
      </View>
      {tab === 'gear' ? <GearTab bug={team[slot]} top={top} foot={list} onChange={onGear} /> : <>
      <FlatList
        key={`${cols}${guarding}`} data={guarding ? GUARD : OWNED} numColumns={cols} keyExtractor={(c) => c.id} extraData={guarding ? guard : team} initialNumToRender={cols * 3} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: 0, right: 0, top: top * u, height: (h - top - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 12 * u }}
        renderItem={({ item }) => guarding ? <Owned card={item} w={cardW * u} used={guard.includes(item.id as GuardianId)} word="ON DUTY" seen={guard[lane] === item.id} onPress={post as (id: string) => void} /> : <Owned card={item} w={cardW * u} used={team.includes(item.id as UnitId)} seen={seen === item.id} onPress={choose as (id: string) => void} />}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 24 * u, bottom: 0, height: foot * u, flexDirection: up ? 'column' : 'row', alignItems: up ? 'flex-start' : 'center', justifyContent: 'center', gap: (up ? 0 : 14) * u }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 * u }}>
          <T size={30} color={GOLD} shade>{def.name.toUpperCase()}</T>
          <View style={{ flexDirection: 'row' }}>{def.types.map((t) => <Image key={t} source={TYPE_ICON[t]} accessibilityLabel={t} style={{ width: 40 * u, height: 40 * u }} />)}</View>
        </View>
        <View style={up ? null : { flex: 1 }}>
          <T size={25} bold={false} lines={up ? 2 : 1}>{def.blurb}</T>
          {!guarding && COMBOS.some((c) => c.bugs.includes(seen)) ? <T size={23} bold={false} color="#8dff4a" lines={up ? 2 : 1}>{COMBOS.filter((c) => c.bugs.includes(seen)).map((c) => c.note).join(' ')}</T> :
          <T size={23} bold={false} color={STEEL} lines={up ? 2 : 1}>{guarding ? 'Pick a lane, then the Guardian that stands in front of it.' : during ? 'Pick a slot, then a bug. A bug you swap in has to recharge first.' : 'Pick a slot, then the bug you want in it.'}</T>}
        </View>
      </View>
      </>}
      </>}
    </View>
  );
}

const Owned = memo(function Owned({ card, w, used, seen, onPress, word = 'IN TEAM' }: { card: CardArt; w: number; used: boolean; seen: boolean; word?: string; onPress: (id: string) => void }) {
  return (
    <Pressable
      testID={`owned-${card.id}`} accessibilityRole="button" accessibilityState={{ selected: used }} accessibilityLabel={`${card.name}${used ? ', in your team' : ''}`}
      onPress={() => onPress(card.id)}
      style={({ pressed }) => ({ width: w, alignItems: 'center', paddingVertical: w * 0.03, transform: [{ scale: pressed ? 0.94 : seen ? 1.04 : 1 }] })}
    >
      <Image source={card.image} resizeMode="contain" fadeDuration={0} style={{ width: w * 0.93, height: (w * 0.93) / RATIO, opacity: used ? 0.55 : 1 }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.035, width: w * 0.93, top: w * 0.03 }}><CardName name={card.name} w={w * 0.93} /></View>
      {used ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><T size={26} color={GOLD} shade>{word}</T></View> : null}
    </Pressable>
  );
});
