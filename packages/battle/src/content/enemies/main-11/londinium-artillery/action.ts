import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { install } from "../../../../core/effect/index.js";
import {
    stunImmunity,
    frozenImmunity,
    levitateImmunity,
    sleepImmunity,
    silenceImmunity,
    silenceableAction,
} from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { resolveMaxHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import {
    create as createAttack,
    createPrepared,
    faceTarget,
} from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { createBarrage } from "./projectile.js";

export function createNormal({ rangeRadius }: Parameters) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 60,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 1 }],
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]),
        onStart: faceTarget,
        output: trackingOutput(
            { id: "projectile_enemy_stmgun", speedPerSecond: 4, lifetimeTicks: secondsToTicks(20) },
            "PHYSICAL",
        ),
    });
}

export function selectCenter(battle: BattleState, source: Unit & Host, radius: number) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));

    return topK(
        candidates,
        1,
        (a, b) =>
            resolveMaxHp(b.definition.vitality, b.vitality) -
            resolveMaxHp(a.definition.vitality, a.vitality),
    ).map(ref);
}

export function createSpecial({ cooldownTicks, rangeRadius, scale }: Parameters) {
    const launch = createBarrage(scale);

    return silenceableAction(
        createPrepared<object, { readonly input: WorldPosition }, Host & Shiftable>({
            id: "Cannon",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare(battle, host) {
                const targets = selectCenter(battle, host.get(battle)!, rangeRadius);
                const input = targets[0]?.get(battle)?.position;
                if (input === undefined) {
                    return { state: battle, value: null };
                }

                return {
                    state: battle,
                    value: {
                        targets,
                        data: { input },
                        hitType: null,
                        timing: {
                            type: "FIXED",
                            durationTicks: 300,
                            triggers: [{ type: "RELEASE", offsetTicks: 121 }],
                        },
                    },
                };
            },
            onStart(battle, host, self) {
                battle = faceTarget(battle, host, self);

                for (const immunity of [
                    unbalanceImmunity,
                    stunImmunity,
                    silenceImmunity,
                    levitateImmunity,
                    frozenImmunity,
                    sleepImmunity,
                ]) {
                    if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    battle = install(battle, host, immunity, {
                        source: host,
                        scopes: [ref(self)],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    }).state;
                }

                return battle;
            },
            output(battle, host, self) {
                const { round } = self.state;
                const position = round.targets[0].get(battle)?.position ?? round.data.input;

                return launch(battle, host.get(battle)!, position);
            },
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
