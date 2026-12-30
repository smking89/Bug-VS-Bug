// The still parts around the action: touch targets, and weather drifting over the lawn.
import { memo } from 'react';
import { Image, Pressable, View } from 'react-native';
import { SKY } from '../art';
import { COLS, LANES } from '../game/data';
import type { Weather } from '../game/types';
import { Slide } from './motion';
import { useStage } from './stage';

/** Touch targets, one per tile. Kept still so a frame never rebuilds them. */
export const Tiles = memo(function Tiles({ placing, taken, open, onTile }: {
  placing: string | null; open: number; taken: string; onTile: (lane: number, col: number) => void;
}) {
  const { u, lawn } = useStage();
  const tiles = [];
  const skip = (LANES - open) / 2;
  for (let lane = skip; lane < LANES - skip; lane++) for (let col = 0; col < COLS; col++) {
    const full = taken[lane * COLS + col] === '1';
    tiles.push(
      <Pressable
        key={`${lane}-${col}`}
        testID={`tile-${lane}-${col}`}
        accessibilityLabel={`Lane ${lane + 1}, tile ${col + 1}${full ? ', taken' : ''}`}
        onPress={() => onTile(lane, col)}
        style={{
          position: 'absolute', left: (lawn.x + col * lawn.cell) * u, top: (lawn.y + lane * lawn.row) * u,
          width: lawn.cell * u, height: lawn.row * u,
        }}
      >
        {({ pressed }) => (placing && !full ? (
          <View pointerEvents="none" style={{ flex: 1, backgroundColor: pressed ? '#ffffff55' : '#ffffff14' }} />
        ) : null)}
      </Pressable>,
    );
  }
  return <>{tiles}</>;
});

/** Each layer of weather is one repeating picture that slides by exactly one tile and starts over. */
export const Sky = memo(function Sky({ weather }: { weather: Weather }) {
  const { u, lawn } = useStage();
  const tile = Math.round(520 * u);
  const w = lawn.w * u, h = lawn.h * u;
  const nx = Math.ceil(w / tile) + 1, ny = Math.ceil(h / tile) + 1;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: w, height: h, overflow: 'hidden' }}>
      {SKY[weather].map((l, i) => (
        <View key={`${weather}${i}`} style={{ position: 'absolute', left: l.dx < 0 ? 0 : -tile, top: l.dy < 0 ? 0 : -tile, opacity: l.opacity }}>
          <Slide x={Math.sign(l.dx) * tile} y={0} seconds={1 / Math.abs(l.dx || 1)}>
            <Slide x={0} y={Math.sign(l.dy) * tile} seconds={1 / Math.abs(l.dy || 1)}>
              <View style={{ width: nx * tile, height: ny * tile }}>
                {Array.from({ length: nx * ny }, (_, n) => (
                  <Image key={n} source={l.sheet} fadeDuration={0} style={{ position: 'absolute', left: (n % nx) * tile, top: Math.floor(n / nx) * tile, width: tile, height: tile }} />
                ))}
              </View>
            </Slide>
          </Slide>
        </View>
      ))}
    </View>
  );
});
