// A weapon or armor piece as it looks in the menus, in its skin and moving if the skin moves.
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { type GearKind } from '../game/gear';
import { GEAR_SKINS, type GearSkinId, skinFrame } from '../game/gearskins';
import { GEAR_SKIN_ART } from '../gearskins.generated';

/** `demo` runs through everything the skin can do; otherwise it rests in its first look. Drawn at the size its plain picture would have. */
export function SkinnedGear({ kind, skin, size, demo }: { kind: GearKind; skin: GearSkinId; size: number; demo?: boolean }) {
  const art = GEAR_SKIN_ART[`${skin}-${kind}`], { play, at } = GEAR_SKINS[skin];
  const [t, set] = useState(0);
  const moves = !!play && (demo || play === 'loop');
  useEffect(() => {
    if (!moves) return;
    const id = setInterval(() => set((v) => v + 1 / 9), 1000 / 9);
    return () => clearInterval(id);
  }, [moves]);
  // One part after the other, a second and a half each.
  const part = demo ? Math.floor(t / 1.5) : 0;
  const n = skinFrame(skin, art.frames, t, demo ? part % 2 === 1 : false, { heat: (part % 4) / 3, heatAt: t, beaten: [0, ...(at ?? [])][part % 4] });
  const inner = 1 / art.wide, tallIn = art.tall / inner - 0; // height of a frame when the item is one wide
  const w = Math.round(size * art.wide * Math.min(1, 1 / Math.max(0.01, tallIn - (art.wide - 1)))), h = Math.round(w * art.tall), cols = art.cols ?? art.frames, rows = Math.ceil(art.frames / cols);
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', left: (size - w) / 2, top: (size - h) / 2, width: w, height: h, overflow: 'hidden' }}>
        <Image source={art.sheet} resizeMode="stretch" resizeMethod="scale" fadeDuration={0} style={{ width: w * cols, height: h * rows, transform: [{ translateX: -(n % cols) * w }, { translateY: -Math.floor(n / cols) * h }] }} />
      </View>
    </View>
  );
}
