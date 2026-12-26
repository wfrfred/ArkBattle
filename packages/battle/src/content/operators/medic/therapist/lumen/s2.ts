import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { fromVector, turn } from "../../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { createRelease } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { targets } from "../../direct-healing.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { purify } from "./purify.js";
import type { Lumen } from "./unit.js";

interface Charge {
    readonly charged: boolean;
}

interface Cast extends Charge {
    readonly activation: skills.ActivationRef;
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const cast = createRelease<Charge, Cast, Lumen>({
        id: "lumen/downpour",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: { charged: false } }),
        prepare(battle, host, self) {
            const activation = host.get(battle)!.skill.activation;

            return {
                state: battle,
                value:
                    activation?.lifecycle === "ACTIVE"
                        ? {
                              timing: timing(24),
                              hitType: null,
                              data: { activation: ref(activation), charged: self.state.charged },
                          }
                        : null,
            };
        },
        output(battle, host, self) {
            const caster = host.get(battle)!;
            const selected = targets(battle, caster, skill.limit);
            const execution = ref(self);
            const first = selected[0]?.get(battle);
            if (
                first !== undefined &&
                Vec2.distanceSquared(first.position, caster.position) > 0.04
            ) {
                const direction = fromVector(Vec2.sub(first.position, caster.position));
                if (direction !== null) {
                    battle = turn(battle, host, direction);
                }
            }

            for (const target of selected) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (self.state.round.data.charged && canReceiveHp(battle, target)) {
                    battle = purify(battle, host, target);
                }

                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (canReceiveHp(battle, target)) {
                    battle = healing.heal(battle, {
                        source: host,
                        target,
                        parameters: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.scale,
                        },
                    }).state;
                }
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, Charge, Lumen> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            initialize: (battle, host, self) => ({
                state: {
                    charged: self.sp!.value >= 2 * skills.resolveSpCost(battle, host.get(battle)!),
                },
                duration: { type: "INFINITE" },
            }),
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = skills.modify(
                    battle,
                    host,
                    -host.get(battle)!.skill.sp!.value,
                    true,
                ).state;

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = skills.resetRecovery(battle, host);
                battle = actions.cancelForUnit(battle, host, "CAST");

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const action = host.get(battle)!.action.actions.get(cast)!;
                battle = actions.setState(battle, ref(action), self.state);

                return paidCast.start(battle, host, activation, cast, "CAST_FAILED");
            },
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "CAST_ENDED",
                ),
        },
    };

    return { cast, skill: definition };
}
