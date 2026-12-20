import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { phase } from "./trait.js";

export function standMode(battle: BattleState, self: Unit) {
    return phase(battle, ref(self)) === "DOLL" ? "Stand" : null;
}
