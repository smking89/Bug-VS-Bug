import { SairaCondensed_600SemiBold } from '@expo-google-fonts/saira-condensed/600SemiBold';
import { SairaCondensed_800ExtraBold } from '@expo-google-fonts/saira-condensed/800ExtraBold';
import { useAssets } from 'expo-asset';
import { useFonts } from 'expo-font';
import { NavigationBar, setVisibilityAsync } from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Image, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BOARD_ART, PRELOAD, SKIN } from './src/art';
import { playSfx, readySound, setMuted, setVolumes } from './src/audio/sfx';
import type { Mode } from './src/game/engine';
import type { UnitId } from './src/game/data';
import { LESSONS } from './src/game/lessons';
import { SoundCheck } from './src/ui/SoundCheck';
import { loadSave, updateSave, useSave } from './src/save';
import { BagScreen } from './src/ui/BagScreen';
import { ClashScreen } from './src/ui/ClashScreen';
import { BattleScreen } from './src/ui/BattleScreen';
import { CardsScreen } from './src/ui/CardsScreen';
import { DeckScreen } from './src/ui/deck/DeckScreen';
import { Rewards } from './src/ui/rewards/Rewards';
import { NameScreen } from './src/ui/Guide';
import { LEVELS } from './src/game/campaign';
import { type MapFight, type Outcome, REALMS, type Report, reportOf } from './src/game/kingdoms';
import { KingdomScreen } from './src/ui/kingdom/KingdomScreen';
import { settleFight } from './src/ui/kingdom/travel';
import { LevelScreen } from './src/ui/LevelScreen';
import { LoadingScreen } from './src/ui/LoadingScreen';
import { SettingsScreen } from './src/ui/SettingsScreen';
import { ShopScreen } from './src/ui/ShopScreen';
import { Prewarm } from './src/ui/Sprite';
import { StageView } from './src/ui/stage';
import { TEST_TOOLS } from './src/testing';
import { mark } from './src/ui/speedLog';
import { loadThings } from './src/testkit';
import { recallSpeedOn, SpeedLine, TestTools } from './src/ui/TestTools';
import { HomeScreen } from './src/ui/home/HomeScreen';
import { PassScreen } from './src/ui/pass/PassScreen';
import { connect } from './src/online/account';
import { GiftNotice } from './src/ui/online/Gifts';
import { OnlineScreen } from './src/ui/online/OnlineScreen';
import { ArenaDuel } from './src/ui/arena/ArenaDuel';
import { FortressScreen } from './src/ui/fortress/FortressScreen';
import { arenaFort, rivalFort, type Spoils } from './src/game/fortress';
import { FortNews } from './src/ui/fortress/FortNews';
import { DECKS, kindOf } from './src/game/arena';
import { deckReady } from './src/game/decks';
import { chosenDeck, fortBattled, getSave, passBattled, setFormation } from './src/save';
import { giveRewards } from './src/ui/rewards/give';
import { wonBattle } from './src/online/account';

/** Coins for an arena duel. Claude's numbers. */
const DUEL_COINS = { won: 120, lost: 25 };
/** How hard a map fight is, from 1 to 5: later realms and bosses are worth more to the fortress. */
const worthOf = (at: MapFight) => (at.kind === 'boss' ? 3 : at.kind === 'battle' ? 1 : 2) + Math.min(2, Math.floor(Math.max(0, REALMS.findIndex((x) => x.id === at.realm)) / 2));

