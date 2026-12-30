// The campaign: a chapter's levels, the stars won in each, and what waits in the one that is picked.
import { useEffect, useState } from 'react';
import { Animated, Image, Pressable, View } from 'react-native';
import { ENEMY_ART, SKIN, STAR, WEATHER_ICON } from '../art';
import { GEAR_ART } from '../gear.generated';
import { playSfx } from '../audio/sfx';
import { CHAPTERS, type Level, LEVELS, openUpTo } from '../game/campaign';
import { ENEMIES, type EnemyId } from '../game/data';
import { useSave } from '../save';
import { Button, GOLD, SHAPE, Skin, STEEL, T, Word } from './kit';
import { Coins } from './ShopScreen';
import { useStage } from './stage';

export function Stars({ n, size, pop }: { n: number; size: number; /** One after the other. */ pop?: boolean }) {
  const { u } = useStage();
  return (
    <View accessibilityLabel={`${n} of 3 stars`} style={{ flexDirection: 'row' }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: size * u, height: size * u }}>
          <Image source={STAR.empty} fadeDuration={0} style={{ position: 'absolute', width: size * u, height: size * u }} />
          {i < n ? pop ? <Pop wait={500 + i * 350}><Image source={STAR.full} fadeDuration={0} style={{ width: size * u, height: size * u }} /></Pop> : <Image source={STAR.full} fadeDuration={0} style={{ width: size * u, height: size * u }} /> : null}
        </View>
      ))}
    </View>
  );
}
function Pop({ wait, children }: { wait: number; children: React.ReactNode }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => { const a = Animated.sequence([Animated.delay(wait), Animated.spring(t, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true })]); a.start(); return () => a.stop(); }, [t, wait]);
  return <Animated.View style={{ opacity: t.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }] }}>{children}</Animated.View>;
}

/** The enemy on a level's card: its boss, or the strongest it brings. */
const faceOf = (l: Level): EnemyId => l.boss ?? l.waves.flat().reduce((a, b) => (ENEMIES[b.id].cost > ENEMIES[a.id].cost ? b : a)).id;
const FACES: Partial<Record<number, EnemyId>> = { 1: 'fly', 3: 'crimson-hornet', 5: 'black-widow', 6: 'spring-flea' };

