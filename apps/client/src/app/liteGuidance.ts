import type { LiteView } from '../contracts/LiteSession.js';
import type { LiteCopyKey } from '../i18n/lite.js';

type GuidanceView = Pick<
  LiteView,
  'phase' | 'hidden' | 'enemy' | 'prompt' | 'pickup' | 'value' | 'bag'
>;

/** Presentation only: the run remains the authority for interactions and completion. */
export function liteGuidance(view: GuidanceView, quota: number): LiteCopyKey {
  if (view.hidden) return 'guideHidden';
  if (['Alert', 'Chase', 'Interact'].includes(view.enemy)) return 'guideDanger';
  if (view.phase === 'Extracting') return 'guideExtracting';
  if (view.prompt?.disabled === 'seen') return 'guideDanger';
  if (view.prompt?.disabled === 'bagFull' || view.prompt?.disabled === 'overweight')
    return 'guideFull';
  if (view.pickup > 0) return 'guideCollecting';
  if (view.prompt?.action === 'pickup') return 'guidePickup';
  if (view.prompt?.action === 'extract') return 'guideExit';
  if (view.value >= quota) return 'guideReturn';
  if (view.prompt?.action === 'door') return 'guideDoor';
  if (view.prompt?.action === 'hide') return 'guideHide';
  return view.bag.length === 0 ? 'guideFirst' : 'guideExplore';
}