export default function App() {
  const [fonts, fontError] = useFonts({ SairaCondensed_600SemiBold, SairaCondensed_800ExtraBold });
  const [images, imageError] = useAssets(PRELOAD);
  const [game, setGame] = useState<{ mode: Mode; round: number; lesson?: number; /** A campaign level, from 1. */ level?: number } | null>(null);
  const [tuning, setTuning] = useState(false);
  const [tools, setTools] = useState(false);
  const [shop, setShop] = useState(false);
  const [naming, setNaming] = useState(false);
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);
  const [cards, setCards] = useState(false);
  const [online, setOnline] = useState<'packs' | 'friends' | null>(null);
  /** Deck building for the arena duel. */
  const [decks, setDecks] = useState(false);
  /** The Kingdom Pass. */
  const [passOpen, setPassOpen] = useState(false);
  /** The fortress. */
  const [fortOpen, setFortOpen] = useState(false);
  /** The arena duel against the computer: the main way to play. */
  const [duel, setDuel] = useState(false);
  /** Open to pick bugs, and for which battle, if one was chosen. */
  const [picking, setPicking] = useState<{ mode?: Mode; level?: number; clash?: boolean } | null>(null);
  /** Team deathmatch: which match this is, counted from the first. */
  const [match, setMatch] = useState<number | null>(null);
  const [levels, setLevels] = useState(false);
  /** The travel map, the fight chosen on it, and what the last one ended in. */
  const [kingdom, setKingdom] = useState(false);
  const [fight, setFight] = useState<{ at: MapFight; round: number } | null>(null);
  const [mapNews, setMapNews] = useState<Outcome | null>(null);
  // A map fight is a duel in the stump arena against the stop's own army.
  const mapRival = useMemo(() => (fight ? { deck: { name: fight.at.name, creatures: fight.at.army }, leader: fight.at.leader, strength: fight.at.strength, name: kindOf(fight.at.leader)?.name.replace(/^The /, '') } : undefined), [fight?.at]);
  const endFight = useCallback((how: boolean | Report) => { if (fight) { passBattled({ won: typeof how === 'boolean' ? how : how.won, map: true }); setMapNews(settleFight(fight.at, how)); } setFight(null); }, [fight]);
  const { team, name, lessons, board, settings } = useSave();
  // What the fortress brings into a duel: the rival's is worth the same, so gear never decides a match by itself.
  const inDuel = duel || !!fight;
  const fort = useMemo(() => { if (!inDuel) return undefined; const d = chosenDeck(), mine = arenaFort(getSave().fortress, deckReady(d) ? d.creatures : DECKS.stampede.creatures); return { you: mine, foe: rivalFort(mine, fight ? worthOf(fight.at) : undefined) }; }, [inDuel, fight]);
  /** What the last battle left for the fortress, shown for a moment. */
  const [spoils, setSpoils] = useState<Spoils | null>(null);
  useEffect(() => { if (!spoils) return; const t = setTimeout(() => setSpoils(null), 6000); return () => clearTimeout(t); }, [spoils]);
  const fortAfter = (won: boolean, worth = 1) => { const d = chosenDeck(); setSpoils(fortBattled({ won, worth, creatures: deckReady(d) ? d.creatures : DECKS.stampede.creatures })); };
  useEffect(() => setVolumes(settings.music, settings.effects), [settings.music, settings.effects]);
  const setTeam = useCallback((t: UnitId[]) => updateSave({ team: t }), []);
  const loaded = useCallback(() => setReady(true), []);
  const [hearing, setHearing] = useState(false);
  const [mute, setMute] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' && saved) ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, [settings.layout, saved]);

  useEffect(() => {
    // Android shows its Back and Home buttons again after a call or another app.
    if (Platform.OS !== 'android') return;
    const back = AppState.addEventListener('change', (now) => { if (now === 'active') setVisibilityAsync('hidden').catch(() => {}); });
    return () => back.remove();
  }, []);
  /** It is night in the battle. */
  const [dark, setDark] = useState(false);
  useEffect(() => { void readySound(); }, []);
  // The account starts once the save is read: a player's first creatures come from it.
  useEffect(() => { if (TEST_TOOLS) recallSpeedOn(); }, []);
  useEffect(() => { loadSave().then(() => { setSaved(true); void connect(); if (TEST_TOOLS) void loadThings(); }); }, []);
  const shown = !!(fonts || fontError) && !!(images || imageError);
  useEffect(() => {
    // The page's own loading picture, in a browser, until the game has drawn its first screen.
    if (shown && Platform.OS === 'web') requestAnimationFrame(() => document.getElementById('boot')?.remove());
  }, [shown]);

  if (!shown) return <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? undefined : '#0a0c08' }} />;

  mark(!ready || !saved ? 'Loading' : duel ? 'Arena' : fight ? 'Map fight' : game ? 'Lawn battle' : match !== null ? 'Team deathmatch' : tools ? 'Test tools' : tuning ? 'Settings' : shop ? 'Shop' : cards ? 'All cards' : decks ? 'Decks' : online ? (online === 'packs' ? 'Packs' : 'Friends') : fortOpen ? 'Fortress' : passOpen ? 'Kingdom Pass' : kingdom ? 'Kingdom map' : picking ? 'Team' : levels ? 'Campaign' : 'Home');
  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <NavigationBar hidden style="light" />
      {ready ? <Prewarm /> : null}
      <StageView
        backdrop={({ w, h, u, up }) => {
          // Runs past the stage on both sides so notches and wide screens are covered.
          // Its fence ends just above the lawn.
          const bh = up ? ((h - 60) * u) / 0.8125 : h * u * 1.08, bw = Math.max((bh * 1600) / 720, w * u * 1.2);
          if (!ready) return <View style={{ position: 'absolute', left: -w * u, top: -h * u, width: w * u * 3, height: h * u * 3, backgroundColor: '#0a0c08' }} />;
          const ground = board ?? (fight ? null : game?.level || picking?.level || levels ? LEVELS[0].board : null);
          return <Image source={(game || fight) && dark ? SKIN.night : (ground && BOARD_ART[ground].background) || SKIN.background} resizeMode="stretch" style={{ position: 'absolute', height: bh, width: bw, left: (w * u - bw) / 2, top: up ? 160 * u - bh * 0.1875 : -44 * u }} />;
        }}
      >
        {!ready || !saved ? <LoadingScreen onDone={loaded} /> : duel ? (
          <ArenaDuel
            deck={deckReady(chosenDeck()) ? chosenDeck() : undefined}
            onQuit={() => { playSfx('ui_close'); setDuel(false); }}
            onFormation={(f) => setFormation(getSave().deck, f)}
            fort={fort}
            onResult={({ won }) => { fortAfter(won); passBattled({ won, duel: true }); giveRewards([{ type: 'coins', n: won ? DUEL_COINS.won : DUEL_COINS.lost }], { big: won }); if (won) void wonBattle('win'); }}
          />
        ) : fight && mapRival ? (
          <ArenaDuel
            key={`map-${fight.round}`} rival={mapRival}
            deck={deckReady(chosenDeck()) ? chosenDeck() : undefined}
            onQuit={(playing) => { playSfx('ui_close'); if (playing) endFight(false); else setFight(null); }}
            onFormation={(f) => setFormation(getSave().deck, f)}
            fort={fort}
            onResult={(r) => { fortAfter(r.won, worthOf(fight.at)); if (r.won) void wonBattle('win'); endFight(reportOf(r)); }}
          />
        ) : game ? (
          <BattleScreen
            lesson={game.lesson === undefined ? undefined : LESSONS[game.lesson]}
            name={name}
            level={game.level === undefined ? undefined : LEVELS[game.level - 1]}
            onLevels={() => { playSfx('ui_open'); setGame(null); setLevels(true); }}
            onNext={() => { playSfx('ui_confirm'); if (game.level) { setGame(null); setPicking({ mode: 'campaign', level: game.level + 1 }); return; } const done = game.lesson! + 1; updateSave({ lessons: Math.max(lessons, done) }); setGame(done < LESSONS.length ? { mode: 'lesson', round: game.round + 1, lesson: done } : null); }}
            onSkip={() => { playSfx('ui_confirm'); updateSave({ lessons: LESSONS.length }); setGame(null); }}
            key={game.round}
            mode={game.mode}
            team={team}
            onTeam={setTeam}
            muted={mute}
            onMute={() => { setMuted(!mute); setMute(!mute); }}
            onRestart={() => setGame({ ...game, round: game.round + 1 })}
            onQuit={() => setGame(null)}
            onNight={setDark}
          />
        ) : match !== null ? (
          <ClashScreen key={match} team={team} onRestart={() => setMatch(match + 1)} onQuit={() => setMatch(null)} />
        ) : naming || !name ? (
          <NameScreen
            now={name}
            onCancel={name ? () => { playSfx('ui_close'); setNaming(false); } : undefined}
            onDone={(n) => { const first = !name; updateSave({ name: n }); setNaming(false); if (first && lessons === 0) setGame({ mode: 'lesson', round: 0, lesson: 0 }); }}
          />
        ) : picking ? (
          <BagScreen
            team={team}
            onSwap={(slot, id) => { const t = [...team]; const other = t.indexOf(id); if (other >= 0) t[other] = t[slot]; t[slot] = id; setTeam(t); }}
            onClose={() => { playSfx('ui_close'); setPicking(null); }}
            onBattle={picking.clash ? () => { playSfx('ui_confirm'); setMatch(0); setPicking(null); } : picking.mode ? () => { playSfx('ui_confirm'); setGame({ mode: picking.mode!, level: picking.level, round: 0 }); setPicking(null); } : undefined}
          />
        ) : kingdom ? (
          <KingdomScreen key={mapNews ? `${mapNews.told}-${mapNews.journey.seed}-${mapNews.journey.at}-${mapNews.journey.hearts}` : 'map'} news={mapNews} onBack={() => { setKingdom(false); setMapNews(null); }} onFight={(at) => { setMapNews(null); setFight({ at, round: 0 }); }} />
        ) : levels ? (
          <LevelScreen onBack={() => { playSfx('ui_close'); setLevels(false); }} onPlay={(level) => { playSfx('ui_confirm'); setPicking({ mode: 'campaign', level }); }} />
        ) : hearing ? (
          <SoundCheck muted={mute} onUnmute={() => { setMuted(false); setMute(false); }} onClose={() => { playSfx('ui_close'); setHearing(false); }} />
        ) : tuning ? (
          <SettingsScreen onClose={() => { playSfx('ui_close'); setTuning(false); }} onSound={() => setHearing(true)} />
        ) : tools ? (
          <TestTools onClose={() => { playSfx('ui_close'); setTools(false); }} />
        ) : shop ? (
          <ShopScreen onClose={() => { playSfx('ui_close'); setShop(false); }} />
        ) : online ? (
          <OnlineScreen part={online} onClose={() => { playSfx('ui_close'); setOnline(null); }} />
        ) : fortOpen ? (
          <FortressScreen onBack={() => { playSfx('ui_close'); setFortOpen(false); }} />
        ) : passOpen ? (
          <PassScreen onBack={() => { playSfx('ui_close'); setPassOpen(false); }} />
        ) : decks ? (
          <DeckScreen onBack={() => { playSfx('ui_close'); setDecks(false); }} />
        ) : cards ? (
          <CardsScreen onBack={() => { playSfx('ui_close'); setCards(false); }} />
        ) : (
          <HomeScreen
            onPass={() => { playSfx('ui_open'); setPassOpen(true); }}
            onFortress={() => { playSfx('ui_open'); setFortOpen(true); }}
            onDuel={() => { playSfx('ui_confirm'); setDuel(true); }}
            onDecks={() => { playSfx('ui_open'); setDecks(true); }}
            onKingdoms={() => { playSfx('ui_confirm'); setKingdom(true); }}
            onCampaign={() => { playSfx('ui_confirm'); setLevels(true); }}
            name={name} lesson={lessons < LESSONS.length ? lessons : undefined}
            onName={() => { playSfx('ui_open'); setNaming(true); }}
            onLesson={() => { playSfx('ui_confirm'); setGame({ mode: 'lesson', round: 0, lesson: lessons }); }}
            onTools={TEST_TOOLS ? () => { playSfx('ui_open'); setTools(true); } : undefined} onSettings={() => { playSfx('ui_open'); setTuning(true); }} onShop={() => { playSfx('ui_open'); setShop(true); }} onCards={() => { playSfx('ui_open'); setCards(true); }} onOnline={() => { playSfx('ui_open'); setOnline('friends'); }} onPacks={() => { playSfx('ui_open'); setOnline('packs'); }} onTeam={() => { playSfx('ui_open'); setPicking({}); }} onClash={() => { playSfx('ui_confirm'); setPicking({ clash: true }); }} onPlay={(mode) => { playSfx('ui_confirm'); setPicking({ mode }); }} />
        )}
        {ready && saved && !game && !fight && match === null ? <GiftNotice /> : null}
        {ready && saved && spoils ? <FortNews spoils={spoils} /> : null}
        {ready && saved ? <Rewards /> : null}
        {TEST_TOOLS ? <SpeedLine /> : null}
      </StageView>
    </SafeAreaProvider>
  );
}
