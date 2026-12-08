import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { attachStudentAura } from "./talent.js";
import type { Leto } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, talentSpeed: number) {
    const apply = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const remove = compose(
        offense.removeAttackContribution(skill.id),
        actions.removeSpeedContribution(skill.id),
    );
    const attach = attachStudentAura(talentSpeed);

    return {
        id: skill.id,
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
            onStart: (battle, host, self, ownSkill) =>
                attach(update(battle, host, apply), host, self, ownSkill),
            onEnd: (battle, host) => update(battle, host, remove),
        },
    } satisfies Definition<object, object, Leto>;
}
