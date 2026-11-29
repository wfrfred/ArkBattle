import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createWithState, faceTarget, type Attack } from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

interface Punch {
    readonly starting: boolean;
    readonly jab: skills.ActivationRef | null;
}

export function create(parameters: Parameters, counter: boolean): Attack<object, Punch, Jackie> {
    const skill = parameters.skill;

    return createWithState<object, Punch, Jackie>({
        id: counter ? "strike-back" : "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            releaseTicks: 10,
            durationTicks: counter ? 20 : 22,
            minScale: 0,
            maxScale: null,
        },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: { starting: true, jab: null } }),
        select(state, host) {
            const unit = host.get(state);
            const focused =
                skill.type === "FOCUS" && unit?.skill.activation?.lifecycle === "ACTIVE";

            return {
                state,
                value:
                    unit && counter === focused
                        ? selectNormalMeleeTargets(state, unit, parameters.range, 1)
                        : [],
            };
        },
        onStart(state, host, punch) {
            state = faceTarget(state, host, punch);
            const unit = host.get(state);
            if (
                skill.type !== "JAB" ||
                unit?.lifecycle !== "ACTIVE" ||
                ref(punch).get(state)?.lifecycle !== "ACTIVE"
            ) {
                return state;
            }

            const started = skills.activate(state, ref(unit.skill), null);
            const current = ref(punch).get(started.state);
            if (current?.lifecycle !== "ACTIVE") {
                return started.value === null
                    ? started.state
                    : skills.finish(started.state, started.value);
            }

            return actions.setExecutionState(started.state, ref(punch), {
                ...current.state,
                data: { starting: false, jab: started.value },
            });
        },
        output: (state, host, punch) =>
            normalAttack(
                state,
                host,
                punch.state.targets[0],
                "MELEE",
                "PHYSICAL",
                counter || punch.state.data.jab !== null ? skill.attackScale : 1,
            ).state,
        onEnd: (state, _host, punch) =>
            punch.state.data.jab === null ? state : skills.finish(state, punch.state.data.jab),
    });
}
