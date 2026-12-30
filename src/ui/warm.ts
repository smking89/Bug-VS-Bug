// Which pictures a battle will need, so they are ready before they show.
import type { ImageSourcePropType } from 'react-native';
import { BURST_ART, type BurstId, burstOf, cracksOf, madeOf, DEBRIS, formArt, GALE_WIND, GUARDIAN_ART, shotOf, type Strip, stripsOf } from '../art';
import { type BugId, isHybrid } from '../game/data';
import { mergeArt, rarityOf } from './merges';
import { EFFECTS } from '../game/shop';
import { getSave } from '../save';
import { sizeOf } from './paint';
import type { Stage } from './stage';

const COMMON: BurstId[] = ['land', 'dust', 'death-enemy', 'death-unit', 'merge-vortex', 'evolve'];
/** `ask` is a sheetFor; `size` is a bug's size in screen pixels and `sharp` those pixels per point. */
export function warm(ask: (src: ImageSourcePropType, cols: number, rows: number, w: number, h: number) => unknown, forms: string, stage: Stage, size: number, sharp: number) {
  const { guard, effect } = getSave();
  const strip = (s: Strip | undefined, d: number) => { if (s) { const cols = s.cols ?? s.frames; ask(s.sheet, cols, Math.ceil(s.frames / cols), d, d); } };
  for (const f of forms.split(',').filter(Boolean)) {
    const [id, level] = f.split(':');
    const mine = sizeOf(stage, id, Number(level) || undefined) * sharp;
    const art = formArt(f);
    ask(art.still, 1, 1, mine, mine);
    for (const s of stripsOf(art)) strip(s, mine / (s.scale ?? 1));
    if (!level) continue;
    if (madeOf(id as BugId, Number(level)) === 'glass') strip(cracksOf(id as BugId, Number(level)).strip, mine);
    ask(shotOf(id as BugId), 1, 1, size * 0.6, size * 0.6);
    // Its way of appearing, for a form that a merge is about to make.
    if (Number(level) > 1 || isHybrid(id as BugId)) for (const name of mergeArt(rarityOf(id as BugId, Number(level)))) strip(BURST_ART[name], size * 2);
    for (const kind of ['muzzle', 'impact'] as const) strip(BURST_ART[burstOf(kind, id as BugId)], size);
  }
  ask(GALE_WIND.sheet, GALE_WIND.cols!, Math.ceil(GALE_WIND.frames / GALE_WIND.cols!), stage.lawn.cell * 4 * stage.u * sharp, stage.lawn.cell * 2 * stage.u * sharp);
  if (effect) strip(BURST_ART[EFFECTS[effect].burst], size * 2.1);
  for (const id of COMMON) strip(BURST_ART[id], size * 1.6);
  for (const s of Object.values(DEBRIS)) strip(s, size * 0.35);
  for (const id of guard) { strip(GUARDIAN_ART[id].idle, size); strip(GUARDIAN_ART[id].charge, size); }
}
