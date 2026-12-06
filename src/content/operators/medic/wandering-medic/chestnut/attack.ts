import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import { targets } from "../targeting.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { receive, type Snapshot } from "../healing.js";
import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export const launchNormal = createBolt<Chestnut, Snapshot>("projectile_chr_chnut", 7, receive);

export function createNormal(parameters: Parameters) {
    return attack<Chestnut>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 70,
            triggers: [{ type: "RELEASE", offsetTicks: 25 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (state, host) => ({
            state,
            value: targets(state, host.get(state)!, host.get(state)!.range.tiles, false),
        }),
        onStart: faceTarget,
        output: (battle, host, execution) =>
            launchNormal(battle, host, execution.state.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
                scale: 1,
                ratio: parameters.ratio,
            }),
    });
}
