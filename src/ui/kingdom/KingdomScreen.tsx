// The travel map, in three steps. The world shows only the kingdoms, each its own land. A kingdom's map shows
// only its realms. A realm is a path of stops on painted plazas, joined by trails that split and join, ending at
// its boss. Back always leads up one step. Fights are rated with up to five stars. Rules: game/kingdoms.ts.
// The maps are upright paintings and every name sits on a hornless plate (Frame.tsx).
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Pressable, View } from 'react-native';
import { artOf, ENEMY_ART, SKIN, STAR } from '../../art';
import { playSfx } from '../../audio/sfx';
import { kindOf } from '../../game/arena';
import {
  ahead, bossName, fightAt, fightsAt, GOALS, HEART_PRICE, HEARTS, type Journey, KINGDOM_IDS, kingdomOpen, KINGDOMS, type KingdomId, MAP_SHAPE, type MapFight, mysteryAt, type Outcome, prizeAt,
  type Realm, type RealmId, realmOf, realmOpen, realmsOf, REALMS, shutBy, STARS, starsAt, starsIn, starsMost, starTotal, type Stop, type StopKind, TRAINED,
} from '../../game/kingdoms';
import { useSave } from '../../save';
import { useBack } from '../back';
import { GOLD, lineWidth, STEEL, T, Word } from '../kit';
import { Coins } from '../ShopScreen';
import { useStage } from '../stage';
import { Frame, type FrameColor } from './Frame';
import { enterRealm, visitStop } from './travel';

const MAP: Record<RealmId | 'world' | 'insect' | 'arachnid', ImageSourcePropType> = {
  world: require('../../../assets/kingdoms/world.webp'), insect: require('../../../assets/kingdoms/insect.webp'), arachnid: require('../../../assets/kingdoms/arachnid.webp'),
  verdant: require('../../../assets/kingdoms/verdant.webp'), swamp: require('../../../assets/kingdoms/swamp.webp'),
  crystal: require('../../../assets/kingdoms/crystal.webp'), volcanic: require('../../../assets/kingdoms/volcanic.webp'), webbed: require('../../../assets/kingdoms/webbed.webp'), dunes: require('../../../assets/kingdoms/dunes.webp'),
};
const ICON: Record<Exclude<StopKind, 'boss'>, ImageSourcePropType> = {
  home: require('../../../assets/kingdoms/stop-home.webp'), battle: require('../../../assets/kingdoms/stop-battle.webp'), elite: require('../../../assets/kingdoms/stop-battle.webp'), rival: require('../../../assets/kingdoms/stop-battle.webp'),
  chest: require('../../../assets/kingdoms/stop-chest.webp'), 'gold-chest': require('../../../assets/kingdoms/stop-chest-gold.webp'), school: require('../../../assets/kingdoms/stop-school.webp'),
  mystery: require('../../../assets/kingdoms/stop-mystery.webp'), shop: require('../../../assets/kingdoms/stop-shop.webp'),
};
const HEART = { full: require('../../../assets/kingdoms/heart.webp'), empty: require('../../../assets/kingdoms/heart-empty.webp') };
/** How wide each stop's picture is, on a map 720 wide. */
const SIZE: Record<StopKind, number> = { home: 104, battle: 88, elite: 100, rival: 112, boss: 190, chest: 88, 'gold-chest': 96, school: 88, mystery: 88, shop: 100 };
/** Names and notes on the map, on a map 720 wide: letters about 19 and 14 px tall on a phone 360 wide. */
const NAME = { h: 66, size: 38 }, NOTE = { h: 52, size: 28 };

const NEWS: Partial<Record<Outcome['told'], (coins: number) => string>> = {
  coins: (n) => `You found ${n} coins.`, heart: () => 'A heart is back.', trained: () => 'Trained! The next foes are weaker.',
};

