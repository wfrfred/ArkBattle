import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as blocker from "../../../../../core/unit/capability/blocking/blocker/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Utage } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: ReturnType<typeof createNormal>,
): Definition<object, object, Utage> {
    const { id } = skill;
    const apply = compose(
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defenseBonus })],
        }),
        vitality.setContribution("recoveryRatio", {
            id,
            group: null,
            value: [modifier({ addition: skill.recoveryRatio })],
        }),
        blocker.setCapacityContribution({ id, group: null, value: [{ type: "ZERO" }] }),
        actions.setRestriction({
            id,
            group: null,
            value: {
                allows: (_battle, { definition }) => !definition.tags.includes(ATTACK_BEHAVIOR),
            },
        }),
    );
    const clear = compose(
        vitality.removeContribution("defense", id),
        vitality.removeContribution("recoveryRatio", id),
        blocker.removeCapacityContribution(id),
        actions.removeRestriction(id),
    );

    return {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, apply);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, normal)
                    : battle;
            },
            onEnd: (battle, host) => update(resetAttack(battle, host, normal), host, clear),
        },
    };
}
