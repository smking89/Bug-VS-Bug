// Gifts from the game's owner: the owner's Give tab, and the notice a player sees when a gift has arrived.
// The Give tab only shows for the owner, but that is for tidiness: the server refuses everyone else.
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { CARDS, SKIN } from '../../art';
import { playSfx } from '../../audio/sfx';
import { type Finish, FINISH_NAME, findPlayers, type Found, type Gift, giftsGiven, giftWords, give, sawGifts, useOnline } from '../../online/account';
import { Button, GOLD, STEEL, T } from '../kit';
import { useStage } from '../stage';

type Ask = (does: () => Promise<string | void>, sound?: string) => Promise<void>;
const Title = ({ children }: { children: ReactNode }) => <T size={30} color={GOLD} shade>{children}</T>;
const Small = ({ children }: { children: ReactNode }) => <T size={23} bold={false} color={STEEL}>{children}</T>;
const PACKS = [['mini', 'Mini'], ['booster', 'Booster'], ['jumbo', 'Jumbo'], ['box', 'Box']] as const;
const KINDS = [['pack', 'Packs'], ['card', 'A card'], ['coins', 'Coins']] as const;
const FINISHES: Finish[] = ['normal', 'foil', 'full', 'glass'];
const CREATURES = CARDS.filter((c) => c.stage === 1).map((c) => ({ id: c.id, name: c.name, rarity: c.rarity }));