/** Grows and shrinks, to say "tap me". */
function Pulse({ on, children }: { on: boolean; children: ReactNode }) {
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

/** Type sized in pixels: the map is not always as wide as the stage. */
function Px({ size, color, bold = true, children }: { size: number; color?: string; bold?: boolean; children: ReactNode }) {
  const { u } = useStage();
  return <T size={size / u} fit lines={1} shade bold={bold} color={color} style={{ textAlign: 'center' }}>{children}</T>;
}

/** How wide a plate is for its words, in the units its letters are sized in. */
const plateW = (text: string, size: number, extra = 0) => lineWidth(text) * size + size * 1.3 + extra;
/** Moves plates that share a row apart until none covers another, and keeps them on the map. Centers in, centers out, on a map 720 wide. */
export function spread(plates: { x: number; y: number; w: number; h: number }[], gap = 10) {
  const xs = plates.map((p) => Math.max(8 + p.w / 2, Math.min(p.x, 712 - p.w / 2)));
  const order = plates.map((_, i) => i).sort((a, b) => plates[a].x - plates[b].x);
  for (let turn = 0; turn < 4; turn++) for (let n = 0; n + 1 < order.length; n++) {
    const a = order[n], b = order[n + 1];
    if (Math.abs(plates[a].y - plates[b].y) >= (plates[a].h + plates[b].h) / 2 + gap) continue;
    const over = xs[a] + plates[a].w / 2 + gap - (xs[b] - plates[b].w / 2);
    if (over <= 0) continue;
    // Each gives way by half, unless the edge of the map stops it.
    const left = Math.min(over / 2, xs[a] - plates[a].w / 2 - 8), right = Math.min(over - left, 712 - plates[b].w / 2 - xs[b]);
    xs[a] -= Math.max(left, over - right); xs[b] += right;
    xs[a] = Math.max(8 + plates[a].w / 2, xs[a]);
  }
  return xs;
}

/** Words on a hornless plate, centered on a point of the map. `k` is pixels for one unit of a map 720 wide. */
function Plate({ text, x, y, k, color = GOLD, kind = NAME, caps = kind === NAME, star }: { text: string; x: number; y: number; k: number; color?: string; kind?: typeof NAME; caps?: boolean; /** Stars won, shown after the words. */ star?: string }) {
  const shown = caps ? text.toUpperCase() : text, full = star ? `${shown}   ${star}` : shown;
  const w = Math.min(704, plateW(full, kind.size, star ? kind.size : 0)), left = Math.max(8 * k, Math.min(x - (w / 2) * k, (712 - w) * k));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, top: y - (kind.h / 2) * k }}>
      <Frame w={w * k} h={kind.h * k} c={22 * k}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: kind.size * 0.28 * k }}>
          <Px size={Math.min(kind.size, (w * 0.9) / Math.max(1.5, lineWidth(full) + (star ? 1 : 0))) * k} color={color} bold={kind === NAME}>{shown}</Px>
          {star ? <><Image source={STAR.full} style={{ width: kind.size * k, height: kind.size * k }} /><Px size={kind.size * k} color={GOLD} bold={false}>{star}</Px></> : null}
        </View>
      </Frame>
    </View>
  );
}

// Five stars in an arc: the middle one biggest, smaller outward. They fill from the middle outward.
const FILL = [3, 1, 0, 2, 4], ARC = { size: [0.62, 0.8, 1, 0.8, 0.62], dx: [-1.62, -0.9, 0, 0.9, 1.62], dy: [0.42, 0.1, 0, 0.1, 0.42] };
/** `size` is the middle star's width in pixels; `x`, `y` its middle. Each star has a dark edge, so it reads on any painting. */
export function StarArc({ n, size, x, y, edge = true }: { n: number; size: number; x: number; y: number; edge?: boolean }) {
  return (
    <View pointerEvents="none" accessibilityLabel={`${n} of ${STARS} stars`} style={{ position: 'absolute', left: x, top: y }}>
      {ARC.size.map((part, i) => {
        const s = size * part, at = { position: 'absolute' as const, left: ARC.dx[i] * size - s / 2, top: ARC.dy[i] * size - s / 2, width: s, height: s, transform: [{ rotate: `${(i - 2) * 11}deg` }] };
        return (
          <View key={i} style={at}>
            {edge ? <Image source={STAR.full} tintColor="#060704" fadeDuration={0} style={{ position: 'absolute', left: -s * 0.11, top: -s * 0.11, width: s * 1.22, height: s * 1.22 }} /> : null}
            <Image source={FILL[i] < n ? STAR.full : STAR.empty} fadeDuration={0} style={{ width: s, height: s }} />
          </View>
        );
      })}
    </View>
  );
}

