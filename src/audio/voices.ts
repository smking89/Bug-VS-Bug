// Which family voice each bug and enemy uses. Play `voice_<family>_hurt` and `voice_<family>_death`.
// The Glow Scorpion keeps its own glow_scorpion_hurt and glow_scorpion_death.
export type Voice = 'beetle_small' | 'beetle_big' | 'beetle_huge' | 'flyer_small' | 'flyer_big' | 'spider' | 'crawler' | 'hopper' | 'reptile' | 'amphibian';
export const VOICE: Record<string, Voice> = {
  // player's bugs
  'ladybug-medic': 'beetle_small', bombardier: 'beetle_small', 'boulder-dung': 'beetle_small',
  'thorn-cannon': 'beetle_big', 'steel-stag': 'beetle_big', 'magma-beetle': 'beetle_big', 'twin-bombard': 'beetle_big', 'steel-centistag': 'beetle_big',
  'rhino-beetle': 'beetle_huge', 'magmafrost-beetle': 'beetle_huge', 'dragon-emperor': 'beetle_huge',
  'needle-mosquito': 'flyer_small', 'nectar-firefly': 'flyer_small', 'volt-dragonfly': 'flyer_small', voltwasp: 'flyer_small', 'frost-moth': 'flyer_small',
  spitter: 'flyer_big', scorpwasp: 'flyer_big', 'venom-tanker': 'flyer_big', 'gale-cicada': 'flyer_big', 'radiant-moth': 'flyer_big', 'celestial-empress': 'flyer_big',
  'web-weaver': 'spider', 'spider-commander': 'spider', 'crystal-scorpion': 'spider', 'glow-scorpion': 'spider', 'tide-strider': 'spider',
  'toxic-caterpillar': 'crawler', 'blade-centipede': 'crawler', 'dune-antlion': 'crawler',
  'ant-swarm': 'hopper', 'digger-cricket': 'hopper', 'stick-sniper': 'hopper', 'leaf-archer': 'hopper', 'blade-mantis': 'hopper', rhinomantis: 'hopper',
  // the 25 bugs added on 2026-12-30
  'pebble-pillbug': 'beetle_small', 'mirage-scarab': 'beetle_small', 'lantern-beetle': 'beetle_small', 'frostbite-weevil': 'beetle_small', 'blight-roach': 'beetle_small',
  'acid-bombardier': 'beetle_big', 'storm-termite-queen': 'beetle_big', 'glacier-mammoth': 'beetle_huge', 'crystalline-behemoth': 'beetle_huge', 'mantis-sovereign': 'beetle_huge',
  'dewdrop-aphid': 'flyer_small', 'whirlwind-lacewing': 'flyer_small', 'solstice-cicada': 'flyer_big', 'eclipse-moth': 'flyer_big', 'sunburst-wasp': 'flyer_big', 'solaris-monarch': 'flyer_big', 'tempest-archon': 'flyer_big',
  'trapdoor-spider': 'spider', 'glow-grub': 'crawler', 'mire-leech': 'crawler', 'permafrost-earwig': 'crawler', 'cataclysm-worm': 'crawler',
  'cinder-flea': 'hopper', 'leafhopper-scout': 'hopper', 'static-cricket': 'hopper',
  // the first creatures that are not bugs
  'dunehood-cobra': 'reptile', mirejaw: 'reptile', 'bristleback-tarantula': 'spider', 'dewdart-frog': 'amphibian', 'thunderclub-shrimp': 'beetle_big',
  // enemies
  jadehorn: 'beetle_huge', emberfang: 'beetle_big', gnat: 'flyer_small', mite: 'crawler', skater: 'hopper',
  fly: 'flyer_small', 'crimson-hornet': 'flyer_big', 'boss-hornet-queen': 'flyer_big', 'stag-beetle': 'beetle_big', 'armored-rhino': 'beetle_huge', 'boss-tyrant': 'beetle_huge',
  'shield-termite': 'beetle_small', 'tin-roach': 'beetle_small', 'black-widow': 'spider', 'blood-tick': 'crawler', 'spring-flea': 'hopper', 'spike-locust': 'hopper',
};
