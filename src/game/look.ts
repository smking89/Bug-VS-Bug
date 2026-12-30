import { type BugId, BUGS } from './data';

/** Whose effects and sounds a bug borrows until it has its own. */
export const LOOK: Partial<Record<BugId, string>> = {
  'needle-mosquito': 'scorpwasp', 'leaf-archer': 'thorn-cannon', 'boulder-dung': 'thorn-cannon', 'tide-strider': 'web-weaver', 'stick-sniper': 'spitter', 'frost-moth': 'crystal-scorpion', 'volt-dragonfly': 'voltwasp',
  'digger-cricket': 'rhino-beetle', 'toxic-caterpillar': 'glow-scorpion', bombardier: 'spitter', 'gale-cicada': 'rhino-beetle', 'dune-antlion': 'rhino-beetle', 'blade-centipede': 'slash', 'blade-mantis': 'slash', 'steel-stag': 'rhino-beetle', 'magma-beetle': 'spitter',
  'spider-commander': 'ant-swarm', 'steel-centistag': 'slash', 'magmafrost-beetle': 'spitter', 'dragon-emperor': 'scorpwasp',
  rhinomantis: 'blade-mantis', 'radiant-moth': 'volt-dragonfly', 'celestial-empress': 'frost-moth',
};
/** Names to look under for a bug's effects and sounds, its own first. */
export const looksOf = (id: BugId): string[] => { const as = BUGS[id].standIn; return [id, LOOK[id], as, as && LOOK[as]].filter((n) => !!n) as string[]; };
