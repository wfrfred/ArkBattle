import type { State } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update, type Change } from "../../../../../core/unit/index.js";
import { resetAttack, type Attack } from "../../../../common/actions/attack.js";
import type * as startup from "../../../../common/actions/startup.js";
import { createNormal, type Selection } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Mizuki } from "./unit.js";

export function mode(
    skill: Extract<Parameters["skill"], { type: "S2" | "S3" }>,
    trauma: Parameters["trauma"],
    opening: ReturnType<typeof startup.create> | null,
    attack: Attack<object, Selection, Mizuki>,
    apply: Change<Mizuki>,
    clear: Change<Mizuki>,
) {
    const normal = createNormal(trauma);
    const { id, sp, cost, durationTicks } = skill;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        apply,
    );
    const end = compose(offense.removeAttackContribution(id), clear);
    const definition: Definition<object, object, Mizuki> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening?.id ?? null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, start);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    return {
        skill: definition,
        action: {
            definitions: opening === null ? [normal, attack] : [normal, opening, attack],
            select: (battle: State, self: Mizuki) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
    };
}