export function LevelScreen({ onBack, onPlay }: { onBack: () => void; onPlay: (level: number) => void }) {
  const { u, w, h, up } = useStage();
  const { campaign } = useSave();
  const open = openUpTo(campaign), chapter = CHAPTERS[0];
  const [n, setN] = useState(open);
  const level = LEVELS[n - 1], done = !!campaign[n - 1];
  const foot = up ? 262 : 168, top = 92, cols = up ? 2 : 4;
  const cardH = Math.min((h - top - foot) / (chapter.levels.length / cols) - 6, 290, ((w - 60) / cols - 8) / SHAPE.card), cardW = cardH * SHAPE.card;
  const total = campaign.reduce((a, b) => a + b, 0);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604a0' }} />
      <View style={{ height: top * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 * u }}>
        <Button label="Back" onPress={onBack} w={190} size={25} art={SKIN['btn-wide-red']} />
        <View style={{ alignItems: 'center' }}>
          <Word word="campaign" text="Campaign" h={50} maxW={up ? 300 : 420} />
          <T size={25} shade>{`Chapter 1: ${chapter.name}`}</T>
        </View>
        <View accessibilityLabel={`${total} of ${chapter.levels.length * 3} stars`} style={{ width: 190 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 * u }}>
          <Image source={STAR.full} style={{ width: 46 * u, height: 46 * u }} /><T size={32} color={GOLD} shade>{`${total}/${chapter.levels.length * 3}`}</T>
        </View>
      </View>
      <View style={{ height: (h - top - foot) * u, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center' }}>
        {chapter.levels.map((l) => {
          const shut = l.n > open, on = l.n === n;
          return (
            <View key={l.n} style={{ width: ((w - 20) / cols) * u, height: (cardH + 6) * u, alignItems: 'center' }}>
              <Pressable
                testID={`level-${l.n}`} accessibilityRole="button" accessibilityState={{ selected: on, disabled: shut }} accessibilityLabel={`Level ${l.n}: ${l.name}${shut ? ', locked' : ''}`}
                onPress={() => { if (shut) { playSfx('place_denied'); return; } playSfx('card_select'); if (on) onPlay(n); else setN(l.n); }}
                style={{ width: cardW * u, height: cardH * u, transform: [{ scale: on ? 1.04 : 1 }] }}
              >
                <Skin art={SKIN[on ? 'bug-card-selected' : 'bug-card']}>
                  <View style={{ position: 'absolute', left: cardW * 0.07 * u, right: cardW * 0.07 * u, top: cardH * 0.11 * u, height: cardH * 0.54 * u, alignItems: 'center', overflow: 'hidden' }}>
                    <Image source={ENEMY_ART[FACES[l.n] ?? faceOf(l)].still} resizeMode="contain" fadeDuration={0} style={{ width: cardH * (l.boss ? 0.9 : 0.66) * u, height: cardH * (l.boss ? 0.9 : 0.66) * u, marginTop: -cardH * (l.boss ? 0.24 : 0.1) * u }} tintColor={shut ? '#0a0c0a' : undefined} />
                  </View>
                  <View style={{ position: 'absolute', left: cardW * 0.09 * u, top: cardH * 0.12 * u }}><T size={cardH * 0.2} color={shut ? STEEL : GOLD} shade>{l.n}</T></View>
                  {shut ? <Image source={SKIN.lock} resizeMode="contain" style={{ position: 'absolute', left: (cardW / 2 - cardH * 0.15) * u, top: cardH * 0.22 * u, width: cardH * 0.3 * u, height: cardH * 0.3 * u }} />
                    : <View style={{ position: 'absolute', left: 0, right: 0, top: cardH * 0.5 * u, alignItems: 'center' }}><Stars n={campaign[l.n - 1] ?? 0} size={cardH * 0.17} /></View>}
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: cardH * 0.105 * u, alignItems: 'center' }}><T size={cardH * 0.098} color={shut ? STEEL : undefined} lines={1} shade>{l.name.toUpperCase()}</T></View>
                </Skin>
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: foot * u, flexDirection: up ? 'column' : 'row', alignItems: up ? 'stretch' : 'center', justifyContent: 'center', gap: (up ? 8 : 0) * u, paddingHorizontal: 22 * u, backgroundColor: '#0c0d0bd8' }}>
        <View style={{ flex: up ? undefined : 1, gap: 4 * u, paddingRight: 16 * u }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * u }}>
            <T size={34} color={GOLD} shade>{`${n}. ${level.name}`}</T>
            <T size={24} bold={false}>{`${level.waves.length} waves`}</T>
            {[...new Set(level.weather)].map((x) => <Image key={x} source={WEATHER_ICON[x]} accessibilityLabel={x === 'rain' ? 'Rain' : 'Clear skies'} style={{ width: 40 * u, height: 40 * u }} />)}
          </View>
          <T size={24} bold={false} lines={2}>{level.tip}</T>
          <T size={20} bold={false} color={STEEL}>Keep all five Guardians for three stars, three of them for two.</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
        <View style={{ width: 200 * u, alignItems: 'center' }}>
          <T size={20} bold={false} color={STEEL}>{done ? 'Reward, won' : 'First win'}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u, opacity: done ? 0.45 : 1 }}>
            <Coins n={level.reward.coins} size={30} />
            {level.reward.gear ? <Image source={GEAR_ART[level.reward.gear].image} resizeMode="contain" style={{ width: 64 * u, height: 64 * u }} /> : null}
          </View>
        </View>
        <Button label="Pick your team" onPress={() => onPlay(n)} w={300} size={26} />
        </View>
      </View>
    </View>
  );
}
