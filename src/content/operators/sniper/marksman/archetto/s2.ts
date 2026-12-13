import { ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { retainPrimary } from "../../../../common/targeting.js";
import { hasTarget, targets } from "../targeting.js";
import { slot } from "./attack.js";
import { bounce } from "./bounce.js";
import type { Parameters } from "./parameters.js";
import type { Archetto } from "./unit.js";

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly input: WorldPosition;
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const launch = bounce(skill);
    const cast = createPrepared<object, Cast, Archetto>({
        id: "archetto/s2-cast",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            const [target] = targets(battle, unit, 1);
            if (active?.lifecycle !== "ACTIVE" || target === undefined) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    targets: [target],
                    data: { activation: ref(active), input: target.get(battle)!.position },
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 40,
                        minScale: 0.1,
                        maxScale: null,
                        triggers: [{ type: "RELEASE", offsetTicks: 21 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        onRelease(battle, host, self) {
            const { round } = self.state;
            const [target] = retainPrimary(
                battle,
                targets(battle, host.get(battle)!, 1),
                round.targets[0],
            );
            if (target === undefined) {
                return battle;
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: {
                    ...round,
                    targets: [target],
                    data: { ...round.data, input: target.get(battle)!.position },
                },
            });
        },
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], round.data.input, roundHit(round));
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });

    const definition: skills.Definition<object, object, Archetto> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => hasTarget(battle, host.get(battle)!),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const source = host.get(battle);

                return source?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(source.action.actions.get(slot.id)!))
                    : battle;
            },
        },
    };

    return { cast, skill: definition };
}
