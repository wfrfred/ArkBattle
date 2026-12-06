import { secondsToTicks } from "../../../../../core/tick.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { single } from "../targeting.js";
import type { Cloudtrail } from "./unit.js";

export interface Snapshot {
    readonly attack: number;
    readonly slowTicks: number;
}

const launchNormal = singleTarget.create<Cloudtrail, Snapshot>(
    { id: "projectile_chr_ctrail", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
    (battle, host, target, hit) => {
        const attacker = host.get(battle);
        const source = attacker === undefined ? null : host;

        const request = damage.createRequest({
            source,
            target,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: attacker === undefined ? hit.attack : resolveAttack(battle, attacker),
                },
            },
        });

        return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
            .state;
    },
);

export function ranged(
    id: string,
    select: (battle: BattleState, self: Cloudtrail) => readonly Ref<Unit & Vitality>[],
    launch: typeof launchNormal,
    slowTicks = 0,
) {
    return attack<Cloudtrail>({
        id,
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 39,
            triggers: [{ type: "RELEASE", offsetTicks: 16 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({ state: battle, value: select(battle, host.get(battle)!) }),
        onStart: faceTarget,
        output(battle, host, swing) {
            const source = host.get(battle)!;
            const hit = { attack: resolveAttack(battle, source), slowTicks };

            for (const target of swing.state.round.targets) {
                battle = launch(battle, host, target, hit);
            }

            return battle;
        },
    });
}

export function createNormal(id = "normal-attack") {
    return ranged(id, single, launchNormal);
}
