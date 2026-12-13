import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Zima } from "./unit.js";

export function createS1(
    count: (source: Zima) => number,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    { trait, fury }: Parameters,
) {
    const { id, cost, sp } = skill;
    const attack = createNormal("zima-the-raging-tide/s1-attack", 27, trait, fury, count);
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
    );
    const definition: skills.Definition<object, object, Zima> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) =>
                resetAttack(update(battle, host, clear), host, "normal-attack"),
        },
    };

    return { attack, skill: definition, opening: null, recover: undefined };
}
