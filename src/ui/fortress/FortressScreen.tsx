// The fortress screen (koba approved the picture on 2027-01-02): one painting of the player's fortress, with the
// Evolution room on top, the Forge on the left, the Lab on the right, a weapon on each tower and the gate below.
// Each is a plate to press, which opens its list. Rules and numbers are in game/fortress.ts.
// Look: hornless stone plates, big words inside them (ui/plates.ts, ui/home/Plate.tsx), no drawn icons:
// every picture is painted (the fortress's own pieces are cut from its painting).
import { type ReactNode, useState } from 'react';
import { Image, type ImageSourcePropType, Pressable, ScrollView, View } from 'react-native';
import { artOf, isPainted } from '../../art';
import { playSfx } from '../../audio/sfx';
import { DECKS } from '../../game/arena';
import { BUGS, type BugId } from '../../game/data';
import { canPay, costOfFort, costOfGear, costOfLab, costWords, creatureLevel, CREATURE_LEVELS, fits, FORT, type FortGear, FORT_KINDS, type FortKind, fortName, fortNote, type FortSlot, forgeKnows, formOfCreature, intoLevel, LAB, LAB_MOST, LAB_POWERS, levelFor, levelOf, FORT_LEVELS, MAT_NAME, MATS, type Mat, mightOf, nextForm, SLOT_FROM, SLOT_NAME, slotOpen, winsToNext, canEvolve } from '../../game/fortress';
import { type Gear, GEAR_KINDS, gearName, gearNote, type GearTier } from '../../game/gear';
import { GEAR_ART } from '../../gear.generated';
import { getOnline, useOnline } from '../../online/account';
import { chosenDeck, evolveCreature, forgeFort, forgeGear, labMake, mergeFortGear, mountFort, useSave } from '../../save';
import { useThings } from '../../testkit';
import { POWER_ART } from '../arena/art';
import { useBack } from '../back';
import { ARROW } from '../home/art';
import { PlainButton, Plate, PlateWord, QuietTab } from '../home/Plate';
import { T } from '../kit';
import { CREAM, GOLD_WORD, GOOD, type PlateColor, short, SIZE } from '../plates';
import { useStage } from '../stage';

const ART = {
  fortress: require('../../../assets/fortress/fortress.jpg') as ImageSourcePropType,
  piece: { thorn: require('../../../assets/fortress/thorn.webp'), acid: require('../../../assets/fortress/acid.webp'), gate: require('../../../assets/fortress/gate.webp'), banner: require('../../../assets/fortress/banner.webp') } as Record<FortKind, ImageSourcePropType>,
  mat: { wood: require('../../../assets/fortress/mat-wood.webp'), stone: require('../../../assets/fortress/mat-stone.webp'), metal: require('../../../assets/fortress/mat-metal.webp'), crystal: require('../../../assets/fortress/mat-crystal.webp'), diamond: require('../../../assets/fortress/mat-diamond.webp') } as Record<Mat, ImageSourcePropType>,
};
const MATERIAL = ['Wooden', 'Stone', 'Metal', 'Crystal', 'Diamond'];
type Open = 'forge' | 'lab' | 'evolve' | FortSlot;
/** Where each plate sits on the painting, which is 720 by 1280: its middle and its top. */
const SPOT: Record<Open, { x: number; y: number; w: number; color: PlateColor; name: string; note: string }> = {
  evolve: { x: 360, y: 382, w: 300, color: 'emerald', name: 'Evolution', note: 'Level up and evolve' },
  forge: { x: 172, y: 548, w: 300, color: 'crimson', name: 'Forge', note: 'Weapons and armor' },
  lab: { x: 548, y: 548, w: 240, color: 'purple', name: 'Lab', note: 'Power-ups' },
  tower1: { x: 134, y: 836, w: 260, color: 'black', name: 'Tower 1', note: '' },
  tower2: { x: 586, y: 836, w: 260, color: 'black', name: 'Tower 2', note: '' },
  gate: { x: 190, y: 1040, w: 300, color: 'black', name: 'Gate', note: '' },
  banner: { x: 530, y: 1040, w: 300, color: 'black', name: 'War banner', note: '' },
};
const TITLE: Record<Open, string> = { forge: 'Forge', lab: 'Lab', evolve: 'Evolution room', tower1: 'Tower 1', tower2: 'Tower 2', gate: 'Gate', banner: 'War banner' };

