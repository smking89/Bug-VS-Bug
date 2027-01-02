// The card collection: every character card in a grid, and one card up close with its details.
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { type CardArt, CARDS, SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { BUGS, type BugId, formOf, type GuardianId, GUARDIANS, RECIPES, UNITS, UNIT_ORDER, type UnitId } from '../game/data';
import { notesFor } from '../game/tuned';
import { Button, CardName, GOLD, Head, headOf, SHAPE, Skin, STEEL, T } from './kit';
import { CARD_RATIO, GridLight, LivingCard } from './LivingCard';
import { useBack } from './back';
import { useStage } from './stage';

const RANK = ['UR', 'SSR', 'SR', 'R', 'N'];
const TABS = [['bug', 'Creatures'], ['hybrid', 'Hybrids'], ['guardian', 'Guardians'], ['UR', 'UR']] as const;
const RATIO = CARD_RATIO;
const key = (c: CardArt) => `${c.kind}-${c.id}-${c.stage}`;
const CardImage = ({ card, w }: { card: CardArt; w: number }) => (
  <Image source={card.image} accessibilityLabel={card.name} resizeMode="contain" fadeDuration={0} style={{ width: w, height: w / RATIO }} />
);

export function CardsScreen({ onBack }: { onBack: () => void }) {
  const { u, w, h, up } = useStage();
  useBack(onBack);
  const [kind, setKind] = useState<CardArt['kind'] | 'UR'>('bug');
  const [open, setOpen] = useState<CardArt | null>(null);
  const shown = useMemo(() => CARDS.filter((c) => (kind === 'UR' ? c.rarity === 'UR' : c.kind === kind || (kind === 'bug' && c.kind !== 'hybrid' && c.kind !== 'guardian'))).sort((a, b) => RANK.indexOf(a.rarity) - RANK.indexOf(b.rarity)), [kind]);
  const cols = Math.floor((w - 40) / 215);
  const cardW = (w - 40) / cols;
  const pick = useCallback((c: CardArt) => { playSfx('card_select'); setOpen(c); }, []);

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#050604b8' }} />
      <Head
        left={<Button label="Back" onPress={onBack} w={200} art={SKIN['btn-wide-red']} />}
        tabs={TABS.map(([id, label]) => (
          <Button key={id} label={label} onPress={() => { playSfx('ui_confirm'); setKind(id); }} w={(id === 'UR' ? 150 : 212) * (up ? 0.9 : 1)} art={SKIN[kind === id ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: kind === id ? 1 : 0.75 }} />
        ))}
        right={<View style={{ width: 200 * u, alignItems: 'flex-end' }}><T size={30} color={GOLD} shade>{`${shown.length} CARDS`}</T></View>}
      />
      <FlatList
        key={`${kind}${cols}`}
        data={shown}
        numColumns={cols}
        keyExtractor={key}
        initialNumToRender={cols * 3}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        style={{ height: (h - headOf({ up })) * u, flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 30 * u }}
        renderItem={({ item }) => <Cell card={item} w={cardW * u} onPress={pick} />}
      />
      {open ? <Detail card={open} onPick={pick} onClose={() => { playSfx('ui_close'); setOpen(null); }} /> : null}
    </View>
  );
}