/** A button on a hornless plate. Sizes in design units. */
function PlateButton({ label, onPress, w, h = 88, color = 'emerald', disabled, testID }: { label: string; onPress: () => void; w: number; h?: number; color?: FrameColor; disabled?: boolean; testID?: string }) {
  const { u } = useStage(), size = Math.min(h * 0.44, (w * 0.84) / Math.max(1.5, lineWidth(label.toUpperCase())));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <Frame color={color} w={w * u} h={h * u} c={26 * u}><T size={size} fit lines={1} shade color="#fff">{label.toUpperCase()}</T></Frame>
    </Pressable>
  );
}

type View3 = { kingdom: KingdomId | null; realm: RealmId | null };

export function KingdomScreen({ onBack, onFight, news }: {
  onBack: () => void; /** A stop with a fight was chosen. Tell travel.settleFight how it ended. */ onFight: (f: MapFight) => void;
  /** What the last fight ended in. */ news?: Outcome | null;
}) {
  const { u, w, h } = useStage();
  const { journey, coins, team } = useSave();
  const [at, setAt] = useState<View3>(() => {
    const realm = journey.realm ?? news?.fight?.realm ?? null;
    return { kingdom: realm ? realmOf(realm).kingdom : null, realm: journey.realm };
  });
  const [pick, setPick] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [result, setResult] = useState(news?.fight ? news : null);
  // A won realm, or a team driven out of one, ends up on the kingdom's map.
  useEffect(() => { if (at.realm && journey.realm !== at.realm) { setAt({ kingdom: at.kingdom, realm: null }); setPick(null); } }, [journey.realm, at]);
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(''), 3200); return () => clearTimeout(t); }, [said]);
  const back = () => {
    playSfx('ui_close');
    if (result) setResult(null); else if (pick) setPick(null);
    else if (at.realm) { setAt({ kingdom: at.kingdom, realm: null }); setSaid(''); }
    else if (at.kingdom) { setAt({ kingdom: null, realm: null }); setSaid(''); }
    else onBack();
  };
  useBack(back);

  const head = 104, mapW = Math.min(w, (h - head) * MAP_SHAPE), mapH = mapW / MAP_SHAPE, mapX = (w - mapW) / 2, mapY = head + (h - head - mapH) / 2;
  const k = (mapW / 720) * u, px = (x: number) => x * mapW * u, py = (y: number) => y * mapH * u;
  const token = artOf(team[0], 1).still;
  const realm = at.realm ? realmOf(at.realm) : null;
  const total = realm ? { won: starsIn(journey, realm.id), most: starsMost(realm.id) } : starTotal(journey, at.kingdom ?? undefined);
  const realmsWon = (at.kingdom ? realmsOf(at.kingdom) : REALMS).filter((r) => journey.won.includes(r.id)).length;
  const title = (realm?.name ?? (at.kingdom ? KINGDOMS[at.kingdom].name : 'The Kingdoms')).toUpperCase();

  const tap = (does: () => void) => { playSfx('ui_tap'); setSaid(''); does(); };
  const openKingdom = (id: KingdomId) => {
    if (kingdomOpen(journey, id)) { playSfx('ui_confirm'); setSaid(''); setAt({ kingdom: id, realm: null }); return; }
    playSfx('place_denied');
    setSaid(KINGDOMS[id].sealed ? `The ${KINGDOMS[id].name} is coming later.` : `Win the whole ${KINGDOMS[KINGDOM_IDS[KINGDOM_IDS.indexOf(id) - 1]].name} first.`);
  };
  const openRealm = (id: RealmId) => {
    const shut = shutBy(journey, id);
    if (shut) { playSfx('place_denied'); setSaid(shut); return; }
    playSfx('ui_confirm'); setSaid(''); enterRealm(id); setAt({ kingdom: realmOf(id).kingdom, realm: id }); setPick(null);
  };
  const tell = (o: Outcome | null) => { if (o) { setSaid(NEWS[o.told]?.(Math.abs(o.coins)) ?? ''); if (o.told === 'coins') playSfx('reveal_r'); } setPick(null); };
  const panelW = Math.min(w - 24, 680);

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#070906' }} />
      <View style={{ position: 'absolute', left: mapX * u, top: mapY * u, width: mapW * u, height: mapH * u, overflow: 'hidden' }}>
        <Image source={MAP[at.realm ?? (at.kingdom && at.kingdom !== 'reptile' ? at.kingdom : 'world')]} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', width: '100%', height: '100%' }} />
        {realm ? <RealmStops realm={realm} journey={journey} k={k} px={px} py={py} token={token} pick={pick} onPick={(id) => tap(() => setPick(pick === id ? null : id))} />
          : at.kingdom && at.kingdom !== 'reptile' ? <KingdomSpots kingdom={at.kingdom} journey={journey} k={k} px={px} py={py} token={token} onPick={(id) => openRealm(id as RealmId)} />
            : <WorldSpots journey={journey} k={k} px={px} py={py} token={token} onPick={(id) => openKingdom(id as KingdomId)} />}
        {said && !pick && !result ? <Plate text={said} x={px(0.5)} y={py(0.775)} k={k} kind={NOTE} color="#fff" /> : null}
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: head * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 * u }}>
        <PlateButton label="Back" testID="map-back" onPress={back} w={150} h={72} color="crimson" />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <T size={Math.min(40, 370 / Math.max(1, lineWidth(title)))} fit color={GOLD} shade lines={1}>{title}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}>
            <T size={27} bold={false} shade lines={1}>{realm ? KINGDOMS[realm.kingdom].name : `${realmsWon} of ${(at.kingdom ? realmsOf(at.kingdom) : REALMS).length} realms won`}</T>
            {realm ? <View accessibilityLabel={`${journey.hearts} of ${HEARTS} hearts`} style={{ flexDirection: 'row', gap: 2 * u }}>{Array.from({ length: HEARTS }, (_, i) => <Image key={i} source={i < journey.hearts ? HEART.full : HEART.empty} resizeMode="contain" style={{ width: 36 * u, height: 36 * u }} />)}</View> : null}
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 * u, minWidth: 150 * u }}>
          <Coins n={coins} size={30} />
          <View accessibilityLabel={`${total.won} of ${total.most} stars`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}><Image source={STAR.full} style={{ width: 34 * u, height: 34 * u }} /><T size={30} color={GOLD} shade>{`${total.won} of ${total.most}`}</T></View>
        </View>
      </View>

      {pick && realm && !result ? (
        <View accessibilityViewIsModal style={{ position: 'absolute', left: ((w - panelW) / 2) * u, bottom: 14 * u }}>
          <StopPanel journey={journey} stop={realm.stops.find((s) => s.id === pick)!} coins={coins} w={panelW} onFight={onFight} onTold={tell} onClose={() => setPick(null)} />
        </View>
      ) : null}
      {result?.fight ? <ResultPanel o={result} w={panelW} onClose={() => { playSfx('ui_confirm'); setResult(null); }} /> : null}
    </View>
  );
}

