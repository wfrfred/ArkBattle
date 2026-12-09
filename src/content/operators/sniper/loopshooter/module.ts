import { Hooks } from "../../../../core/hook.js";
import { closeRangeAttack as attack, type CloseRange } from "../common/close-range.js";

export type { CloseRange };

export function closeRangeAttack(trait: CloseRange | null): Hooks {
    return trait === null ? Hooks.empty() : attack("loopshooter/close-range", trait);
}
