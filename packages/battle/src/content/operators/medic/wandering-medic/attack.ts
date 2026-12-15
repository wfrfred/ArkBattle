import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import {
    create as attack,
    faceTarget,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Operator } from "../../common/unit.js";
import { receive, type Snapshot } from "./healing.js";
import { targets } from "./targeting.js";

export function projectile(id: string): singleTarget.Parameters {
    return { id, speedPerSecond: 7, lifetimeTicks: secondsToTicks(10) };
}

export function launcher(projectileId: string) {
    return singleTarget.create<Operator, Snapshot>(projectile(projectileId), receive);
}

interface HealProfile {
    readonly id: string;
    readonly ratio: number;
    readonly timing: SingleScaledAttackTiming;
    readonly launch: ReturnType<typeof launcher>;
    readonly epFirst: boolean;
}

export function createHeal<H extends Operator>({
    id,
    ratio,
    timing,
    launch,
    epFirst,
}: HealProfile) {
    return attack<H>({
        id,
        normalAttack: true,
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        applyWay: "NONE",
        timing,
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: targets(battle, self, resolveRange(self), epFirst) };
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
