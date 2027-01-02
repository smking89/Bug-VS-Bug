// The travel map. First the whole world: the Insect kingdom below the root wall, the Arachnid kingdom above it,
// the Reptile kingdom sealed at the top. Then one realm up close: its stops on painted plazas, joined by
// painted trails that split and join, ending at the boss. The rules are in game/kingdoms.ts.
// The maps are upright paintings, 1 wide by 2 tall, so the screen is at its best in the upright game.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Pressable, View } from 'react-native';
import { artOf, ENEMY_ART, SKIN, STAR } from '../../art';
import { playSfx } from '../../audio/sfx';
import { ENEMIES } from '../../game/data';
import {
  ahead, bossName, fightAt, fightsAt, GATES, HEART_PRICE, HEARTS, type Journey, KINGDOMS, type KingdomId, type MapFight, mysteryAt, type Outcome, prizeAt,
  type Realm, type RealmId, realmOf, realmOpen, REALMS, shutBy, type Stop, type StopKind, TRAINED,
} from '../../game/kingdoms';
import { useSave } from '../../save';
import { useBack } from '../back';
import { Button, fitSize, GOLD, Skin, STEEL, T } from '../kit';
import { Coins } from '../ShopScreen';
import { useStage } from '../stage';
import { enterRealm, visitStop } from './travel';

const MAP: Record<RealmId | 'world', ImageSourcePropType> = {
  world: require('../../../assets/kingdoms/world.webp'), verdant: require('../../../assets/kingdoms/verdant.webp'), swamp: require('../../../assets/kingdoms/swamp.webp'),
  crystal: require('../../../assets/kingdoms/crystal.webp'), volcanic: require('../../../assets/kingdoms/volcanic.webp'), webbed: require('../../../assets/kingdoms/webbed.webp'), dunes: require('../../../assets/kingdoms/dunes.webp'),
};
const ICON: Record<Exclude<StopKind, 'boss'>, ImageSourcePropType> = {
  home: require('../../../assets/kingdoms/stop-home.webp'), battle: require('../../../assets/kingdoms/stop-battle.webp'), elite: require('../../../assets/kingdoms/stop-battle.webp'), rival: require('../../../assets/kingdoms/stop-battle.webp'),
  chest: require('../../../assets/kingdoms/stop-chest.webp'), 'gold-chest': require('../../../assets/kingdoms/stop-chest-gold.webp'), school: require('../../../assets/kingdoms/stop-school.webp'),
  mystery: require('../../../assets/kingdoms/stop-mystery.webp'), shop: require('../../../assets/kingdoms/stop-shop.webp'),
};
const HEART = { full: require('../../../assets/kingdoms/heart.webp'), empty: require('../../../assets/kingdoms/heart-empty.webp') };
/** How wide each stop's picture is, on a map 720 wide. */
const SIZE: Record<StopKind, number> = { home: 104, battle: 84, elite: 100, rival: 112, boss: 190, chest: 88, 'gold-chest': 96, school: 88, mystery: 88, shop: 100 };

const NEWS: Record<Outcome['told'], (coins: number) => string> = {
  moved: () => '', coins: (n) => `You found ${n} coins.`, heart: () => 'A heart is back.', trained: () => 'Trained! The next foes are weaker.',
  'won-fight': (n) => `Victory! You won ${n} coins.`, 'lost-heart': () => 'Beaten back. A heart is lost.', 'driven-back': () => 'No hearts left. Back to the start.', 'realm-won': (n) => `The realm is yours! ${n} coins.`,
};

/** Grows and shrinks, to say "tap me". */
function Pulse({ on, children }: { on: boolean; children: React.ReactNode }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) { t.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(t, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [on, t]);
  return <Animated.View style={{ transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }, { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }}>{children}</Animated.View>;
}

