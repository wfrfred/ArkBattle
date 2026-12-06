import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, sluggish } from "../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../common/actions/timing.js";
import { createBolt } from "../../../common/projectiles/bolt.js";
import type { Operator } from "../../common/unit.js";
import { damageTargets } from "../common/targeting.js";

export function slow(
    battle: BattleState,
    source: Ref<Unit> | null,
    target: Ref<Unit>,
    durationTicks: number,
) {
    return install(battle, target, sluggish, {
        source,
        scopes: [],
        resistable: false,
        expiration: duration(durationTicks),
        enabled: true,
    }).state;
}

export function normal(id: string, timing: AttackSpeedTiming, durationTicks: number) {
    const launch = createBolt<Operator, { attack: number }>(
        id,
        10,
        (battle, host, target, snapshot) => {
            battle = slow(
                battle,
                host.get(battle) === undefined ? null : host,
                target,
                durationTicks,
            );

            const attacker = host.get(battle);
            const source = attacker === undefined ? null : host;

            const request = damage.createRequest({
                source,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power:
                            attacker === undefined
                                ? snapshot.attack
                                : resolveAttack(battle, attacker),
                    },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );

    return attack<Operator>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        select: (battle, host) => ({
            state: battle,
            value: damageTargets(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        output: (battle, host, shot) =>
            launch(battle, host, shot.state.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
            }),
    });
}
