import { ref } from "../../../../../core/common/ref.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { hasLocomotion } from "../../../../../core/unit/capability/locomotion/index.js";
import { push, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createRelease } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { enemies, hit } from "../attack.js";
import { defenses } from "../trait.js";
import type { Activation } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Snowfall } from "./snow.js";
import type { Pramanix } from "./unit.js";

export function createS1(
    trait: Parameters["trait"],
    snow: Snowfall,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const cast = createRelease<object, { readonly activation: ActivationRef }, Pramanix>({
        id: "pramanix-the-prerita/blizzard",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const activation = host.get(battle)!.skill.activation;

            return {
                state: battle,
                value:
                    activation?.lifecycle === "ACTIVE"
                        ? {
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 60,
                                  triggers: [{ type: "RELEASE", offsetTicks: 23 }],
                              },
                              hitType: "ARTS",
                              data: { activation: ref(activation) },
                          }
                        : null,
            };
        },
        output(battle, host, self) {
            const caster = host.get(battle)!;
            const direction = Direction.vector(caster.occupancy.direction ?? "RIGHT");
            const execution = ref(self);
            const targets = enemies(battle, caster).map(ref).toArray();

            for (const target of targets) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = applyColdForEnemy(battle, target, host, skill.coldTicks);
                const unit = target.get(battle);
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (
                    unit?.lifecycle === "ACTIVE" &&
                    hasLocomotion(unit) &&
                    unit.locomotion.mode === "WALK" &&
                    shiftable.hasShiftable(unit)
                ) {
                    battle = push(battle, host, ref(unit), {
                        direction,
                        forceLevel: skill.force,
                    }).state;
                }

                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = hit(battle, host, execution, target, self.state.round, skill.scale);
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const activation: Activation = {
        trigger: "MANUAL",
        startup: null,
        requirement: skill.cost,
        cost: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
        onStart(battle, host, self) {
            battle = update(battle, host, defenses(trait.partial));
            battle = paidCast.start(battle, host, ref(self), cast, "CAST_FAILED");

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? snow.blow(battle, host, skill.steps)
                : battle;
        },
        onEnd(battle, host, self) {
            battle = snow.stopWind(battle, host);
            battle = paidCast.cancel(
                battle,
                host,
                ref(self),
                cast,
                (state) => state.round.data.activation,
                "CAST_ENDED",
            );

            return update(battle, host, defenses(trait.normal));
        },
    };

    return { actions: [cast], attackId: null, activation };
}
