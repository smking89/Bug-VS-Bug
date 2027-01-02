// Test cards and packs, for trying out pack opening: give yourself any pack or card and open packs as often
// as you like. All of it stays on this device (src/testkit.ts), apart from real cards. Only with TEST_TOOLS.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SKIN } from '../../art';
import { playSfx } from '../../audio/sfx';
import { type Card, type Finish, FINISH_NAME, type Opened, type Rarity } from '../../online/account';
import { ALL, clearThings, giveCards, givePacks, openTestPack, PACK_IDS, type PackId, useThings } from '../../testkit';
import { useBack } from '../back';
import { Button, GOLD, Head, headOf, STEEL, T } from '../kit';
import { useStage } from '../stage';
import { Mini } from './OnlineScreen';
import { PackOpening } from '../packs/PackOpening';

const NAMES: Record<PackId, string> = { mini: 'Mini Pack', booster: 'Booster Pack', jumbo: 'Jumbo Pack', box: 'Booster Box' };
const RARITIES: Rarity[] = ['N', 'R', 'SR', 'SSR', 'UR'];
const FINISHES: Finish[] = ['normal', 'foil', 'full', 'glass'];
const VIEWS = [['opened', 'Opened'], ['cards', 'Test cards'], ['give', 'Give a card']] as const;
type ViewId = (typeof VIEWS)[number][0];

