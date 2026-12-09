import { z } from 'zod';
import { characterRoles } from '@da-hanh/shared';
const id = z.string().min(1).max(160);
export const characterActionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('selectRole'), roleId: z.enum(characterRoles) }),
  z.strictObject({ type: z.literal('upgradeSkill'), skillId: id }),
  z.strictObject({ type: z.literal('respec'), roleId: z.enum(characterRoles) }),
  z.strictObject({ type: z.literal('equipCosmetic'), cosmeticId: id }),
]);
