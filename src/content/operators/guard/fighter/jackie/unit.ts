import * as modifier from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import { update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type {
    Definition as SkillDefinition,
    SkillCapability,
} from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { create as attack } from "./action.js";
import { dodge } from "./dodge.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Jackie = Operator & actions.ActionCapability<Jackie> & SkillCapability<Jackie>;

function createSkill(
    parameters: Parameters,
    normal: ReturnType<typeof attack>,
    counter: ReturnType<typeof attack> | null,
): SkillDefinition<object, object, Jackie> {
    const { skill } = parameters;
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
        onEnter: dodge(parameters, counter),
    };
    const activation = {
        trigger: skill.trigger,
        requirement: skill.cost,
        cost: skill.cost,
        ignoreRestrictions: [],
    };
    if (skill.type === "JAB") {
        return {
            ...base,
            activation: {
                ...activation,
                initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                accepts: (state, host) =>
                    host.get(state)?.action.actions.get(normal)?.execution?.state.data.starting ===
                    true,
            },
        };
    }

    const id = skill.id;

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(state, host, self) {
                const current = host.get(state)?.action.actions.get(normal)?.execution;
                if (current?.lifecycle === "ACTIVE") {
                    state = actions.cancel(state, ref(current), "INTERRUPTED");
                }
                if (
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    host.get(state)?.lifecycle !== "ACTIVE"
                ) {
                    return state;
                }

                state = update(
                    state,
                    host,
                    actions.setIntervalContribution({
                        id,
                        group: null,
                        value: [modifier.create({ finalScaler: skill.intervalScale })],
                    }),
                );
                const unit = host.get(state);

                return counter && unit?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(state, ref(unit.action.actions.get(counter)!))
                    : state;
            },
            onEnd(state, host) {
                const unit = host.get(state);
                const current = counter && unit?.action.actions.get(counter)?.execution;
                if (current?.lifecycle === "ACTIVE") {
                    state = actions.cancel(state, ref(current), "INTERRUPTED");
                }

                return host.get(state)
                    ? update(state, host, actions.removeIntervalContribution(id))
                    : state;
            },
        },
    };
}

export function create(parameters: Parameters): Jackie["definition"] {
    const { attributes, skill } = parameters;
    const normal = attack(parameters, false);
    const counter = skill.type === "FOCUS" ? attack(parameters, true) : null;

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "FIGHTER" }, parameters),
        hooks: Hooks.empty(),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: counter === null ? [normal] : [normal, counter],
            select: (state, unit) => ({
                state,
                value: counter && unit.skill.activation !== null ? [] : [normal.id],
            }),
        },
        skill: { definition: createSkill(parameters, normal, counter) },
    } satisfies Jackie["definition"];
}