/** One line of a list: a picture, what it is, and up to two buttons. */
function Row({ w, art, ratio = 1, name, lines, children, own }: { w: number; art: ImageSourcePropType; ratio?: number; name: string; lines: { text: string; color?: string }[]; children?: ReactNode; /** How many the player has, said under the buttons. */ own?: number }) {
  const { u } = useStage(), pic = 116, side = children ? 212 : 0;
  return (
    <View style={{ width: w * u, minHeight: 176 * u, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 2 * u, borderBottomColor: '#3a2f18', paddingVertical: 10 * u }}>
      <View style={{ width: pic * u, height: pic * u, alignItems: 'center', justifyContent: 'center', marginRight: 14 * u }}>
        <Image source={art} resizeMode="contain" fadeDuration={0} style={{ width: Math.min(pic, pic * ratio) * u, height: Math.min(pic, pic / ratio) * u }} />
      </View>
      <View style={{ width: (w - pic - 14 - side) * u }}>
        <T size={SIZE.normal} fit lines={1} color={GOLD_WORD} shade>{name}</T>
        {lines.map((l, i) => <T key={i} size={SIZE.small} fit lines={3} color={l.color ?? CREAM} bold={false} shade>{l.text}</T>)}
      </View>
      {children ? <View style={{ width: side * u, alignItems: 'flex-end', gap: 8 * u }}>{children}{own === undefined ? null : <View style={{ width: 200 * u, alignItems: 'center' }}><T size={SIZE.small} fit lines={1} color={CREAM} bold={false} shade>{`You have ${own}`}</T></View>}</View> : null}
    </View>
  );
}

