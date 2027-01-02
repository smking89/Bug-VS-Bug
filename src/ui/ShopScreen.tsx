// The shop: power-ups and skins, paid with coins from playing. Also open, paused, during a battle.
import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { BOARD_ART, COAT_ICON, COIN, EFFECT_ICON, POWER_ICON, SKIN, SKIN_ART } from '../art';
import { playSfx } from '../audio/sfx';
import { type Power, POWER_SLOTS, POWERS, UNITS, BUGS } from '../game/data';
import type { Battle } from '../game/engine';
import { addGear, type Gear, GEAR_STOCK, gearName, gearNote, gearPrice } from '../game/gear';
import { GEAR_KINDS } from '../game/gear';
import { type Dressed, GEAR_SKIN_IDS, GEAR_SKINS, type GearSkinId, KIND_NAME, type SkinKind } from '../game/gearskins';
import { GEAR_ART } from '../gear.generated';
import { SkinnedGear } from './GearLook';
import { BOARD_IDS, type BoardId, BOARDS, COAT_IDS, type CoatId, COATS, EFFECT_IDS, type EffectId, EFFECTS, EFFECTS_ON_SALE, priceOf, POWER_STOCK, type SkinId, SKIN_IDS, SKINS } from '../game/shop';
import { getSave, updateSave, useSave } from '../save';
import { iconOf, LiveIcon } from './Live';
import { Button, fitSize, GOLD, Head, headOf, SHAPE, Skin, STEEL, T, Word } from './kit';
import { useBack } from './back';
import { useStage } from './stage';

type Item = { key: string; name: string; note: string; price: number; image: number; power?: Power; skin?: SkinId; coat?: CoatId; board?: BoardId; effect?: EffectId; gear?: Gear; look?: GearSkinId; /** What is special about a skin. */ kind?: SkinKind };
type Tab = 'power' | 'gear' | 'skin' | 'board' | 'effect';
/** The item each skin is shown on, so the shelf isn't seven cannons in a row. */
const LOOKS = ['cannon', 'shell', 'scythe', 'helmet', 'shield'] as const;
const ROMAN = ['I', 'II', 'III'];
/** The preview page has room for some of the coats only. */
const { LATER: here } = globalThis as { LATER?: Record<string, unknown> };
const GOODS: Record<Tab, Item[]> = {
  power: POWER_STOCK.map((p) => ({ key: `${p.id}-${p.tier}`, name: p.id === 'nuke' ? 'Nuke' : `${POWERS[p.id].name} ${ROMAN[p.tier - 1]}`, note: POWERS[p.id].blurb[p.tier - 1], price: priceOf(p), image: POWER_ICON[p.id][p.tier - 1], power: p })),
  gear: GEAR_STOCK.map((g) => ({ key: g, name: gearName(g), note: gearNote(g), price: gearPrice(g), image: GEAR_ART[g].image, gear: g })),
  skin: [...GEAR_SKIN_IDS.map((id): Item => ({ key: `look-${id}`, name: GEAR_SKINS[id].name, note: `${GEAR_SKINS[id].note} For all your weapons and armor.`, price: GEAR_SKINS[id].price, image: GEAR_ART['cannon-3'].image, look: id, kind: GEAR_SKINS[id].kind })), ...COAT_IDS.filter((id) => !here || here[id]).map((id): Item => ({ key: `coat-${id}`, ...COATS[id], image: COAT_ICON[id], coat: id, kind: id === 'jelly' ? 'see-through' : 'reactive' })), ...SKIN_IDS.map((id) => ({ key: id, name: SKINS[id].name, kind: SKINS[id].burst ? ('sound' as const) : ('standard' as const), note: `A new look for the first form of your ${BUGS[SKINS[id].bug].name}${SKINS[id].burst ? ', with hits of its own' : ''}.`, price: SKINS[id].price, image: SKIN_ART[id].still as number, skin: id }))],
  board: BOARD_IDS.map((id) => ({ key: `board-${id}`, ...BOARDS[id], image: BOARD_ART[id].small, board: id })),
  effect: EFFECT_IDS.map((id) => ({ key: `effect-${id}`, ...EFFECTS[id], image: EFFECT_ICON[id], effect: id })),
};

