import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import type { Parameters } from "./parameters.js";

export function sampler(talent: Parameters["talent"]) {
    if (talent === null) {
        return (battle: BattleState) => ({ state: battle, value: 0 });
    }
    return (battle: BattleState) => {
        const applies = rng.chance(battle, talent.chance);

        return {
            state: applies.state,
            value: applies.value ? talent.attack : 0,
        };
    };
}
