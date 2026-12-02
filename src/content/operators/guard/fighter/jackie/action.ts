import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    createWithState,
    faceTarget,
    type Attack,
    type StatefulDefinition,
} from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

interface Punch {
    readonly starting: boolean;
    readonly jab: skills.ActivationRef | null;
}

export function create(parameters: Parameters, counter: boolean): Attack<object, Punch, Jackie> {
    const skill = parameters.skill;
    const focused =
        skill.type === "FOCUS"
            ? (unit: Jackie) => unit.skill.activation?.lifecycle === "ACTIVE"
            : () => false;
    const jab = skill.type === "JAB";
    let scale: (punch: Punch) => number = () => 1;
    if (counter) {
        scale = () => skill.attackScale;
    } else if (jab) {
        scale = (punch) => (punch.jab !== null ? skill.attackScale : 1);
    }

    const base: StatefulDefinition<object, Punch, Jackie> = {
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

            return {
                state,
                value:
                    unit && counter === focused(unit)
                        ? selectNormalMeleeTargets(state, unit, unit.range.tiles, 1)
                        : [],
            };
        },
        onStart: faceTarget,
        output: (state, host, punch) =>
            normalAttack(
                state,
                host,
                punch.state.targets[0],
                "MELEE",
                "PHYSICAL",
                scale(punch.state.data),
            ).state,
    };
    if (!jab) {
        return createWithState(base);
    }

    return createWithState({
        ...base,
        onStart(state, host, punch) {
            state = faceTarget(state, host, punch);
            const unit = host.get(state)!;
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
        onEnd: (state, _host, punch) =>
            punch.state.data.jab === null ? state : skills.finish(state, punch.state.data.jab),
    });
}

export function configuration(
    normal: ReturnType<typeof create>,
    counter: ReturnType<typeof create> | null,
): Pick<actions.CapabilityDefinition<Jackie>, "definitions" | "select"> {
    return counter === null
        ? { definitions: [normal] }
        : {
              definitions: [normal, counter],
              select: (state, unit) => ({
                  state,
                  value: unit.skill.activation !== null ? [] : [normal.id],
              }),
          };
}

export function accepts(battle: BattleState, host: Ref<Jackie>, attack: ReturnType<typeof create>) {
    return host.get(battle)!.action.actions.get(attack)!.execution?.state.data.starting === true;
}