/** A name on the painted plate, centered on a point of the map and kept inside it. Sized to read on a small phone: `h` 72 gives letters about 21 px tall on a screen 360 wide. */
function Plate({ text, x, y, h = 72, k, color, lines = 1, w: given }: { text: string; x: number; y: number; h?: number; /** Pixels for one unit of a map 720 wide. */ k: number; color?: string; lines?: number; w?: number }) {
  const size = (h / lines) * (lines > 1 ? 0.5 : 0.58), w = given ?? Math.min(700, Math.max(h * 2.7, (text.length * 0.49 * size) / 0.78));
  const left = Math.max(10 * k, Math.min(x - (w / 2) * k, (710 - w) * k));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, top: y - (h / 2) * k, width: w * k, height: h * k }}>
      <Skin art={SKIN['text-field']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: h * 0.06 * k, paddingHorizontal: w * 0.06 * k }}>
          <MapText size={lines > 1 ? size : fitSize(text, w * 0.8, size)} k={k} color={color} lines={lines}>{lines > 1 ? text : text.toUpperCase()}</MapText>
        </View>
      </Skin>
    </View>
  );
}
/** Type that is sized with the map, not the stage. */
function MapText({ size, k, color, children, lines = 1 }: { size: number; k: number; color?: string; children: string; lines?: number }) {
  const { u } = useStage();
  return <T size={(size * k) / u} fit lines={lines} shade color={color} style={{ textAlign: 'center' }}>{children}</T>;
}

export function KingdomScreen({ onBack, onFight, news }: {
  onBack: () => void; /** A stop with a fight was chosen. Tell travel.settleFight how it ended. */ onFight: (f: MapFight) => void;
  /** What the last fight ended in. */ news?: Outcome | null;
}) {
  const { u, w, h, up } = useStage();
  const { journey, coins, team } = useSave();
  const [realm, setRealm] = useState<RealmId | null>(journey.realm);
  const [pick, setPick] = useState<string | null>(null);
  const [said, setSaid] = useState(news ? NEWS[news.told](news.coins) : '');
  // A won realm or a team driven out ends up on the world map.
  useEffect(() => { if (realm && journey.realm !== realm) { setRealm(null); setPick(null); } }, [journey.realm, realm]);
  const back = () => { playSfx('ui_close'); if (pick) setPick(null); else if (realm) { setRealm(null); setSaid(''); } else onBack(); };
  useBack(back);

  const head = up ? 104 : 0, mapH = Math.min(h - head, w * 2), mapW = mapH / 2, mapX = (w - mapW) / 2, mapY = head + (h - head - mapH) / 2;
  const k = (mapW / 720) * u, px = (x: number) => x * mapW * u, py = (y: number) => y * mapH * u;
  const token = artOf(team[0], 1).still;
  // The panel sits over the foot of the map when upright, beside it when wide.
  const panelW = up ? Math.min(w - 12, 700) : Math.min(430, w - (mapX + mapW) - 16), panelH = panelW / 1.25;
  const panelAt = up ? { left: ((w - panelW) / 2) * u, top: (h - panelH - 10) * u } : { left: (mapX + mapW + 8) * u, top: ((h - panelH) / 2) * u };

  const openRealm = (id: RealmId) => { playSfx('ui_confirm'); enterRealm(id); setRealm(id); setPick(null); setSaid(''); };
  const tell = (o: Outcome | null) => { if (o) { setSaid(NEWS[o.told](Math.abs(o.coins))); if (o.told === 'coins') playSfx('reveal_r'); } setPick(null); };

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#070906f4' }} />
      <View style={{ position: 'absolute', left: mapX * u, top: mapY * u, width: mapW * u, height: mapH * u }}>
        <Image source={MAP[realm ?? 'world']} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', width: '100%', height: '100%' }} />
        {realm ? <RealmStops realm={realmOf(realm)} journey={journey} k={k} px={px} py={py} token={token} pick={pick} onPick={(id) => { playSfx('ui_tap'); setSaid(''); setPick(pick === id ? null : id); }} />
          : <World journey={journey} k={k} px={px} py={py} token={token} pick={pick} onPick={(id) => { playSfx('ui_tap'); setPick(pick === id ? null : id); }} />}
        {said && !pick ? <Plate text={said} x={px(0.5)} y={py(0.93)} h={88} k={k} color={GOLD} /> : null}
      </View>

      <View pointerEvents="box-none" style={up ? { position: 'absolute', left: 0, right: 0, top: 0, height: head * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 * u } : { position: 'absolute', left: 12 * u, top: 8 * u, width: (mapX - 24) * u, gap: 10 * u }}>
        <Button label={realm ? 'World' : 'Back'} testID="map-back" onPress={back} w={190} art={SKIN['btn-wide-red']} />
        <View style={{ alignItems: up ? 'center' : 'flex-start' }}>
          <T size={up ? 40 : 44} color={GOLD} shade lines={1}>{realm ? realmOf(realm).name.toUpperCase() : 'THE KINGDOMS'}</T>
          <T size={27} bold={false} shade lines={1}>{realm ? KINGDOMS[realmOf(realm).kingdom].name : `${journey.won.length} of ${REALMS.length} realms won`}</T>
        </View>
        <View style={{ alignItems: up ? 'flex-end' : 'flex-start', gap: 2 * u, minWidth: 190 * u }}>
          <Coins n={coins} size={32} />
          {realm ? (
            <View accessibilityLabel={`${journey.hearts} of ${HEARTS} hearts`} style={{ flexDirection: 'row', gap: 2 * u }}>
              {Array.from({ length: HEARTS }, (_, i) => <Image key={i} source={i < journey.hearts ? HEART.full : HEART.empty} resizeMode="contain" style={{ width: 46 * u, height: 46 * u }} />)}
            </View>
          ) : null}
        </View>
      </View>

      {pick ? (
        <View accessibilityViewIsModal style={{ position: 'absolute', ...panelAt, width: panelW * u, height: panelH * u }}>
          <Skin art={SKIN['panel-dialog']}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 * u, paddingTop: panelH * 0.25 * u, paddingBottom: panelH * 0.09 * u, paddingHorizontal: panelW * 0.09 * u }}>
              {realm ? <StopPanel journey={journey} stop={realmOf(realm).stops.find((s) => s.id === pick)!} coins={coins} w={panelW} onFight={onFight} onTold={tell} onClose={() => setPick(null)} />
                : <RealmPanel journey={journey} realm={realmOf(pick as RealmId)} w={panelW} onEnter={() => openRealm(pick as RealmId)} />}
            </View>
          </Skin>
        </View>
      ) : null}
    </View>
  );
}

