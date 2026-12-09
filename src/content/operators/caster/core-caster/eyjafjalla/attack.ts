import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { all, ref } from "../../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";

import { hatred } from "../../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { release } from "./projectile.js";

import type { Eyjafjalla } from "./unit.js";

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 20 }],
    minScale: 0.1,
    maxScale: 1,
};

export function selectNormalTargets(battle: BattleState, self: Eyjafjalla) {
    return topK(
        all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    self.position,
                    fromTiles(self.range.tiles, self.occupancy.direction),
                ),
            ),
        1,
        hatred(battle),
    ).map(ref);
}

export function definition(
    parameters: Parameters,
): PreparedAttackDefinition<object, object, Eyjafjalla> {
    const releaseNormal = release("projectile_amgoat", 10, parameters.penetration);

    return {
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        onStart: faceTarget,
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    targets: selectNormalTargets(battle, source),
                    timing: normalTiming,
                    data: {},
                },
            };
        },
        output: (battle, host, self) =>
            releaseNormal(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
    };
}

export function createNormal(parameters: Parameters) {
    return createPrepared(definition(parameters));
}
