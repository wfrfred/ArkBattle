import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { hasOffense } from "../../../../core/unit/capability/offense/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { weaken } from "../../../../core/effects/attribute.js";

export interface Module {
    readonly reduction: number;
    readonly durationTicks: number;
}

export function moduleHit(
    parameters: Module | null,
): (battle: BattleState, source: Ref<Unit> | null, target: Ref<Unit>) => BattleState {
    if (parameters === null) {
        return (battle) => battle;
    }

    const definition = weaken(parameters.reduction);

    return (battle: BattleState, source: Ref<Unit> | null, target: Ref<Unit>) => {
        const receiver = target.get(battle);
        if (receiver === undefined || !hasOffense(receiver)) {
            return battle;
        }

        return install(battle, ref(receiver), definition, {
            source,
            scopes: [],
            expiration: duration(parameters.durationTicks),
            enabled: true,
            resistable: false,
            durable: false,
        }).state;
    };
}
