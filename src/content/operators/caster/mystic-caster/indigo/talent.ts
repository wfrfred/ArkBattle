import type { State as BattleState } from "../../../../../core/battle/index.js";
import { type Ref } from "../../../../../core/common/ref.js";
import { forHost } from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function bound(battle: BattleState, target: Ref<Unit>) {
    return forHost(battle, target).some(
        (effect) => effect.lifecycle === "ACTIVE" && effect.definition === bind,
    );
}

export function control(talent: Parameters["talent"]) {
    return talent === null
        ? null
        : {
              effect: bind,
              resistable: false,
              durationTicks: talent.durationTicks,
              chance: talent.chance,
          };
}
