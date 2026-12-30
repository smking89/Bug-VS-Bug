// Glim, the Nectar Firefly who welcomes new players, asks their name and explains the first battles.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { artOf, SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { type Lesson, LINE_S, type LessonNow } from '../game/lessons';
import { cleanName, NAME_MAX } from '../save';
import { Button, GOLD, Skin, T } from './kit';
import { Sprite, Warm } from './Sprite';
import { useBack } from './back';
import { useStage } from './stage';

const GUIDE = artOf('nectar-firefly', 1);

function useSeconds(running = true) {
  const [t, set] = useState(0);
  useEffect(() => {
    if (!running) return;
    let raf = 0, last = 0, sum = 0, shown = 0;
    const tick = (ms: number) => {
      sum += last ? Math.min(0.1, (ms - last) / 1000) : 0;
      last = ms;
      if (sum - shown > 0.03) { shown = sum; set((v) => v + 0.033); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
  return t;
}

/** The guide next to what they say. The letters appear as they talk. */
export function Speech({ text, w, guide, more }: { text: string; w: number; guide: number; more?: boolean }) {
  const { u } = useStage();
  const t = useSeconds();
  const from = useRef({ text: '', at: 0 });
  if (from.current.text !== text) from.current = { text, at: t };
  const shown = Math.floor((t - from.current.at) * 55);
  useEffect(() => { playSfx('guide_talk'); }, [text]);
  const h = w * 0.4;
  return (
    <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <Warm forms="nectar-firefly:1" />
      {guide ? <View style={{ marginRight: -guide * 0.12 * u, marginBottom: Math.sin(t * 2.2) * 8 * u }}><Sprite art={GUIDE} pose="idle" clock={t} size={guide * u} /></View> : null}
      <View style={{ width: w * u, height: h * u }}>
        <Skin art={SKIN['speech-bubble']}>
          <View style={{ position: 'absolute', left: w * 0.2 * u, top: h * 0.33 * u, width: w * 0.73 * u, height: h * 0.55 * u, justifyContent: 'center' }}>
            {/* The hidden rest of the line holds its place, so words never jump to the next row. */}
            <T size={w * 0.048} bold={false}>{text.slice(0, shown)}<T size={w * 0.048} bold={false} color="transparent">{text.slice(shown)}</T></T>
          </View>
          {more && shown > text.length ? <View style={{ position: 'absolute', right: w * 0.075 * u, bottom: (h * 0.09 + Math.sin(t * 5) * 3) * u }}><Arrow size={16} /></View> : null}
        </Skin>
      </View>
    </View>
  );
}

function Arrow({ size }: { size: number }) {
  const { u } = useStage();
  const tri = (s: number, color: string, top: number) => (
    <View style={{ position: 'absolute', left: (size * 1.5 - s) * u, top: top * u, width: 0, height: 0, borderLeftWidth: s * u, borderRightWidth: s * u, borderTopWidth: s * 1.25 * u, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color }} />
  );
  return <View style={{ width: size * 3 * u, height: size * 1.8 * u }}>{tri(size * 1.4, '#120d06', -size * 0.22)}{tri(size, GOLD, 0)}</View>;
}

const FIRST = ['Thorn', 'Iron', 'Venom', 'Storm', 'Ember', 'Shadow', 'Frost', 'Razor', 'Royal', 'Wild'];
const LAST = ['Mantis', 'Horn', 'Stinger', 'Swarm', 'Beetle', 'Hornet', 'Wing', 'Queen', 'Fang', 'Scarab'];
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

export function NameScreen({ now, onDone, onCancel }: { now: string; onDone: (name: string) => void; onCancel?: () => void }) {
  const { u, up, w: full } = useStage();
  useBack(onCancel);
  const [name, setName] = useState(now);
  const [typing, setTyping] = useState(false);
  const ok = name.trim().length >= 2;
  const w = Math.min(up ? 760 : 650, full - 8), k = w / 1240;
  const finish = () => { if (ok) { playSfx('name_set'); onDone(name.trim()); } };
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#05060480' }} />
      {/* A phone's keyboard covers the lower half, so the field moves up while typing. */}
      <View style={{ alignItems: 'center', transform: [{ translateY: typing && Platform.OS !== 'web' ? -230 * u : 0 }] }}>
        <Speech text={now ? 'A new name? What should the swarm call you from now on?' : 'Welcome to the garden! I am Glim. What should the swarm call you?'} w={up ? 510 : 600} guide={up ? 210 : 250} />
        <View style={{ width: w * u, height: 900 * k * u, marginTop: -16 * u }}>
          <Skin art={SKIN['name-entry']}>
            <TextInput
              value={name} onChangeText={(v) => setName(cleanName(v))} onSubmitEditing={finish} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
              accessibilityLabel="Your name" placeholder="Your name" placeholderTextColor="#8d8a80" maxLength={NAME_MAX} autoCorrect={false} autoCapitalize="words" returnKeyType="done" allowFontScaling={false}
              style={[{
                position: 'absolute', left: 175 * k * u, top: 474 * k * u, width: 890 * k * u, height: 118 * k * u, lineHeight: Platform.OS === 'web' ? 118 * k * u : undefined, textAlign: 'center', textAlignVertical: 'center', color: '#fff',
                fontFamily: 'SairaCondensed_800ExtraBold', fontSize: 40 * u, padding: 0,
              }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            />
            <View style={{ position: 'absolute', left: 0, right: 0, top: 612 * k * u, flexDirection: 'row', justifyContent: 'center', gap: 8 * u }}>
              {onCancel ? <Button label="Back" onPress={onCancel} w={184} art={SKIN['btn-wide-red']} /> : null}
              <Button label="Surprise me" onPress={() => { playSfx('ui_open'); setName(pick(FIRST) + pick(LAST)); }} w={onCancel ? 184 : 230} art={SKIN['btn-wide-blue']} />
              <Button label="That's me!" onPress={finish} disabled={!ok} w={onCancel ? 184 : 230} style={{ opacity: ok ? 1 : 0.5 }} />
            </View>
          </Skin>
        </View>
      </View>
    </View>
  );
}

export type Spot = (at: string) => { x: number; y: number } | null;
/** Walks through a lesson's lines while the battle is played. */
export function Coach({ lesson, name, now, spot, onSkip }: { onSkip: () => void; lesson: Lesson; name: string; now: Omit<LessonNow, 'since'>; spot: Spot }) {
  const { u, w, up, lawn } = useStage();
  const t = useSeconds();
  const [step, setStep] = useState({ i: 0, at: 0 });
  const line = lesson.steps[step.i];
  const next = !!line && (line.done ? line.done({ ...now, since: t - step.at }) : t - step.at > LINE_S);
  const i = step.i;
  useEffect(() => { if (next) setStep({ i: i + 1, at: t }); }, [next, i]);
  const text = useMemo(() => line?.say.replace('{name}', name || 'friend') ?? '', [line, name]);
  const skip = <Button label="Skip tutorial" onPress={onSkip} w={226} art={SKIN['btn-wide-red']} style={{ position: 'absolute', right: 6 * u, top: (up ? 88 : 96) * u }} />;
  if (!line) return skip;
  const p = line.at ? spot(line.at) : null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      {skip}
      <Pressable
        accessibilityLabel="Next" disabled={!!line.done} pointerEvents={line.done ? 'none' : 'auto'} onPress={() => setStep({ i: i + 1, at: t })}
        style={{ position: 'absolute', left: (up ? (w - 580) / 2 : w - 800) * u, top: (lawn.y + (up ? 4 : -26)) * u }}
      >
        <Speech text={text} w={560} guide={0} more={!line.done} />
      </Pressable>
      {p ? <View pointerEvents="none" style={{ position: 'absolute', left: (p.x - 45) * u, top: (p.y - 62 - Math.abs(Math.sin(t * 4)) * 16) * u }}><Arrow size={30} /></View> : null}
    </View>
  );
}
