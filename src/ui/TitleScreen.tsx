import { Image, Pressable, View } from 'react-native';
import { SKIN, UI_ART, WordId } from '../art';
import type { Mode } from '../game/engine';
import { Button, GOLD, SHAPE, Skin, T, Word } from './kit';
import { useStage } from './stage';

export function TitleScreen({ name, lesson, onName, onLesson, onPlay, onTeam, onCards }: {
  name: string; /** The next lesson, while there is one. */ lesson?: number; onName: () => void; onLesson: () => void; onPlay: (mode: Mode) => void; onTeam: () => void; onCards: () => void }) {
  const { u, h } = useStage();
  const logo = Math.min(690, h - 30) * u;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 * u }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#05060455' }} />
      <Image source={UI_ART.logo} accessibilityLabel="Bug VS Bug Infinite Warfare" resizeMode="contain" style={{ width: logo, height: logo }} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}. Change your name`} onPress={onName} style={{ position: 'absolute', left: 8 * u, top: -4 * u, width: 290 * u, height: 126 * u }}>
        <Skin art={SKIN['name-plate']}><View style={{ position: 'absolute', left: 40 * u, right: 40 * u, top: 60 * u, height: 48 * u, alignItems: 'center', justifyContent: 'center' }}><T size={name.length > 10 ? 25 : 31} color={GOLD} shade lines={1}>{name}</T></View></Skin>
      </Pressable>
      <View style={{ gap: 4 * u, alignItems: 'center' }}>
        {lesson === undefined ? null : <Button label={`Training ${lesson + 1} of 3`} onPress={onLesson} w={330} size={32} />}
        <Plate word="battle" label="Battle" note="Hold five lanes for 12 waves" onPress={() => onPlay('campaign')} />
        <Plate word="infinite-war" label="Infinite war" note="See how many waves you can last" onPress={() => onPlay('infinite')} />
        <View style={{ flexDirection: 'row', gap: 6 * u }}>
          <Button label="Team" onPress={onTeam} w={264} size={34} />
          <Button label="Cards" onPress={onCards} w={264} size={34} art={SKIN['btn-wide-blue']} />
        </View>
      </View>
    </View>
  );
}

function Plate({ word, label, note, onPress }: { word: WordId; label: string; note: string; onPress: () => void }) {
  const { u } = useStage();
  const w = 540;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: w * u, height: (w / SHAPE.plaque) * u, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <Skin art={SKIN['plaque-title']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 68 * u, paddingBottom: 30 * u }}>
          <Word word={word} text={label} h={80} maxW={350} />
          <T size={22} bold={false} shade>{note}</T>
        </View>
      </Skin>
    </Pressable>
  );
}
