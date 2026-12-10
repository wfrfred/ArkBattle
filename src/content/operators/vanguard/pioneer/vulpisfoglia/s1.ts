import { dp } from "../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { normal, slot, strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Vulpisfoglia } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Vulpisfoglia>({
        ...slot,
        skill,
        normal,
        enhanced: {
            hasTarget: (battle, unit) => hasMelee(battle, unit, resolveRange(unit)),
            prepare(battle, host) {
                const source = host.get(battle)!;

                return {
                    state: battle,
                    value: {
                        hitType: "PHYSICAL",
                        timing: {
                            type: "SCALED",
                            beginTicks: 0,
                            durationTicks: 45,
                            triggers: [{ type: "RELEASE", offsetTicks: 17 }],
                            minScale: 0.1,
                            maxScale: 1,
                        },
                        targets: melee(battle, source, resolveRange(source), 1),
                        data: {},
                    },
                };
            },
            onStart: (battle, host, self) => dp.modify(faceTarget(battle, host, self), skill.dp),
            output(battle, host, self) {
                const target = self.state.round.targets[0];
                if (!canReceiveHp(battle, target)) {
                    return battle;
                }

                const source = host.get(battle)!;
                const hit = roundHit(self.state.round);
                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit: hit,
                    applyWay: "NONE",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.damageScale,
                        },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? strike(battle, host, target, hit)
                    : battle;
            },
        },
    });
}
