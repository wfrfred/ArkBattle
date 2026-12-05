import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/damage.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { createAttack } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Lappland } from "./unit.js";

export function createSkill(
    skill: Parameters["skill"],
    attack: ReturnType<typeof createAttack>,
): skills.Definition<object, object, Lappland> {
    const contribution = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };
    const activation = {
        trigger: "AUTO" as const,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
    };

    if (skill.type === "S1") {
        const evade = dodge(skill.dodge, ["PHYSICAL"]);

        return {
            ...base,
            activation: {
                ...activation,
                initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                onStart(battle, host, active) {
                    battle = update(battle, host, contribution);

                    return install(battle, host, evade, {
                        source: host,
                        scopes: [ref(active)],
                        resistable: false,
                        expiration: { type: "INFINITE" },
                        enabled: true,
                    }).state;
                },
                onEnd: (battle, host) => update(battle, host, clear),
            },
        };
    }

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) =>
                resetAttack(update(battle, host, contribution), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, attack),
        },
    };
}
