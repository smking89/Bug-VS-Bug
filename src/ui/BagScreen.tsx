// The team and the inventory: six slots, and every bug you own to fill them with.
// Shown before a battle and, paused, in the middle of one.
import { memo, useCallback, useState } from 'react';
import { FlatList, Image, type ImageSourcePropType, Pressable, View } from 'react-native';
import { GUARDIAN_ART, wornArt, type CardArt, CARDS, SKIN, TYPE_ICON } from '../art';
import { playSfx } from '../audio/sfx';
import { type GuardianId, GUARDIANS, LANES, TEAM_SIZE, type UnitId, UNITS } from '../game/data';
import { getSave, updateSave, useSave } from '../save';
import { Button, CardName, GOLD, Head, headOf, SHAPE, Skin, STEEL, T, Word } from './kit';
import { GearTab, WornBadge } from './GearTab';
import { COMBOS } from '../game/combos';
import { LayoutsTab } from './LayoutsTab';
import { equip, roomFor, type Worn } from '../game/gear';
import { useBack } from './back';
import { Carrier, Liftable, type Load, useHeld, useSpot } from './carry';
import { useStage } from './stage';

const OWNED = CARDS.filter((c) => c.kind !== 'hybrid' && c.kind !== 'guardian' && c.stage === 1 && c.id in UNITS);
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
  /** Whose gear is on the Gear screen: a bug or a Guardian. */
  const [apex, setApex] = useState(false), who = apex ? guard[lane] : team[slot], gearing = tab === 'gear';
  const still = (id: UnitId | GuardianId) => (id in GUARDIANS ? GUARDIAN_ART[id as GuardianId].still : wornArt(id as UnitId, 1).still);
  const carry = (id: UnitId | GuardianId, from?: string): Load => {
    const bug = id in UNITS, key = bug ? 'slot-' : 'lane-';
    return {
      picture: <Image source={still(id)} resizeMode="contain" fadeDuration={0} style={{ width: '100%', height: '100%' }} />, size: slotW * 1.05, from, loose: !!from, fits: (to) => to.startsWith(key) && to !== from,
      drop: (to) => {
        if (!to) return;
        const i = Number(to.slice(5));
        playSfx('place_bug');
        if (bug) { setSeen(id as UnitId); setSlot(i); setApex(false); onSwap(i, id as UnitId); return; }
        const now = getSave().guard, at = now.indexOf(id as GuardianId);
        setLane(i);
        updateSave({ guard: now.map((g, k) => (k === i ? (id as GuardianId) : k === at ? now[i] : g)) });
      },
    };
  };
  const def = guarding ? { ...GUARDIANS[guard[lane]], types: [] } : UNITS[seen];
  const slotW = up ? Math.min(gearing ? 104 : 146, (w - 50) / TEAM_SIZE) : gearing ? Math.min(146, (w - 150) / (TEAM_SIZE + LANES)) : 146, slotH = slotW / SHAPE.card;
  const cols = Math.floor((w - 40) / 215);
  const cardW = (w - 40) / cols;
  const head = headOf({ up }) + 4, top = head + slotH * (up && gearing ? 2 : 1) + 14, foot = up ? 176 : 84, list = tab === 'gear' ? (up ? 184 : 104) : foot;
  return (
    <Carrier style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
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
      <View style={{ position: 'absolute', left: 0, right: 0, top: head * u, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: (up ? 4 : 8) * u }}>
        {guarding ? null : team.map((id, i) => (
          <TeamSlot
            key={i} at={`slot-${i}`} name={`Slot ${i + 1}, ${UNITS[id].name}`} art={still(id)} on={slot === i && !(gearing && apex)} w={slotW} cost={UNITS[id].cost} worn={outfit[id]} load={() => carry(id, `slot-${i}`)}
            onPress={() => { playSfx('card_select'); setSlot(i); setSeen(id); setApex(false); }}
          />
        ))}
        {gearing ? <View style={{ width: up ? '100%' : 20 * u }} /> : null}
        {guarding || gearing ? guard.map((id, i) => (
          <TeamSlot
            key={i} at={`lane-${i}`} name={`Lane ${i + 1}, ${GUARDIANS[id].name}`} art={still(id)} on={lane === i && (guarding || apex)} w={slotW} lane={i} worn={outfit[id]} load={() => (during ? null : carry(id, `lane-${i}`))}
            onPress={() => { playSfx('card_select'); setLane(i); setApex(true); }}
          />
        )) : null}
      </View>
      {tab === 'gear' ? <GearTab
        bug={who} top={top} foot={list} onChange={onGear}
        give={(g, to) => {
          const i = Number(to.slice(5)), id = to.startsWith('lane-') ? guard[i] : team[i], now = getSave();
          if (to.startsWith('lane-')) { setLane(i); setApex(true); } else { setSlot(i); setSeen(team[i]); setApex(false); }
          updateSave({ outfit: equip(now.outfit, now.gear, id, g, roomFor(now.outfit[id], g)) });
        }}
      /> : <>
      <Picks
        key={`${cols}${guarding}`} data={guarding ? GUARD : OWNED} numColumns={cols} keyExtractor={(c) => c.id} extraData={guarding ? guard : team} initialNumToRender={cols * 3} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: 0, right: 0, top: top * u, height: (h - top - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 12 * u }}
        renderItem={({ item }) => guarding ? <Owned card={item} w={cardW * u} used={guard.includes(item.id as GuardianId)} word="ON DUTY" seen={guard[lane] === item.id} onPress={post as (id: string) => void} load={() => carry(item.id as GuardianId)} /> : <Owned card={item} w={cardW * u} used={team.includes(item.id as UnitId)} seen={seen === item.id} onPress={choose as (id: string) => void} load={() => carry(item.id as UnitId)} />}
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
          <T size={23} bold={false} color={STEEL} lines={up ? 2 : 1}>{guarding ? 'Drag a Guardian to a lane, or tap a lane and then a Guardian.' : during ? 'Drag a bug into a slot, or tap both. A bug you swap in has to recharge first.' : 'Drag a bug into a slot, or tap a slot and then a bug.'}</T>}
        </View>
      </View>
      </>}
      </>}
    </Carrier>
  );
}