export function TestCards({ onClose }: { onClose: () => void }) {
  const stage = useStage(), { u, w, h, up } = stage;
  const things = useThings();
  useBack(onClose);
  const [view, setView] = useState<ViewId>('opened');
  const [opened, setOpened] = useState<Card[]>([]);
  const [show, setShow] = useState<{ size: PackId; opened: Opened } | null>(null);
  const [next, setNext] = useState<'god' | 'UR' | undefined>();
  const [rarity, setRarity] = useState<Rarity>('N');
  const [finish, setFinish] = useState<Finish>('normal');
  const [note, setNote] = useState('Test packs and cards stay on this device. They are not real cards and can\'t be traded.');
  const col = up ? w - 40 : Math.min(560, w * 0.4), bodyH = h - headOf(stage) - 58;
  const open = (pack: PackId) => {
    const got = openTestPack(pack, next);
    if (!got) return;
    playSfx('card_select');
    setNext(undefined);
    setOpened(got.packs.flatMap((p) => p.cards));
    setView('opened');
    setNote(got.packs.some((p) => p.god) ? 'A God Pack!' : `Best card: ${got.packs.map((p) => p.best).sort((a, b) => RARITIES.indexOf(b) - RARITIES.indexOf(a))[0]}.`);
    setShow({ size: pack, opened: got });
  };
  const give = (pack: PackId, n: number) => { playSfx('ui_confirm'); givePacks(pack, n); setNote(`${n} ${NAMES[pack]}${n > 1 ? 's' : ''} added.`); };
  const shown = view === 'opened' ? opened : view === 'cards' ? [...things.cards].reverse().slice(0, 300) : [];
  const cardW = up ? (w - 40) / 4 : Math.min(180, (w - col - 70) / 6);
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604f4' }} />
      <Head
        left={<Button label="Back" onPress={onClose} w={200} art={SKIN['btn-wide-red']} />}
        tabs={VIEWS.map(([id, label]) => <Button key={id} label={id === 'cards' ? `${label} (${things.cards.length})` : label} testID={`test-view-${id}`} onPress={() => { playSfx('ui_confirm'); setView(id); }} w={up ? 216 : 250} art={SKIN[view === id ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: view === id ? 1 : 0.75 }} />)}
        right={<View style={{ width: 200 * u, alignItems: 'flex-end' }}><T size={28} color={GOLD} shade>TEST ONLY</T></View>}
      />
      <View style={{ height: bodyH * u, flexDirection: up ? 'column' : 'row', paddingHorizontal: 20 * u, gap: 16 * u }}>
        <View style={{ width: col * u, gap: 4 * u }}>
          {PACK_IDS.map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><T size={28} color={GOLD} shade lines={1} fit>{`${NAMES[id].toUpperCase()}  ×${things.packs[id]}`}</T></View>
              <Button label="+1" testID={`give-${id}`} onPress={() => give(id, 1)} w={124} art={SKIN['btn-wide-blue']} />
              <Button label="+10" testID={`give10-${id}`} onPress={() => give(id, 10)} w={136} art={SKIN["btn-wide-blue"]} />
              <Button label="Open" testID={`test-open-${id}`} onPress={() => open(id)} disabled={!things.packs[id]} w={140} style={{ opacity: things.packs[id] ? 1 : 0.45 }} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button label="Next: God Pack" onPress={() => { playSfx('ui_confirm'); setNext(next === 'god' ? undefined : 'god'); }} w={240} art={SKIN[next === 'god' ? 'btn-wide-green' : 'btn-wide-blue']} />
            <Button label="Next: a UR" onPress={() => { playSfx('ui_confirm'); setNext(next === 'UR' ? undefined : 'UR'); }} w={200} art={SKIN[next === 'UR' ? 'btn-wide-green' : 'btn-wide-blue']} />
            <Button label="Clear all" testID="test-clear" onPress={() => { playSfx('ui_close'); clearThings(); setOpened([]); setNote('Test packs and cards are gone.'); }} w={170} art={SKIN['btn-wide-red']} />
          </View>
        </View>
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', paddingBottom: 12 * u }}>
          {view === 'give' ? (
            <>
              <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                {RARITIES.map((r) => <Button key={r} label={r} testID={`rarity-${r}`} onPress={() => { playSfx('ui_confirm'); setRarity(r); }} w={104} art={SKIN[rarity === r ? 'btn-wide-green' : 'btn-wide-blue']} />)}
                {FINISHES.map((f) => <Button key={f} label={FINISH_NAME[f] || 'Plain'} onPress={() => { playSfx('ui_confirm'); setFinish(f); }} w={150} art={SKIN[finish === f ? 'btn-wide-green' : 'btn-wide-blue']} />)}
              </View>
              <Button label={`Every ${rarity}`} testID="give-rarity" onPress={() => { playSfx('ui_confirm'); giveCards(ALL.filter((c) => c.rarity === rarity).map((c) => c.id), finish); setNote(`Every ${rarity} card added.`); }} w={230} art={SKIN['btn-wide-red']} />
              <Button label="Every card" testID="give-all" onPress={() => { playSfx('ui_confirm'); giveCards(ALL.map((c) => c.id), finish); setNote(`All ${ALL.length} cards added.`); }} w={230} art={SKIN['btn-wide-red']} />
              {ALL.filter((c) => c.rarity === rarity).map((c) => <Button key={c.id} label={c.name} testID={`give-card-${c.id}`} onPress={() => { playSfx('ui_confirm'); giveCards([c.id], finish); setNote(`${c.name} added to the test cards.`); }} w={up ? 224 : 250} art={SKIN['btn-wide-blue']} />)}
            </>
          ) : shown.length ? shown.map((c) => <Mini key={c.id} card={c} w={cardW} testID={`test-got-${c.rarity}`} />)
            : <View style={{ padding: 30 * u, gap: 8 * u, alignItems: 'center' }}><T size={32} shade>{view === 'opened' ? 'Give yourself a pack, then open it.' : 'No test cards yet.'}</T><T size={23} bold={false} color={STEEL}>Same odds as real packs. Nothing here touches the server.</T></View>}
        </ScrollView>
      </View>
      <View style={{ height: 58 * u, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 * u }}><T size={27} shade lines={2} style={{ textAlign: 'center' }}>{note}</T></View>
      {show ? <PackOpening size={show.size} packs={show.opened.packs} onDone={() => setShow(null)} /> : null}
    </View>
  );
}
