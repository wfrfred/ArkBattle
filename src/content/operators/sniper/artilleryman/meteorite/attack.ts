import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
} from "../../../../common/actions/attack.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

export function candidates(battle: BattleState, unit: Meteorite) {
    return rangeDamageCandidates(battle, unit, {
        origin: unit.position,
        range:
            unit.occupancy.direction === null
                ? []
                : fromTiles(unit.range.tiles, unit.occupancy.direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export function targets(battle: BattleState, unit: Meteorite, preferAir: boolean) {
    const compare = hatred(battle);

    return topK(
        candidates(battle, unit),
        1,
        (a, b) =>
            (preferAir ? Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") : 0) ||
            compare(a, b),
    ).map(ref);
}

export const normalSlot = {
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Meteorite>,
    "id" | "tags" | "period" | "applyWay" | "initialize"
>;

export function shot(
    launch: ReturnType<typeof projectile.normal>,
    sampleTalent: ReturnType<typeof sampler>,
) {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: targets(battle, host.get(battle)!, false),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 29,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const sampled = sampleTalent(battle);

            return launch(sampled.state, host, self.state.round.targets[0], sampled.value);
        },
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Meteorite>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, object, Meteorite>({
        ...normalSlot,
        ...shot(projectile.normal(parameters.penetration), sampler(parameters.talent)),
    });
}
