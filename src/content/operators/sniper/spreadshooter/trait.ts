import type { Hooks } from "../../../../core/hook.js";
import { closeRangeAttack as attack, type CloseRange as Trait } from "../common/close-range.js";

export type { Trait };

export function closeRangeAttack(trait: Trait): Hooks {
    return attack("spreadshooter/close-range", trait);
}
