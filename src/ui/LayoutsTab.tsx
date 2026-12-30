// Saved teams: each keeps six bugs, what they carry and the five Guardians.
import { useState } from 'react';
import { FlatList, Image, Platform, Pressable, TextInput, View } from 'react-native';
import { GUARDIAN_ART, SKIN, wornArt } from '../art';
import { playSfx } from '../audio/sfx';
import { LAYOUTS_MAX } from '../game/gear';
import { addLayout, cleanName, LAYOUT_NAME_MAX, pickLayout, removeLayout, renameLayout, useSave } from '../save';
import { WornBadge } from './GearTab';
import { Button, GOLD, STEEL, T } from './kit';
import { useStage } from './stage';

export function LayoutsTab({ top, foot }: { top: number; foot: number }) {
  const { u, h, up } = useStage();
  const { layouts, layout } = useSave();
  /** The one being renamed, and the one whose Delete was pressed once. */
  const [naming, setNaming] = useState<{ i: number; name: string } | null>(null);
  const [sure, setSure] = useState<number | null>(null);
  const done = () => { if (naming) { renameLayout(naming.i, naming.name); playSfx('name_set'); setNaming(null); } };
  const add = (copyOf?: number) => { setSure(null); setNaming(null); playSfx(addLayout(copyOf) ? 'ui_confirm' : 'place_denied'); };
  const row = up ? 262 : 128;
  return (
    <>
      <FlatList
        data={layouts} keyExtractor={(_, i) => `${i}`} extraData={[layout, naming, sure]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        style={{ position: 'absolute', left: 0, right: 0, top: top * u, height: (h - top - foot) * u }}
        contentContainerStyle={{ paddingHorizontal: 20 * u, paddingBottom: (naming && Platform.OS !== 'web' ? 360 : 12) * u }}
        renderItem={({ item, index: i }) => {
          const on = i === layout;
          const who = (
            <View style={{ width: (up ? 200 : 212) * u }}>
              {naming?.i === i ? (
                <TextInput
                  autoFocus value={naming.name} onChangeText={(v) => setNaming({ i, name: cleanName(v, LAYOUT_NAME_MAX) })} onSubmitEditing={done} maxLength={LAYOUT_NAME_MAX} autoCorrect={false} returnKeyType="done" allowFontScaling={false} selectTextOnFocus
                  accessibilityLabel="Layout name"
                  style={[{ width: (up ? 192 : 204) * u, height: 50 * u, paddingHorizontal: 8 * u, paddingVertical: 0, color: '#fff', backgroundColor: '#000', fontFamily: 'SairaCondensed_800ExtraBold', fontSize: 27 * u }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
                />
              ) : <T size={30} color={on ? GOLD : undefined} shade lines={1}>{item.name}</T>}
              <T size={19} bold={false} color={STEEL}>{on ? 'In use' : 'Tap to use'}</T>
            </View>
          );
          const team = (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}>
              {item.team.map((id) => (
                <View key={id} style={{ width: (up ? 62 : 78) * u, height: 100 * u, alignItems: 'center' }}>
                  <Image source={wornArt(id, 1).still} resizeMode="contain" fadeDuration={0} style={{ width: 76 * u, height: 76 * u }} />
                  <WornBadge worn={item.outfit[id]} w={78} />
                </View>
              ))}
              <View style={{ width: (up ? 80 : 118) * u, marginLeft: 4 * u, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
                {item.guard.map((id) => <Image key={id} source={GUARDIAN_ART[id].still} resizeMode="contain" fadeDuration={0} style={{ width: 39 * u, height: 39 * u }} />)}
              </View>
            </View>
          );
          const does = (
            <View style={{ flexDirection: 'row' }}>
            {naming?.i === i ? <Button label="Save" onPress={done} w={176} /> : (
              <>
                <Button label="Rename" onPress={() => { playSfx('ui_open'); setSure(null); setNaming({ i, name: item.name }); }} w={176} art={SKIN['btn-wide-blue']} />
                <Button label="Copy" onPress={() => add(i)} w={176} art={SKIN['btn-wide-blue']} style={{ opacity: layouts.length < LAYOUTS_MAX ? 1 : 0.5 }} />
                <Button
                  label={sure === i ? 'Sure?' : 'Delete'} w={176} art={SKIN['btn-wide-red']} style={{ opacity: layouts.length > 1 ? 1 : 0.5 }}
                  onPress={() => { if (layouts.length < 2) return playSfx('place_denied'); if (sure !== i) { playSfx('ui_open'); return setSure(i); } setSure(null); playSfx('remove_bug'); removeLayout(i); }}
                />
              </>
            )}
            </View>
          );
          return (
            <Pressable
              testID={`layout-${i}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${item.name}${on ? ', in use' : ''}`}
              onPress={() => { if (!on) { playSfx('ui_confirm'); setSure(null); setNaming(null); pickLayout(i); } }}
              style={{ height: row * u, marginBottom: 8 * u, flexDirection: up ? 'column' : 'row', alignItems: up ? 'stretch' : 'center', justifyContent: 'center', paddingHorizontal: 16 * u, backgroundColor: on ? '#1d2b10f0' : '#0e0c09e0', borderLeftWidth: 8 * u, borderLeftColor: on ? '#4fbf2a' : '#3a342a' }}
            >
              {up ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>{who}<View style={{ height: 104 * u, flex: 1, flexDirection: 'row' }}>{team}</View></View>
                  <View style={{ alignItems: 'center' }}>{does}</View>
                </>
              ) : <>{who}{team}{does}</>}
            </Pressable>
          );
        }}
      />
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, bottom: -300 * u, height: (foot + 300) * u, backgroundColor: '#0b0a08' }} />
      <View style={{ position: 'absolute', left: 24 * u, right: 12 * u, bottom: 0, height: foot * u, flexDirection: 'row', alignItems: 'center', gap: 14 * u }}>
        <View style={{ flex: 1 }}><T size={22} bold={false} lines={up ? 3 : 1}>{`Changes to your bugs, gear and Guardians are saved in the layout in use. ${layouts.length} of ${LAYOUTS_MAX}.`}</T></View>
        <Button label="New layout" onPress={() => add()} w={226} style={{ opacity: layouts.length < LAYOUTS_MAX ? 1 : 0.5 }} />
      </View>
    </>
  );
}
