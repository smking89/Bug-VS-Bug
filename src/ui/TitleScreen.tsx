import { Pressable, View } from 'react-native';
import { SKIN } from '../art';
import type { Mode } from '../game/engine';
import { Button, GOLD, SHAPE, Skin, T, Word } from './kit';
import { LiveLogo } from './LiveLogo';
import { Live } from './Live';
import { useStage } from './stage';

export function TitleScreen({ onDuel, onKingdoms, onDecks, onPacks, name, lesson, onName, onLesson, onPlay, onClash, onCampaign, onTeam, onCards, onShop, onSettings, onTools, onOnline }: {
  /** The travel map of kingdoms and realms. */ onKingdoms: () => void;
  /** Deck building for the arena duel. */ onDecks: () => void;
  /** The arena duel, the main way to play. */ onDuel: () => void;
  /** Opening packs. */ onPacks: () => void;
  /** Friends, trading and the account. */ onOnline: () => void;
  onShop: () => void; onSettings: () => void; /** Only when the test tools are on. */ onTools?: () => void;
  name: string; /** The next lesson, while there is one. */ lesson?: number; onName: () => void; onLesson: () => void; onPlay: (mode: Mode) => void; onClash: () => void; onCampaign: () => void; onTeam: () => void; onCards: () => void }) {
  const { u, w, h, up } = useStage();
  const logo = (up ? Math.min(w - 20, 700, h - 1150) : Math.min(660, h - 30)) * u;
  const plate = Math.min(lesson === undefined ? 400 : 345, up ? (w - 30) / 2 : (w - logo / u - 50) / 2);
  /** Two rows of three buttons under the modes, as wide as the modes above them. */
  const three = Math.min(290, (up ? w - 16 : plate * 2 + 6) / 3);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, flexDirection: up ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: (up ? 0 : 24) * u }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#05060455' }} />
      <LiveLogo size={logo} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}. Change your name`} onPress={onName} style={{ position: 'absolute', left: 8 * u, top: -4 * u, width: 290 * u, height: 126 * u }}>
        <Skin art={SKIN['name-plate']}><View style={{ position: 'absolute', left: 40 * u, right: 40 * u, top: 60 * u, height: 48 * u, alignItems: 'center', justifyContent: 'center' }}><T size={name.length > 10 ? 25 : 31} color={GOLD} shade lines={1}>{name}</T></View></Skin>
      </Pressable>
      <Button label="Settings" onPress={onSettings} w={92} h={92 / SHAPE.square} art={SKIN['btn-settings']} style={{ position: 'absolute', left: 14 * u, bottom: 10 * u }}><View /></Button>
      {onTools ? <Button label="Test tools" onPress={onTools} w={210} art={SKIN['btn-wide-blue']} style={{ position: 'absolute', left: 114 * u, bottom: 8 * u }} /> : null}
      <View style={{ gap: 4 * u, alignItems: 'center' }}>
        {lesson === undefined ? null : <Button label={`Training ${lesson + 1} of 3`} onPress={onLesson} w={270}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}><Word word="training" text="Training" h={44} maxW={130} /><T size={30} color={GOLD} shade>{`${lesson + 1}/3`}</T></View>
        </Button>}
        <View style={{ flexDirection: 'row', gap: 6 * u }}>
          <Button label="Arena duel" testID="duel" onPress={onDuel} w={plate} art={SKIN['btn-wide-green']} />
          <Button label="Kingdom map" testID="kingdoms" onPress={onKingdoms} w={plate} art={SKIN['btn-wide-blue']} />
        </View>
        <T size={26} shade style={{ marginBottom: 6 * u }}>Duel a rival with your deck, or travel the realms</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: (plate * 2 + 6) * u, justifyContent: 'space-between', rowGap: 8 * u, marginBottom: 8 * u }}>
          <Plate w={plate} mode="mode-campaign" label="Campaign" note="Win levels, stars and gear" onPress={onCampaign} />
          <Plate w={plate} mode="mode-battle" label="Battle" note="Hold five lanes for 12 waves" onPress={() => onPlay('campaign')} />
          <Plate w={plate} mode="mode-infinite" label="Infinite war" note="How many waves can you last?" onPress={() => onPlay('infinite')} />
          <Plate w={plate} mode="mode-zombie" label="Zombie mode" note="The fallen rise. Last until dawn" onPress={() => onPlay('zombie')} />
          <View style={{ width: '100%', alignItems: 'center' }}><Plate w={plate} mode="mode-team-deathmatch" label="Team deathmatch" note="Green against red. First to 50" onPress={onClash} /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 2 * u }}>
          <Button label="Team" word="team" onPress={onTeam} w={three} />
          <Button label="Cards" word="cards" onPress={onCards} w={three} art={SKIN['btn-wide-blue']} />
          <Button label="Decks" testID="decks" onPress={onDecks} w={three} />
        </View>
        <View style={{ flexDirection: 'row', gap: 2 * u }}>
          <Button label="Packs" testID="packs" onPress={onPacks} w={three} art={SKIN['btn-wide-blue']} />
          <Button label="Friends" testID="online" onPress={onOnline} w={three} />
          <Button label="Shop" word="shop" onPress={onShop} w={three} art={SKIN['btn-wide-red']} />
        </View>
      </View>
    </View>
  );
}

function Plate({ w, mode, label, note, onPress }: { w: number; mode: 'mode-campaign' | 'mode-battle' | 'mode-infinite' | 'mode-zombie' | 'mode-team-deathmatch'; label: string; note: string; onPress: () => void }) {
  const { u } = useStage();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <Live name={mode} w={w} />
      <T size={24} bold={false} shade>{note}</T>
    </Pressable>
  );
}
