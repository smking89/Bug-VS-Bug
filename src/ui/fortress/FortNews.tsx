// What a battle left for the fortress, shown for a few seconds at the foot of the screen: materials, XP, and a new
// fortress level when there is one.
import { Image, type ImageSourcePropType, View } from 'react-native';
import { MATS, type Mat, type Spoils } from '../../game/fortress';
import { Plate } from '../home/Plate';
import { T } from '../kit';
import { CREAM, GOLD_WORD, GOOD, SIZE } from '../plates';
import { useStage } from '../stage';

const MAT_ART: Record<Mat, ImageSourcePropType> = { wood: require('../../../assets/fortress/mat-wood.webp'), stone: require('../../../assets/fortress/mat-stone.webp'), metal: require('../../../assets/fortress/mat-metal.webp'), crystal: require('../../../assets/fortress/mat-crystal.webp'), diamond: require('../../../assets/fortress/mat-diamond.webp') };

export function FortNews({ spoils }: { spoils: Spoils }) {
  const { u, w, h } = useStage(), got = MATS.filter((m) => spoils.mats[m]), pw = Math.min(w - 24, 660);
  const line = spoils.now > spoils.was ? `Your fortress reached level ${spoils.now}!` : spoils.grew.length ? `${spoils.grew.length === 1 ? 'A creature' : `${spoils.grew.length} creatures`} gained a level` : `+${spoils.xp} XP for your creatures`;
  return (
    <View pointerEvents="none" testID="fort-news" accessibilityLabel={`For your fortress: ${got.map((m) => `${spoils.mats[m]} ${m}`).join(', ')}. ${line}`} style={{ position: 'absolute', left: ((w - pw) / 2) * u, top: (h - 300) * u }}>
      <Plate w={pw} h={148} edge="thin" row={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 * u }}>
          <T size={SIZE.small} fit lines={1} color={GOLD_WORD} shade>Fortress</T>
          {got.map((m) => (
            <View key={m} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image source={MAT_ART[m]} resizeMode="contain" fadeDuration={0} style={{ width: 48 * u, height: 48 * u, marginRight: 6 * u }} />
              <T size={SIZE.normal} fit lines={1} color={CREAM} shade>{`+${spoils.mats[m]}`}</T>
            </View>
          ))}
        </View>
        <T size={SIZE.small} fit lines={1} color={spoils.now > spoils.was ? GOOD : CREAM} shade>{line}</T>
      </Plate>
    </View>
  );
}
