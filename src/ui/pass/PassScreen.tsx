// The Kingdom Pass screen: the season, the free and premium tracks side by side, and the quests.
// Rules are in game/pass.ts. Only the free side can be collected; premium is shown with locks, and its button
// opens nothing yet (no payment code until the store accounts exist).
// The look koba approved on 2027-01-02: free rewards on emerald plates, premium on crimson, one gold button,
// no horns, every word and icon inside its plate (ui/plates.ts, ui/home/Plate.tsx).
import { useMemo, useState } from 'react';
import { FlatList, Image, type ImageSourcePropType, Pressable, View } from 'react-native';
import { COIN } from '../../art';
import { playSfx } from '../../audio/sfx';
import { dailyQuests, daysLeft, freeReward, intoLevel, LEVEL_POINTS, levelAt, PASS_LEVELS, type PassReward, premiumReward, type PremiumReward, progress, type Quest, SEASON, waiting, WEEKLY } from '../../game/pass';
import { useSave } from '../../save';
import { useBack } from '../back';
import { PASS_ICON, PASS_ICON_PREMIUM } from '../home/art';
import { Counter, MainButton, Plate, PlateWord, QuietTab } from '../home/Plate';
import { T } from '../kit';
import { PACKS } from '../packs/art';
import { CREAM, GOLD_WORD, GOOD, short, SIZE } from '../plates';
import { useStage } from '../stage';
import { collectLevel, rewardWords } from './collect';

const ART = {
  word: require('../../../assets/pass/word-kingdom-pass.webp'), season: require('../../../assets/pass/season-frost.jpg'), prize: require('../../../assets/pass/jadehorn-frost.webp'),
  arrow: require('../../../assets/pass/arrow.webp'), lock: require('../../../assets/pass/lock.webp'), check: require('../../../assets/pass/check.webp'),
  crystal: require('../../../assets/rewards/crystal.webp'), board: require('../../../assets/pass/arena-autumn.webp'), coat: require('../../../assets/pass/jelly.webp'), creature: require('../../../assets/pass/creature.webp'),
};
const PREMIUM_ART: Record<PremiumReward['art'], ImageSourcePropType> = {
  'card-back': require('../../../assets/pass/card-back.webp'), banner: require('../../../assets/pass/banner.webp'), fortress: require('../../../assets/pass/fortress.webp'),
  'arena-frost': require('../../../assets/pass/arena-frost.webp'), 'arena-glass': require('../../../assets/pass/arena-glass.webp'), 'jadehorn-frost': ART.prize,
  samurai: require('../../../assets/pass/samurai.webp'), jelly: ART.coat, recolor: require('../../../assets/pass/recolor.webp'), emote: require('../../../assets/pass/emote.webp'), crystals: ART.crystal,
};
const freeArt = (r: PassReward): ImageSourcePropType => (r.type === 'coins' ? COIN : r.type === 'crystals' ? ART.crystal : r.type === 'pack' ? PACKS[r.kind].body : r.type === 'board' ? ART.board : r.type === 'coat' ? ART.coat : ART.creature);
/** What is said after collecting something the reward show has no pictures for. */
const told = (r: PassReward) => (r.type === 'board' ? 'Red Autumn is yours. Choose it in the Shop.' : r.type === 'coat' ? 'Jelly Team is yours. Choose it in the Shop.' : r.type === 'creature' ? 'Your new creature arrives when the season opens.' : r.type === 'pack' ? 'Your pack is kept for you.' : '');

const TILE_W = 300, TILE_H = 156, ROW = 172, NUM_W = 84;
type Tab = 'rewards' | 'quests';

