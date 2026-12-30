import { Pressable, View } from 'react-native';
import { SKIN } from '../art';
import type { Mode } from '../game/engine';
import { Button, GOLD, SHAPE, Skin, T, Word } from './kit';
import { LiveLogo } from './LiveLogo';
import { Live } from './Live';
import { useStage } from './stage';

export function TitleScreen({ name, lesson, onName, onLesson, onPlay, onTeam, onCards, onShop, onSettings, onTools }: {
  onShop: () => void; onSettings: () => void; /** Only when the test tools are on. */ onTools?: () => void;
  name: string; /** The next lesson, while there is one. */ lesson?: number; onName: () => void; onLesson: () => void; onPlay: (mode: Mode) => void; onTeam: () => void; onCards: () => void }) {
  const { u, h } = useStage();
  const logo = Math.min(690, h - 30) * u;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 * u }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#05060455' }} />
      <LiveLogo size={logo} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}. Change your name`} onPress={onName} style={{ position: 'absolute', left: 8 * u, top: -4 * u, width: 290 * u, height: 126 * u }}>
        <Skin art={SKIN['name-plate']}><View style={{ position: 'absolute', left: 40 * u, right: 40 * u, top: 60 * u, height: 48 * u, alignItems: 'center', justifyContent: 'center' }}><T size={name.length > 10 ? 25 : 31} color={GOLD} shade lines={1}>{name}</T></View></Skin>
      </Pressable>
      <Button label="Settings" onPress={onSettings} w={78} h={78 / SHAPE.square} art={SKIN['btn-settings']} style={{ position: 'absolute', left: 14 * u, bottom: 10 * u }}><View /></Button>
      {onTools ? <Button label="Test tools" onPress={onTools} w={190} size={22} art={SKIN['btn-wide-blue']} style={{ position: 'absolute', left: 98 * u, bottom: 8 * u }} /> : null}
      <View style={{ gap: 4 * u, alignItems: 'center' }}>
        {lesson === undefined ? null : <Button label={`Training ${lesson + 1} of 3`} onPress={onLesson} w={330} size={32}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}><Word word="training" text="Training" h={38} maxW={150} /><T size={30} color={GOLD} shade>{`${lesson + 1}/3`}</T></View>
        </Button>}
        <Plate mode="mode-battle" label="Battle" note="Hold five lanes for 12 waves" onPress={() => onPlay('campaign')} />
        <Plate mode="mode-infinite" label="Infinite war" note="See how many waves you can last" onPress={() => onPlay('infinite')} />
        <Plate mode="mode-zombie" label="Zombie mode" note="The fallen rise again. Last until dawn" onPress={() => onPlay('zombie')} />
        <View style={{ flexDirection: 'row', gap: 2 * u }}>
          <Button label="Team" word="team" onPress={onTeam} w={184} size={27} />
          <Button label="Cards" word="cards" onPress={onCards} w={184} size={27} art={SKIN['btn-wide-blue']} />
          <Button label="Shop" word="shop" onPress={onShop} w={184} size={27} art={SKIN['btn-wide-red']} />
        </View>
      </View>
    </View>
  );
}

function Plate({ mode, label, note, onPress }: { mode: 'mode-battle' | 'mode-infinite' | 'mode-zombie'; label: string; note: string; onPress: () => void }) {
  const { u } = useStage();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <Live name={mode} w={410} />
      <T size={20} bold={false} shade>{note}</T>
    </Pressable>
  );
}
