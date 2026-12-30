import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, ImageSourcePropType, Pressable, View } from 'react-native';
import { BurstId, SKIN, UI_ART, UNIT_ART } from '../art';
import { playSfx, setAmbience, soundFor } from '../audio/sfx';
import { CAMPAIGN_WAVES, COLS, LANES, ShotId, UNITS, UNIT_ORDER, UnitId } from '../game/data';
import { Battle, GameEvent, Mode } from '../game/engine';
import { Actors, Fx, FX_LIFE, Lawn, Plinths, Tiles } from './Field';
import { Button, CREAM, INK, Panel, PARCHMENT, Plate, Skin, T } from './kit';
import { useStage } from './stage';

const STEP = 1 / 60;
const BURST: Record<ShotId, BurstId> = { spit: 'hit-star', web: 'web-trap', venom: 'toxic-splat', thorn: 'explosion' };

export function BattleScreen({ mode, muted, onMute, onRestart, onQuit }: {
  mode: Mode; muted: boolean; onMute: () => void; onRestart: () => void; onQuit: () => void;
}) {
  const { u, w, h, lawn } = useStage();
  const [battle] = useState(() => new Battle(mode));
  const [, redraw] = useState(0);
  const [paused, setPaused] = useState(false);
  const [card, setCard] = useState<UnitId | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const fx = useRef<Fx[]>([]);
  const banner = useRef<{ text: string; until: number } | null>(null);
  const shakeUntil = useRef(0);
  const nudge = useRef<{ text: string; until: number } | null>(null);

  const react = useCallback((e: GameEvent) => {
    playSfx(soundFor(e));
    const at = battle.time;
    const add = (f: Fx) => { if (fx.current.length < 60) fx.current.push(f); };
    switch (e.type) {
      case 'place': case 'recall': add({ kind: 'burst', at, lane: e.lane, x: e.x, art: 'dust' }); break;
      case 'hit': add({ kind: 'burst', at, lane: e.lane, x: e.x - 0.2, art: e.shot ? BURST[e.shot] : 'hit-star' }); break;
      case 'enemy-death':
        add({ kind: 'enemy-corpse', at, lane: e.lane, x: e.x, id: e.enemy });
        add({ kind: 'bounty', at, lane: e.lane, x: e.x, text: `+${e.bounty}` });
        break;
      case 'unit-death': add({ kind: 'unit-corpse', at, lane: e.lane, x: e.x, id: e.unit }); break;
      case 'guardian':
        playSfx('guardian_charge');
        shakeUntil.current = at + 0.6;
        banner.current = { text: 'Apex Guardian unleashed!', until: at + 1.6 };
        break;
      case 'wave-start': banner.current = { text: e.final ? 'Final wave!' : `Wave ${e.wave}`, until: at + 1.8 }; break;
      case 'wave-clear': banner.current = { text: `Wave ${e.wave} cleared`, until: at + 1.8 }; break;
    }
  }, [battle]);

  useEffect(() => {
    if (paused) return;
    let raf = 0, last = 0, owed = 0;
    const frame = (ms: number) => {
      // A slow frame slows the battle down instead of skipping ahead.
      owed += Math.min(0.1, last ? (ms - last) / 1000 : 0);
      last = ms;
      let moved = false;
      while (owed >= STEP) { battle.step(STEP); owed -= STEP; moved = true; }
      if (moved) {
        battle.drainEvents().forEach(react);
        fx.current = fx.current.filter((f) => battle.time - f.at < FX_LIFE[f.kind]);
        redraw((n) => n + 1);
      }
      if (!battle.over) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [battle, paused, react]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active' && battle.wave > 0) setPaused(true); });
    return () => sub.remove();
  }, [battle]);

  const quiet = paused || battle.over;
  useEffect(() => {
    setAmbience(!quiet);
    return () => setAmbience(false);
  }, [quiet]);

  // Three ticks before a wave starts by itself.
  const tick = battle.rest !== null && battle.rest <= 3 ? Math.ceil(battle.rest) : 0;
  useEffect(() => { if (tick > 0) playSfx('countdown_tick'); }, [tick]);

  const say = useCallback((text: string) => {
    playSfx('place_denied');
    nudge.current = { text, until: Date.now() + 1400 };
  }, []);

  const chooseCard = useCallback((id: UnitId) => {
    playSfx('card_select');
    setPicked(null);
    setCard((c) => (c === id ? null : id));
  }, []);

  const onTile = useCallback((lane: number, col: number) => {
    const here = battle.unitAt(lane, col);
    if (here) { setCard(null); setPicked((p) => (p === here.key ? null : here.key)); return; }
    setPicked(null);
    if (!card) return;
    const result = battle.place(card, lane, col);
    if (result === 'ok') { if (!battle.canAfford(card)) setCard(null); }
    else if (result === 'poor') say(`${UNITS[card].name} costs ${UNITS[card].cost} Nectar`);
    else if (result === 'recharging') say(`${UNITS[card].name} is still recharging`);
  }, [battle, card, say]);

  const now = battle.time;
  const unit = battle.units.find((x) => x.key === picked);
  let taken = '';
  for (let l = 0; l < LANES; l++) for (let c = 0; c < COLS; c++) taken += battle.unitAt(l, c) ? '1' : '0';
  const shake = now < shakeUntil.current ? Math.sin(now * 90) * 5 * u : 0;
  const about = unit ? UNITS[unit.id] : card ? UNITS[card] : null;

  const barY = h - 136;
  const infoW = 258, readyW = 206;
  const cardsX = 12 + infoW + 10;
  const cardW = Math.min(150, (w - cardsX - readyW - 24) / UNIT_ORDER.length);
  const cardsLeft = cardsX + (w - readyW - 22 - cardsX - cardW * UNIT_ORDER.length) / 2;
  const waveText = mode === 'campaign' ? `Wave ${Math.max(1, battle.wave)}/${CAMPAIGN_WAVES}` : `Wave ${Math.max(1, battle.wave)}`;

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, transform: [{ translateX: shake }] }}>
        <Lawn />
        <Plinths spent={battle.guardians.map((g) => (g.state === 'ready' ? '0' : '1')).join('')} />
        <Tiles placing={card} taken={taken} onTile={onTile} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
          <Actors battle={battle} fx={fx.current} selected={picked} />
        </View>
      </View>

      {/* Top bar */}
      <Panel x={8} y={8} w={206} h={80} art={SKIN['pill-resource']} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Image source={SKIN.nectar} style={{ width: 46 * u, height: 46 * u, marginLeft: 26 * u }} />
        <View style={{ flex: 1, alignItems: 'center', marginRight: 22 * u }} accessibilityLabel={`${battle.nectar} Nectar`}><T size={40} shade>{battle.nectar}</T></View>
      </Panel>
      <Panel x={w - 416} y={6} w={236} h={86} art={SKIN['plaque-title']} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <T size={32} color={INK}>{waveText.toUpperCase()}</T>
        <View style={{ width: 150 * u, height: 7 * u, borderRadius: 4 * u, backgroundColor: '#8a6a3c' }}>
          <View style={{ width: `${battle.waveProgress * 100}%`, height: '100%', borderRadius: 4 * u, backgroundColor: '#c8321f' }} />
        </View>
      </Panel>
      <Button label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={onMute} w={78} h={76} art={SKIN['btn-blue']} style={{ position: 'absolute', left: (w - 170) * u, top: 10 * u }}>
        <Image source={muted ? UI_ART.soundOff : UI_ART.soundOn} style={{ width: 42 * u, height: 42 * u }} />
      </Button>
      <Button label="Pause" onPress={() => { playSfx('ui_open'); setPaused(true); }} w={78} h={76} art={SKIN['btn-pause']} style={{ position: 'absolute', left: (w - 86) * u, top: 10 * u }}>
        <View />
      </Button>

      {/* Bottom bar */}
      <Panel x={12} y={barY} w={infoW} h={126} art={SKIN['panel-info']} style={{ paddingHorizontal: 20 * u, paddingVertical: 11 * u }}>
        {about ? (
          <>
            <T size={28} lines={1}>{about.name.toUpperCase()}</T>
            {unit ? (
              <>
                <T size={20} color="#cfe6ee" bold={false}>{`Health ${Math.ceil(unit.hp)}/${unit.maxHp}`}</T>
                <Button label={`Recall for ${battle.refundFor(unit)}`} onPress={() => { battle.recall(unit.key); setPicked(null); }} w={214} h={46} size={22} art={SKIN['btn-red']} style={{ marginTop: 1 * u }} />
              </>
            ) : (
              <>
                <T size={22} color="#ffc24a">{about.role.toUpperCase()}</T>
                <T size={21} color="#e4f1f5" bold={false} lines={2}>{about.blurb}</T>
              </>
            )}
          </>
        ) : (
          <T size={24} color="#e4f1f5" bold={false}>{battle.units.length ? 'Tap a card, then a tile. Tap a placed bug to recall it.' : 'Pick a bug below, then tap a tile on the lawn.'}</T>
        )}
      </Panel>
      {UNIT_ORDER.map((id, i) => (
        <Card key={id} id={id} x={cardsLeft + i * cardW} y={barY} w={cardW - 8} selected={card === id} poor={!battle.canAfford(id)} wait={battle.rechargeLeft(id)} onPress={chooseCard} />
      ))}
      <Button
        label={battle.phase === 'prep' ? 'Ready!' : 'Fight!'}
        onPress={() => { battle.startWave(); }}
        disabled={battle.phase !== 'prep'}
        w={readyW} h={126}
        art={SKIN[battle.phase === 'prep' ? 'btn-green' : 'btn-red']}
        style={{ position: 'absolute', left: (w - readyW - 12) * u, top: barY * u }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}>
          {battle.phase === 'prep' ? <Tick /> : null}
          <T size={battle.phase === 'prep' ? 40 : 38} color="#fff6dc" shade>{battle.phase === 'prep' ? 'READY!' : 'FIGHT!'}</T>
        </View>
        <T size={23} color="#eaf7dc" bold={false}>
          {battle.phase !== 'prep' ? `${battle.enemies.length + battle.spawns.length} bugs left` : battle.rest === null ? 'Start wave 1' : `Next wave in ${Math.ceil(battle.rest)}`}
        </T>
      </Button>

      {/* Messages */}
      {banner.current && now < banner.current.until && !battle.over ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, width: lawn.w * u, top: (lawn.y - 40) * u, alignItems: 'center' }}>
          <View style={{ height: 130 * u, minWidth: 400 * u }}><Skin art={SKIN['plaque-title']}><View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 92 * u }}><T size={48} color={INK} style={{ textAlign: 'center' }}>{banner.current.text.toUpperCase()}</T></View></Skin></View>
        </View>
      ) : null}
      {nudge.current && Date.now() < nudge.current.until ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (barY - 58) * u, alignItems: 'center' }}>
          <View style={{ backgroundColor: '#8a1f14', paddingHorizontal: 24 * u, paddingVertical: 6 * u, borderRadius: 10 * u }}><T size={30} color="#fff">{nudge.current.text}</T></View>
        </View>
      ) : null}

      {paused && !battle.over ? (
        <Overlay title="Paused">
          <Button label="Resume" onPress={() => { playSfx('ui_close'); setPaused(false); }} w={360} />
          <Button label="Restart" onPress={onRestart} w={360} art={SKIN['btn-blue']} />
          <Button label="Quit to menu" onPress={onQuit} w={360} art={SKIN['btn-red']} />
        </Overlay>
      ) : null}
      {battle.over ? (
        <Overlay title={battle.phase === 'won' ? 'The lawn is yours!' : 'The lawn has fallen'} ribbon={SKIN[battle.phase === 'won' ? 'banner-victory' : 'banner-defeat']}>
          <T size={32} color={INK} bold={false} style={{ textAlign: 'center' }}>
            {`${battle.phase === 'won' ? 'You held all 12 waves' : `You reached wave ${battle.wave}`} and beat ${battle.kills} bugs.\nApex Guardians left: ${battle.guardians.filter((g) => g.state === 'ready').length} of ${LANES}`}
          </T>
          <Button label="Play again" onPress={onRestart} w={360} />
          <Button label="Menu" onPress={onQuit} w={360} art={SKIN['btn-blue']} />
        </Overlay>
      ) : null}
    </View>
  );
}

