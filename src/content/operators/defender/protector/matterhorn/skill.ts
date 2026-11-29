import * as modifier from "../../../../../core/common/modifier.js";
import { type Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose } from "../../../../../core/unit/change.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function createSkill({
    id,
    sp,
    trigger,
    cost,
    durationTicks,
    maxHpBonus,
    bonuses,
}: Parameters["skill"]) {
    const entry = (amount: Partial<modifier.Modifier>) => ({
        id,
        group: null,
        value: [modifier.create(amount)],
    });
    const apply = compose(
        vitality.setMaxHpContribution(entry({ multiplier: maxHpBonus })),
        bonuses.type === "STAMINA"
            ? vitality.setContribution("recoverySpeed", entry({ addition: bonuses.recoverySpeed }))
            : compose(
                  vitality.setContribution("defense", entry({ multiplier: bonuses.defense })),
                  vitality.setContribution("resistance", entry({ multiplier: bonuses.resistance })),
              ),
    );
    const clear = compose(
        vitality.removeMaxHpContribution(id),
        bonuses.type === "STAMINA"
            ? vitality.removeContribution("recoverySpeed", id)
            : compose(
                  vitality.removeContribution("defense", id),
                  vitality.removeContribution("resistance", id),
              ),
    );

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (state, host) => update(state, host, apply),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies Definition<object, object, vitality.Vitality>;
}
