import type { State as BattleState } from "../../../../../core/battle/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
} from "../../../../common/actions/attack.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { Layer } from "../../../../../core/unit/capability/layer/index.js";
import { all } from "../../../../../core/unit/index.js";
import { hatred } from "../../../../common/targeting.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

export function targets(battle: BattleState, unit: Meteorite, preferAir: boolean) {
    const compare = hatred(battle);
    const compareAir = (a: Layer, b: Layer) =>
        Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR");

    return topK(
        all(battle)
            .filter(targeting.damage(unit)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(
                    unit.position,
                    fromTiles(unit.range.tiles, unit.occupancy.direction),
                ),
            ),
        1,
        preferAir ? chain(compareAir, compare) : compare,
    ).map(ref);
}

export const normalSlot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (state) => ({ state, value: {} }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Meteorite>,
    "id" | "normalAttack" | "period" | "applyWay" | "initialize"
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

            return launch(sampled.state, host, self.state.round.targets[0], sampled.value).state;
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
