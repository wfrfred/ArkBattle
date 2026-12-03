import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Ethan } from "./unit.js";

export function create(skill: Parameters["skill"]): Definition<object, object, Ethan> {
    if (skill.type === "POISON") {
        return {
            id: skill.id,
            sp: null,
            activation: null,
            initialize: (battle) => ({ state: battle, value: {} }),
        };
    }

    const { id, sp, cost, durationTicks, attackBonus } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attackBonus })],
    });
    const clear = offense.removeAttackContribution(id);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host) {
                battle = update(battle, host, bonus);

                return resetAttack(battle, host, "normal-attack");
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, "normal-attack");

                return update(battle, host, clear);
            },
        },
    };
}
