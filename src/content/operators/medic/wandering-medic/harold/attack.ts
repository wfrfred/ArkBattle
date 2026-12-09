import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    create as attack,
    faceTarget,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { receive, type Snapshot } from "../healing.js";
import { targets } from "../targeting.js";
import type { Harold } from "./unit.js";

interface HealProfile {
    readonly id: string;
    readonly ratio: number;
    readonly timing: SingleScaledAttackTiming;
    readonly projectileId: string;
    readonly epFirst: boolean;
}

export function createHeal({ id, ratio, timing, projectileId, epFirst }: HealProfile) {
    const launch = singleTarget.create<Harold, Snapshot>(
        { id: projectileId, speedPerSecond: 7, lifetimeTicks: secondsToTicks(10) },
        receive,
    );

    return attack<Harold>({
        id,
        normalAttack: true,
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing,
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: targets(battle, self, self.range.tiles, epFirst) };
        },
        onStart: faceTarget,
        output: (battle, host, execution) =>
            launch(battle, host, execution.state.round.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
                scale: 1,
                ratio,
            }),
    });
}

export function createNormal(ratio: number) {
    return createHeal({
        id: "normal-heal",
        ratio,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 50,
            triggers: [{ type: "RELEASE", offsetTicks: 20 }],
            minScale: 0.1,
            maxScale: null,
        },
        projectileId: "projectile_chr_harold",
        epFirst: false,
    });
}
