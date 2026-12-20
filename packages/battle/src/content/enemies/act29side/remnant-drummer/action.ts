import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttackPeriod } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../core/unit/capability/skill/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { create as createTimed, reportStart } from "../../../common/actions/timed.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

const animation = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 45,
    minScale: 0.1,
    maxScale: 1,
} as const;

export function createNormal(id: "normal-attack" | "remnant-drummer/combat") {
    const projectile = {
        id: "projectile_enemy_ltndru",
        speedPerSecond: 10,
        lifetimeTicks: secondsToTicks(10),
    };

    return createAttack<Host>({
        id,
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: { ...animation, triggers: [{ type: "RELEASE", offsetTicks: 20 }] },
        select: selectBlockerOrRangedTarget(1.5, ["GROUND", "AIR"]),
        onStart: faceTarget,
        output: trackingOutput(projectile, "ARTS"),
    });
}

export function createSpecial({ spCost }: Parameters) {
    // BuffToOwner 的事件不发布普攻释放，不能让这次范围伤害再回一点技力。
    return createTimed<object, object, Host & skill.SkillCapability, "PULSE">({
        id: "remnant-drummer/pulse",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        scalePeriod: (_battle, self) => resolveAttackPeriod(self),
        prepare(battle, host) {
            const paid = skill.pay(battle, host, spCost);

            return {
                state: paid.state,
                value:
                    paid.value.type === "APPLIED"
                        ? {
                              timing: {
                                  ...animation,
                                  triggers: [{ type: "PULSE", offsetTicks: 20 }],
                              },
                              round: {},
                          }
                        : null,
            };
        },
        onStart: reportStart,
        onTrigger(battle, host) {
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 2 },
                    ]),
                )
                .map(ref);

            for (const target of targets) {
                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: null,
                        applyWay: "RANGED",
                        parameters: {
                            type: "ARTS",
                            attack: { power: resolveAttack(battle, current) },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    });
}