const everything = (id: GearSkinId): Dressed => Object.fromEntries(GEAR_KINDS.map((k) => [k, id]));
export function Coins({ n, size = 36 }: { n: number; size?: number }) {
  const { u } = useStage();
  return (
    <View accessibilityLabel={`${n} coins`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
      <Image source={COIN} style={{ width: size * 1.15 * u, height: size * 1.15 * u }} /><T size={size} color={GOLD} shade>{n.toLocaleString('en-US')}</T>
    </View>
  );
}

export function ShopScreen({ battle, onClose }: { /** Set when the shop is opened in the middle of a battle. */ battle?: Battle; onClose: () => void }) {
  const { u, w, h, up } = useStage();
  useBack(onClose);
  const save = useSave(), { coins, powers } = save;
  const [tab, setTab] = useState<Tab>('power');
  const [seen, setSeen] = useState<Item>(GOODS.power[0]);
  const cols = Math.floor((w - 40) / 215), cardW = (w - 40) / cols;
  const foot = up ? 212 : 118, top = headOf({ up }) + 4;

  const has = (g: Item) => (g.look ? save.gearSkins.includes(g.look) : g.skin ? save.skins.includes(g.skin) : g.coat ? save.coats.includes(g.coat) : g.board ? save.boards.includes(g.board) : g.effect ? save.effects.includes(g.effect) : false);
  const using = (g: Item) => has(g) && (g.look ? Object.values(save.dressed).includes(g.look) : g.skin ? save.wearing[SKINS[g.skin].bug] === g.skin : g.coat ? save.coat === g.coat : g.board ? save.board === g.board : save.effect === g.effect);
  const owned = has(seen), worn = using(seen);
  const room = !seen.power || (battle ? battle.hasRoomFor(seen.power) : powers.length < POWER_SLOTS);
  const short = seen.price - coins;
  const carried = battle ? battle.powers.filter(Boolean).length : powers.length;
  const status = useMemo(() => {
    if (seen.power) return room ? `Goes into your power-ups, kept until you use it. You carry ${carried} of ${POWER_SLOTS}.` : 'You carry five already. Use or merge one first.';
    if (seen.gear) return `You have ${save.gear[seen.gear] ?? 0}. Two alike merge into a better one. Put it on in Team, under Gear.`;
    return owned ? (worn ? (seen.look ? 'On your weapons and armor. In Team, Gear you can choose a skin for each item.' : seen.coat ? 'Your team is wearing it.' : seen.skin ? 'Your bug is wearing it.' : 'In use in every battle.') : `Yours. ${seen.skin || seen.coat || seen.look ? 'Put it on' : 'Use it'} whenever you like.`) : 'Yours for good once you buy it.';
  }, [seen, room, carried, owned, worn, save.gear]);

  const buy = () => {
    // Asked again here: a second quick tap comes before the screen has caught up.
    const now = getSave(), kept: readonly string[] = [...now.skins, ...now.gearSkins, ...now.coats, ...now.boards, ...now.effects], once = seen.look ?? seen.skin ?? seen.coat ?? seen.board ?? seen.effect;
    if (now.coins < seen.price || (once && kept.includes(once)) || (seen.power && !(battle ? battle.hasRoomFor(seen.power) : now.powers.length < POWER_SLOTS))) { playSfx('place_denied'); return; }
    playSfx('coin_spend');
    if (seen.power) {
      const p: Power = { ...seen.power, bought: true };
      if (battle) { battle.givePower(p); updateSave({ coins: now.coins - seen.price, powers: carriedOver(battle) }); }
      else updateSave({ coins: now.coins - seen.price, powers: [...now.powers, p] });
    } else if (seen.gear) updateSave({ coins: now.coins - seen.price, gear: addGear(now.gear, seen.gear) });
    else if (seen.look) updateSave({ coins: now.coins - seen.price, gearSkins: [...now.gearSkins, seen.look], dressed: everything(seen.look) });
    else if (seen.skin) updateSave({ coins: now.coins - seen.price, skins: [...now.skins, seen.skin], wearing: { ...now.wearing, [SKINS[seen.skin].bug]: seen.skin } });
    else if (seen.coat) updateSave({ coins: now.coins - seen.price, coats: [...now.coats, seen.coat], coat: seen.coat });
    else if (seen.board) updateSave({ coins: now.coins - seen.price, boards: [...now.boards, seen.board], board: seen.board });
    else if (seen.effect) updateSave({ coins: now.coins - seen.price, effects: [...now.effects, seen.effect], effect: seen.effect });
  };
  const wear = () => {
    playSfx('place_bug');
    if (seen.look) return updateSave({ dressed: worn ? Object.fromEntries(Object.entries(getSave().dressed).filter(([, id]) => id !== seen.look)) : everything(seen.look) });
    if (seen.coat) return updateSave({ coat: worn ? null : seen.coat });
    if (seen.board) return updateSave({ board: worn ? null : seen.board });
    if (seen.effect) return updateSave({ effect: worn ? null : seen.effect });
    const now = { ...getSave().wearing }, bug = SKINS[seen.skin!].bug;
    if (worn) delete now[bug]; else now[bug] = seen.skin;
    updateSave({ wearing: now });
  };

  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: battle ? '#050604ee' : '#050604c8' }} />
      <Head
        left={<Button label={battle ? 'Fight on' : 'Back'} onPress={onClose} w={180} art={SKIN[battle ? 'btn-wide-green' : 'btn-wide-red']} />}
        title={<Word word="shop" text="Shop" h={60} maxW={130} />}
        tabs={([['power', 'Power-ups'], ['gear', 'Gear'], ['skin', 'Skins'], ['board', 'Boards'], ['effect', 'Effects']] as const).filter(([id]) => EFFECTS_ON_SALE || id !== 'effect').map(([id, label]) => (
          <Button key={id} label={label} onPress={() => { playSfx('ui_confirm'); setTab(id); setSeen(GOODS[id][0]); }} w={up && !EFFECTS_ON_SALE ? 176 : up ? 142 : 206} art={SKIN[tab === id ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: tab === id ? 1 : 0.75 }} />
        ))}
        right={<View style={{ minWidth: 150 * u, alignItems: 'flex-end' }}><Coins n={coins} size={32} /></View>}
      />
      <FlatList
        key={`${tab}${cols}`} data={GOODS[tab]} numColumns={cols} keyExtractor={(g) => g.key} extraData={[seen, save]} showsVerticalScrollIndicator={false}
        style={{ position: 'absolute', left: 0, right: 0, top: top * u, height: (h - top - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: 16 * u }}
        renderItem={({ item }) => {
          const mine = has(item), on = using(item);
          const cw = cardW * 0.93, ch = cw / SHAPE.shop;
          return (
            <Pressable
              testID={`good-${item.key}`} accessibilityRole="button" accessibilityState={{ selected: seen === item }} accessibilityLabel={`${item.name}, ${mine ? 'owned' : `${item.price} coins`}`}
              onPress={() => { playSfx('card_select'); setSeen(item); }}
              style={({ pressed }) => ({ width: cardW * u, alignItems: 'center', paddingVertical: 6 * u, transform: [{ scale: pressed ? 0.95 : seen === item ? 1.03 : 0.97 }], opacity: seen === item || mine || item.price <= coins ? 1 : 0.88 })}
            >
              <View style={{ width: cw * u, height: ch * u }}>
                <Skin art={SKIN['panel-shop-card']}>
                  {item.power ? <View style={{ position: 'absolute', left: cw * 0.17 * u, top: ch * 0.25 * u }}><LiveIcon id={iconOf(item.power)} size={cw * 0.66} /></View> : item.board ? (
                    <View style={{ position: 'absolute', left: cw * 0.13 * u, top: ch * 0.24 * u, width: cw * 0.74 * u, height: ch * 0.4 * u, overflow: 'hidden', borderRadius: 8 * u }}>
                      <Image source={item.image} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', width: cw * 2.2 * u, height: cw * 1.22 * u, left: -cw * 0.24 * u, top: -cw * 0.24 * u }} />
                    </View>
                  ) : item.look ? <View style={{ position: 'absolute', left: cw * 0.14 * u, top: ch * 0.24 * u }}><SkinnedGear kind={LOOKS[GEAR_SKIN_IDS.indexOf(item.look) % LOOKS.length]} skin={item.look} size={cw * 0.72 * u} demo /></View> : <Image source={item.image} resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', left: cw * (item.skin || item.coat ? 0.08 : 0.17) * u, top: ch * (item.skin || item.coat ? 0.18 : 0.25) * u, width: cw * (item.skin || item.coat ? 0.84 : 0.66) * u, height: cw * (item.skin || item.coat ? 0.84 : 0.66) * u }} />}
                  <View style={{ position: 'absolute', left: cw * 0.08 * u, right: cw * 0.08 * u, top: ch * 0.665 * u, alignItems: 'center' }}><T size={fitSize(item.name, cw * 0.86, cw * 0.135)} fit lines={1} shade color={seen === item ? GOLD : undefined}>{item.name}</T></View>
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: ch * 0.075 * u, height: ch * 0.13 * u, alignItems: 'center', justifyContent: 'center' }}>
                    {mine ? <T size={cw * 0.13} color="#241703">{on ? (item.skin || item.coat || item.look ? 'WORN' : 'IN USE') : 'OWNED'}</T>
                      : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * u }}><Image source={COIN} style={{ width: cw * 0.17 * u, height: cw * 0.17 * u }} /><T size={cw * 0.16} color="#241703">{item.price}</T></View>}
                  </View>
                </Skin>
              </View>
            </Pressable>
          );
        }}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 24 * u, bottom: 0, height: foot * u, flexDirection: 'row', alignItems: 'center', gap: 18 * u }}>
        <View style={{ flex: 1 }}>
          <T size={30} color={GOLD} shade lines={1}>{seen.name.toUpperCase()}{seen.kind ? <T size={24} bold={false} color={STEEL}>{`   ${KIND_NAME[seen.kind]}`}</T> : null}</T>
          <T size={24} bold={false} lines={2}>{seen.note}</T>
          <T size={22} bold={false} color={STEEL} lines={up ? 3 : 1}>{status}</T>
        </View>
        {owned ? <Button label={worn ? 'Take off' : seen.skin || seen.coat || seen.look ? 'Wear it' : 'Use it'} onPress={wear} w={250} art={SKIN[worn ? 'btn-wide-blue' : 'btn-wide-green']} />
          : <Button label={short > 0 ? `${short} short` : `Buy for ${seen.price}`} onPress={buy} w={250} main={short <= 0 && room} style={{ opacity: short > 0 || !room ? 0.55 : 1 }} />}
      </View>
    </View>
  );
}
/** What a battle leaves for the next one: the bought power-ups that weren't used. */
export const carriedOver = (battle: Battle) => battle.powers.filter((p): p is Power => !!p?.bought);