/** A list that holds still while something is carried over it. */
function Picks(props: React.ComponentProps<typeof FlatList<CardArt>>) { return <FlatList {...props} scrollEnabled={!useHeld()} />; }

/** One of the six bugs or five Guardians along the top. */
function TeamSlot({ at, name, art, on, w, cost, lane, worn, load, onPress }: { at: string; name: string; art: ImageSourcePropType; on: boolean; w: number; cost?: number; lane?: number; worn?: Worn; load: () => Load | null; onPress: () => void }) {
  const { u } = useStage(), { ref, lit, open, empty } = useSpot(at), h = w / SHAPE.card, bright = on || lit;
  return (
    <Liftable load={load}>
      <Pressable
        ref={ref} testID={lane === undefined ? at : `post-${lane}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={name} onPress={onPress}
        style={{ width: w * u, height: h * u, opacity: bright || open ? 1 : 0.78, transform: [{ scale: lit ? 1.12 : on ? 1.06 : 0.96 }] }}
      >
        <Skin art={SKIN[bright ? 'team-slot' : 'team-slot-empty']}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: bright ? undefined : '#0b0a08', marginHorizontal: w * 0.09 * u, marginVertical: h * 0.15 * u }}>
            <Image source={art} resizeMode="contain" fadeDuration={0} style={{ width: w * 0.72 * u, height: h * 0.72 * u, opacity: empty ? 0.25 : 1 }} />
          </View>
          <View style={{ position: 'absolute', left: w * 0.11 * u, top: w * 0.09 * u, flexDirection: 'row', alignItems: 'center' }}>
            {cost === undefined ? <T size={w < 130 ? 17 : 20} color={GOLD} shade>{`LANE ${lane! + 1}`}</T> : <><Image source={SKIN.nectar} style={{ width: 24 * u, height: 24 * u }} /><T size={24} color={GOLD} shade>{cost}</T></>}
          </View>
          <WornBadge worn={worn} w={w} />
        </Skin>
      </Pressable>
    </Liftable>
  );
}

const Owned = memo(function Owned({ card, w, used, seen, onPress, load, word = 'IN TEAM' }: { load: () => Load; card: CardArt; w: number; used: boolean; seen: boolean; word?: string; onPress: (id: string) => void }) {
  return (
    <Liftable load={load}><Pressable
      testID={`owned-${card.id}`} accessibilityRole="button" accessibilityState={{ selected: used }} accessibilityLabel={`${card.name}${used ? ', in your team' : ''}`}
      onPress={() => onPress(card.id)}
      style={({ pressed }) => ({ width: w, alignItems: 'center', paddingVertical: w * 0.03, transform: [{ scale: pressed ? 0.94 : seen ? 1.04 : 1 }] })}
    >
      <Image source={card.image} resizeMode="contain" fadeDuration={0} style={{ width: w * 0.93, height: (w * 0.93) / RATIO, opacity: used ? 0.55 : 1 }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.035, width: w * 0.93, top: w * 0.03 }}><CardName name={card.name} w={w * 0.93} /></View>
      {used ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><T size={26} color={GOLD} shade>{word}</T></View> : null}
    </Pressable></Liftable>
  );
}, (a, b) => a.card === b.card && a.w === b.w && a.used === b.used && a.seen === b.seen && a.word === b.word && a.onPress === b.onPress);
