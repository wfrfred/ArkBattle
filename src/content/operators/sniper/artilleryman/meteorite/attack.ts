import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
} from "../../../../common/actions/attack.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

import { selectTargets as targets } from "../targeting.js";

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
                    hitType: "PHYSICAL",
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

            return launch(
                sampled.state,
                host,
                self.state.round.targets[0],
                sampled.value,
                roundHit(self.state.round),
            ).state;
        },
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Meteorite>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(parameters: Parameters) {
    return createPrepared<object, object, Meteorite>({
        ...normalSlot,
        ...shot(projectile.normal(), sampler(parameters.talent)),
    });
}
