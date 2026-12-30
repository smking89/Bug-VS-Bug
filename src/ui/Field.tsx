// The still parts around the action: touch targets, and weather drifting over the lawn.
import { memo, useMemo, useRef } from 'react';
import { Image, PanResponder, Pressable, View } from 'react-native';
import { FIREFLIES, SKY } from '../art';
import { COLS, LANES } from '../game/data';
import type { Weather } from '../game/types';
import { Slide } from './motion';
import { useQuality } from '../quality';
import { dragOf, onLawn, useStage } from './stage';

/** Touch targets, one per tile. Kept still so a frame never rebuilds them. */
export const Tiles = memo(function Tiles({ placing, taken, open, onTile, onDrag }: {
  placing: string | null; open: number; taken: string; onTile: (lane: number, col: number) => void;
  /** A bug is being carried from its tile to x (in tiles) and lane; `drop` when it is let go, and null if the drag is called off. */
  onDrag: (from: { lane: number; col: number }, at: { x: number; lane: number } | null, drop?: boolean) => void;
}) {
  const stage = useStage();
  const { u, lawn } = stage;
  const from = useRef<{ lane: number; col: number } | null>(null);
  const live = useRef({ taken, onDrag, stage });
  live.current = { taken, onDrag, stage };
  // A tap goes to the tile. Once the finger has moved off a bug, this takes over and carries it.
  const pan = useMemo(() => {
    const at = (g: { dx: number; dy: number }) => {
      const { stage: s } = live.current, d = dragOf(s, g), f = from.current!;
      return s.up ? { x: f.col + 0.5 - d.y / s.lawn.cell, lane: f.lane + d.x / s.lawn.row } : { x: f.col + 0.5 + d.x / s.lawn.cell, lane: f.lane + d.y / s.lawn.row };
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => {
        const f = from.current;
        return !!f && live.current.taken[f.lane * COLS + f.col] === '1' && Math.hypot(g.dx, g.dy) > 9;
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => live.current.onDrag(from.current!, at(g)),
      onPanResponderRelease: (_, g) => { live.current.onDrag(from.current!, at(g), true); from.current = null; },
      onPanResponderTerminate: () => { if (from.current) live.current.onDrag(from.current, null); from.current = null; },
    });
  }, []);
  const tiles = [];
  const skip = (LANES - open) / 2;
  for (let lane = skip; lane < LANES - skip; lane++) for (let col = 0; col < COLS; col++) {
    const full = taken[lane * COLS + col] === '1', at = onLawn(stage, lane, stage.up ? col + 1 : col);
    tiles.push(
      // Noted at the first touch, before anything decides whether it is a tap or a drag.
      <View key={`${lane}-${col}`} style={{ position: 'absolute', left: at.x * u, top: at.y * u, width: (stage.up ? lawn.row : lawn.cell) * u, height: (stage.up ? lawn.cell : lawn.row) * u }} onStartShouldSetResponderCapture={() => { from.current = { lane, col }; return false; }}>
      <Pressable
        testID={`tile-${lane}-${col}`}
        accessibilityLabel={`Lane ${lane + 1}, tile ${col + 1}${full ? ', taken' : ''}`}
        onPress={() => onTile(lane, col)}
        style={{ flex: 1 }}
      >
        {({ pressed }) => (placing && !full ? (
          <View pointerEvents="none" style={{ flex: 1, backgroundColor: pressed ? '#ffffff55' : '#ffffff14' }} />
        ) : null)}
      </Pressable>
      </View>,
    );
  }
  return <View {...pan.panHandlers} style={{ position: 'absolute', left: 0, top: 0, width: stage.w * u, height: stage.h * u, pointerEvents: 'box-none' }}>{tiles}</View>;
});

/** Each layer of weather is one repeating picture that slides by exactly one tile and starts over. */
export const Sky = memo(function Sky({ weather, night }: { weather: Weather; /** Fireflies drift about. */ night?: boolean }) {
  const { u, lawn } = useStage(), drawn = useQuality();
  const tile = Math.round(520 * u);
  const w = lawn.w * u, h = lawn.h * u;
  const nx = Math.ceil(w / tile) + 1, ny = Math.ceil(h / tile) + 1;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: w, height: h, overflow: 'hidden' }}>
      {(night ? [...SKY[weather], { sheet: FIREFLIES, dx: 0.02, dy: -0.03, opacity: 0.9 }] : SKY[weather]).slice(0, drawn === 'low' ? 1 : drawn === 'medium' ? 2 : 9).map((l, i) => (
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
