// Written by scripts/import-art.mjs. Do not edit by hand.
import type { Art, Strip } from './art';
import type { EnemyId, GuardianId, ShotId, UnitId } from './game/data';

export const UNIT_ART: Record<UnitId, Art> = {
  'rhino-beetle': {
    still: require('../assets/art/units/rhino-beetle.png'),
    idle: { sheet: require('../assets/art/units/rhino-beetle_idle.png'), frames: 8, fps: 8 },
    attack: { sheet: require('../assets/art/units/rhino-beetle_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/units/rhino-beetle_death.png'), frames: 8, fps: 12 },
  },
  'spitter': {
    still: require('../assets/art/units/spitter.png'),
    idle: { sheet: require('../assets/art/units/spitter_idle.png'), frames: 8, fps: 8 },
    attack: { sheet: require('../assets/art/units/spitter_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/units/spitter_death.png'), frames: 8, fps: 12 },
  },
  'ant-swarm': {
    still: require('../assets/art/units/ant-swarm.png'),
    idle: { sheet: require('../assets/art/units/ant-swarm_idle.png'), frames: 8, fps: 8 },
    attack: { sheet: require('../assets/art/units/ant-swarm_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/units/ant-swarm_death.png'), frames: 8, fps: 12 },
  },
  'web-weaver': {
    still: require('../assets/art/units/web-weaver.png'),
    idle: { sheet: require('../assets/art/units/web-weaver_idle.png'), frames: 8, fps: 8 },
    attack: { sheet: require('../assets/art/units/web-weaver_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/units/web-weaver_death.png'), frames: 8, fps: 12 },
  },
  'glow-scorpion': {
    still: require('../assets/art/units/glow-scorpion.png'),
    idle: { sheet: require('../assets/art/units/glow-scorpion_idle.png'), frames: 8, fps: 8 },
    attack: { sheet: require('../assets/art/units/glow-scorpion_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/units/glow-scorpion_death.png'), frames: 8, fps: 12 },
  },
  'thorn-cannon': {
    still: require('../assets/art/units/thorn-cannon.png'),
    idle: { sheet: require('../assets/art/units/thorn-cannon_idle.png'), frames: 8, fps: 8 },
    attack: { sheet: require('../assets/art/units/thorn-cannon_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/units/thorn-cannon_death.png'), frames: 8, fps: 12 },
  },
};
export const ENEMY_ART: Record<EnemyId, Art> = {
  'fly': {
    still: require('../assets/art/enemies/fly.png'),
    walk: { sheet: require('../assets/art/enemies/fly_walk.png'), frames: 8, fps: 12 },
    attack: { sheet: require('../assets/art/enemies/fly_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/enemies/fly_death.png'), frames: 8, fps: 12 },
  },
  'stag-beetle': {
    still: require('../assets/art/enemies/stag-beetle.png'),
    walk: { sheet: require('../assets/art/enemies/stag-beetle_walk.png'), frames: 8, fps: 12 },
    attack: { sheet: require('../assets/art/enemies/stag-beetle_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/enemies/stag-beetle_death.png'), frames: 8, fps: 12 },
  },
  'armored-rhino': {
    still: require('../assets/art/enemies/armored-rhino.png'),
    walk: { sheet: require('../assets/art/enemies/armored-rhino_walk.png'), frames: 8, fps: 12 },
    attack: { sheet: require('../assets/art/enemies/armored-rhino_attack.png'), frames: 8, fps: 14 },
    death: { sheet: require('../assets/art/enemies/armored-rhino_death.png'), frames: 8, fps: 12 },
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
};
export const BURST_ART: Record<'hit-star' | 'web-trap' | 'toxic-splat' | 'explosion' | 'dust', Strip> = {
  'hit-star': { sheet: require('../assets/art/fx/hit-star_play.png'), frames: 8, fps: 16 },
  'web-trap': { sheet: require('../assets/art/fx/web-trap_play.png'), frames: 8, fps: 16 },
  'toxic-splat': { sheet: require('../assets/art/fx/toxic-splat_play.png'), frames: 8, fps: 16 },
  'explosion': { sheet: require('../assets/art/fx/explosion_play.png'), frames: 8, fps: 16 },
  'dust': { sheet: require('../assets/art/fx/dust_play.png'), frames: 8, fps: 16 },
};
export const SKIN = {
  'nectar': require('../assets/art/ui-art/nectar.png'),
  'btn-green': require('../assets/art/ui-art/btn-green.png'),
  'btn-blue': require('../assets/art/ui-art/btn-blue.png'),
  'btn-red': require('../assets/art/ui-art/btn-red.png'),
  'btn-pause': require('../assets/art/ui-art/btn-pause.png'),
  'panel-dialog': require('../assets/art/ui-art/panel-dialog.png'),
  'panel-info': require('../assets/art/ui-art/panel-info.png'),
  'pill-resource': require('../assets/art/ui-art/pill-resource.png'),
  'plaque-title': require('../assets/art/ui-art/plaque-title.png'),
  'banner-victory': require('../assets/art/ui-art/banner-victory.png'),
  'banner-defeat': require('../assets/art/ui-art/banner-defeat.png'),
  background: require('../assets/art/board/background.jpg'),
  lawn: require('../assets/art/board/lawn.jpg'),
};
