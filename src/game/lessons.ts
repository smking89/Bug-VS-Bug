// The first battles: one lane, then three, then five, with the guide bug explaining each new thing.
import type { Battle } from './engine';
import type { EnemyId, Power, UnitId } from './data';

export interface LessonNow { battle: Battle; card: UnitId | null; picked: number | null; /** Seconds since this line appeared. */ since: number }
export interface Step {
  say: string;
  /** What the arrow points at. */
  at?: `card:${UnitId}` | 'tile' | 'ready' | 'unit' | 'guardian' | 'power';
  /** Moves on when this becomes true. Lines without it move on by themselves, or with a tap. */
  done?: (n: LessonNow) => boolean;
}
export interface Lesson { title: string; open: 1 | 3 | 5; team: UnitId[]; nectar: number; powers?: Power[]; waves: EnemyId[][]; steps: Step[] }

const has = (id: UnitId) => (n: LessonNow) => n.battle.units.some((x) => x.id === id);
const holding = (id: UnitId) => (n: LessonNow) => n.card === id || has(id)(n);
const started = (n: LessonNow) => n.battle.wave > 0;
const count = (n: LessonNow, id: UnitId) => n.battle.units.filter((x) => x.id === id).length;
const evolved = (n: LessonNow) => n.battle.units.some((x) => x.level > 1);

export const LESSONS: Lesson[] = [
  {
    title: 'Hold the line', open: 1, team: ['nectar-firefly', 'spitter', 'rhino-beetle'], nectar: 175, waves: [['fly'], ['fly', 'fly', 'stag-beetle']],
    steps: [
      { say: 'Welcome, {name}! Everything costs Nectar. Pick the Nectar Firefly first, it makes more for you.', at: 'card:nectar-firefly', done: holding('nectar-firefly') },
      { say: 'Tap the lawn at the far left to place it. It is safe back there.', at: 'tile', done: has('nectar-firefly') },
      { say: 'Enemy bugs march in from the right. Pick your Spitter to stop them.', at: 'card:spitter', done: holding('spitter') },
      { say: 'Place it in front of the Firefly. It shoots all the way down the lane.', at: 'tile', done: has('spitter') },
      { say: 'You have enough Nectar left for a Rhino Beetle.', at: 'card:rhino-beetle', done: holding('rhino-beetle') },
      { say: 'Rhinos are tough. Place it in front of your Spitter, as a shield.', at: 'tile', done: has('rhino-beetle') },
      { say: 'You are ready. Start the first wave!', at: 'ready', done: started },
      { say: 'Beaten enemies drop Nectar, and a little more flows in by itself.' },
      { say: 'Watch the grass. It turns bright green where you are winning, and red where you are losing.' },
    ],
  },
  {
    title: 'Grow your swarm', open: 3, team: ['nectar-firefly', 'spitter', 'rhino-beetle'], nectar: 300, waves: [['fly', 'fly'], ['fly', 'fly', 'stag-beetle', 'fly'], ['stag-beetle', 'fly', 'fly', 'stag-beetle', 'fly']],
    steps: [
      { say: 'Three lanes now! Begin with a Nectar Firefly again, so Nectar keeps coming.', at: 'card:nectar-firefly', done: has('nectar-firefly') },
      { say: 'Good. Now place a Spitter in one of the lanes.', at: 'card:spitter', done: has('spitter') },
      { say: 'Place a second Spitter. Two of the same bug can become something better.', at: 'card:spitter', done: (n) => count(n, 'spitter') > 1 || evolved(n) },
      { say: 'Tap one Spitter, then tap the other one. Glowing bugs can merge.', at: 'unit', done: evolved },
      { say: 'It evolved! Merge two of those and it evolves once more. Start the wave when you like.', at: 'ready', done: started },
      { say: 'Keep an eye on every lane, and place more bugs as Nectar comes in.' },
    ],
  },
  {
    title: 'Hybrids and Guardians', open: 5, team: ['nectar-firefly', 'spitter', 'glow-scorpion', 'rhino-beetle', 'web-weaver', 'thorn-cannon'], nectar: 450, powers: [{ id: 'earthquake', tier: 1 }],
    waves: [['fly', 'fly', 'fly'], ['fly', 'crimson-hornet', 'stag-beetle', 'fly'], ['stag-beetle', 'crimson-hornet', 'fly', 'fly', 'stag-beetle', 'crimson-hornet']],
    steps: [
      { say: 'The whole lawn! Some pairs of different bugs make a hybrid. Place a Spitter.', at: 'card:spitter', done: (n) => has('spitter')(n) || n.battle.discovered.length > 0 },
      { say: 'Now a Glow Scorpion.', at: 'card:glow-scorpion', done: (n) => has('glow-scorpion')(n) || n.battle.discovered.length > 0 },
      { say: 'Merge them: tap one, then the other.', at: 'unit', done: (n) => n.battle.discovered.length > 0 },
      { say: 'A Scorpwasp! There are twelve hybrids to find.' },
      { say: 'These are your Apex Guardians. If an enemy slips past your bugs, one charges and clears its lane.', at: 'guardian' },
      { say: 'Each Guardian charges only once in a battle. Start when you are ready, {name}.', at: 'ready', done: started },
      { say: 'Power-ups wait up here. Keep this Earthquake for a crowd, then tap it. Two of a kind merge into a stronger one.', at: 'power' },
      { say: 'In real battles, the bag up top lets you change your team at any time.' },
    ],
  },
];
/** How long a line that needs no action stays, in seconds. */
export const LINE_S = 6;
