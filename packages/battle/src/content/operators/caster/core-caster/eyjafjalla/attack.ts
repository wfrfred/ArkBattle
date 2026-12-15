import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";

import { selectTarget } from "../attack.js";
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

export function definition(): PreparedAttackDefinition<object, object, Eyjafjalla> {
    const releaseNormal = release("projectile_amgoat", 10);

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
                    targets: selectTarget(battle, source),
                    timing: normalTiming,
                    data: {},
                },
            };
        },
        output: (battle, host, self) =>
            releaseNormal(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
    };
}

export function createNormal() {
    return createPrepared(definition());
}
