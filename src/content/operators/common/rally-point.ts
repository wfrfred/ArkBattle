import type { State as BattleState } from "../../../core/battle/index.js";
import { key, type Hook } from "../../../core/hook.js";
import type { Unit } from "../../../core/unit/index.js";

export const rallyPointRevived = key<Hook<Unit, void>, BattleState>(
    "tactician/rally-point-revived",
);
