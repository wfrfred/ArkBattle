import * as modifier from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { createAttack } from "./action.js";
import { artsDamage } from "./module.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Frostleaf = Operator &
    actions.ActionCapability<Frostleaf> &
    skills.SkillCapability<Frostleaf>;

function createSkill(
    skill: Parameters["skill"],
    attack: ReturnType<typeof createAttack>,
): skills.Definition<object, object, Frostleaf> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    const activation = {
        trigger: skill.trigger,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
    };
    if (skill.type === "S1") {
        return {
            ...base,
            activation: {
                ...activation,
                initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                accepts: (state, host) =>
                    host.get(state)?.action.actions.get(attack)?.execution?.state.data.type ===
                    "STARTING",
            },
        };
    }

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (state, host) =>
                update(
                    state,
                    host,
                    actions.setSpeedContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier.create({ addition: skill.speed })],
                    }),
                ),
            onEnd: (state, host) => update(state, host, actions.removeSpeedContribution(skill.id)),
        },
    };
}

export function create(parameters: Parameters): Frostleaf["definition"] {
    const { attributes, baseAttackTimeDelta, skill, artsScale } = parameters;
    const attack = createAttack(parameters);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "LORD" }, parameters),
        action: {
            ...actionAttributes(
                attributes.attackSpeed,
                attributes.baseAttackTime + baseAttackTimeDelta,
            ),
            definitions: [attack],
        },
        skill: { definition: createSkill(skill, attack) },
        hooks: artsDamage(artsScale),
    } satisfies Frostleaf["definition"];
}
