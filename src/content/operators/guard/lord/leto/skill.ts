import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import { studentAura, triggerStudents } from "./talent.js";
import type { Leto } from "./unit.js";
import type { createAttack } from "./action.js";

export function createSkill(
    parameters: Parameters,
    attack: ReturnType<typeof createAttack>,
): skills.Definition<object, object, Leto> {
    const { skill, talentSpeed } = parameters;
    const contribution = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const aura = talentSpeed === 0 ? null : studentAura(talentSpeed);
    const attach: NonNullable<skills.ActivationDefinition<object, object, Leto>["onStart"]> =
        aura === null
            ? (battle) => battle
            : (battle, host, activation) =>
                  install(battle, host, aura, {
                      source: host,
                      scopes: [ref(activation)],
                      resistable: false,
                      expiration: { type: "INFINITE" },
                      enabled: true,
                  }).state;
    const activation: skills.ActivationDefinition<object, object, Leto> = {
        trigger: "MANUAL",
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
        initialize: () => ({
            state: {},
            duration: { type: "TIME", durationTicks: skill.durationTicks },
        }),
    };
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };
    if (skill.type === "S1") {
        const apply = compose(
            contribution,
            actions.setSpeedContribution({
                id: skill.id,
                group: null,
                value: [modifier({ addition: skill.speed })],
            }),
        );
        const remove = compose(clear, actions.removeSpeedContribution(skill.id));

        return {
            ...base,
            activation: {
                ...activation,
                onStart: (battle, host, self, ownSkill) =>
                    attach(update(battle, host, apply), host, self, ownSkill),
                onEnd: (battle, host) => update(battle, host, remove),
            },
        };
    }

    return {
        ...base,
        activation: {
            ...activation,
            onStart(battle, host, self, ownSkill) {
                battle = resetAttack(update(battle, host, contribution), host, attack);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = attach(battle, host, self, ownSkill);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? triggerStudents(battle)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, attack),
        },
    };
}
