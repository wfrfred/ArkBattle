import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { install } from "../../../../core/effect/index.js";
import type { Expiration } from "../../../../core/effect/expiration.js";
import { ATTACK_BEHAVIOR, sluggish } from "../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../common/actions/timing.js";
import { normalDamage } from "../../../common/output.js";
import { createBolt } from "../../../common/projectiles/bolt.js";
import type { Operator } from "../../common/unit.js";
import { damageTargets } from "../common/targeting.js";

export function slow(
    battle: BattleState,
    source: Ref<Unit> | null,
    target: Ref<Unit>,
    expiration: Expiration,
) {
    return install(battle, target, sluggish, {
        source,
        scopes: [],
        resistable: false,
        expiration,
        enabled: true,
    }).state;
}

export function normal(
    id: string,
    timing: AttackSpeedTiming,
    expiration: (battle: BattleState) => Expiration,
) {
    const launch = createBolt<Operator, { attack: number }>(
        id,
        10,
        (battle, host, target, snapshot) => {
            battle = slow(
                battle,
                host.get(battle) === undefined ? null : host,
                target,
                expiration(battle),
            );
            const source = host.get(battle);
            const identity = source === undefined ? null : host;

            return normalDamage(battle, {
                source: identity,
                killer: identity,
                target,
                type: "ARTS",
                applyWay: "RANGED",
                power: source === undefined ? snapshot.attack : resolveAttack(battle, source),
            }).state;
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
