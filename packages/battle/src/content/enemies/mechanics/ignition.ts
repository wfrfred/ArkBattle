import type { Definition } from "../../../core/effect/index.js";
import type { Unit } from "../../../core/unit/index.js";

export const canBurn = "enemy_ftsjc[can_burn]";

export const burnMark: Definition<object, Unit> = {
    id: "enemy_ftsjc[burn_mark]",
    group: null,
    initialize: () => ({}),
};
