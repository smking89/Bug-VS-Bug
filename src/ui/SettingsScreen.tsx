// Settings: sound, graphics and controls. Also open, paused, during a battle.
import type { ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { SKIN } from '../art';
import { playSfx } from '../audio/sfx';
import { qualityOf } from '../quality';
import { type Settings, updateSave, useSave } from '../save';
import { Button, GOLD, Skin, T, Word } from './kit';
import { useBack } from './back';
import { CAN_STAND, useStage } from './stage';

const LEVELS = [[0, 'Off'], [0.25, 'Low'], [0.6, 'Medium'], [1, 'Full']] as const;
const DRAWN = { high: 'full detail', medium: 'less moving grass', low: 'still grass, simple weather, 30 frames a second' };

export function SettingsScreen({ battle, onClose, onSound }: { battle?: boolean; onClose: () => void; /** To the sound and speed check. */ onSound?: () => void }) {
  const { u, up } = useStage();
  useBack(onClose);
  const { settings } = useSave();
  const set = (change: Partial<Settings>) => { updateSave({ settings: { ...settings, ...change } }); playSfx('ui_confirm'); };
  const pick = <V,>(options: readonly (readonly [V, string])[], now: V, choose: (v: V) => void, what: string) => options.map(([v, label]) => (
    <Button key={label} label={label} onPress={() => choose(v)} w={options.length > 3 ? (up ? 176 : 172) : up ? 230 : 196} art={SKIN[now === v ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: now === v ? 1 : 0.8 }} testID={`${what}-${label}`} />
  ));
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -300 * u, bottom: -300 * u, backgroundColor: battle ? '#050604ee' : '#050604c8' }} />
      <View style={{ height: 110 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 * u }}>
        <View style={{ width: 230 * u }}><Button label="Back" onPress={onClose} w={200} art={SKIN['btn-wide-red']} /></View>
        <Word word="settings" text="Settings" h={76} maxW={up ? 220 : 420} />
        <View style={{ width: 230 * u, alignItems: 'flex-end' }}>{onSound ? <Button label="Check sound" onPress={onSound} w={220} art={SKIN['btn-wide-blue']} /> : null}</View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: (up ? 6 : 1) * u, paddingBottom: 12 * u }}>
        <Row title="Music">{pick(LEVELS, settings.music, (music) => set({ music }), 'music')}</Row>
        <Row title="Effects">{pick(LEVELS, settings.effects, (effects) => set({ effects }), 'effects')}</Row>
        <Row title="Graphics" note={`${settings.quality === 'auto' ? 'Picks what your device can keep up with. ' : ''}Now: ${DRAWN[qualityOf(settings)]}.`}>
          {pick([['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] as const, settings.quality, (quality) => set({ quality, reached: 'high' }), 'graphics')}
        </Row>
        {CAN_STAND ? <Row title="Screen" note={settings.layout === 'upright' ? 'Hold the phone upright. Enemies come from the top.' : 'Hold the phone sideways. Enemies come from the right.'}>{pick([['wide', 'Sideways'], ['upright', 'Upright']] as const, settings.layout, (layout) => set({ layout }), 'layout')}</Row> : null}
        <Row title="Fight button">{pick([['right', 'Right hand'], ['left', 'Left hand']] as const, settings.hand, (hand) => set({ hand }), 'hand')}</Row>
        <Row title="Drag bugs" note={settings.drag ? 'Hold a bug and slide it to another tile.' : 'Bugs stay put. Tap one, then its partner, to merge.'}>{pick([[true, 'On'], [false, 'Off']] as const, settings.drag, (drag) => set({ drag }), 'drag')}</Row>
        {Platform.OS === 'web' ? null : <Row title="Vibration">{pick([[true, 'On'], [false, 'Off']] as const, settings.vibration, (vibration) => set({ vibration }), 'vibration')}</Row>}
      </ScrollView>
    </View>
  );
}

function Row({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const { u, up } = useStage();
  if (up) return (
    <View style={{ alignItems: 'center', marginBottom: 14 * u }}>
      <T size={30} color={GOLD} shade>{title.toUpperCase()}</T>
      <View style={{ flexDirection: 'row' }}>{children}</View>
      {note ? <T size={23} bold={false} style={{ textAlign: 'center' }}>{note}</T> : null}
    </View>
  );
  return (
    <View style={{ width: 960 * u }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 230 * u }}><T size={30} color={GOLD} shade>{title.toUpperCase()}</T></View>
        {children}
      </View>
      {note ? <T size={20} bold={false} style={{ marginLeft: 236 * u, marginTop: -4 * u }}>{note}</T> : null}
    </View>
  );
}