interface On { journey: Journey; k: number; px: (x: number) => number; py: (y: number) => number; token: ImageSourcePropType; onPick: (id: string) => void }
interface Spot { id: string; x: number; y: number; name: string; note?: string; star?: string; mark: 'token' | 'lock' | 'won' | 'open'; dim?: boolean; says: string }

/** Plazas with a name under each: the kingdoms of the world, or the realms of a kingdom. */
function Spots({ spots, k, px, py, token, onPick }: Omit<On, 'journey'> & { spots: Spot[] }) {
  return (
    <>
      {spots.map((s) => {
        const x = px(s.x), y = py(s.y), box = 200 * k;
        return (
          <Pressable key={s.id} testID={`spot-${s.id}`} accessibilityRole="button" accessibilityLabel={s.says} onPress={() => onPick(s.id)}
            style={{ position: 'absolute', left: x - box / 2, top: y - box * 0.55, width: box, height: box * 1.25, alignItems: 'center' }}>
            <Pulse on={s.mark === 'token' || s.mark === 'open'}>
              {s.mark === 'token' ? <Image source={token} resizeMode="contain" fadeDuration={0} style={{ width: 150 * k, height: 150 * k, marginTop: -16 * k }} />
                : s.mark === 'lock' ? <Image source={SKIN.lock} resizeMode="contain" fadeDuration={0} style={{ width: 64 * k, height: 82 * k, marginTop: 34 * k }} />
                  : s.mark === 'won' ? <Image source={STAR.full} resizeMode="contain" fadeDuration={0} style={{ width: 84 * k, height: 84 * k, marginTop: 30 * k }} /> : <View style={{ height: 100 * k }} />}
            </Pulse>
          </Pressable>
        );
      })}
      {spots.map((s) => <Plate key={s.id} text={s.name} x={px(s.x)} y={py(s.y) + 76 * k} k={k} color={s.dim ? STEEL : GOLD} />)}
      {spots.filter((s) => s.note).map((s) => <Plate key={s.id} text={s.note!} star={s.star} x={px(s.x)} y={py(s.y) + (76 + NAME.h / 2 + NOTE.h / 2 + 4) * k} k={k} kind={NOTE} color="#eceae4" />)}
    </>
  );
}

