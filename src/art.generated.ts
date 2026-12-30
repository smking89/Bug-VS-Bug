// Written by scripts/import-art.mjs. Do not edit by hand.
import type { Art, Strip } from './art';
import type { BugId, EnemyId, GuardianId, ShotId } from './game/data';
import type { Habitat, Weather } from './game/types';

/** One entry per evolution stage that has been painted. */
export const BUG_ART: Record<BugId, Art[]> = {
  'rhino-beetle': [{
    still: require('../assets/art/units/rhino-beetle.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/rhino-beetle_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/rhino-beetle_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/rhino-beetle-2.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle-2_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/rhino-beetle-2_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/rhino-beetle-2_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/rhino-beetle-3.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle-3_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/rhino-beetle-3_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/rhino-beetle-3_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'spitter': [{
    still: require('../assets/art/units/spitter.png'),
    idle: { sheet: require('../assets/art/units/spitter_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/spitter_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/spitter_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/spitter-2.png'),
    idle: { sheet: require('../assets/art/units/spitter-2_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/spitter-2_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/spitter-2_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/spitter-3.png'),
    idle: { sheet: require('../assets/art/units/spitter-3_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/spitter-3_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/spitter-3_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'ant-swarm': [{
    still: require('../assets/art/units/ant-swarm.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/ant-swarm_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/ant-swarm_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/ant-swarm-2.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm-2_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/ant-swarm-2_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/ant-swarm-2_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/ant-swarm-3.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm-3_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/ant-swarm-3_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/ant-swarm-3_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'web-weaver': [{
    still: require('../assets/art/units/web-weaver.png'),
    idle: { sheet: require('../assets/art/units/web-weaver_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/web-weaver_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/web-weaver_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/web-weaver-2.png'),
    idle: { sheet: require('../assets/art/units/web-weaver-2_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/web-weaver-2_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/web-weaver-2_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/web-weaver-3.png'),
    idle: { sheet: require('../assets/art/units/web-weaver-3_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/web-weaver-3_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/web-weaver-3_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'glow-scorpion': [{
    still: require('../assets/art/units/glow-scorpion.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion_idle.png'), frames: 24, fps: 16, cols: 6 },
    attack: { sheet: require('../assets/art/units/glow-scorpion_attack.png'), frames: 17, fps: 24, cols: 6, hit: 7, muzzle: [0.756,0.661] },
    death: { sheet: require('../assets/art/units/glow-scorpion_death.png'), frames: 20, fps: 22, cols: 6 },
  }, {
    still: require('../assets/art/units/glow-scorpion-2.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion-2_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/glow-scorpion-2_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/glow-scorpion-2_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/glow-scorpion-3.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion-3_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/glow-scorpion-3_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/glow-scorpion-3_death.png'), frames: 8, fps: 12, cols: 8 },
  }],
  'thorn-cannon': [{
    still: require('../assets/art/units/thorn-cannon.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/thorn-cannon_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/thorn-cannon_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/thorn-cannon-2.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon-2_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/thorn-cannon-2_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/thorn-cannon-2_death.png'), frames: 8, fps: 12, cols: 8 },
  }, {
    still: require('../assets/art/units/thorn-cannon-3.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon-3_idle.png'), frames: 8, fps: 8, cols: 8 },
    attack: { sheet: require('../assets/art/units/thorn-cannon-3_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/units/thorn-cannon-3_death.png'), frames: 8, fps: 12, cols: 8 },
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
    walk: { sheet: require('../assets/art/enemies/fly_walk.png'), frames: 8, fps: 12, cols: 8 },
    attack: { sheet: require('../assets/art/enemies/fly_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/enemies/fly_death.png'), frames: 8, fps: 12, cols: 8 },
  },
  'crimson-hornet': {
    still: require('../assets/art/enemies/crimson-hornet.png'),
    walk: { sheet: require('../assets/art/enemies/crimson-hornet_walk.png'), frames: 8, fps: 12, cols: 8 },
    attack: { sheet: require('../assets/art/enemies/crimson-hornet_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/enemies/crimson-hornet_death.png'), frames: 8, fps: 12, cols: 8 },
  },
  'stag-beetle': {
    still: require('../assets/art/enemies/stag-beetle.png'),
    walk: { sheet: require('../assets/art/enemies/stag-beetle_walk.png'), frames: 8, fps: 12, cols: 8 },
    attack: { sheet: require('../assets/art/enemies/stag-beetle_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/enemies/stag-beetle_death.png'), frames: 8, fps: 12, cols: 8 },
  },
  'shield-termite': {
    still: require('../assets/art/enemies/shield-termite.png'),
    walk: { sheet: require('../assets/art/enemies/shield-termite_walk.png'), frames: 8, fps: 12, cols: 8 },
    attack: { sheet: require('../assets/art/enemies/shield-termite_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/enemies/shield-termite_death.png'), frames: 8, fps: 12, cols: 8 },
  },
  'black-widow': {
    still: require('../assets/art/enemies/black-widow.png'),
    walk: { sheet: require('../assets/art/enemies/black-widow_walk.png'), frames: 8, fps: 12, cols: 8 },
    attack: { sheet: require('../assets/art/enemies/black-widow_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/enemies/black-widow_death.png'), frames: 8, fps: 12, cols: 8 },
  },
  'armored-rhino': {
    still: require('../assets/art/enemies/armored-rhino.png'),
    walk: { sheet: require('../assets/art/enemies/armored-rhino_walk.png'), frames: 8, fps: 12, cols: 8 },
    attack: { sheet: require('../assets/art/enemies/armored-rhino_attack.png'), frames: 8, fps: 14, cols: 8 },
    death: { sheet: require('../assets/art/enemies/armored-rhino_death.png'), frames: 8, fps: 12, cols: 8 },
  },
};
export const GUARDIAN_ART: Record<GuardianId, Art> = {
  'gold': {
    still: require('../assets/art/guardians/gold.png'),
    running: require('../assets/art/guardians/gold-charging.png'),
    idle: { sheet: require('../assets/art/guardians/gold_idle.png'), frames: 8, fps: 8, cols: 8 },
    charge: { sheet: require('../assets/art/guardians/gold_charge.png'), frames: 8, fps: 16, cols: 8 },
  },
  'frost': {
    still: require('../assets/art/guardians/frost.png'),
    running: require('../assets/art/guardians/frost-charging.png'),
    idle: { sheet: require('../assets/art/guardians/frost_idle.png'), frames: 8, fps: 8, cols: 8 },
    charge: { sheet: require('../assets/art/guardians/frost_charge.png'), frames: 8, fps: 16, cols: 8 },
  },
  'moss': {
    still: require('../assets/art/guardians/moss.png'),
    running: require('../assets/art/guardians/moss-charging.png'),
    idle: { sheet: require('../assets/art/guardians/moss_idle.png'), frames: 8, fps: 8, cols: 8 },
    charge: { sheet: require('../assets/art/guardians/moss_charge.png'), frames: 8, fps: 16, cols: 8 },
  },
  'violet': {
    still: require('../assets/art/guardians/violet.png'),
    running: require('../assets/art/guardians/violet-charging.png'),
    idle: { sheet: require('../assets/art/guardians/violet_idle.png'), frames: 8, fps: 8, cols: 8 },
    charge: { sheet: require('../assets/art/guardians/violet_charge.png'), frames: 8, fps: 16, cols: 8 },
  },
  'magma': {
    still: require('../assets/art/guardians/magma.png'),
    running: require('../assets/art/guardians/magma-charging.png'),
    idle: { sheet: require('../assets/art/guardians/magma_idle.png'), frames: 8, fps: 8, cols: 8 },
    charge: { sheet: require('../assets/art/guardians/magma_charge.png'), frames: 8, fps: 16, cols: 8 },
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
  lawn: require('../assets/art/board/lawn.jpg'),
};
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