function Box({ value, onChange, onDone, label, w, most, digits }: { value: string; onChange: (v: string) => void; onDone?: () => void; label: string; w: number; most: number; digits?: boolean }) {
  const { u } = useStage();
  return (
    <TextInput
      value={value} onChangeText={(v) => onChange(digits ? v.replace(/[^0-9]/g, '') : v)} onSubmitEditing={onDone} maxLength={most} autoCorrect={false} autoCapitalize="none" returnKeyType="done" allowFontScaling={false}
      keyboardType={digits ? 'number-pad' : 'default'} accessibilityLabel={label} placeholder={label} placeholderTextColor="#8d8a80"
      style={[{ width: w * u, height: 62 * u, paddingHorizontal: 12 * u, paddingVertical: 0, color: '#fff', backgroundColor: '#000', borderRadius: 8 * u, fontFamily: 'SairaCondensed_800ExtraBold', fontSize: 30 * u }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
    />
  );
}
const Pick = ({ label, on, onPress, w = 150, testID }: { label: string; on: boolean; onPress: () => void; w?: number; testID?: string }) =>
  <Button label={label} testID={testID} onPress={() => { playSfx('ui_confirm'); onPress(); }} w={w} art={SKIN[on ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: on ? 1 : 0.7 }} />;

export function GiveTab({ col, h, ask, busy }: { col: number; h: number; ask: Ask; busy: boolean }) {
  const { u, up } = useStage(), { account } = useOnline();
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found[] | null>(null);
  const [to, setTo] = useState<Found | null>(null);
  const [kind, setKind] = useState<Gift['kind']>('pack');
  const [pack, setPack] = useState<string>('booster');
  const [creature, setCreature] = useState('');
  const [named, setNamed] = useState('');
  const [finish, setFinish] = useState<Finish>('normal');
  const [amount, setAmount] = useState('1');
  const [note, setNote] = useState('');
  const [given, setGiven] = useState<Gift[]>([]);
  useEffect(() => { giftsGiven().then(setGiven, () => {}); }, []);
  const fits = useMemo(() => { const n = named.trim().toLowerCase(); return n ? CREATURES.filter((c) => c.name.toLowerCase().includes(n) || c.id.includes(n)).slice(0, 8) : []; }, [named]);
  if (!account?.owner) return null;
  const find = () => ask(async () => { const list = await findPlayers(text); setFound(list); if (list.length === 1) setTo(list[0]); return list.length ? undefined : 'Nobody found. Try their friend code.'; });
  const n = Number(amount) || 0, what = kind === 'pack' ? pack : kind === 'card' ? creature : null, ready = !!to && n > 0 && (kind === 'coins' || !!what);
  const send = () => ask(async () => {
    const g = await give(to!.id, kind, what, n, kind === 'card' ? finish : 'normal', note);
    setGiven((was) => [g, ...was]); setNote('');
    return `Given to ${to!.name || to!.friendCode}: ${giftWords(g)}.`;
  });
  return (
    <View style={{ height: h * u, flexDirection: up ? 'column' : 'row', paddingHorizontal: 20 * u, gap: 20 * u }}>
      <View style={{ width: col * u, gap: 6 * u }}>
        <Title>FIND A PLAYER</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
          <Box value={text} onChange={setText} onDone={() => void find()} label="Name or friend code" w={col - 180} most={24} />
          <Button label="Find" testID="find-player" onPress={() => void find()} disabled={busy || !text.trim()} w={170} style={{ opacity: text.trim() ? 1 : 0.5 }} />
        </View>
        <Button label="Myself" testID="give-myself" onPress={() => { playSfx('ui_confirm'); setTo({ id: account.id, name: account.name, friendCode: account.friendCode, seenAt: '', cards: 0 }); }} w={200} art={SKIN['btn-wide-blue']} />
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {(found ?? []).map((p) => (
            <Pressable key={p.id} testID="found-player" onPress={() => { playSfx('ui_confirm'); setTo(p); }} accessibilityRole="button" style={{ paddingVertical: 4 * u, opacity: to?.id === p.id ? 1 : 0.75 }}>
              <T size={32} shade lines={1} color={to?.id === p.id ? GOLD : '#fff'}>{p.name || 'No name yet'}</T>
              <Small>{`${p.friendCode.replace(/(.{4})(?=.)/g, '$1-')} · ${p.cards} cards · last seen ${new Date(p.seenAt).toLocaleDateString()}`}</Small>
            </Pressable>
          ))}
          {given.length ? <View style={{ marginTop: 10 * u }}><Title>GIVEN SO FAR</Title>{given.slice(0, 30).map((g) => <Small key={g.id}>{`${new Date(g.at).toLocaleDateString()}  ${g.to || g.toCode}: ${giftWords(g)}${g.taken ? '' : ' (not seen yet)'}`}</Small>)}</View> : null}
        </ScrollView>
      </View>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 * u }}>
        <Title>{to ? `A GIFT FOR ${(to.name || to.friendCode).toUpperCase()}` : 'CHOOSE A PLAYER FIRST'}</Title>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * u }}>{KINDS.map(([id, label]) => <Pick key={id} testID={`gift-${id}`} label={label} on={kind === id} onPress={() => setKind(id)} w={190} />)}</View>
        {kind === 'pack' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * u }}>{PACKS.map(([id, label]) => <Pick key={id} label={label} on={pack === id} onPress={() => setPack(id)} w={170} />)}</View> : null}
        {kind === 'card' ? (
          <>
            <Box value={named} onChange={(v) => { setNamed(v); setCreature(''); }} label="Creature's name" w={420} most={30} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * u }}>{fits.map((c) => <Pick key={c.id} label={`${c.name} ${c.rarity}`} on={creature === c.id} onPress={() => setCreature(c.id)} w={300} />)}</View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * u }}>{FINISHES.map((f) => <Pick key={f} label={FINISH_NAME[f] || 'Plain'} on={finish === f} onPress={() => setFinish(f)} w={160} />)}</View>
          </>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}>
          <Box value={amount} onChange={setAmount} label="How many" w={200} most={7} digits />
          <Small>{kind === 'coins' ? 'coins, at most 1,000,000' : kind === 'pack' ? 'packs, at most 100' : 'copies, at most 20'}</Small>
        </View>
        <Box value={note} onChange={setNote} label="A few words for the player (optional)" w={Math.min(640, up ? col : 640)} most={80} />
        <Button label="Give" testID="give" onPress={() => void send()} disabled={busy || !ready} w={260} style={{ opacity: ready ? 1 : 0.5 }} />
        <Small>Packs and cards are in the player's account at once. They see the gift the next time they open the game.</Small>
      </ScrollView>
    </View>
  );
}

/** Lies over any menu while there is a gift the player has not seen. */
export function GiftNotice() {
  const { u, w, h } = useStage(), { gifts } = useOnline();
  useEffect(() => { if (gifts.length) playSfx('ui_open'); }, [gifts.length]);
  if (!gifts.length) return null;
  return (
    <View accessibilityViewIsModal testID="gift-notice" style={{ position: 'absolute', left: 0, top: 0, width: w * u, height: h * u, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: '#050604d8' }} />
      <View style={{ maxWidth: (w - 60) * u, alignItems: 'center', gap: 8 * u }}>
        <T size={52} color={GOLD} shade>A GIFT FOR YOU!</T>
        {gifts.slice(0, 6).map((g) => <View key={g.id} style={{ alignItems: 'center' }}><T size={36} shade style={{ textAlign: 'center' }}>{giftWords(g)}</T>{g.note ? <Small>{`"${g.note}"`}</Small> : null}</View>)}
        {gifts.length > 6 ? <Small>{`and ${gifts.length - 6} more`}</Small> : null}
        <Small>From the makers of the game. Packs and cards wait under Friends.</Small>
        <Button label="Thanks!" testID="gift-thanks" onPress={() => { playSfx('ui_confirm'); sawGifts(); }} w={260} />
      </View>
    </View>
  );
}
