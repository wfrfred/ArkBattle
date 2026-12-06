import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedDefinition,
} from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../../attack.js";
import type { Parameters } from "./parameters.js";
import { release } from "./projectile.js";

const releaseNormal = release("projectile_amgoat", 10);
import type { Eyjafjalla } from "./unit.js";

export const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    triggers: [{ type: "RELEASE", offsetTicks: 20 }],
    minScale: 0.1,
    maxScale: 1,
};

export function selectNormalTargets(battle: BattleState, self: Eyjafjalla) {
    return topK(candidates(battle, self, self.range.tiles), 1, hatred(battle)).map(ref);
}

export function definition(parameters: Parameters): PreparedDefinition<object, object, Eyjafjalla> {
    return {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        onStart: faceTarget,
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    targets: selectNormalTargets(battle, source),
                    timing: normalTiming,
                    data: {},
                },
            };
        },
        output: (battle, host, self) =>
            releaseNormal(battle, host, self.state.targets[0], parameters),
    };
}

export function createNormal(parameters: Parameters) {
    return createPrepared(definition(parameters));
}
