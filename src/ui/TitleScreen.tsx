import { Image, Pressable, View } from 'react-native';
import { SKIN, UI_ART, WordId } from '../art';
import type { Mode } from '../game/engine';
import { Button, SHAPE, Skin, T, Word } from './kit';
import { useStage } from './stage';

export function TitleScreen({ onPlay, onTeam, onCards }: { onPlay: (mode: Mode) => void; onTeam: () => void; onCards: () => void }) {
  const { u, h } = useStage();
  const logo = Math.min(690, h - 30) * u;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 * u }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#05060455' }} />
      <Image source={UI_ART.logo} accessibilityLabel="Bug VS Bug Infinite Warfare" resizeMode="contain" style={{ width: logo, height: logo }} />
      <View style={{ gap: 4 * u, alignItems: 'center' }}>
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
