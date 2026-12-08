import { create as modifier } from "../../../../../core/common/modifier.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Astesia } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: { readonly id: string },
) {
    const { id } = skill;
    const attack = createAttack("astesia/astral-blade", timing, (source) =>
        Math.max(1, blocker.resolveCapacity(source.definition.blocker, source.blocker)),
    );
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        blocker.removeCapacityContribution(id),
    );

    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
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
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies SkillDefinition<object, object, Astesia>;

    return { attack, skill: definition };
}
