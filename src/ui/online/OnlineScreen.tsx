// Packs, friends and trading, and the player's account. Everything here asks the server; nothing is decided on the device.
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { type CardArt, CARDS, SKIN } from '../../art';
import { playSfx } from '../../audio/sfx';
import {
  acceptFriend, askFriend, cancelTrade, type Card, claim, confirmTrade, connect, deleteAccount, FINISH_NAME, type Friend, friendCards, friends as fetchFriends,
  makeRecoveryCode, offerCards, type Opened, openPack, refresh, removeFriend, seeTrade, startTrade, type Trade, useOnline, useRecoveryCode, WORDS, wordsFor, worthOf,
} from '../../online/account';
import { call } from '../../online/server';
import { TEST_TOOLS } from '../../testing';
import { useBack } from '../back';
import { Button, GOLD, Head, headOf, STEEL, T } from '../kit';
import { CARD_RATIO } from '../LivingCard';
import { useStage } from '../stage';
import { GiveTab } from './Gifts';
import { TestCards } from './TestCards';
import { PackOpening } from '../packs/PackOpening';
import type { PackId } from '../../game/packs';

const ART = new Map<string, CardArt>(CARDS.map((c) => [`${c.id}:${c.stage}`, c]));
const PACKS = [['mini', 'Mini Pack', '3 cards'], ['booster', 'Booster Pack', '5 cards'], ['jumbo', 'Jumbo Pack', '10 cards'], ['box', 'Booster Box', '10 boosters']] as const;
const TABS = [['packs', 'Packs'], ['friends', 'Friends'], ['account', 'Account']] as const;
type Tab = (typeof TABS)[number][0] | 'give';
const FOOT = 58;
/** "ABCD-EFGH" */
const spaced = (code: string) => code.replace(/(.{4})(?=.)/g, '$1-');

