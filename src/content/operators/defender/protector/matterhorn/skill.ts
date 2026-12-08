import * as modifier from "../../../../../core/common/modifier.js";
import { type Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose } from "../../../../../core/unit/change.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const { id, sp, cost, durationTicks, maxHpBonus } = skill;
    const entry = (amount: Partial<modifier.Modifier>) => ({
        id,
        group: null,
        value: [modifier.create(amount)],
    });
    const maxHp = vitality.setMaxHpContribution(entry({ multiplier: maxHpBonus }));
    const apply = compose(
        maxHp,
        vitality.setContribution("recoverySpeed", entry({ addition: skill.recoverySpeed })),
    );
    const clear = compose(
        vitality.removeMaxHpContribution(id),
        vitality.removeContribution("recoverySpeed", id),
    );

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (state, host) => update(state, host, apply),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies Definition<object, object, vitality.Vitality>;
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const { id, sp, cost, durationTicks, maxHpBonus } = skill;
    const entry = (amount: Partial<modifier.Modifier>) => ({
        id,
        group: null,
        value: [modifier.create(amount)],
    });
    const maxHp = vitality.setMaxHpContribution(entry({ multiplier: maxHpBonus }));
    const apply = compose(
        maxHp,
        vitality.setContribution("defense", entry({ multiplier: skill.defense })),
        vitality.setContribution("resistance", entry({ multiplier: skill.resistance })),
    );
    const clear = compose(
        vitality.removeMaxHpContribution(id),
        vitality.removeContribution("defense", id),
        vitality.removeContribution("resistance", id),
    );

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (state, host) => update(state, host, apply),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies Definition<object, object, vitality.Vitality>;
}