interface On { journey: Journey; k: number; px: (x: number) => number; py: (y: number) => number; token: ImageSourcePropType; pick: string | null; onPick: (id: string) => void }

function World({ journey, k, px, py, token, pick, onPick }: On) {
  const here = journey.realm ?? REALMS.find((r) => !journey.won.includes(r.id))?.id;
  return (
    <>
      {(Object.keys(KINGDOMS) as KingdomId[]).map((id) => <Plate key={id} text={KINGDOMS[id].name} x={px(KINGDOMS[id].x)} y={py(KINGDOMS[id].y)} h={70} k={k} color={KINGDOMS[id].sealed ? STEEL : GOLD} />)}
      <Image source={SKIN.lock} resizeMode="contain" style={{ position: 'absolute', left: px(GATES.reptile.x) - 28 * k, top: py(GATES.reptile.y) - 34 * k, width: 56 * k, height: 68 * k }} />
      {REALMS.every((r) => r.kingdom !== 'insect' || journey.won.includes(r.id)) ? null : <Image source={SKIN.lock} resizeMode="contain" style={{ position: 'absolute', left: px(GATES.wall.x) - 24 * k, top: py(GATES.wall.y) - 30 * k, width: 48 * k, height: 60 * k }} />}
      {REALMS.map((r) => {
        const open = realmOpen(journey, r.id), won = journey.won.includes(r.id), x = px(r.x), y = py(r.y), box = 170 * k;
        return (
          <Pressable key={r.id} testID={`realm-${r.id}`} accessibilityRole="button" accessibilityState={{ selected: pick === r.id }} accessibilityLabel={`${r.name}${open ? won ? ', won' : '' : ', locked'}`} onPress={() => onPick(r.id)}
            style={{ position: 'absolute', left: x - box / 2, top: y - box / 2, width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
            <Pulse on={open && !won && pick !== r.id}>
              {r.id === here ? <Image source={token} resizeMode="contain" style={{ width: 120 * k, height: 120 * k, marginTop: -30 * k }} />
                : won ? <Image source={STAR.full} resizeMode="contain" style={{ width: 70 * k, height: 70 * k, marginTop: -16 * k }} />
                  : open ? <View style={{ height: 40 * k }} /> : <Image source={SKIN.lock} resizeMode="contain" style={{ width: 52 * k, height: 66 * k, marginTop: -16 * k }} />}
            </Pulse>
            
            {won && r.id === here ? <Image source={STAR.full} resizeMode="contain" style={{ position: 'absolute', right: 6 * k, top: 6 * k, width: 44 * k, height: 44 * k }} /> : null}
          </Pressable>
        );
      })}
      {REALMS.map((r) => <Plate key={r.id} text={r.name} x={px(r.x)} y={py(r.y) + 66 * k} h={62} k={k} color={realmOpen(journey, r.id) ? undefined : STEEL} />)}
    </>
  );
}

function RealmStops({ realm, journey, k, px, py, token, pick, onPick }: On & { realm: Realm }) {
  const near = ahead(journey), at = realm.stops.find((s) => s.id === journey.at) ?? realm.stops[0];
  // The team's lead creature walks from stop to stop.
  const [pos] = useState(() => new Animated.ValueXY({ x: px(at.x), y: py(at.y) }));
  const last = useRef(at.id);
  useEffect(() => {
    if (last.current === at.id) { pos.setValue({ x: px(at.x), y: py(at.y) }); return; }
    last.current = at.id;
    const a = Animated.timing(pos, { toValue: { x: px(at.x), y: py(at.y) }, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    a.start();
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id, at.x, at.y, k]);
  return (
    <>
      {realm.stops.map((s) => {
        const size = SIZE[s.kind] * k, done = journey.done.includes(s.id), can = near.includes(s.id), box = Math.max(size, 120 * k);
        return (
          <Pressable key={s.id} testID={`stop-${s.id}`} accessibilityRole="button" accessibilityState={{ selected: pick === s.id, disabled: !can }} accessibilityLabel={`${s.name}${done ? ', visited' : can ? '' : ', not on your trail yet'}`}
            onPress={() => { if (s.id === journey.at) return; onPick(s.id); }}
            style={{ position: 'absolute', left: px(s.x) - box / 2, top: py(s.y) - box / 2 - (s.kind === 'boss' ? 46 * k : 14 * k), width: box, height: box, alignItems: 'center', justifyContent: 'center', opacity: done ? 0.5 : 1 }}>
            <Pulse on={can && pick !== s.id}>
              <Image source={s.kind === 'boss' ? ENEMY_ART[realm.boss].still : ICON[s.kind]} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />
            </Pulse>
          </Pressable>
        );
      })}
      {realm.stops.filter((s) => near.includes(s.id)).map((s) => <Plate key={s.id} text={s.name} x={px(s.x)} y={py(s.y) + (s.kind === 'boss' ? 84 : 66) * k} k={k} color={GOLD} />)}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: -60 * k, top: -104 * k, width: 120 * k, height: 120 * k, transform: pos.getTranslateTransform() }}>
        <Image source={token} resizeMode="contain" fadeDuration={0} style={{ width: 120 * k, height: 120 * k }} />
      </Animated.View>
    </>
  );
}

function RealmPanel({ journey, realm, w, onEnter }: { journey: Journey; realm: Realm; w: number; onEnter: () => void }) {
  const shut = shutBy(journey, realm.id), won = journey.won.includes(realm.id), here = journey.realm === realm.id;
  return (
    <>
      <T size={w * 0.085} color={GOLD} shade lines={1}>{realm.name.toUpperCase()}</T>
      <T size={w * 0.052} bold={false} lines={2} style={{ textAlign: 'center' }}>{realm.about}</T>
      <T size={w * 0.046} bold={false} color={STEEL} lines={2} style={{ textAlign: 'center' }}>{shut ?? `${realm.stops.length} stops. At the end waits ${bossName(realm)}.${won ? ' Won: prizes are smaller now.' : ''}`}</T>
      {shut ? null : <Button label={here ? 'Carry on' : won ? 'Travel again' : 'Set out'} testID="realm-enter" onPress={onEnter} w={w * 0.5} />}
    </>
  );
}

function StopPanel({ journey, stop, coins, w, onFight, onTold, onClose }: { journey: Journey; stop: Stop; coins: number; w: number; onFight: (f: MapFight) => void; onTold: (o: Outcome | null) => void; onClose: () => void }) {
  const { u } = useStage();
  const can = ahead(journey).includes(stop.id), done = journey.done.includes(stop.id), fight = can && stop.kind !== 'mystery' ? fightAt(journey, stop.id) : null, prize = prizeAt(journey, stop.id);
  const bw = w * 0.4, go = (label: string, does: () => void, art?: ImageSourcePropType) => <Button label={label} testID="stop-go" onPress={does} w={bw} art={art} />;
  const start = () => { const f = fightAt(journey, stop.id); if (f) { playSfx('ui_confirm'); onFight(f); } };
  const says = !can ? (done ? 'You have been here.' : 'Not on your trail yet. Follow the glowing stops.')
    : fight ? `${fight.foes.map((id) => ENEMIES[id].name).join(', ')}.${journey.trained ? ' Your team is trained for this one.' : ''}`
      : stop.kind === 'chest' || stop.kind === 'gold-chest' ? 'Nobody guards it.'
        : stop.kind === 'school' ? `Train here and the next foes are ${Math.round((1 - TRAINED) * 100)}% weaker.`
          : stop.kind === 'shop' ? (journey.hearts < HEARTS ? `The trader mends a heart for ${HEART_PRICE} coins.` : 'Your hearts are whole. The trader waves you on.')
            : 'Nobody knows what waits here.';
  return (
    <>
      <T size={fitSize(stop.name, w * 0.8, w * 0.085)} fit color={GOLD} shade lines={1}>{stop.name.toUpperCase()}</T>
      <T size={w * 0.052} bold={false} lines={3} style={{ textAlign: 'center' }}>{says}</T>
      {can && prize && stop.kind !== 'mystery' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}><T size={w * 0.046} bold={false} color={STEEL}>Prize</T><Coins n={prize} size={w * 0.056} /></View> : null}
      <View style={{ flexDirection: 'row', gap: 4 * u }}>
        {!can ? go('Close', onClose, SKIN['btn-wide-blue'])
          : fight ? go(stop.kind === 'boss' ? 'Face the boss' : 'Fight', start)
            : stop.kind === 'mystery' ? go('Look closer', () => { if (fightsAt(journey, stop.id) && mysteryAt(journey, stop.id) === 'ambush') start(); else onTold(visitStop(stop.id)); })
              : stop.kind === 'shop' ? <>{journey.hearts < HEARTS ? <Button label="Mend a heart" testID="stop-buy" disabled={coins < HEART_PRICE} onPress={() => onTold(visitStop(stop.id, true))} w={bw} style={{ opacity: coins < HEART_PRICE ? 0.5 : 1 }} /> : null}{go('Walk on', () => onTold(visitStop(stop.id)), SKIN['btn-wide-blue'])}</>
                : go(stop.kind === 'school' ? 'Train' : 'Open it', () => onTold(visitStop(stop.id)))}
      </View>
    </>
  );
}
