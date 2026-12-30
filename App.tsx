import { SairaCondensed_600SemiBold } from '@expo-google-fonts/saira-condensed/600SemiBold';
import { SairaCondensed_800ExtraBold } from '@expo-google-fonts/saira-condensed/800ExtraBold';
import { useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PRELOAD, SKIN } from './src/art';
import { playSfx, setMuted } from './src/audio/sfx';
import type { Mode } from './src/game/engine';
import { BattleScreen } from './src/ui/BattleScreen';
import { CardsScreen } from './src/ui/CardsScreen';
import { Prewarm } from './src/ui/Sprite';
import { StageView } from './src/ui/stage';
import { TitleScreen } from './src/ui/TitleScreen';

export default function App() {
  const [fonts, fontError] = useFonts({ SairaCondensed_600SemiBold, SairaCondensed_800ExtraBold });
  const [images, imageError] = useAssets(PRELOAD);
  const [game, setGame] = useState<{ mode: Mode; round: number } | null>(null);
  const [cards, setCards] = useState(false);
  const [mute, setMute] = useState(false);

  useEffect(() => {
    // Best effort: where the system ignores the lock, StageView turns the game itself.
    if (Platform.OS !== 'web') ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  if (!(fonts || fontError) || !(images || imageError)) return <View style={{ flex: 1, backgroundColor: '#26380f' }} />;

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <Prewarm />
      <StageView
        backdrop={({ w, h, u }) => {
          // Runs past the stage on both sides so notches and wide screens are covered.
          // Its fence ends just above the lawn.
          const bh = h * u * 1.08, bw = Math.max((bh * 1600) / 720, w * u * 1.2);
          return <Image source={SKIN.background} resizeMode="stretch" style={{ position: 'absolute', height: bh, width: bw, left: (w * u - bw) / 2, top: -44 * u }} />;
        }}
      >
        {game ? (
          <BattleScreen
            key={game.round}
            mode={game.mode}
            muted={mute}
            onMute={() => { setMuted(!mute); setMute(!mute); }}
            onRestart={() => setGame({ mode: game.mode, round: game.round + 1 })}
            onQuit={() => setGame(null)}
          />
        ) : cards ? (
          <CardsScreen onBack={() => { playSfx('ui_close'); setCards(false); }} />
        ) : (
          <TitleScreen onCards={() => { playSfx('ui_open'); setCards(true); }} onPlay={(mode) => { playSfx('ui_confirm'); setGame({ mode, round: 0 }); }} />
        )}
      </StageView>
    </SafeAreaProvider>
  );
}
