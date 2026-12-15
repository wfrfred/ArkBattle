import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { roundHit, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { directionalPush } from "../../../../common/effects/directional-push.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { melee } from "../attack.js";
import type { Skill } from "./parameters.js";
import type { Weedy } from "./unit.js";

export function createS1(skill: Extract<Skill, { type: "S1" }>, timing: ScaledAttackTiming) {
    return replacement.create<object, object, Weedy>({
        ...normalMeleeSlot,
        skill,
        normal: melee(timing),
        enhanced: {
            ...melee({
                ...timing,
                maxScale: null,
                triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            }),
            hasTarget: hasMeleeTarget,
            output(battle, host, self) {
                const execution = ref(self);
                const { round } = self.state;

                for (const target of round.targets) {
                    if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = directionalPush(battle, host, target, skill.force);

                    if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        expiration: duration(skill.stunTicks),
                        enabled: true,
                        resistable: true,
                        durable: false,
                    }).state;
                    const source = host.get(battle);
                    if (
                        execution.get(battle)?.lifecycle !== "ACTIVE" ||
                        source?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    battle = deal(
                        battle,
                        createRequest({
                            source: host,
                            target,
                            attackHit: roundHit(round),
                            applyWay: "MELEE",
                            parameters: {
                                type: "PHYSICAL",
                                attack: {
                                    power: resolveAttack(battle, source),
                                    multiplier: skill.scale,
                                },
                            },
                        }),
                    ).state;
                }

                return battle;
            },
        },
    });
}
