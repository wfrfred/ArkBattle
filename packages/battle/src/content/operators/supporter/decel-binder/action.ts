import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { sluggish } from "../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type AttackDefinition,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";

import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Operator } from "../../common/unit.js";
import { hatred } from "../../../common/targeting.js";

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
        durable: false,
        expiration: duration(durationTicks),
        enabled: true,
    }).state;
}

export function createProjectile(
    projectile: string | singleTarget.TimedParameters,
    durationTicks: number,
) {
    return singleTarget.create<Operator, { attack: number; readonly attackHit: AttackHit }>(
        typeof projectile === "string"
            ? { id: projectile, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) }
            : projectile,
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
                attackHit: snapshot.attackHit,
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

            return damage.deal(battle, request).state;
        },
    );
}

export function selectTargets(battle: BattleState, self: Operator, maxTargets: number) {
    return topK(
        all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(self.position, resolveRange(self))),
        maxTargets,
        hatred(battle),
    ).map(ref);
}

export function volley(
    projectile: string | singleTarget.TimedParameters,
    slowTicks: number,
    maxTargets: number,
): Pick<AttackDefinition<Operator>, "select" | "output"> {
    const launch = createProjectile(projectile, slowTicks);

    return {
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, maxTargets),
        }),
        output(battle, host, shot) {
            const attackHit = roundHit(shot.state.round);

            for (const target of shot.state.round.targets) {
                const owner = host.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    ref(shot).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, {
                    attack: resolveAttack(battle, owner),
                    attackHit,
                });
            }

            return battle;
        },
    };
}

export function createNormal(id: string, timing: ScaledAttackTiming, durationTicks: number) {
    return attack<Operator>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        onStart: faceTarget,
        ...volley(id, durationTicks, 1),
    });
}