export function FortressScreen({ onBack }: { onBack: () => void }) {
  const { u, w, h } = useStage();
  const { fortress: f, gear } = useSave();
  const online = useOnline(), things = useThings();
  const [open, setOpen] = useState<Open | null>(null);
  const [forFort, setForFort] = useState(false);
  const level = levelOf(f.wins), toNext = winsToNext(f.wins);
  const [tier, setTier] = useState<GearTier>(() => Math.min(5, Math.max(1, [1, 2, 3, 4, 5].filter((t) => forgeKnows(f, t)).pop() ?? 1)) as GearTier);
  const [said, setSaid] = useState('');
  const shut = () => { playSfx('ui_close'); setOpen(null); setSaid(''); };
  useBack(open ? shut : onBack);

  // The painting keeps its shape and leaves room for the title above and the materials below.
  const top = 112, foot = 176, ph = Math.min(1280, h - top - foot), k = ph / 1280, pw = 720 * k, px = (w - pw) / 2;
  const did = (ok: boolean, yes: string, no = 'Not enough materials yet. Battles bring more.') => { playSfx(ok ? 'ui_confirm' : 'ui_error'); setSaid(ok ? yes : no); };
  const show = (o: Open) => { playSfx('ui_open'); setSaid(''); setOpen(o); };
  const spotName = (o: Open) => (o === 'tower1' || o === 'tower2' || o === 'gate' || o === 'banner' ? (f.on[o] ? FORT[f.on[o]!.slice(0, -2) as FortKind].name : slotOpen(f, o) ? `${SLOT_NAME[o]}: empty` : SLOT_NAME[o]) : SPOT[o].name);
  const spotNote = (o: Open) => (o === 'tower1' || o === 'tower2' || o === 'gate' || o === 'banner' ? (f.on[o] ? `${SLOT_NAME[o]} · ${MATERIAL[Number(f.on[o]!.slice(-1)) - 1]}` : slotOpen(f, o) ? 'Tap to mount' : `Fortress level ${SLOT_FROM[o]}`) : SPOT[o].note);
  const copiesOf = (id: string) => Math.max(0, [...online.cards, ...things.cards].filter((c) => c.creature === id).length - 1);
  const formsOf = (id: string) => (isPainted(id as BugId, 3) ? 3 : isPainted(id as BugId, 2) ? 2 : 1);
  const deck = chosenDeck(), creatures = [...new Set((deck?.creatures.some(Boolean) ? deck.creatures : DECKS.stampede.creatures).filter((id) => id && BUGS[id as BugId]))];
  const sheetW = w - 24, listW = sheetW - 76, sheetTop = 150, sheetH = h - sheetTop - 24;

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#070a06' }} />
      <Image source={ART.fortress} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: px * u, top: top * u, width: pw * u, height: ph * u }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Back" testID="fort-back" onPress={onBack} hitSlop={16 * u} style={({ pressed }) => ({ position: 'absolute', left: 20 * u, top: 22 * u, width: 76 * u, height: 60 * u, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
        <Image source={ARROW} resizeMode="contain" fadeDuration={0} style={{ width: 76 * u, height: 60 * u, transform: [{ scaleX: -1 }] }} />
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', left: 110 * u, right: 110 * u, top: 6 * u, alignItems: 'center' }}>
        <T size={52} fit lines={1} color={GOLD_WORD} shade>YOUR FORTRESS</T>
        <T size={SIZE.small} fit lines={1} color={CREAM} shade>{toNext ? `Level ${level} · ${toNext} ${toNext === 1 ? 'win' : 'wins'} to level ${level + 1}` : `Level ${FORT_LEVELS} · fully grown`}</T>
      </View>

      {(Object.keys(SPOT) as Open[]).map((o) => {
        const s = SPOT[o], name = spotName(o), note = spotNote(o), big = s.color !== 'black', ht = big ? 108 : 88, locked = (o === 'tower1' || o === 'tower2' || o === 'gate' || o === 'banner') && !slotOpen(f, o);
        return (
          <Pressable key={o} testID={`fort-${o}`} accessibilityRole="button" accessibilityLabel={`${name}. ${note}`} onPress={() => show(o)}
            style={({ pressed }) => ({ position: 'absolute', left: (px + s.x * k - s.w / 2) * u, top: (top + s.y * k) * u, opacity: locked ? 0.8 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
            <Plate w={s.w} h={ht} color={s.color} edge={big ? 'normal' : 'thin'} row={false}>
              <PlateWord text={name} w={s.w} h={ht * 1.15} most={big ? SIZE.button : SIZE.normal} edge={big ? 'normal' : 'thin'} />
              <T size={big ? 26 : 24} fit lines={1} color={GOLD_WORD} bold={false} shade>{note}</T>
            </Plate>
          </Pressable>
        );
      })}

      {/* What battles have brought in. */}
      <View accessibilityLabel={`Materials: ${MATS.map((m) => `${f.mats[m]} ${MAT_NAME[m]}`).join(', ')}`} style={{ position: 'absolute', left: 12 * u, top: (h - foot + 14) * u }}>
        <Plate w={w - 24} h={148} edge="thin">
          {MATS.map((m) => (
            <View key={m} style={{ flex: 1, alignItems: 'center' }}>
              <Image source={ART.mat[m]} resizeMode="contain" fadeDuration={0} style={{ width: 62 * u, height: 62 * u }} />
              <T size={SIZE.normal} fit lines={1} color={CREAM} shade>{short(f.mats[m])}</T>
            </View>
          ))}
        </Plate>
      </View>

      {open ? (
        <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
          <Pressable accessibilityLabel="Close" onPress={shut} style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#000000c4' }} />
          <View style={{ position: 'absolute', left: 12 * u, top: sheetTop * u }}>
            <Plate w={sheetW} h={sheetH} edge="panel" row={false}>
              <View style={{ width: listW * u, height: 84 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T size={48} fit lines={1} color={GOLD_WORD} shade>{TITLE[open]}</T>
                <PlainButton label="Close" testID="fort-close" onPress={shut} w={190} h={76} color="crimson" most={SIZE.normal} />
              </View>
              {open === 'forge' ? (
                <>
                  <View style={{ flexDirection: 'row', width: listW * u }}>
                    <QuietTab label="For creatures" chosen={!forFort} onPress={() => { playSfx('ui_tab'); setForFort(false); }} w={listW / 2} testID="forge-creatures" />
                    <QuietTab label="For the fortress" chosen={forFort} onPress={() => { playSfx('ui_tab'); setForFort(true); }} w={listW / 2} testID="forge-fortress" />
                  </View>
                  <View style={{ flexDirection: 'row', width: listW * u }}>
                    {MATERIAL.map((n, i) => <QuietTab key={n} label={n} chosen={tier === i + 1} onPress={() => { playSfx('ui_tab'); setTier((i + 1) as GearTier); }} w={listW / 5} testID={`forge-tier-${i + 1}`} />)}
                  </View>
                </>
              ) : null}
              <ScrollView style={{ width: listW * u, flex: 1 }} showsVerticalScrollIndicator={false}>
                {open === 'forge' && !forgeKnows(f, tier) ? <View style={{ paddingVertical: 24 * u }}><T size={SIZE.normal} fit color={CREAM} shade>{`Your Forge learns ${MATERIAL[tier - 1].toLowerCase()} work at fortress level ${levelFor(tier)}. Win battles to grow the fortress, or merge two alike.`}</T></View> : null}
                {open === 'forge' && !forFort && forgeKnows(f, tier) ? GEAR_KINDS.map((kind) => {
                  const g = `${kind}-${tier}` as Gear, cost = costOfGear(g), can = canPay(f, cost);
                  return (
                    <Row key={g} w={listW} art={GEAR_ART[g].image} ratio={1 / GEAR_ART[g].tall} name={gearName(g)} lines={[{ text: gearNote(g) }, { text: costWords(cost), color: can ? GOOD : CREAM }]} own={gear[g] ?? 0}>
                      <PlainButton label="Craft" testID={`craft-${g}`} onPress={() => did(forgeGear(g), `${gearName(g)} made. Put it on a creature in Cards, Team.`)} w={200} h={84} color={can ? 'emerald' : 'black'} most={SIZE.normal} />
                    </Row>
                  );
                }) : null}
                {open === 'forge' && forFort && forgeKnows(f, tier) ? FORT_KINDS.map((kind) => {
                  const g = `${kind}-${tier}` as FortGear, cost = costOfFort(g), can = canPay(f, cost), own = f.gear[g] ?? 0;
                  return (
                    <Row key={g} w={listW} art={ART.piece[kind]} name={fortName(g)} lines={[{ text: fortNote(g) }, { text: costWords(cost), color: can ? GOOD : CREAM }]} own={own}>
                      <PlainButton label="Craft" testID={`craft-${g}`} onPress={() => did(forgeFort(g), `${fortName(g)} made. Mount it on the fortress.`)} w={200} h={76} color={can ? 'emerald' : 'black'} most={SIZE.normal} />
                      {own >= 2 && tier < 5 ? <PlainButton label="Merge 2" testID={`merge-${g}`} onPress={() => did(mergeFortGear(g), `Two became one ${MATERIAL[tier].toLowerCase()} piece.`)} w={200} h={76} color="blue" most={SIZE.normal} /> : null}
                    </Row>
                  );
                }) : null}
                {open === 'lab' ? LAB_POWERS.map((p) => {
                  const now = f.lab[p] ?? 0, cost = costOfLab(f, p), can = !!cost && canPay(f, cost);
                  return (
                    <Row key={p} w={listW} art={POWER_ART[p]} name={`${LAB[p].name}${now ? ` · Level ${now}` : ''}`} lines={[{ text: LAB[p].does(Math.max(1, now)) }, { text: cost ? `${now ? `Level ${now + 1}` : 'Make it'}: ${costWords(cost)}` : `Level ${LAB_MOST}: as strong as it gets`, color: can ? GOOD : CREAM }]}>
                      {cost ? <PlainButton label={now ? 'Upgrade' : 'Make'} testID={`lab-${p}`} onPress={() => did(labMake(p), now ? `${LAB[p].name} is now level ${now + 1}.` : `${LAB[p].name} is yours. It can turn up among your picks in a duel.`)} w={200} h={84} color={can ? 'purple' : 'black'} most={SIZE.normal} /> : null}
                    </Row>
                  );
                }) : null}
                {open === 'lab' ? <View style={{ paddingVertical: 16 * u }}><T size={SIZE.small} fit color={CREAM} bold={false} shade>A power-up you have made stays yours. It works once in a round when you pick it.</T></View> : null}
                {open === 'evolve' ? creatures.map((id) => {
                  const xp = f.xp[id] ?? 0, lv = creatureLevel(xp), form = formOfCreature(f, id), forms = formsOf(id), need = nextForm(f, id, forms), copies = copiesOf(id), can = canEvolve(f, id, copies, forms);
                  return (
                    <Row key={id} w={listW} art={artOf(id as BugId, form).still} name={BUGS[id as BugId].name} lines={[
                      { text: `Level ${lv}${lv >= CREATURE_LEVELS ? '' : `, ${Math.round(intoLevel(xp) * 100)}% to ${lv + 1}`} · Strength ${Math.round(mightOf(f, id) * 100)}%` },
                      ...(need ? [{ text: `Form ${form + 1} needs level ${need.level} and ${need.copies} spare cards (you have ${copies})` }, { text: costWords(need.cost), color: can ? GOOD : CREAM }] : [{ text: form > 1 ? 'Fully evolved.' : 'No further form yet.' }]),
                    ]}>
                      {need ? <PlainButton label="Evolve" testID={`evolve-${id}`} onPress={() => { const ok = evolveCreature(id, copies, forms); if (ok) playSfx('evolve'); did(ok, `${BUGS[id as BugId].name} evolved.`, lv < need.level ? `It must reach level ${need.level} first. Battles give XP.` : copies < need.copies ? `It needs ${need.copies} spare cards. Packs bring more.` : undefined); }} w={200} h={84} color={can ? 'emerald' : 'black'} most={SIZE.normal} /> : null}
                    </Row>
                  );
                }) : null}
                {open === 'evolve' ? <View style={{ paddingVertical: 16 * u }}><T size={SIZE.small} fit color={CREAM} bold={false} shade>These are the creatures of your chosen deck. Every battle gives them XP, more for a win.</T></View> : null}
                {open === 'tower1' || open === 'tower2' || open === 'gate' || open === 'banner' ? (() => {
                  const slot = open, mine = (Object.keys(f.gear) as FortGear[]).filter((g) => fits(g, slot)).sort().reverse();
                  if (!slotOpen(f, slot)) return <View style={{ paddingVertical: 24 * u }}><T size={SIZE.normal} fit color={CREAM} shade>{`This opens at fortress level ${SLOT_FROM[slot]}. Your fortress is level ${level}.`}</T></View>;
                  return (
                    <>
                      {mine.length ? null : <View style={{ paddingVertical: 24 * u }}><T size={SIZE.normal} fit color={CREAM} shade>Nothing to mount here yet. Craft one in the Forge, under "For the fortress".</T></View>}
                      {mine.map((g) => {
                        const on = f.on[slot] === g;
                        return (
                          <Row key={g} w={listW} art={ART.piece[g.slice(0, -2) as FortKind]} name={fortName(g)} lines={[{ text: fortNote(g) }, { text: on ? 'Mounted here' : `You have ${f.gear[g]}`, color: on ? GOOD : CREAM }]}>
                            <PlainButton label={on ? 'Take down' : 'Mount'} testID={`mount-${g}`} onPress={() => did(mountFort(slot, on ? null : g), on ? 'Taken down.' : `${fortName(g)} mounted.`, 'That does not fit here.')} w={200} h={84} color={on ? 'crimson' : 'emerald'} most={SIZE.normal} />
                          </Row>
                        );
                      })}
                    </>
                  );
                })() : null}
              </ScrollView>
              <View style={{ width: listW * u, height: 70 * u, justifyContent: 'center' }}><T size={SIZE.small} fit lines={2} color={GOOD} shade>{said}</T></View>
            </Plate>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** For whoever starts a duel: is anyone signed in or testing, so spare cards can be counted. */
export const spareCards = (id: string) => Math.max(0, getOnline().cards.filter((c) => c.creature === id).length - 1);