function WorldSpots({ journey, ...on }: On) {
  const here = journey.realm ? realmOf(journey.realm).kingdom : KINGDOM_IDS.find((id) => kingdomOpen(journey, id) && realmsOf(id).some((r) => !journey.won.includes(r.id))) ?? 'insect';
  const spots = KINGDOM_IDS.map((id): Spot => {
    const kd = KINGDOMS[id], realms = realmsOf(id), won = realms.filter((r) => journey.won.includes(r.id)).length, open = kingdomOpen(journey, id), stars = starTotal(journey, id);
    return {
      id, x: kd.x, y: kd.y, name: kd.name, dim: !open, mark: id === here ? 'token' : !open ? 'lock' : won === realms.length ? 'won' : 'open',
      note: kd.sealed ?? `${won} of ${realms.length} realms`, star: kd.sealed ? undefined : `${stars.won} of ${stars.most}`,
      says: `${kd.name}${kd.sealed ? `, ${kd.sealed.toLowerCase()}` : open ? `, ${won} of ${realms.length} realms won` : ', locked'}`,
    };
  });
  return <Spots spots={spots} {...on} />;
}

function KingdomSpots({ kingdom, journey, ...on }: On & { kingdom: KingdomId }) {
  const realms = realmsOf(kingdom), here = journey.realm ?? realms.find((r) => realmOpen(journey, r.id) && !journey.won.includes(r.id))?.id;
  const gate = KINGDOMS[kingdom].gate, through = realms.every((r) => journey.won.includes(r.id));
  const spots = realms.map((r): Spot => {
    const open = realmOpen(journey, r.id), won = journey.won.includes(r.id);
    return {
      id: r.id, x: r.x, y: r.y, name: r.name, dim: !open, mark: r.id === here ? 'token' : !open ? 'lock' : won ? 'won' : 'open',
      note: open ? `${r.stops.length} stops` : undefined, star: open ? `${starsIn(journey, r.id)} of ${starsMost(r.id)}` : undefined,
      says: `${r.name}${open ? won ? ', won' : '' : ', locked'}`,
    };
  });
  return (
    <>
      <Spots spots={spots} {...on} />
      {gate ? (
        <>
          {through ? null : <Image source={SKIN.lock} resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', left: on.px(gate.x) - 26 * on.k, top: on.py(gate.y) - 92 * on.k, width: 52 * on.k, height: 66 * on.k }} />}
          <Plate text={gate.says} x={on.px(gate.x)} y={on.py(gate.y)} k={on.k} kind={NOTE} color={through ? GOLD : '#eceae4'} />
        </>
      ) : null}
    </>
  );
}

function RealmStops({ realm, journey, k, px, py, token, pick, onPick }: On & { realm: Realm; pick: string | null }) {
  const near = ahead(journey), at = realm.stops.find((s) => s.id === journey.at) ?? realm.stops[0];
  // The names of the stops ahead, moved apart where two would cover each other.
  const named = realm.stops.filter((s) => near.includes(s.id));
  const nameX = spread(named.map((s) => ({ x: s.x * 720, y: (s.y * 720) / MAP_SHAPE, w: plateW(s.name.toUpperCase(), NAME.size), h: NAME.h })));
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
        const size = SIZE[s.kind] * k, done = journey.done.includes(s.id), can = near.includes(s.id), box = Math.max(size, 130 * k);
        return (
          <Pressable key={s.id} testID={`stop-${s.id}`} accessibilityRole="button" accessibilityState={{ selected: pick === s.id, disabled: !can }} accessibilityLabel={`${s.name}${done ? ', visited' : can ? '' : ', not on your trail yet'}`}
            onPress={() => { if (s.id === journey.at) return; onPick(s.id); }}
            style={{ position: 'absolute', left: px(s.x) - box / 2, top: py(s.y) - box / 2 - (s.kind === 'boss' ? 46 * k : 14 * k), width: box, height: box, alignItems: 'center', justifyContent: 'center', opacity: done ? 0.85 : 1 }}>
            <Pulse on={can && pick !== s.id}>
              <Image source={s.kind === 'boss' ? ENEMY_ART[realm.boss].still : ICON[s.kind]} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />
            </Pulse>
          </Pressable>
        );
      })}
      {realm.stops.map((s) => { const n = starsAt(journey, realm.id, s.id); return n ? <StarArc key={s.id} n={n} size={64 * k} x={px(s.x)} y={py(s.y) + (near.includes(s.id) ? 136 : 64) * k} /> : null; })}
      {named.map((s, i) => <Plate key={s.id} text={s.name} x={nameX[i] * k} y={py(s.y) + (s.kind === 'boss' ? 88 : 72) * k} k={k} />)}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: -60 * k, top: -104 * k, width: 120 * k, height: 120 * k, transform: pos.getTranslateTransform() }}>
        <Image source={token} resizeMode="contain" fadeDuration={0} style={{ width: 120 * k, height: 120 * k }} />
      </Animated.View>
    </>
  );
}