function Card({ id, x, y, w, selected, poor, wait, onPress }: {
  id: UnitId; x: number; y: number; w: number; selected: boolean; poor: boolean; wait: number; onPress: (id: UnitId) => void;
}) {
  const { u } = useStage();
  const def = UNITS[id];
  return (
    <Pressable
      testID={`card-${id}`}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: poor || wait > 0 }}
      accessibilityLabel={`${def.name}, ${def.cost} Nectar`}
      onPress={() => onPress(id)}
      style={{ position: 'absolute', left: x * u, top: (y - (selected ? 14 : 0)) * u, width: w * u, height: 126 * u }}
    >
      <Plate color={PARCHMENT} ring={selected ? '#ffe15a' : undefined} radius={10}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Image source={UNIT_ART[id].still} resizeMode="contain" style={{ width: 104 * u, height: 104 * u, marginTop: -37 * u, opacity: poor ? 0.55 : 1 }} />
        </View>
        <View style={{ backgroundColor: '#2c1a0e', borderTopWidth: 2 * u, borderColor: '#8a6430', alignItems: 'center', paddingBottom: 2 * u }}>
          <T size={26} color={poor ? '#ff9d8a' : CREAM} style={{ marginLeft: 24 * u }}>{def.cost}</T>
          <T size={w < 135 ? 16 : 18} lines={1}>{def.name.toUpperCase()}</T>
        </View>
        <Image source={SKIN.nectar} style={{ position: 'absolute', left: 1 * u, bottom: 20 * u, width: 36 * u, height: 36 * u }} />
        {wait > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${wait * 100}%`, backgroundColor: '#120c08b0' }} /> : null}
      </Plate>
    </Pressable>
  );
}

function Overlay({ title, ribbon, children }: { title: string; ribbon?: ImageSourcePropType; children: React.ReactNode }) {
  const { u } = useStage();
  return (
    <View style={{ position: 'absolute', left: -400 * u, right: -400 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#0d1407c8', alignItems: 'center', justifyContent: 'center' }}>
      <View accessibilityViewIsModal style={{ width: 760 * u, height: 520 * u }}>
        <Skin art={SKIN['panel-dialog']}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 * u, paddingTop: 24 * u }}>
            {ribbon ? (
              <View style={{ width: 640 * u, height: 170 * u, marginTop: -110 * u }}>
                <Skin art={ribbon}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><T size={46} color="#fff6dc" shade>{title.toUpperCase()}</T></View></Skin>
              </View>
            ) : <T size={60} color={INK}>{title.toUpperCase()}</T>}
            {children}
          </View>
        </Skin>
      </View>
    </View>
  );
}

function Tick() {
  const { u } = useStage();
  return (
    <View style={{ width: 44 * u, height: 44 * u, borderRadius: 22 * u, borderWidth: 3 * u, borderColor: '#8fd06a', backgroundColor: '#1d5c12', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 24 * u, height: 13 * u, marginTop: -6 * u, borderLeftWidth: 6 * u, borderBottomWidth: 6 * u, borderColor: '#d8ff9a', transform: [{ rotate: '-45deg' }] }} />
    </View>
  );
}
