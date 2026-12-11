import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Unit } from "../../unit/unit.js";
import { hasImmunity, type ImmunityDefinition } from "./rules.js";

export const teleportImmunity: ImmunityDefinition = {
    id: "immunity/teleport",
    group: null,
    initialize: () => ({}),
};

export function isTeleportImmune(battle: BattleState, host: Ref<Unit>): boolean {
    return hasImmunity(battle, host, teleportImmunity);
}