const Cell = memo(function Cell({ card, w, onPress }: { card: CardArt; w: number; onPress: (c: CardArt) => void }) {
  return (
    <Pressable testID={`cell-${card.id}-${card.stage}`} accessibilityRole="button" accessibilityLabel={`${card.name}, ${card.rarity}`} onPress={() => onPress(card)} style={({ pressed }) => ({ width: w, alignItems: 'center', paddingVertical: w * 0.03, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <View>
        <CardImage card={card} w={w * 0.94} />
        {card.rarity === 'SSR' || card.rarity === 'UR' ? <GridLight card={card} w={w * 0.94} /> : null}
        <CardName name={card.name} w={w * 0.94} />
      </View>
    </Pressable>
  );
});

/** What a card means in the battle today. Many characters are painted before they are playable. */
function facts(card: CardArt): { lines: string[]; stats: [string, string][] } {
  if (card.kind === 'guardian') {
    return { lines: ['Guards one lane. When an enemy gets past every bug, it charges and tramples the lane.', GUARDIANS[card.id as GuardianId].blurb], stats: [] };
  }
  if (!(card.id in BUGS)) return { lines: ['Not in the battle yet.'], stats: [] };
  const id = card.id as BugId;
  const def = formOf(id, card.stage);
  const lines = [def.blurb];
  if (card.stage === 1 || card.kind === 'hybrid') lines.push(...notesFor(id));
  const recipe = RECIPES.find((r) => r[2] === id);
  if (recipe) lines.push(`Merge ${UNITS[recipe[0]].name} with ${UNITS[recipe[1]].name}.`);
  else if (card.stage > 1) lines.push(`Merge two ${formOf(id, card.stage - 1).name} bugs.`);
  const stats: [string, string][] = [['Health', `${def.hp}`], ...(def.makes
    ? [['Nectar', `+${def.makes}`], ['Makes it every', `${def.every} s`]] as [string, string][]
    : [['Damage', `${Math.round(def.damage)}`], ['Attacks every', `${def.every} s`]] as [string, string][])];
  if ((UNIT_ORDER as string[]).includes(id) && card.stage === 1) stats.unshift(['Cost', `${UNITS[id as UnitId].cost} Nectar`]);
  return { lines, stats };
}

function Detail({ card, onPick, onClose }: { card: CardArt; onPick: (c: CardArt) => void; onClose: () => void }) {
  const { u, h, up } = useStage();
  useBack(onClose);
  const family = CARDS.filter((c) => c.kind === card.kind && c.id === card.id);
  const { lines, stats } = facts(card);
  // The rarest cards have horns that reach above the frame.
  const horns = card.rarity === 'UR';
  const big = Math.min(690, up ? h - 830 : h - 24) * (horns ? 0.93 : 1);
  return (
    <Pressable accessibilityLabel="Close card" onPress={onClose} style={{ position: 'absolute', left: -400 * u, right: -400 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#050604e6', flexDirection: up ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: (up ? 4 : 20) * u }}>
      <View style={{ marginTop: horns ? 44 * u : 0 }}><LivingCard key={key(card)} card={card} w={big * RATIO * u} /></View>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: 640 * u, height: (640 / SHAPE.dialog) * u }}>
          <Skin art={SKIN['panel-dialog']}>
            <View style={{ flex: 1, paddingTop: 164 * u, paddingHorizontal: 56 * u }}>
              <T size={40} color={GOLD} shade lines={1}>{card.name.toUpperCase()}</T>
              {lines.map((l) => <T key={l} size={27} bold={false}>{l}</T>)}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 * u }}>
                {stats.map(([k, v]) => (
                  <View key={k} style={{ width: '50%', flexDirection: 'row', gap: 8 * u }}><T size={27} bold={false} color={STEEL}>{k}</T><T size={27}>{v}</T></View>
                ))}
              </View>
            </View>
          </Skin>
        </View>
        <View style={{ flexDirection: up ? 'column' : 'row', alignItems: 'center', gap: 16 * u }}>
        {family.length > 1 ? (
          <View style={{ flexDirection: 'row', gap: 10 * u, marginTop: -6 * u }}>
            {family.map((c) => (
              <Pressable key={c.stage} accessibilityRole="button" accessibilityLabel={`Stage ${c.stage}, ${c.name}`} onPress={() => onPick(c)} style={{ opacity: c === card ? 1 : 0.6, borderRadius: 10 * u, borderWidth: 3 * u, borderColor: c === card ? GOLD : 'transparent' }}>
                <CardImage card={c} w={112 * u} />
              </Pressable>
            ))}
          </View>
        ) : null}
        <Button label="Close" onPress={onClose} w={220} art={SKIN['btn-wide-red']} />
        </View>
      </View>
    </Pressable>
  );
}
