import type { State } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../core/common/collection/order.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import {
    faceTarget,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { hatred } from "../../../common/targeting.js";
import { healOnHit, type HealSnapshot } from "../../common/healing.js";
import type { Operator } from "../../common/unit.js";

export function candidates(battle: State, source: Operator) {
    return all(battle)
        .filter(targeting.healing(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

export function targets(battle: State, source: Operator) {
    return topK(candidates(battle, source), 1, chain(targeting.hpRatio, hatred(battle))).map(ref);
}

export function normal(
    projectile: singleTarget.Parameters,
    front: SingleScaledAttackTiming,
    back: SingleScaledAttackTiming,
) {
    const launch = singleTarget.create<Operator, HealSnapshot>(
        projectile,
        (battle, host, target, snapshot) => healOnHit(battle, host, target, snapshot, 1).state,
    );

    return {
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    targets: targets(battle, source),
                    timing: source.occupancy.direction === "UP" ? back : front,
                    hitType: null,
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) =>
            launch(battle, host, self.state.round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
            }),
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Operator>,
        "prepare" | "onStart" | "output"
    >;
}
