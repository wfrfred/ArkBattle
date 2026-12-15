import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { create as attack, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import { volley } from "../action.js";
import type { Parameters } from "./parameters.js";
import { setPrisonEnabled } from "./talent.js";
import type { Suzuran } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    slowTicks: number,
    normal: Pick<ActionDefinition, "id">,
) {
    const dance = attack<Suzuran>({
        id: "suzuran/childhood-dance",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 52,
            triggers: [{ type: "RELEASE", offsetTicks: 24 }],
            minScale: 0.1,
            maxScale: 1,
        },
        onStart: faceTarget,
        ...volley("projectile_chr_lisa_s2", slowTicks, skill.maxTargets),
    });

    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition: Definition<object, object, Suzuran> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = update(battle, host, bonus);
                battle = setPrisonEnabled(battle, host, false);
                battle = setPrisonEnabled(battle, host, true);

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, dance)
                    : battle;
            },
            onEnd(battle, host) {
                battle = update(battle, host, offense.removeAttackContribution(skill.id));

                return resetAttack(battle, host, normal);
            },
        },
    };

    return { attack: dance, skill: definition };
}
