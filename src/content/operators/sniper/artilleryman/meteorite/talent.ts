import type { State as BattleState } from "../../../../../core/battle/index.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { createRng } from "../../../../../core/common/rng.js";
import type { Parameters } from "./parameters.js";

export function sampler(talent: Parameters["talent"]) {
    if (talent === null) {
        return (battle: BattleState) => ({ state: battle, value: 0 });
    }
    return (battle: BattleState) => {
        const rng = createRng(battle.execution.rngState);
        const applies = rng.chance(talent.chance);

        return {
            state: replaceIn(battle, ["execution", "rngState"], rng.state()),
            value: applies ? talent.attack : 0,
        };
    };
}
