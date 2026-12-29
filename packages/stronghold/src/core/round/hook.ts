import type { BattleSettledContext } from "../battle/contract.js";
import type { Ref } from "../common/ref.js";
import { key, type Hook } from "../hook.js";
import type { PlayerState } from "../player.js";

export interface PreparationContext {
    readonly player: Ref<PlayerState>;
}

export const preparationStarted = key<Hook<PreparationContext>>("round.preparationStarted");

export const preparationFinished = key<Hook<PreparationContext>>("round.preparationFinished");

export const battleSettled = key<Hook<BattleSettledContext>>("round.battleSettled");