function StopPanel({ journey, stop, coins, w, onFight, onTold, onClose }: { journey: Journey; stop: Stop; coins: number; w: number; onFight: (f: MapFight) => void; onTold: (o: Outcome | null) => void; onClose: () => void }) {
  const { u } = useStage();
  const can = ahead(journey).includes(stop.id), done = journey.done.includes(stop.id), fight = can && stop.kind !== 'mystery' ? fightAt(journey, stop.id) : null, prize = prizeAt(journey, stop.id);
  const bw = w * 0.42, go = (label: string, does: () => void, color?: FrameColor) => <PlateButton label={label} testID="stop-go" onPress={does} w={bw} color={color} />;
  const start = () => { const f = fightAt(journey, stop.id); if (f) { playSfx('ui_confirm'); onFight(f); } };
  const says = !can ? (done ? 'You have been here.' : 'Not on your trail yet. Follow the glowing stops.')
    : fight ? `${kindOf(fight.leader)?.name.replace(/ Chief$/, ' chief')} leads ${fight.army.map((id) => kindOf(id)?.name).join(', ')}.${journey.trained ? ' Your team is trained for this one.' : ''}`
      : stop.kind === 'chest' || stop.kind === 'gold-chest' ? 'Nobody guards it.'
        : stop.kind === 'school' ? `Train here and the next foes are ${Math.round((1 - TRAINED) * 100)}% weaker.`
          : stop.kind === 'shop' ? (journey.hearts < HEARTS ? `The trader mends a heart for ${HEART_PRICE} coins.` : 'Your hearts are whole. The trader waves you on.')
            : 'Nobody knows what waits here.';
  const best = journey.realm ? starsAt(journey, journey.realm, stop.id) : 0, rated = !!fight || best > 0;
  return (
    <Frame w={w * u} h={(rated ? 440 : 330) * u} c={34 * u}>
      <View style={{ alignItems: 'center', gap: 8 * u, paddingHorizontal: 30 * u }}>
        <T size={Math.min(50, (w * 0.84) / Math.max(1.5, lineWidth(stop.name.toUpperCase())))} fit color={GOLD} shade lines={1}>{stop.name.toUpperCase()}</T>
        {rated ? <View style={{ height: 84 * u, width: 10 }}><StarArc n={best} size={60 * u} x={5} y={34 * u} edge={false} /></View> : null}
        <T size={32} bold={false} lines={2} style={{ textAlign: 'center' }}>{says}</T>
        {can && prize && stop.kind !== 'mystery' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}><T size={30} bold={false} color={STEEL}>Prize</T><Coins n={prize} size={32} /></View> : null}
        <View style={{ flexDirection: 'row', gap: 10 * u, marginTop: 4 * u }}>
          {!can ? go('Close', onClose, 'black')
            : fight ? go(stop.kind === 'boss' ? 'Face the boss' : 'Fight', start)
              : stop.kind === 'mystery' ? go('Look closer', () => { if (fightsAt(journey, stop.id) && mysteryAt(journey, stop.id) === 'ambush') start(); else onTold(visitStop(stop.id)); })
                : stop.kind === 'shop' ? <>{journey.hearts < HEARTS ? <PlateButton label="Mend a heart" testID="stop-buy" disabled={coins < HEART_PRICE} onPress={() => onTold(visitStop(stop.id, true))} w={bw} /> : null}{go('Walk on', () => onTold(visitStop(stop.id)), 'black')}</>
                  : go(stop.kind === 'school' ? 'Train' : 'Open it', () => onTold(visitStop(stop.id)))}
        </View>
      </View>
    </Frame>
  );
}

