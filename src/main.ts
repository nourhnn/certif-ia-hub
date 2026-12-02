// New module entry. Classic scripts still own startup during the bridge phase.
import type { Session } from './domain/types';
export type { Session };
export const migrationStage = 'legacy-bridge' as const;
