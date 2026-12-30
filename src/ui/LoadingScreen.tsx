// The splash: the two armies, the logo, and a bar that fills as the pictures really load.
import { Asset } from 'expo-asset';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { LATER, UI_ART } from '../art';
import { GOLD, T } from './kit';
import { useStage } from './stage';

const TIPS = [
  'Two of the same bug merge into a stronger form.', 'Some pairs of different bugs make a hybrid.', 'Weather helps some types and hurts others.',
  'Fireflies in the back pay for everything in front.', 'Apex Guardians charge once. Make it count.', 'You can swap your team in the middle of a battle.',
];
const AT_LEAST_MS = 1600, AT_MOST_MS = 15000;

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const { u, w, h } = useStage();
  const [done, setDone] = useState(0);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  useEffect(() => {
    let live = true, loaded = 0;
    const started = Date.now();
    const finish = () => { if (live) { live = false; onDone(); } };
    const queue = [...new Set(LATER)];
    const total = queue.length;
    const worker = async () => {
      for (let next = queue.pop(); next !== undefined && live; next = queue.pop()) {
        // A picture that fails here is tried again when it is drawn.
        await Asset.loadAsync(next).catch(() => {});
        loaded += 1;
        if (live) setDone(loaded / total);
      }
    };
    Promise.all(Array.from({ length: 6 }, worker)).then(() => setTimeout(finish, Math.max(150, AT_LEAST_MS - (Date.now() - started))));
    const limit = setTimeout(finish, AT_MOST_MS); // on a very slow line, play while the rest arrives
    return () => { live = false; clearTimeout(limit); };
  }, [onDone]);
  const bar = 560;
  return (
    <View accessibilityLabel="Loading" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Image source={LOADING_ART} resizeMode="cover" fadeDuration={0} style={{ position: 'absolute', left: -w * 0.08 * u, top: -h * 0.08 * u, width: w * 1.16 * u, height: h * 1.16 * u }} />
      <Image source={UI_ART.logo} accessibilityLabel="Bug VS Bug Infinite Warfare" resizeMode="contain" fadeDuration={0} style={{ width: 380 * u, height: 380 * u, marginBottom: 14 * u }} />
      <View style={{ width: bar * u, height: 22 * u, backgroundColor: '#0b0a08e6', borderWidth: 3 * u, borderColor: '#8a6a2a', padding: 2 * u }}>
        <View style={{ width: `${Math.max(2, done * 100)}%`, height: '100%', backgroundColor: GOLD }} />
      </View>
      <View style={{ backgroundColor: '#0b0a0899', paddingHorizontal: 20 * u, paddingVertical: 6 * u, marginTop: 10 * u, marginBottom: 34 * u }}><T size={25} bold={false} shade>{tip}</T></View>
    </View>
  );
}
export const LOADING_ART = require('../../assets/brand/loading.jpg');
