// Written by scripts/import-art.mjs. Do not edit by hand.
import type { Art, Strip } from './art';
import type { BugId, EnemyId, GuardianId, ShotId } from './game/data';
import type { Habitat, Weather } from './game/types';

/** One entry per evolution stage that has been painted. */
export const BUG_ART: Record<BugId, Art[]> = {
  'nectar-firefly': [{
    still: require('../assets/art/units/nectar-firefly.png'),
    idle: { sheet: require('../assets/art/units/nectar-firefly_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/nectar-firefly_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.713,0.768] },
    death: { sheet: require('../assets/art/units/nectar-firefly_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/nectar-firefly-2.png'),
    idle: { sheet: require('../assets/art/units/nectar-firefly-2_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.937 },
    attack: { sheet: require('../assets/art/units/nectar-firefly-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.788,0.736], scale: 0.937 },
    death: { sheet: require('../assets/art/units/nectar-firefly-2_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.937 },
  }, {
    still: require('../assets/art/units/nectar-firefly-3.png'),
    idle: { sheet: require('../assets/art/units/nectar-firefly-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.865 },
    attack: { sheet: require('../assets/art/units/nectar-firefly-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.782,0.7], scale: 0.865 },
    death: { sheet: require('../assets/art/units/nectar-firefly-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.865 },
  }],
  'rhino-beetle': [{
    still: require('../assets/art/units/rhino-beetle.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/rhino-beetle_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/units/rhino-beetle_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/rhino-beetle-2.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle-2_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.996 },
    attack: { sheet: require('../assets/art/units/rhino-beetle-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, scale: 0.996 },
    death: { sheet: require('../assets/art/units/rhino-beetle-2_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.996 },
  }, {
    still: require('../assets/art/units/rhino-beetle-3.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.919 },
    attack: { sheet: require('../assets/art/units/rhino-beetle-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, scale: 0.919 },
    death: { sheet: require('../assets/art/units/rhino-beetle-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.919 },
  }],
  'spitter': [{
    still: require('../assets/art/units/spitter.png'),
    idle: { sheet: require('../assets/art/units/spitter_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.906 },
    attack: { sheet: require('../assets/art/units/spitter_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.984,0.787], scale: 0.906 },
    death: { sheet: require('../assets/art/units/spitter_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.906 },
  }, {
    still: require('../assets/art/units/spitter-2.png'),
    idle: { sheet: require('../assets/art/units/spitter-2_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.88 },
    attack: { sheet: require('../assets/art/units/spitter-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.974,0.776], scale: 0.88 },
    death: { sheet: require('../assets/art/units/spitter-2_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.88 },
  }, {
    still: require('../assets/art/units/spitter-3.png'),
    idle: { sheet: require('../assets/art/units/spitter-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.84 },
    attack: { sheet: require('../assets/art/units/spitter-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.935,0.833], scale: 0.84 },
    death: { sheet: require('../assets/art/units/spitter-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.84 },
  }],
  'ant-swarm': [{
    still: require('../assets/art/units/ant-swarm.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/ant-swarm_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/units/ant-swarm_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/ant-swarm-2.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm-2_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.909 },
    attack: { sheet: require('../assets/art/units/ant-swarm-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, scale: 0.909 },
    death: { sheet: require('../assets/art/units/ant-swarm-2_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.909 },
  }, {
    still: require('../assets/art/units/ant-swarm-3.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.864 },
    attack: { sheet: require('../assets/art/units/ant-swarm-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, scale: 0.864 },
    death: { sheet: require('../assets/art/units/ant-swarm-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.864 },
  }],
  'web-weaver': [{
    still: require('../assets/art/units/web-weaver.png'),
    idle: { sheet: require('../assets/art/units/web-weaver_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/web-weaver_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.581,0.525] },
    death: { sheet: require('../assets/art/units/web-weaver_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/web-weaver-2.png'),
    idle: { sheet: require('../assets/art/units/web-weaver-2_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/web-weaver-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.64,0.436] },
    death: { sheet: require('../assets/art/units/web-weaver-2_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/web-weaver-3.png'),
    idle: { sheet: require('../assets/art/units/web-weaver-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.905 },
    attack: { sheet: require('../assets/art/units/web-weaver-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, scale: 0.905 },
    death: { sheet: require('../assets/art/units/web-weaver-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.905 },
  }],
  'glow-scorpion': [{
    still: require('../assets/art/units/glow-scorpion.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/glow-scorpion_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.871,0.557] },
    death: { sheet: require('../assets/art/units/glow-scorpion_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/glow-scorpion-2.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion-2_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.937 },
    attack: { sheet: require('../assets/art/units/glow-scorpion-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.883,0.576], scale: 0.937 },
    death: { sheet: require('../assets/art/units/glow-scorpion-2_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.937 },
  }, {
    still: require('../assets/art/units/glow-scorpion-3.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.91 },
    attack: { sheet: require('../assets/art/units/glow-scorpion-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.841,0.579], scale: 0.91 },
    death: { sheet: require('../assets/art/units/glow-scorpion-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.91 },
  }],
  'thorn-cannon': [{
    still: require('../assets/art/units/thorn-cannon.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon_idle.png'), frames: 16, fps: 12, cols: 6 },
    attack: { sheet: require('../assets/art/units/thorn-cannon_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.608,0.256] },
    death: { sheet: require('../assets/art/units/thorn-cannon_death.png'), frames: 18, fps: 20, cols: 6 },
  }, {
    still: require('../assets/art/units/thorn-cannon-2.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon-2_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.97 },
    attack: { sheet: require('../assets/art/units/thorn-cannon-2_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.647,0.226], scale: 0.97 },
    death: { sheet: require('../assets/art/units/thorn-cannon-2_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.97 },
  }, {
    still: require('../assets/art/units/thorn-cannon-3.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon-3_idle.png'), frames: 16, fps: 12, cols: 6, scale: 0.938 },
    attack: { sheet: require('../assets/art/units/thorn-cannon-3_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, muzzle: [0.423,0.237], scale: 0.938 },
    death: { sheet: require('../assets/art/units/thorn-cannon-3_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.938 },
  }],
  'scorpwasp': [{
    still: require('../assets/art/hybrids/scorpwasp.png'),
    idle: { sheet: require('../assets/art/hybrids/scorpwasp_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/scorpwasp_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/scorpwasp_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'voltwasp': [{
    still: require('../assets/art/hybrids/voltwasp.png'),
    idle: { sheet: require('../assets/art/hybrids/voltwasp_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/voltwasp_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/voltwasp_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'crystal-scorpion': [{
    still: require('../assets/art/hybrids/crystal-scorpion.png'),
    idle: { sheet: require('../assets/art/hybrids/crystal-scorpion_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/crystal-scorpion_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/crystal-scorpion_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'spider-commander': [{
    still: require('../assets/art/hybrids/spider-commander.png'),
    idle: { sheet: require('../assets/art/hybrids/spider-commander_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/spider-commander_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/spider-commander_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'steel-centistag': [{
    still: require('../assets/art/hybrids/steel-centistag.png'),
    idle: { sheet: require('../assets/art/hybrids/steel-centistag_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/steel-centistag_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/steel-centistag_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'magmafrost-beetle': [{
    still: require('../assets/art/hybrids/magmafrost-beetle.png'),
    idle: { sheet: require('../assets/art/hybrids/magmafrost-beetle_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/magmafrost-beetle_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/magmafrost-beetle_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'dragon-emperor': [{
    still: require('../assets/art/hybrids/dragon-emperor.png'),
    idle: { sheet: require('../assets/art/hybrids/dragon-emperor_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/dragon-emperor_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/dragon-emperor_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'venom-tanker': [{
    still: require('../assets/art/hybrids/venom-tanker.png'),
    idle: { sheet: require('../assets/art/hybrids/venom-tanker_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/venom-tanker_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/venom-tanker_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'twin-bombard': [{
    still: require('../assets/art/hybrids/twin-bombard.png'),
    idle: { sheet: require('../assets/art/hybrids/twin-bombard_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/hybrids/twin-bombard_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/hybrids/twin-bombard_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
};
export const TYPE_ICON: Record<Habitat, number> = {
  grassland: require('../assets/art/icons/types/grassland.png'),
  desert: require('../assets/art/icons/types/desert.png'),
  snow: require('../assets/art/icons/types/snow.png'),
  forest: require('../assets/art/icons/types/forest.png'),
  swamp: require('../assets/art/icons/types/swamp.png'),
  volcanic: require('../assets/art/icons/types/volcanic.png'),
  water: require('../assets/art/icons/types/water.png'),
  electric: require('../assets/art/icons/types/electric.png'),
  earth: require('../assets/art/icons/types/earth.png'),
  metal: require('../assets/art/icons/types/metal.png'),
  toxic: require('../assets/art/icons/types/toxic.png'),
  wind: require('../assets/art/icons/types/wind.png'),
};
export const WEATHER_ICON: Record<Weather, number> = {
  'clear': require('../assets/art/icons/weather/clear.png'),
  'rain': require('../assets/art/icons/weather/rain.png'),
  'sandstorm': require('../assets/art/icons/weather/sandstorm.png'),
  'blizzard': require('../assets/art/icons/weather/blizzard.png'),
  'heatwave': require('../assets/art/icons/weather/heatwave.png'),
  'thunderstorm': require('../assets/art/icons/weather/thunderstorm.png'),
  'fog': require('../assets/art/icons/weather/fog.png'),
  'toxic-rain': require('../assets/art/icons/weather/toxic-rain.png'),
};
export const SKY: Record<Weather, { sheet: number; dx: number; dy: number; opacity: number }[]> = {
  'clear': [],
  'rain': [{ sheet: require('../assets/art/weather-fx/rain.png'), dx: -0.25, dy: 1.6, opacity: 0.8 }],
  'sandstorm': [{ sheet: require('../assets/art/weather-fx/sand.png'), dx: -0.5, dy: 0, opacity: 0.4 }],
  'blizzard': [{ sheet: require('../assets/art/weather-fx/snow-far.png'), dx: -0.15, dy: 0.25, opacity: 0.9 }, { sheet: require('../assets/art/weather-fx/snow-near.png'), dx: -0.3, dy: 0.5, opacity: 1 }],
  'heatwave': [{ sheet: require('../assets/art/weather-fx/heat-haze.png'), dx: 0.03, dy: -0.05, opacity: 0.3 }, { sheet: require('../assets/art/weather-fx/embers.png'), dx: 0.05, dy: -0.15, opacity: 1 }],
  'thunderstorm': [{ sheet: require('../assets/art/weather-fx/storm-dark.png'), dx: -0.05, dy: 0, opacity: 0.55 }, { sheet: require('../assets/art/weather-fx/rain.png'), dx: -0.4, dy: 1.9, opacity: 0.8 }],
  'fog': [{ sheet: require('../assets/art/weather-fx/fog.png'), dx: -0.04, dy: 0, opacity: 0.5 }],
  'toxic-rain': [{ sheet: require('../assets/art/weather-fx/toxic-rain.png'), dx: -0.15, dy: 1.3, opacity: 0.9 }],
};
export const AUTO_MERGE_ICON = require('../assets/art/icons/powerups/auto-merge.png');
export const ENEMY_ART: Record<EnemyId, Art> = {
  'fly': {
    still: require('../assets/art/enemies/fly.png'),
    walk: { sheet: require('../assets/art/enemies/fly_walk.png'), frames: 16, fps: 20, cols: 6 },
    attack: { sheet: require('../assets/art/enemies/fly_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/enemies/fly_death.png'), frames: 18, fps: 20, cols: 6 },
  },
  'crimson-hornet': {
    still: require('../assets/art/enemies/crimson-hornet.png'),
    walk: { sheet: require('../assets/art/enemies/crimson-hornet_walk.png'), frames: 16, fps: 20, cols: 6, scale: 0.922 },
    attack: { sheet: require('../assets/art/enemies/crimson-hornet_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5, scale: 0.922 },
    death: { sheet: require('../assets/art/enemies/crimson-hornet_death.png'), frames: 18, fps: 20, cols: 6, scale: 0.922 },
  },
  'stag-beetle': {
    still: require('../assets/art/enemies/stag-beetle.png'),
    walk: { sheet: require('../assets/art/enemies/stag-beetle_walk.png'), frames: 16, fps: 20, cols: 6 },
    attack: { sheet: require('../assets/art/enemies/stag-beetle_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/enemies/stag-beetle_death.png'), frames: 18, fps: 20, cols: 6 },
  },
  'shield-termite': {
    still: require('../assets/art/enemies/shield-termite.png'),
    walk: { sheet: require('../assets/art/enemies/shield-termite_walk.png'), frames: 16, fps: 20, cols: 6 },
    attack: { sheet: require('../assets/art/enemies/shield-termite_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/enemies/shield-termite_death.png'), frames: 18, fps: 20, cols: 6 },
  },
  'black-widow': {
    still: require('../assets/art/enemies/black-widow.png'),
    walk: { sheet: require('../assets/art/enemies/black-widow_walk.png'), frames: 16, fps: 20, cols: 6 },
    attack: { sheet: require('../assets/art/enemies/black-widow_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/enemies/black-widow_death.png'), frames: 18, fps: 20, cols: 6 },
  },
  'armored-rhino': {
    still: require('../assets/art/enemies/armored-rhino.png'),
    walk: { sheet: require('../assets/art/enemies/armored-rhino_walk.png'), frames: 16, fps: 20, cols: 6 },
    attack: { sheet: require('../assets/art/enemies/armored-rhino_attack.png'), frames: 16, fps: 24, cols: 6, hit: 5 },
    death: { sheet: require('../assets/art/enemies/armored-rhino_death.png'), frames: 18, fps: 20, cols: 6 },
  },
};
export const GUARDIAN_ART: Record<GuardianId, Art> = {
  'gold': {
    still: require('../assets/art/guardians/gold.png'),
    running: require('../assets/art/guardians/gold-charging.png'),
    idle: { sheet: require('../assets/art/guardians/gold_idle.png'), frames: 8, fps: 8 },
    charge: { sheet: require('../assets/art/guardians/gold_charge.png'), frames: 8, fps: 16 },
  },
  'frost': {
    still: require('../assets/art/guardians/frost.png'),
    running: require('../assets/art/guardians/frost-charging.png'),
    idle: { sheet: require('../assets/art/guardians/frost_idle.png'), frames: 8, fps: 8 },
    charge: { sheet: require('../assets/art/guardians/frost_charge.png'), frames: 8, fps: 16 },
  },
  'moss': {
    still: require('../assets/art/guardians/moss.png'),
    running: require('../assets/art/guardians/moss-charging.png'),
    idle: { sheet: require('../assets/art/guardians/moss_idle.png'), frames: 8, fps: 8 },
    charge: { sheet: require('../assets/art/guardians/moss_charge.png'), frames: 8, fps: 16 },
  },
  'violet': {
    still: require('../assets/art/guardians/violet.png'),
    running: require('../assets/art/guardians/violet-charging.png'),
    idle: { sheet: require('../assets/art/guardians/violet_idle.png'), frames: 8, fps: 8 },
    charge: { sheet: require('../assets/art/guardians/violet_charge.png'), frames: 8, fps: 16 },
  },
  'magma': {
    still: require('../assets/art/guardians/magma.png'),
    running: require('../assets/art/guardians/magma-charging.png'),
    idle: { sheet: require('../assets/art/guardians/magma_idle.png'), frames: 8, fps: 8 },
    charge: { sheet: require('../assets/art/guardians/magma_charge.png'), frames: 8, fps: 16 },
  },
};
export const SHOT_ART: Record<ShotId, number> = {
  spit: require('../assets/art/fx/spit.png'),
  web: require('../assets/art/fx/web.png'),
  venom: require('../assets/art/fx/venom.png'),
  thorn: require('../assets/art/fx/thorn.png'),
  ice: require('../assets/art/fx/ice.png'),
  lightning: require('../assets/art/fx/lightning.png'),
};
export const BURST_ART: Record<'hit-star' | 'web-trap' | 'toxic-splat' | 'explosion' | 'dust' | 'merge-vortex', Strip> = {
  'hit-star': { sheet: require('../assets/art/fx/hit-star_play.png'), frames: 8, fps: 16, cols: 8 },
  'web-trap': { sheet: require('../assets/art/fx/web-trap_play.png'), frames: 8, fps: 16, cols: 8 },
  'toxic-splat': { sheet: require('../assets/art/fx/toxic-splat_play.png'), frames: 8, fps: 16, cols: 8 },
  'explosion': { sheet: require('../assets/art/fx/explosion_play.png'), frames: 8, fps: 16, cols: 8 },
  'dust': { sheet: require('../assets/art/fx/dust_play.png'), frames: 8, fps: 16, cols: 8 },
  'merge-vortex': { sheet: require('../assets/art/fx/merge-vortex_play.png'), frames: 8, fps: 16, cols: 8 },
};
export const SKIN = {
  'nectar': require('../assets/art/ui-art/nectar.png'),
  'btn-wide-green': require('../assets/art/ui-art/btn-wide-green.png'),
  'btn-wide-red': require('../assets/art/ui-art/btn-wide-red.png'),
  'btn-wide-blue': require('../assets/art/ui-art/btn-wide-blue.png'),
  'btn-ready-green': require('../assets/art/ui-art/btn-ready-green.png'),
  'btn-ready-red': require('../assets/art/ui-art/btn-ready-red.png'),
  'btn-small-red': require('../assets/art/ui-art/btn-small-red.png'),
  'btn-pause': require('../assets/art/ui-art/btn-pause.png'),
  'btn-sound-on': require('../assets/art/ui-art/btn-sound-on.png'),
  'btn-sound-off': require('../assets/art/ui-art/btn-sound-off.png'),
  'panel-info': require('../assets/art/ui-art/panel-info.png'),
  'panel-dialog': require('../assets/art/ui-art/panel-dialog.png'),
  'panel-menu': require('../assets/art/ui-art/panel-menu.png'),
  'plaque-title': require('../assets/art/ui-art/plaque-title.png'),
  'pill-resource': require('../assets/art/ui-art/pill-resource.png'),
  'bug-card': require('../assets/art/ui-art/bug-card.png'),
  'bug-card-selected': require('../assets/art/ui-art/bug-card-selected.png'),
  'banner-victory': require('../assets/art/ui-art/banner-victory.png'),
  'banner-defeat': require('../assets/art/ui-art/banner-defeat.png'),
  background: require('../assets/art/board/background.jpg'),
};
/** The lawn when nobody holds it, when we do, and when the enemy does. Exactly aligned. */
export const LAWN = {
  green: require('../assets/art/board/lawn.jpg'),
  blue: require('../assets/art/board/lawn-blue-2.jpg'),
  red: require('../assets/art/board/lawn-red-2.jpg'),
};
/** Strips of blades that sway over the lawn. */
export const BLADES = {
  green: require('../assets/art/fx/grass-blades-green.png'),
  blue: require('../assets/art/fx/grass-blades-blue.png'),
  red: require('../assets/art/fx/grass-blades-red.png'),
};
/** Single pieces that fly off bugs, eight to a sheet. */
export const DEBRIS = {
  gold: { sheet: require('../assets/art/fx/debris-gold.png'), frames: 8, fps: 1, cols: 4 },
  red: { sheet: require('../assets/art/fx/debris-red.png'), frames: 8, fps: 1, cols: 4 },
  slime: { sheet: require('../assets/art/fx/debris-slime.png'), frames: 8, fps: 1, cols: 4 },
};
export const POPS = { flash: require('../assets/art/fx/hit-flash.png'), slime: require('../assets/art/fx/slime.png') };
export const GUST = require('../assets/art/fx/gust.png');
export interface CardArt { id: string; kind: 'bug' | 'hybrid' | 'guardian'; name: string; rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR'; types: Habitat[]; stage: number; image: number }
export const CARDS: CardArt[] = [
  { id: 'ant-swarm', kind: 'bug', name: "Ant Swarm", rarity: 'N', types: ["earth"], stage: 1, image: require('../assets/art/cards/bugs/ant-swarm.webp') },
  { id: 'ant-swarm', kind: 'bug', name: "Ant Warband", rarity: 'N', types: ["earth"], stage: 2, image: require('../assets/art/cards/bugs/ant-swarm-2.webp') },
  { id: 'ant-swarm', kind: 'bug', name: "Ant Empire", rarity: 'N', types: ["earth"], stage: 3, image: require('../assets/art/cards/bugs/ant-swarm-3.webp') },
  { id: 'spitter', kind: 'bug', name: "Spitter", rarity: 'N', types: ["volcanic"], stage: 1, image: require('../assets/art/cards/bugs/spitter.webp') },
  { id: 'spitter', kind: 'bug', name: "Flamejet Wasp", rarity: 'N', types: ["volcanic"], stage: 2, image: require('../assets/art/cards/bugs/spitter-2.webp') },
  { id: 'spitter', kind: 'bug', name: "Inferno Hornet", rarity: 'N', types: ["volcanic"], stage: 3, image: require('../assets/art/cards/bugs/spitter-3.webp') },
  { id: 'toxic-caterpillar', kind: 'bug', name: "Toxic Caterpillar", rarity: 'N', types: ["toxic","grassland"], stage: 1, image: require('../assets/art/cards/bugs/toxic-caterpillar.webp') },
  { id: 'needle-mosquito', kind: 'bug', name: "Needle Mosquito", rarity: 'N', types: ["swamp"], stage: 1, image: require('../assets/art/cards/bugs/needle-mosquito.webp') },
  { id: 'digger-cricket', kind: 'bug', name: "Digger Cricket", rarity: 'N', types: ["earth","grassland"], stage: 1, image: require('../assets/art/cards/bugs/digger-cricket.webp') },
  { id: 'nectar-firefly', kind: 'bug', name: "Nectar Firefly", rarity: 'N', types: ["grassland"], stage: 1, image: require('../assets/art/cards/bugs/nectar-firefly.webp') },
  { id: 'boulder-dung', kind: 'bug', name: "Boulder Dung", rarity: 'N', types: ["earth"], stage: 1, image: require('../assets/art/cards/bugs/boulder-dung.webp') },
  { id: 'nectar-firefly', kind: 'bug', name: "Honey Lantern", rarity: 'N', types: ["grassland"], stage: 2, image: require('../assets/art/cards/bugs/nectar-firefly-2.webp') },
  { id: 'nectar-firefly', kind: 'bug', name: "Queen of Light", rarity: 'N', types: ["grassland"], stage: 3, image: require('../assets/art/cards/bugs/nectar-firefly-3.webp') },
  { id: 'rhino-beetle', kind: 'bug', name: "Rhino Beetle", rarity: 'R', types: ["metal"], stage: 1, image: require('../assets/art/cards/bugs/rhino-beetle.webp') },
  { id: 'rhino-beetle', kind: 'bug', name: "Horned Juggernaut", rarity: 'R', types: ["metal"], stage: 2, image: require('../assets/art/cards/bugs/rhino-beetle-2.webp') },
  { id: 'rhino-beetle', kind: 'bug', name: "Titan Rhino", rarity: 'R', types: ["metal"], stage: 3, image: require('../assets/art/cards/bugs/rhino-beetle-3.webp') },
  { id: 'web-weaver', kind: 'bug', name: "Web Weaver", rarity: 'R', types: ["forest"], stage: 1, image: require('../assets/art/cards/bugs/web-weaver.webp') },
  { id: 'web-weaver', kind: 'bug', name: "Silk Stalker", rarity: 'R', types: ["forest"], stage: 2, image: require('../assets/art/cards/bugs/web-weaver-2.webp') },
  { id: 'web-weaver', kind: 'bug', name: "Web Overlord", rarity: 'R', types: ["forest"], stage: 3, image: require('../assets/art/cards/bugs/web-weaver-3.webp') },
  { id: 'leaf-archer', kind: 'bug', name: "Leaf Archer", rarity: 'R', types: ["forest","grassland"], stage: 1, image: require('../assets/art/cards/bugs/leaf-archer.webp') },
  { id: 'ladybug-medic', kind: 'bug', name: "Ladybug Medic", rarity: 'R', types: ["grassland"], stage: 1, image: require('../assets/art/cards/bugs/ladybug-medic.webp') },
  { id: 'bombardier', kind: 'bug', name: "Bombardier", rarity: 'R', types: ["volcanic"], stage: 1, image: require('../assets/art/cards/bugs/bombardier.webp') },
  { id: 'tide-strider', kind: 'bug', name: "Tide Strider", rarity: 'R', types: ["water"], stage: 1, image: require('../assets/art/cards/bugs/tide-strider.webp') },
  { id: 'stick-sniper', kind: 'bug', name: "Stick Sniper", rarity: 'R', types: ["forest"], stage: 1, image: require('../assets/art/cards/bugs/stick-sniper.webp') },
  { id: 'gale-cicada', kind: 'bug', name: "Gale Cicada", rarity: 'R', types: ["wind"], stage: 1, image: require('../assets/art/cards/bugs/gale-cicada.webp') },
  { id: 'moss', kind: 'guardian', name: "Moss", rarity: 'R', types: ["forest"], stage: 1, image: require('../assets/art/cards/guardians/moss.webp') },
  { id: 'steel', kind: 'guardian', name: "Steel", rarity: 'R', types: ["metal"], stage: 1, image: require('../assets/art/cards/guardians/steel.webp') },
  { id: 'gale', kind: 'guardian', name: "Gale", rarity: 'R', types: ["wind"], stage: 1, image: require('../assets/art/cards/guardians/gale.webp') },
  { id: 'glow-scorpion', kind: 'bug', name: "Glow Scorpion", rarity: 'SR', types: ["toxic","desert"], stage: 1, image: require('../assets/art/cards/bugs/glow-scorpion.webp') },
  { id: 'glow-scorpion', kind: 'bug', name: "Venomtail", rarity: 'SR', types: ["toxic","desert"], stage: 2, image: require('../assets/art/cards/bugs/glow-scorpion-2.webp') },
  { id: 'glow-scorpion', kind: 'bug', name: "Plague Scorpion", rarity: 'SR', types: ["toxic","desert"], stage: 3, image: require('../assets/art/cards/bugs/glow-scorpion-3.webp') },
  { id: 'thorn-cannon', kind: 'bug', name: "Thorn Cannon", rarity: 'SR', types: ["grassland"], stage: 1, image: require('../assets/art/cards/bugs/thorn-cannon.webp') },
  { id: 'thorn-cannon', kind: 'bug', name: "Bramble Mortar", rarity: 'SR', types: ["grassland"], stage: 2, image: require('../assets/art/cards/bugs/thorn-cannon-2.webp') },
  { id: 'thorn-cannon', kind: 'bug', name: "Thorn Dreadnought", rarity: 'SR', types: ["grassland"], stage: 3, image: require('../assets/art/cards/bugs/thorn-cannon-3.webp') },
  { id: 'frost-moth', kind: 'bug', name: "Frost Moth", rarity: 'SR', types: ["snow","wind"], stage: 1, image: require('../assets/art/cards/bugs/frost-moth.webp') },
  { id: 'volt-dragonfly', kind: 'bug', name: "Volt Dragonfly", rarity: 'SR', types: ["electric","wind"], stage: 1, image: require('../assets/art/cards/bugs/volt-dragonfly.webp') },
  { id: 'dune-antlion', kind: 'bug', name: "Dune Antlion", rarity: 'SR', types: ["desert"], stage: 1, image: require('../assets/art/cards/bugs/dune-antlion.webp') },
  { id: 'blade-centipede', kind: 'bug', name: "Blade Centipede", rarity: 'SR', types: ["metal","earth"], stage: 1, image: require('../assets/art/cards/bugs/blade-centipede.webp') },
  { id: 'scorpwasp', kind: 'hybrid', name: "Scorpwasp", rarity: 'SR', types: ["volcanic","toxic"], stage: 1, image: require('../assets/art/cards/hybrids/scorpwasp.webp') },
  { id: 'voltwasp', kind: 'hybrid', name: "Voltwasp", rarity: 'SR', types: ["electric","wind"], stage: 1, image: require('../assets/art/cards/hybrids/voltwasp.webp') },
  { id: 'crystal-scorpion', kind: 'hybrid', name: "Crystal Scorpion", rarity: 'SR', types: ["snow","toxic"], stage: 1, image: require('../assets/art/cards/hybrids/crystal-scorpion.webp') },
  { id: 'spider-commander', kind: 'hybrid', name: "Spider Commander", rarity: 'SR', types: ["earth","forest"], stage: 1, image: require('../assets/art/cards/hybrids/spider-commander.webp') },
  { id: 'frost', kind: 'guardian', name: "Frost", rarity: 'SR', types: ["snow"], stage: 1, image: require('../assets/art/cards/guardians/frost.webp') },
  { id: 'tide', kind: 'guardian', name: "Tide", rarity: 'SR', types: ["water"], stage: 1, image: require('../assets/art/cards/guardians/tide.webp') },
  { id: 'venom', kind: 'guardian', name: "Venom", rarity: 'SR', types: ["toxic"], stage: 1, image: require('../assets/art/cards/guardians/venom.webp') },
  { id: 'dune', kind: 'guardian', name: "Dune", rarity: 'SR', types: ["desert"], stage: 1, image: require('../assets/art/cards/guardians/dune.webp') },
  { id: 'blade-mantis', kind: 'bug', name: "Blade Mantis", rarity: 'SSR', types: ["forest","metal"], stage: 1, image: require('../assets/art/cards/bugs/blade-mantis.webp') },
  { id: 'steel-stag', kind: 'bug', name: "Steel Stag", rarity: 'SSR', types: ["metal"], stage: 1, image: require('../assets/art/cards/bugs/steel-stag.webp') },
  { id: 'magma-beetle', kind: 'bug', name: "Magma Beetle", rarity: 'SSR', types: ["volcanic","earth"], stage: 1, image: require('../assets/art/cards/bugs/magma-beetle.webp') },
  { id: 'steel-centistag', kind: 'hybrid', name: "Steel Centistag", rarity: 'SSR', types: ["metal","earth"], stage: 1, image: require('../assets/art/cards/hybrids/steel-centistag.webp') },
  { id: 'magmafrost-beetle', kind: 'hybrid', name: "Magmafrost Beetle", rarity: 'SSR', types: ["volcanic","snow"], stage: 1, image: require('../assets/art/cards/hybrids/magmafrost-beetle.webp') },
  { id: 'rhinomantis', kind: 'hybrid', name: "Rhinomantis", rarity: 'SSR', types: ["metal","forest"], stage: 1, image: require('../assets/art/cards/hybrids/rhinomantis.webp') },
  { id: 'radiant-moth', kind: 'hybrid', name: "Radiant Moth", rarity: 'SSR', types: ["wind","electric"], stage: 1, image: require('../assets/art/cards/hybrids/radiant-moth.webp') },
  { id: 'venom-tanker', kind: 'hybrid', name: "Venom Tanker", rarity: 'SSR', types: ["toxic","swamp"], stage: 1, image: require('../assets/art/cards/hybrids/venom-tanker.webp') },
  { id: 'twin-bombard', kind: 'hybrid', name: "Twin Bombard", rarity: 'SSR', types: ["metal","volcanic"], stage: 1, image: require('../assets/art/cards/hybrids/twin-bombard.webp') },
  { id: 'violet', kind: 'guardian', name: "Violet", rarity: 'SSR', types: ["toxic"], stage: 1, image: require('../assets/art/cards/guardians/violet.webp') },
  { id: 'magma', kind: 'guardian', name: "Magma", rarity: 'SSR', types: ["volcanic"], stage: 1, image: require('../assets/art/cards/guardians/magma.webp') },
  { id: 'crimson', kind: 'guardian', name: "Crimson", rarity: 'SSR', types: ["volcanic"], stage: 1, image: require('../assets/art/cards/guardians/crimson.webp') },
  { id: 'glacier', kind: 'guardian', name: "Glacier", rarity: 'SSR', types: ["snow"], stage: 1, image: require('../assets/art/cards/guardians/glacier.webp') },
  { id: 'storm', kind: 'guardian', name: "Storm", rarity: 'SSR', types: ["electric"], stage: 1, image: require('../assets/art/cards/guardians/storm.webp') },
  { id: 'dragon-emperor', kind: 'hybrid', name: "Dragon Emperor", rarity: 'UR', types: ["toxic","metal"], stage: 1, image: require('../assets/art/cards/hybrids/dragon-emperor.webp') },
  { id: 'celestial-empress', kind: 'hybrid', name: "Celestial Empress", rarity: 'UR', types: ["electric","snow"], stage: 1, image: require('../assets/art/cards/hybrids/celestial-empress.webp') },
  { id: 'gold', kind: 'guardian', name: "Gold", rarity: 'UR', types: ["desert"], stage: 1, image: require('../assets/art/cards/guardians/gold.webp') },
  { id: 'diamond', kind: 'guardian', name: "Diamond", rarity: 'UR', types: ["snow"], stage: 1, image: require('../assets/art/cards/guardians/diamond.webp') },
];
/** Words painted in the logo's lettering, with their width divided by height. */
export const WORDS: Partial<Record<'battle' | 'infinite-war' | 'ready' | 'fight' | 'paused' | 'victory' | 'defeat' | 'apex-guardian', { image: number; ratio: number }>> = {
  'battle': { image: require('../assets/art/ui-art/word-battle.png'), ratio: 2.928 },
  'infinite-war': { image: require('../assets/art/ui-art/word-infinite-war.png'), ratio: 4.179 },
  'ready': { image: require('../assets/art/ui-art/word-ready.png'), ratio: 2.710 },
  'fight': { image: require('../assets/art/ui-art/word-fight.png'), ratio: 2.425 },
  'paused': { image: require('../assets/art/ui-art/word-paused.png'), ratio: 2.947 },
  'victory': { image: require('../assets/art/ui-art/word-victory.png'), ratio: 2.825 },
  'defeat': { image: require('../assets/art/ui-art/word-defeat.png'), ratio: 3.104 },
  'apex-guardian': { image: require('../assets/art/ui-art/word-apex-guardian.png'), ratio: 4.561 },
};
