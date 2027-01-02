// What the travel map changes in the save: steps along the trails, and what a fight there ended in.
import { fightsAt, type Journey, type MapFight, type Outcome, enter, type RealmId, type Report, settle, visit } from '../../game/kingdoms';
import { getSave, updateSave } from '../../save';
import { giveRewards } from '../rewards/give';

function keep(o: Outcome | null) {
  if (!o) return null;
  updateSave({ journey: o.journey });
  if (o.coins > 0) giveRewards([{ type: 'coins', n: o.coins }], { big: o.told === 'realm-won' });
  else if (o.coins < 0) updateSave({ coins: Math.max(0, getSave().coins + o.coins) });
  return o;
}
export const enterRealm = (realm: RealmId) => updateSave({ journey: enter(getSave().journey, realm) });
/** A stop without a fight. */
export const visitStop = (stop: string, buy = false) => keep(visit(getSave().journey, stop, buy, getSave().coins));
/** Called when a map fight is over, by whichever battle screen played it. */
export function settleFight(f: MapFight, how: boolean | Report): Outcome | null {
  const j: Journey = getSave().journey;
  return j.realm === f.realm && fightsAt(j, f.stop) ? keep(settle(j, f.stop, how)) : null;
}
