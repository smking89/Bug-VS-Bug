import { Platform, Vibration } from 'react-native';
import { getSave } from '../save';
/** A short shake of the phone. iPhones only have one long one, kept for the heaviest blows. */
export function buzz(ms: number) {
  if (!getSave().settings.vibration || Platform.OS === 'web' || (Platform.OS === 'ios' && ms < 60)) return;
  Vibration.vibrate(ms);
}
