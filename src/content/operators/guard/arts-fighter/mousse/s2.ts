import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";
import type { Mousse } from "./unit.js";

function skillBonus(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): Definition<object, Mousse> {
    const id = skill.id;
    const attack = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier.create({ multiplier: skill.attack })],
    });
    const secondary = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier.create({ multiplier: skill.defense })],
    });
    const remove = vitality.removeContribution("defense", id);

    return {
        id,
        initialize: () => ({}),
        group: null,
        onEnable: (state, self) => update(state, self.ref.host, compose(attack, secondary)),
        onDisable: (state, self) =>
            update(state, self.ref.host, compose(offense.removeAttackContribution(id), remove)),
    };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): SkillDefinition<object, object, Mousse> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    const bonus = skillBonus(skill);

    return {
        ...base,
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (state, host, self) =>
                install(state, host, bonus, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
        },
    };
}