export function PassScreen({ onBack }: { onBack: () => void }) {
  const { u, w, h } = useStage();
  const { pass, coins, crystals } = useSave();
  const [tab, setTab] = useState<Tab>('rewards');
  const [said, setSaid] = useState('');
  useBack(onBack);
  const now = Date.now(), level = levelAt(pass.points), into = intoLevel(pass.points), left = daysLeft(pass, now), ready = waiting(pass);
  const levels = useMemo(() => Array.from({ length: PASS_LEVELS }, (_, i) => i + 1), []);
  const listTop = 512, footH = 212, listH = h - listTop - footH;
  const collect = (l: number) => { const got = collectLevel(l); if (!got) return; playSfx('ui_confirm'); setSaid(told(got[0])); };

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#050604d8' }} />
      {/* Top strip: the way back as a plain gold arrow, and the counters. */}
      <Pressable accessibilityRole="button" accessibilityLabel="Back" testID="pass-back" onPress={onBack} hitSlop={16 * u} style={({ pressed }) => ({ position: 'absolute', left: 20 * u, top: 18 * u, width: 76 * u, height: 60 * u, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
        <Image source={ART.arrow} resizeMode="contain" fadeDuration={0} style={{ width: 76 * u, height: 60 * u }} />
      </Pressable>
      <View style={{ position: 'absolute', right: 16 * u, top: 12 * u, flexDirection: 'row', gap: 12 * u }}>
        <Counter icon={COIN} text={short(coins)} label={`${coins} coins`} w={190} />
        <Counter icon={ART.crystal} text={short(crystals)} label={`${crystals} crystals`} w={190} />
      </View>
      <Image source={ART.word} accessibilityLabel="Kingdom Pass" resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', left: ((w - 440) / 2) * u, top: 96 * u, width: 440 * u, height: 73 * u }} />

      {/* The season: its name, how far into the level, days left, and the last prize. */}
      <View style={{ position: 'absolute', left: 12 * u, top: 180 * u }}>
        <Plate w={w - 24} h={176} edge="panel">
          <Image source={ART.season} resizeMode="cover" fadeDuration={0} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
          <View style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', backgroundColor: '#000000a8' }} />
          <View style={{ flex: 1, paddingLeft: 16 * u }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image source={PASS_ICON} resizeMode="contain" fadeDuration={0} style={{ width: 78 * u, height: 42 * u, marginRight: 12 * u }} />
              <View style={{ flex: 1 }}><T size={SIZE.normal} fit lines={1} color={GOLD_WORD} shade>{`Season 1: ${SEASON.name}`}</T></View>
            </View>
            <View accessibilityLabel={`Level ${level}, ${into} of ${LEVEL_POINTS} points`} style={{ height: 30 * u, marginVertical: 6 * u, borderRadius: 6 * u, backgroundColor: '#0c0b0a', borderWidth: 2 * u, borderColor: '#a07a24', overflow: 'hidden' }}>
              <View style={{ width: `${(into / LEVEL_POINTS) * 100}%`, height: '100%', backgroundColor: '#e0a11c' }} />
            </View>
            <T size={SIZE.small} fit lines={1} color={CREAM} shade>{`Level ${level} · ${left} ${left === 1 ? 'day' : 'days'} left`}</T>
          </View>
          <View style={{ width: 184 * u, alignItems: 'center' }}>
            <Image source={ART.prize} resizeMode="contain" fadeDuration={0} style={{ width: 168 * u, height: 84 * u }} />
            <T size={SIZE.small} fit lines={1} color={GOLD_WORD} shade>Level 40</T>
          </View>
        </Plate>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, top: 362 * u, flexDirection: 'row', justifyContent: 'center' }}>
        <QuietTab label={ready.length ? `Rewards (${ready.length})` : 'Rewards'} testID="pass-rewards" chosen={tab === 'rewards'} onPress={() => { playSfx('card_select'); setTab('rewards'); }} w={300} />
        <QuietTab label="Quests" testID="pass-quests" chosen={tab === 'quests'} onPress={() => { playSfx('card_select'); setTab('quests'); }} w={300} />
      </View>

      {tab === 'rewards' ? (
        <>
          <View pointerEvents="none" style={{ position: 'absolute', left: 12 * u, right: 12 * u, top: 456 * u, height: 48 * u, flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ width: TILE_W * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}><Image source={PASS_ICON} resizeMode="contain" fadeDuration={0} style={{ width: 74 * u, height: 40 * u, marginRight: 10 * u }} /><T size={SIZE.normal} fit color={CREAM} shade>FREE</T></View>
            <View style={{ width: TILE_W * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}><Image source={PASS_ICON_PREMIUM} resizeMode="contain" fadeDuration={0} style={{ width: 74 * u, height: 40 * u, marginRight: 10 * u }} /><T size={SIZE.normal} fit color={GOLD_WORD} shade>PREMIUM</T></View>
          </View>
          <FlatList
            data={levels} keyExtractor={(l) => String(l)} testID="pass-levels"
            style={{ position: 'absolute', left: 0, top: listTop * u, width: w * u, height: listH * u }}
            getItemLayout={(_, i) => ({ length: ROW * u, offset: ROW * u * i, index: i })}
            initialScrollIndex={Math.max(0, Math.min(PASS_LEVELS - 4, level - 2))}
            showsVerticalScrollIndicator={false} initialNumToRender={8} windowSize={5}
            renderItem={({ item: l }) => <Row level={l} reached={l <= level} here={l === Math.max(1, level)} taken={pass.claimed.includes(l)} onCollect={collect} />}
          />
        </>
      ) : <Quests top={462} height={h - 462 - footH} />}

      {/* One gold button. It opens nothing yet: premium waits for the store accounts. */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: footH * u, alignItems: 'center', justifyContent: 'center', gap: 8 * u }}>
        <MainButton label="Premium opens soon" testID="pass-premium" onPress={() => { playSfx('ui_open'); setSaid('Premium is not open yet. It will hold looks and Crystals only.'); }} w={w - 88} h={116}>
          <PlateWord text="PREMIUM OPENS SOON" w={w - 88} h={116} most={SIZE.button} edge="main" color="#3a1c00" />
        </MainButton>
        <T size={SIZE.small} fit lines={1} color={said ? GOLD_WORD : CREAM} shade>{said || 'Looks only. Nothing here makes you stronger.'}</T>
      </View>
    </View>
  );
}

function Row({ level, reached, here, taken, onCollect }: { level: number; reached: boolean; here: boolean; taken: boolean; onCollect: (level: number) => void }) {
  const { u, w } = useStage();
  const free = freeReward(level)[0], words = rewardWords(level), prem = premiumReward(level), can = reached && !taken;
  return (
    <View style={{ height: ROW * u, width: w * u, paddingHorizontal: 12 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {/* The line the levels hang on: gold as far as the player has come. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: (w / 2 - 7) * u, top: 0, width: 14 * u, height: ROW * u, backgroundColor: reached ? '#e0a11c' : '#1a1408', borderColor: '#000', borderLeftWidth: 2 * u, borderRightWidth: 2 * u }} />
      {here ? <View pointerEvents="none" style={{ position: 'absolute', left: 4 * u, right: 4 * u, top: 2 * u, bottom: 2 * u, borderRadius: 18 * u, backgroundColor: '#ffd75a2e', borderWidth: 3 * u, borderColor: '#ffd75a88' }} /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={`Level ${level}, free: ${words.text} ${words.note}${taken ? ', collected' : can ? ', collect' : ''}`} testID={`pass-free-${level}`} disabled={!can} onPress={() => onCollect(level)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.96 : 1 }] })}>
        <Plate w={TILE_W} h={TILE_H} color="emerald">
          <Image source={freeArt(free)} resizeMode="contain" fadeDuration={0} style={{ width: 96 * u, height: 104 * u, marginRight: 8 * u }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T size={Math.min(SIZE.normal, 150 / Math.max(3, words.text.length * 0.5))} fit lines={1} color={CREAM} shade>{words.text}</T>
            {can ? (
              <Plate w={146} h={56} edge="thin" style={{ marginTop: 4 * u }}><PlateWord text="Claim" w={146} h={56} most={SIZE.small} edge="thin" color={GOLD_WORD} /></Plate>
            ) : <T size={SIZE.small} fit lines={1} color={taken ? GOOD : CREAM} bold={false} shade>{taken ? 'Collected' : words.note}</T>}
          </View>
        </Plate>
        {taken ? <Image source={ART.check} resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', right: 20 * u, top: 18 * u, width: 36 * u, height: 30 * u }} /> : null}
      </Pressable>
      <Plate w={NUM_W} h={64} edge="thin" color={here ? 'gold' : 'black'}><PlateWord text={String(level)} w={NUM_W} h={64} most={SIZE.normal} edge="thin" color={here ? '#3a1c00' : CREAM} /></Plate>
      <View accessibilityLabel={`Level ${level}, premium, locked: ${prem.text} ${prem.note}`}>
        <Plate w={TILE_W} h={TILE_H} color="crimson">
          <Image source={PREMIUM_ART[prem.art]} resizeMode="contain" fadeDuration={0} style={{ width: 96 * u, height: 104 * u, marginRight: 8 * u }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <T size={Math.min(SIZE.normal, 150 / Math.max(3, prem.text.length * 0.5))} fit lines={1} color={CREAM} shade>{prem.text}</T>
            <T size={SIZE.small} fit lines={1} color={CREAM} bold={false} shade>{prem.note}</T>
          </View>
        </Plate>
        <Image source={ART.lock} resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', right: 20 * u, bottom: 18 * u, width: 26 * u, height: 34 * u }} />
      </View>
    </View>
  );
}

/** Today's three quests and the week's five, each with how far along it is and what it pays. */
function Quests({ top, height }: { top: number; height: number }) {
  const { u, w } = useStage();
  const { pass } = useSave();
  const rows: ({ head: string } | { q: Quest; have: number; done: boolean })[] = [
    { head: 'Today' }, ...dailyQuests(pass.day.n).map((q) => ({ q, have: progress(pass.day.count, q), done: pass.day.done.includes(q.id) })),
    { head: 'This week' }, ...WEEKLY.map((q) => ({ q, have: progress(pass.week.count, q), done: pass.week.done.includes(q.id) })),
  ];
  return (
    <FlatList
      data={rows} keyExtractor={(r, i) => ('head' in r ? r.head : r.q.id) + i} testID="pass-quest-list" showsVerticalScrollIndicator={false}
      style={{ position: 'absolute', left: 0, top: top * u, width: w * u, height: height * u }} contentContainerStyle={{ alignItems: 'center', gap: 8 * u, paddingBottom: 12 * u }}
      renderItem={({ item: r }) => ('head' in r ? (
        <View style={{ width: (w - 40) * u, marginTop: 6 * u }}><T size={SIZE.normal} fit color={GOLD_WORD} shade>{r.head}</T></View>
      ) : (
        <View accessibilityLabel={`${r.q.text}: ${r.have} of ${r.q.need}, ${r.q.points} points${r.done ? ', done' : ''}`}>
          <Plate w={w - 24} h={112} edge="thin">
            <View style={{ flex: 1, paddingLeft: 8 * u }}>
              <T size={Math.min(SIZE.normal, 430 / Math.max(3, r.q.text.length * 0.47))} fit lines={1} color={CREAM} shade>{r.q.text}</T>
              <View style={{ height: 14 * u, marginTop: 6 * u, width: 400 * u, borderRadius: 4 * u, backgroundColor: '#0c0b0a', borderWidth: 2 * u, borderColor: '#a07a24', overflow: 'hidden' }}>
                <View style={{ width: `${(r.have / r.q.need) * 100}%`, height: '100%', backgroundColor: r.done ? '#4fbf36' : '#e0a11c' }} />
              </View>
            </View>
            <View style={{ width: 190 * u, alignItems: 'center' }}>
              <T size={SIZE.normal} fit lines={1} color={r.done ? GOOD : GOLD_WORD} shade>{r.done ? 'Done' : `${r.have}/${r.q.need}`}</T>
              <T size={SIZE.small} fit lines={1} color={CREAM} bold={false} shade>{`+${r.q.points} points`}</T>
            </View>
          </Plate>
        </View>
      ))}
    />
  );
}
