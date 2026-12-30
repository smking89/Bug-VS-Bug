// How much the battle draws. "Auto" starts at the top and steps down by itself on a device that can't keep up.
import { getSave, updateSave, useSave } from './save';

export type Quality = 'high' | 'medium' | 'low';
const STEPS: Quality[] = ['high', 'medium', 'low'];
export const qualityOf = (s: { quality: Quality | 'auto'; reached: Quality }) => (s.quality === 'auto' ? s.reached : s.quality);
export const quality = () => qualityOf(getSave().settings);
export const useQuality = () => qualityOf(useSave().settings);

/** Below this many frames a second a battle feels slow. */
const SLOW = 46, PATIENCE = 4;
let slow = 0;
/** Told the frames of every second in a battle. After a few slow ones in a row, auto gives up some detail. */
export function judge(fps: number) {
  const { settings } = getSave();
  if (settings.quality !== 'auto' || settings.reached === 'low') return;
  slow = fps < SLOW ? slow + 1 : Math.max(0, slow - 1);
  if (slow < PATIENCE) return;
  slow = 0;
  updateSave({ settings: { ...settings, reached: STEPS[STEPS.indexOf(settings.reached) + 1] } });
}