/** One card, small: its painting, and what is special about it. */
export function Mini({ card, w, onPress, picked, testID }: { card: Card; w: number; onPress?: () => void; picked?: boolean; testID?: string }) {
  const { u } = useStage(), art = ART.get(`${card.creature}:${card.stage}`) ?? ART.get(`${card.creature}:1`);
  const words = [card.fresh ? 'New' : '', FINISH_NAME[card.finish], picked ? 'In the trade' : ''].filter(Boolean).join(' · ');
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${art?.name ?? card.creature}, ${card.rarity}${words ? `, ${words}` : ''}`}
      style={({ pressed }) => ({ width: w * u, alignItems: 'center', paddingBottom: 4 * u, opacity: picked ? 0.45 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {art ? <Image source={art.image} resizeMode="contain" fadeDuration={0} style={{ width: w * 0.94 * u, height: (w * 0.94 * u) / CARD_RATIO }} />
        : <View style={{ width: w * 0.94 * u, height: (w * 0.94 * u) / CARD_RATIO, alignItems: 'center', justifyContent: 'center', backgroundColor: '#15130f' }}><T size={w * 0.12} lines={2} style={{ textAlign: 'center' }}>{card.creature}</T><T size={w * 0.16} color={GOLD}>{card.rarity}</T></View>}
      <T size={Math.max(17, w * 0.13)} fit color={GOLD} shade lines={1}>{words ? words.toUpperCase() : ' '}</T>
    </Pressable>
  );
}

function Field({ value, onChange, onDone, label, w, most }: { value: string; onChange: (v: string) => void; onDone: () => void; label: string; w: number; most: number }) {
  const { u } = useStage();
  return (
    <TextInput
      value={value} onChangeText={(v) => onChange(v.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} onSubmitEditing={onDone} maxLength={most} autoCorrect={false} autoCapitalize="characters" returnKeyType="done" allowFontScaling={false}
      accessibilityLabel={label} placeholder={label} placeholderTextColor="#8d8a80"
      style={[{ width: w * u, height: 62 * u, paddingHorizontal: 12 * u, paddingVertical: 0, color: '#fff', backgroundColor: '#000', borderRadius: 8 * u, fontFamily: 'SairaCondensed_800ExtraBold', fontSize: 30 * u }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
    />
  );
}

export function OnlineScreen({ onClose, part }: { onClose: () => void; /** Which title button opened it: packs alone, or friends with trading and the account. */ part: 'packs' | 'friends' }) {
  const stage = useStage(), { u, w, h, up } = stage;
  const online = useOnline(), { account, cards } = online;
  const [tab, setTab] = useState<Tab>(part);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [trade, setTrade] = useState<Trade | null>(null);
  const [testing, setTesting] = useState(false);
  /** A pack the server has just opened, while its cards are being turned. */
  const [show, setShow] = useState<{ size: PackId; opened: Opened } | null>(null);
  useBack(trade ? () => setTrade(null) : onClose);
  useEffect(() => { void refresh(); }, []);
  /** Asks the server, and says in the bottom line what came of it. */
  const ask = useCallback(async (does: () => Promise<string | void>, sound = 'ui_confirm') => {
    setBusy(true);
    try { const said = await does(); setNote(said ?? ''); playSfx(sound); } catch (e) { setNote(wordsFor(e)); playSfx('place_denied'); }
    setBusy(false);
  }, []);
  const bodyH = h - headOf(stage) - FOOT;
  const col = up ? w - 40 : Math.min(470, w * 0.36);

  const body = online.state !== 'on' || !account ? (
    <View style={{ height: bodyH * u, alignItems: 'center', justifyContent: 'center', gap: 14 * u }}>
      <T size={34} shade style={{ textAlign: 'center' }}>{online.state === 'starting' ? 'Connecting…' : WORDS[online.why ?? ''] ?? WORDS.offline}</T>
      {online.state === 'off' ? <Button label={online.why === 'deleted' ? 'Start a new account' : 'Try again'} onPress={() => void connect()} w={300} art={SKIN['btn-wide-blue']} /> : null}
      <T size={24} bold={false} color={STEEL}>Battles work without a connection.</T>
    </View>
  ) : trade ? <TradeView trade={trade} cards={cards} onTrade={setTrade} ask={ask} busy={busy} h={bodyH} left={account.tradesLeft} />
    : tab === 'packs' ? <Packs col={col} h={bodyH} ask={ask} busy={busy} onOpened={(size, opened) => setShow({ size, opened })} />
    : tab === 'friends' ? <Friends col={col} h={bodyH} ask={ask} busy={busy} onTrade={setTrade} />
    : tab === 'give' ? <GiveTab col={col} h={bodyH} ask={ask} busy={busy} />
    : <AccountTab h={bodyH} ask={ask} busy={busy} />;

  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604d8' }} />
      <Head
        left={<Button label="Back" onPress={trade ? () => { playSfx('ui_close'); setTrade(null); } : onClose} w={200} art={SKIN['btn-wide-red']} />}
        title={trade ? <T size={40} color={GOLD} shade lines={1}>{`TRADE WITH ${trade.friend.name.toUpperCase()}`}</T> : part === 'packs' ? <T size={44} color={GOLD} shade lines={1}>PACKS</T> : undefined}
        tabs={trade || part === 'packs' ? undefined : (account?.owner ? [...TABS, ['give', 'Give'] as const] : TABS).filter(([id]) => id !== 'packs').map(([id, label]) => (
          <Button key={id} label={id === 'friends' && account && account.requests + account.trades ? `${label} (${account.requests + account.trades})` : label} testID={`tab-${id}`}
            onPress={() => { playSfx('ui_confirm'); setTab(id); setNote(''); }} w={account?.owner ? (up ? 170 : 200) : up ? 216 : 236} art={SKIN[tab === id ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: tab === id ? 1 : 0.75 }} />
        ))}
        right={<View style={{ width: 200 * u, alignItems: 'flex-end' }}>{TEST_TOOLS ? <Button label="Test packs" testID="test-packs" onPress={() => { playSfx('ui_open'); setTesting(true); }} w={200} art={SKIN['btn-wide-red']} /> : account ? <T size={28} color={GOLD} shade>{`${cards.length} CARDS`}</T> : null}</View>}
      />
      {body}
      <View style={{ height: FOOT * u, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 * u }}><T size={27} shade lines={2} style={{ textAlign: 'center' }}>{note}</T></View>
      {show ? <PackOpening size={show.size} packs={show.opened.packs} onDone={() => setShow(null)} /> : null}
      {testing ? <TestCards onClose={() => { playSfx('ui_close'); setTesting(false); }} /> : null}
    </View>
  );
}

type Ask = (does: () => Promise<string | void>, sound?: string) => Promise<void>;
const Title = ({ children }: { children: ReactNode }) => <T size={30} color={GOLD} shade>{children}</T>;
const Small = ({ children }: { children: ReactNode }) => <T size={23} bold={false} color={STEEL}>{children}</T>;

function Packs({ col, h, ask, busy, onOpened }: { col: number; h: number; ask: Ask; busy: boolean; onOpened: (size: PackId, opened: Opened) => void }) {
  const { u, w, up } = useStage(), { account } = useOnline();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [odds, setOdds] = useState<string[] | null>(null);
  const open = (pack: PackId) => ask(async () => {
    const got = await openPack(pack);
    setOpened(got);
    onOpened(pack, got);
    const best = got.packs.reduce((a, p) => (['N', 'R', 'SR', 'SSR', 'UR'].indexOf(p.best) > ['N', 'R', 'SR', 'SSR', 'UR'].indexOf(a) ? p.best : a), 'N' as string);
    return got.packs.some((p) => p.god) ? 'A God Pack!' : `Your best card: ${best}.`;
  }, 'card_select');
  const get = (reward: string, said: string) => ask(async () => ((await claim(reward)).pack ? said : 'Nothing to collect right now.'));
  const showOdds = () => ask(async () => {
    const list = await call<{ slots: Record<string, Record<string, number>>; specialPercent: number; packs: { id: string; godPercent: number; luckAfter: number | null }[] }>('pack_list');
    const line = (slot: string) => Object.entries(list.slots[slot] ?? {}).map(([r, p]) => `${r} ${p}%`).join(', ');
    const booster = list.packs.find((p) => p.id === 'booster');
    setOdds([`Booster: three N cards, then one card with ${line('good')}, and one with ${line('last')}.`, `Special looks (foil, full art, glass): ${list.specialPercent}% of cards.`,
      `God Pack, all SSR and UR: ${booster?.godPercent}% of boosters. An SSR or better at the latest in booster ${booster?.luckAfter}.`, 'No creature comes twice in one pack.']);
  });
  const shown = opened?.packs.flatMap((p) => p.cards) ?? [];
  const cardW = up ? (w - 40) / 4 : Math.min(190, (w - col - 60) / (shown.length > 5 ? 6 : 5));
  if (!account) return null;
  return (
    <View style={{ height: h * u, flexDirection: up ? 'column' : 'row', paddingHorizontal: 20 * u, gap: 16 * u }}>
      <View style={{ width: col * u, gap: 6 * u }}>
        {PACKS.map(([id, name, holds]) => {
          const have = account.packs[id] ?? 0;
          return (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View><Title>{`${name.toUpperCase()}  ×${have}`}</Title><Small>{holds}</Small></View>
              <Button label="Open" testID={`open-${id}`} onPress={() => void open(id)} disabled={busy || !have} w={170} style={{ opacity: have ? 1 : 0.45 }} />
            </View>
          );
        })}
        <Small>{`An SSR or better within ${account.luckIn} ${account.luckIn === 1 ? 'booster' : 'boosters'}.`}</Small>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Button label="Free daily pack" testID="daily" onPress={() => void get('daily', 'A Mini Pack for today!')} disabled={busy || !account.dailyReady} w={230} art={SKIN['btn-wide-blue']} style={{ opacity: account.dailyReady ? 1 : 0.45 }} />
          <Button label="The odds" onPress={() => void (odds ? setOdds(null) : showOdds())} disabled={busy} w={190} art={SKIN['btn-wide-blue']} />
          {TEST_TOOLS ? <Button label="Test: booster" testID="test-booster" onPress={() => void get('test', 'A booster to try out.')} disabled={busy} w={220} art={SKIN['btn-wide-red']} /> : null}
          {TEST_TOOLS ? <Button label="Test: box" testID="test-box" onPress={() => void get('test-box', 'A box to try out.')} disabled={busy} w={190} art={SKIN['btn-wide-red']} /> : null}
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingBottom: 12 * u }}>
        {odds ? <View style={{ gap: 8 * u, padding: 10 * u }}>{odds.map((o) => <T key={o} size={26} bold={false}>{o}</T>)}</View>
          : shown.length ? shown.map((c) => <Mini key={c.id} card={c} w={cardW} testID={`got-${c.rarity}`} />)
          : <View style={{ padding: 30 * u, gap: 8 * u, alignItems: 'center' }}><T size={32} shade>Open a pack to see its cards here.</T><Small>Packs come from winning battles, and one Mini Pack is free every day.</Small><Small>The server opens every pack, so the cards are fair for everybody.</Small></View>}
      </ScrollView>
    </View>
  );
}

function Friends({ col, h, ask, busy, onTrade }: { col: number; h: number; ask: Ask; busy: boolean; onTrade: (t: Trade) => void }) {
  const { u, up } = useStage(), { account } = useOnline();
  const [list, setList] = useState<Friend[]>([]);
  const [code, setCode] = useState('');
  const [sure, setSure] = useState<string | null>(null);
  const load = useCallback(async () => { setList(await fetchFriends()); void refresh(); }, []);
  useEffect(() => { void load().catch(() => {}); const again = setInterval(() => void load().catch(() => {}), 8000); return () => clearInterval(again); }, [load]);
  if (!account) return null;
  const add = () => ask(async () => { const said = await askFriend(code); setCode(''); await load(); return said === 'friends' ? 'You are friends now!' : 'Asked. They will see it under Friends.'; });
  const wait = account.tradesFrom ? `You can trade from ${new Date(account.tradesFrom).toLocaleDateString()}.` : `Trades left today: ${account.tradesLeft}.`;
  return (
    <View style={{ height: h * u, flexDirection: up ? 'column' : 'row', paddingHorizontal: 20 * u, gap: 20 * u }}>
      <View style={{ width: col * u, gap: 6 * u }}>
        <Title>YOUR FRIEND CODE</Title>
        <View testID="my-code"><T size={56} shade style={{ letterSpacing: 2 * u }}>{spaced(account.friendCode)}</T></View>
        <Small>Give it to a friend. They type it in here, and you say yes.</Small>
        <View style={{ height: 8 * u }} />
        <Title>ADD A FRIEND</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
          <Field value={code} onChange={setCode} onDone={() => void add()} label="Their friend code" w={col - 180} most={9} />
          <Button label="Add" testID="add-friend" onPress={() => void add()} disabled={busy || code.replace(/-/g, '').length < 8} w={170} style={{ opacity: code.replace(/-/g, '').length < 8 ? 0.5 : 1 }} />
        </View>
        <Small>{wait}</Small>
        <Small>Same rarity for same rarity. Starter cards and evolved creatures stay with you.</Small>
      </View>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {list.length ? list.map((f) => (
          <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 * u }}>
            <View style={{ flex: 1 }}><T size={32} shade lines={1}>{f.name || 'No name yet'}</T><Small>{f.state === 'friend' ? (f.trade ? 'A trade is open' : 'Friend') : f.state === 'asks' ? 'Wants to be your friend' : 'Waiting for their yes'}</Small></View>
            {f.state === 'asks' ? <Button label="Accept" testID="accept" onPress={() => void ask(async () => { await acceptFriend(f.id); await load(); return `You and ${f.name} are friends now!`; })} disabled={busy} w={180} /> : null}
            {f.state === 'friend' ? <Button label="Trade" testID="trade" onPress={() => void ask(async () => onTrade(f.trade ? await seeTrade(f.trade) : await startTrade(f.id)))} disabled={busy} w={180} /> : null}
            <Button label={sure === f.id ? 'Sure?' : f.state === 'friend' ? 'Remove' : 'No'} onPress={() => (sure === f.id ? void ask(async () => { await removeFriend(f.id); setSure(null); await load(); }) : setSure(f.id))} disabled={busy} w={160} art={SKIN['btn-wide-red']} />
          </View>
        )) : <View style={{ padding: 30 * u, alignItems: 'center' }}><T size={32} shade>No friends yet.</T><Small>Swap friend codes with someone who plays.</Small></View>}
      </ScrollView>
    </View>
  );
}

function TradeView({ trade, cards, onTrade, ask, busy, h, left }: { trade: Trade; cards: Card[]; onTrade: (t: Trade | null) => void; ask: Ask; busy: boolean; h: number; left: number }) {
  const { u, w, up } = useStage();
  const [theirs, setTheirs] = useState<Card[] | null>(null);
  const [looking, setLooking] = useState(false);
  const id = trade.id, open = trade.state === 'open';
  // The other player's changes arrive by asking again every few seconds.
  const last = useRef(trade);
  last.current = trade;
  useEffect(() => {
    if (!open) return;
    const again = setInterval(() => { seeTrade(id).then((t) => { if (t.version !== last.current.version || t.state !== last.current.state || t.theirYes !== last.current.theirYes) { onTrade(t); if (t.state === 'done') { playSfx('victory'); void refresh(); } } }, () => {}); }, 2500);
    return () => clearInterval(again);
  }, [id, open, onTrade]);
  useEffect(() => { friendCards(trade.friend.id).then(setTheirs, () => {}); }, [trade.friend.id, trade.state]);
  const mine = useMemo(() => cards.filter((c) => c.tradable), [cards]);
  const offered = new Set(trade.mine.map((c) => c.id));
  const toggle = (c: Card) => ask(async () => onTrade(await offerCards(id, offered.has(c.id) ? [...offered].filter((x) => x !== c.id) : [...offered, c.id])), 'card_select');
  const fair = trade.mine.length > 0 && worthOf(trade.mine) === worthOf(trade.theirs);
  const status = trade.state === 'done' ? 'Traded! The cards are yours.' : trade.state === 'cancelled' ? 'This trade was called off.'
    : !trade.mine.length ? 'Tap cards below to offer them.' : !fair ? `You give ${worthOf(trade.mine) || 'nothing'}. You get ${worthOf(trade.theirs) || 'nothing'}. Both sides must match.`
    : trade.myYes ? `Waiting for ${trade.friend.name} to confirm.` : trade.theirYes ? `${trade.friend.name} has confirmed. Your turn.` : 'A fair trade. Both of you confirm to swap.';
  const cardW = up ? 150 : 124, side = (up ? w - 40 : (w - 60) / 2);
  const sideOf = (title: string, list: Card[], yes: boolean) => (
    <View key={title} style={{ width: side * u, minHeight: (cardW / CARD_RATIO + 70) * u }}>
      <T size={28} color={yes ? '#8fe36a' : GOLD} shade>{`${title}${yes ? '  ✓ CONFIRMED' : ''}`}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{list.length ? list.map((c) => <Mini key={c.id} card={c} w={cardW} />) : <Small>Nothing yet</Small>}</View>
    </View>
  );
  return (
    <View style={{ height: h * u, paddingHorizontal: 20 * u }}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: up ? 'column' : 'row', gap: 20 * u }}>
          {sideOf('YOU GIVE', trade.mine, trade.myYes)}
          {sideOf('YOU GET', trade.theirs, trade.theirYes)}
        </View>
        <View testID="trade-status" style={{ marginVertical: 4 * u }}><T size={28} shade>{status}</T></View>
        {open ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Button label="Confirm" testID="confirm" onPress={() => void ask(async () => { const t = await confirmTrade(id, trade.version); onTrade(t); if (t.state === 'done') { await refresh(); return 'Traded!'; } })} disabled={busy || !fair || trade.myYes} w={230} style={{ opacity: fair && !trade.myYes ? 1 : 0.45 }} />
              <Button label={looking ? 'My cards' : 'Their cards'} onPress={() => { playSfx('ui_confirm'); setLooking(!looking); }} w={230} art={SKIN['btn-wide-blue']} />
              <Button label="Call it off" onPress={() => void ask(async () => { await cancelTrade(id); onTrade(null); })} disabled={busy} w={220} art={SKIN['btn-wide-red']} />
              <Small>{`  Trades left today: ${left}`}</Small>
            </View>
            <T size={26} color={GOLD} shade>{looking ? `WHAT ${trade.friend.name.toUpperCase()} COULD TRADE` : 'YOUR CARDS THAT CAN BE TRADED'}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {looking ? (theirs?.length ? theirs.map((c) => <Mini key={c.id} card={c} w={cardW} />) : <Small>{theirs ? 'They have no cards to trade yet.' : 'Looking…'}</Small>)
                : mine.length ? mine.map((c) => <Mini key={c.id} card={c} w={cardW} picked={offered.has(c.id)} onPress={busy ? undefined : () => void toggle(c)} testID={`mine-${c.rarity}`} />) : <Small>Open packs first: only cards from packs can be traded.</Small>}
            </View>
          </>
        ) : <Button label="Done" testID="trade-done" onPress={() => onTrade(null)} w={230} />}
      </ScrollView>
    </View>
  );
}

function AccountTab({ h, ask, busy }: { h: number; ask: Ask; busy: boolean }) {
  const { u, up } = useStage(), { account } = useOnline();
  const [code, setCode] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [sure, setSure] = useState<'move' | 'delete' | null>(null);
  if (!account) return null;
  const move = () => (sure !== 'move' ? (setSure('move'), undefined) : void ask(async () => { await useRecoveryCode(typed); setTyped(''); setSure(null); return 'Welcome back! Your cards and your saved game are here.'; }));
  return (
    <ScrollView style={{ height: h * u }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 30 * u, gap: 4 * u, alignItems: up ? 'stretch' : 'center' }}>
      <View style={{ width: up ? undefined : 900 * u, gap: 4 * u }}>
        <Title>{`${(account.name || 'PLAYER').toUpperCase()}   ·   FRIEND CODE ${spaced(account.friendCode)}`}</Title>
        <Small>Your cards and your saved game are kept on the server. You need no email and no password.</Small>
        <View style={{ height: 10 * u }} />
        <Title>A NEW PHONE?</Title>
        <Small>{account.hasRecoveryCode ? 'You have made a recovery code. A new one ends the old one.' : 'Make a recovery code and write it down. It brings your account to another phone.'}</Small>
        {code ? <><View testID="recovery-code"><T size={54} shade>{code}</T></View><Small>Shown only this once. Anyone who has it can take your account, so keep it to yourself.</Small></> : <Button label="Make a recovery code" testID="make-code" onPress={() => void ask(async () => setCode(await makeRecoveryCode()))} disabled={busy} w={330} art={SKIN['btn-wide-blue']} />}
        <View style={{ height: 10 * u }} />
        <Title>BRING AN ACCOUNT HERE</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
          <Field value={typed} onChange={(v) => { setTyped(v); setSure(null); }} onDone={move} label="Recovery code" w={420} most={19} />
          <Button label={sure === 'move' ? 'Replace this one?' : 'Bring it here'} testID="use-code" onPress={move} disabled={busy || typed.replace(/-/g, '').length < 16} w={290} style={{ opacity: typed.replace(/-/g, '').length < 16 ? 0.5 : 1 }} />
        </View>
        <Small>The account on this phone now, with its cards, is replaced.</Small>
        <View style={{ height: 10 * u }} />
        <Title>DELETE MY ACCOUNT</Title>
        <Small>Removes your cards, packs, friends and saved game from the server for good.</Small>
        <Button label={sure === 'delete' ? 'Yes, delete it all' : 'Delete account'} onPress={() => (sure === 'delete' ? void ask(async () => { await deleteAccount(); setSure(null); }) : setSure('delete'))} disabled={busy} w={300} art={SKIN['btn-wide-red']} />
      </View>
    </ScrollView>
  );
}
