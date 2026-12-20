import type { State as BattleState, Result } from "../../../../core/battle/index.js";
import { chance } from "../../../../core/battle/rng.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { setSpeedContribution } from "../../../../core/unit/capability/locomotion/index.js";
import {
    entered,
    ref,
    removing,
    setHook,
    update,
    type RemovingHook,
} from "../../../../core/unit/index.js";
import { origin, spawn, type Summon } from "../../common/summon.js";
import type { Parameters } from "./parameters.js";

function choose(battle: BattleState, parameters: Parameters): Result<Summon> {
    const first = chance(battle, parameters.shellChance);
    if (first.value) {
        return { state: first.state, value: parameters.depositor };
    }

    const second = chance(first.state, parameters.collectorChance);

    return {
        state: second.state,
        value: second.value ? parameters.collector : parameters.predator,
    };
}

function hatch(child: Summon, speedBonus: number): RemovingHook {
    return {
        id: "nucleus-breeder/hatch",
        priority: 0,
        invoke(battle, departure) {
            if (departure.reason !== "DEATH") {
                return { state: battle, value: undefined };
            }

            const result = spawn(battle, origin(departure.unit), child, 0);
            battle = result.state;

            if (result.value?.get(battle)?.lifecycle === "ACTIVE") {
                battle = update(
                    battle,
                    result.value,
                    setSpeedContribution({
                        id: "nucleus-breeder/speed-up",
                        group: null,
                        value: [modifier({ multiplier: speedBonus })],
                    }),
                );
            }

            return { state: battle, value: undefined };
        },
    };
}

export function brood(parameters: Parameters) {
    return Hooks.empty().set(entered, {
        id: "nucleus-breeder/choose",
        priority: 0,
        invoke(battle, self) {
            const selected = choose(battle, parameters);
            const hook = setHook(removing, hatch(selected.value, parameters.speedBonus));

            return { state: update(selected.state, ref(self), hook), value: undefined };
        },
    });
}
