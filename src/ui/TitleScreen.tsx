import { Image, View } from 'react-native';
import { SKIN, UI_ART } from '../art';
import type { Mode } from '../game/engine';
import { Button, T } from './kit';
import { useStage } from './stage';

export function TitleScreen({ onPlay }: { onPlay: (mode: Mode) => void }) {
  const { u, h } = useStage();
  const logo = Math.min(620, h - 60) * u;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 50 * u }}>
      <Image source={UI_ART.logo} accessibilityLabel="Bug VS Bug Infinite Warfare" resizeMode="contain" style={{ width: logo, height: logo }} />
      <View style={{ gap: 14 * u, alignItems: 'center', backgroundColor: '#1c0f07d8', borderRadius: 24 * u, padding: 30 * u }}>
        <Button label="Battle" onPress={() => onPlay('campaign')} w={420} h={116} size={58} />
        <T size={28} bold={false}>Hold five lanes for 12 waves</T>
        <View style={{ height: 6 * u }} />
        <Button label="Infinite war" onPress={() => onPlay('infinite')} w={420} h={116} size={58} art={SKIN['btn-red']} />
        <T size={28} bold={false}>See how many waves you can last</T>
      </View>
    </View>
  );
}