/** After a fight: the stars in their arc, each goal named with the missed ones dim, and the way back to the map. */
function ResultPanel({ o, w, onClose }: { o: Outcome; w: number; onClose: () => void }) {
  const { u } = useStage(), f = o.fight!, won = f.goals[0], boss = bossName(realmOf(f.realm));
  const says = o.told === 'realm-won' ? `${realmOf(f.realm).name} is yours! ${boss[0].toUpperCase()}${boss.slice(1)} is beaten.`
    : won ? `${f.name}: beaten.` : o.told === 'driven-back' ? 'No hearts left. Your team is driven back to the start.' : `${f.name} beat you back. A heart is lost.`;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604c8', alignItems: 'center', justifyContent: 'center' }}>
      <Frame w={w * u} h={780 * u} c={38 * u}>
        <View style={{ alignItems: 'center', gap: 10 * u, paddingHorizontal: 30 * u }}>
          <Word word={won ? 'victory' : 'defeat'} text={won ? 'Victory' : 'Defeat'} h={96} maxW={w * 0.6} />
          <View style={{ height: 170 * u, width: 10 }}><StarArc n={f.stars} size={120 * u} x={5} y={70 * u} edge={false} /></View>
          <T size={34} bold={false} lines={2} style={{ textAlign: 'center' }}>{says}</T>
          <View style={{ gap: 2 * u, alignItems: 'flex-start' }}>
            {GOALS.map((g, i) => (
              <View key={g} accessibilityLabel={`${g}: ${f.goals[i] ? 'done' : 'missed'}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u, opacity: f.goals[i] ? 1 : 0.5 }}>
                <Image source={f.goals[i] ? STAR.full : STAR.empty} style={{ width: 32 * u, height: 32 * u }} />
                <T size={30} bold={false} color={f.goals[i] ? GOLD : STEEL}>{g}</T>
              </View>
            ))}
          </View>
          {o.coins > 0 ? <Coins n={o.coins} size={34} /> : null}
          <PlateButton label="Back to the map" testID="result-close" onPress={onClose} w={w * 0.62} h={96} />
        </View>
      </Frame>
    </View>
  );
}
