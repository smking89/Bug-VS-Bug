// Finds out why a device is silent: plays a sound and the music, and says what happened, to read out or send as a picture.
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SKIN } from '../art';
import { checkMusic, checkSound, restartSound, soundState } from '../audio/sfx';
import { VERSION } from '../version';
import { drawnWith } from './Surface';
import { Button, GOLD, SHAPE, SILVER, Skin, T } from './kit';
import { battleSpeed } from './speed';
import { useBack } from './back';
import { useStage } from './stage';

type Test = { ok?: boolean; line: string };
const START: Test = { line: 'Not tried yet' };
const device = () => (Platform.OS === 'web' ? (navigator.userAgent.match(/(Firefox|Edg|OPR|Chrome|Safari)\/[\d]+/)?.[0] ?? 'Browser').replace('/', ' ') : `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`);

export function SoundCheck({ muted, onUnmute, onClose }: { muted: boolean; onUnmute: () => void; onClose: () => void }) {
  const { u, w } = useStage();
  useBack(onClose);
  const [short, setShort] = useState(START);
  const [music, setMusic] = useState(START);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(soundState);
  useEffect(() => { const id = setInterval(() => setNow(soundState()), 700); return () => clearInterval(id); }, []);
  const run = async (test: () => Promise<Test>, show: (t: Test) => void) => { setBusy(true); show({ line: 'Playing now, listen' }); show(await test()); setBusy(false); };
  const tried = short.ok !== undefined || music.ok !== undefined;
  const fine = short.ok !== false && music.ok !== false;
  const rows: [string, string, string?][] = [
    ['Version', `${VERSION}, ${device()}`],
    ['Game sound', muted ? 'Off' : 'On', muted ? '#ff7a63' : undefined],
    ['Sound system', now.system],
    ['Short sound', short.line, short.ok === false ? '#ff7a63' : short.ok ? '#8dff4a' : undefined],
    ['Music', music.line, music.ok === false ? '#ff7a63' : music.ok ? '#8dff4a' : undefined],
    ['Last battle', `${battleSpeed()}. ${drawnWith()}`],
    ['Last problem', now.trouble || 'None', now.trouble ? '#ff7a63' : undefined],
  ];
  const help = !tried ? 'Press both test buttons and listen.'
    : !fine ? 'Send a picture of this screen to get it fixed.'
      : Platform.OS === 'web' ? 'Heard nothing? The game is sending sound. Check that this tab isn\'t muted and which speaker the computer uses.'
        : 'Heard nothing? The game is playing. Press volume up while a test plays, since media has its own volume.';
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: -400 * u, right: -400 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#050604d0', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 880 * u, height: (880 / SHAPE.dialog) * u, transform: [{ scale: Math.min(1, (w - 8) / 880) }] }}>
        <Skin art={SKIN['panel-dialog']}>
          <View style={{ flex: 1, alignItems: 'center', paddingTop: 200 * u, paddingHorizontal: 76 * u, gap: 2 * u }}>
            <T size={38} color={GOLD} shade>SOUND AND SPEED CHECK</T>
            {rows.map(([name, value, color]) => (
              <View key={name} style={{ flexDirection: 'row', width: '100%', gap: 14 * u }}>
                <View style={{ width: 190 * u }}><T size={23} color={SILVER} bold={false} lines={1}>{name}</T></View>
                <View style={{ flex: 1 }}><T size={23} color={color} lines={name.startsWith('Last') ? 2 : 1}>{value}</T></View>
              </View>
            ))}
            <T size={21} color={GOLD} bold={false} lines={2} style={{ textAlign: 'center', marginTop: 4 * u }}>{help}</T>
            <View style={{ flexDirection: 'row', marginTop: 4 * u }}>
              <Button label="Test sound" onPress={() => run(checkSound, setShort)} disabled={busy} w={180} />
              <Button label="Test music" onPress={() => run(checkMusic, setMusic)} disabled={busy} w={180} />
              {muted ? <Button label="Turn on" onPress={onUnmute} w={180} art={SKIN['btn-wide-blue']} />
                : <Button label="Restart" onPress={async () => { await restartSound(); setShort(START); setMusic(START); }} disabled={busy} w={180} art={SKIN['btn-wide-blue']} />}
              <Button label="Back" onPress={onClose} w={180} art={SKIN['btn-wide-red']} />
            </View>
          </View>
        </Skin>
      </View>
    </View>
  );
}
