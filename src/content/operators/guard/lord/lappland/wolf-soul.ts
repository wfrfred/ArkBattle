import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Talent } from "./talent.js";
import type { Lappland } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: Pick<ActionDefinition, "id">,
    talent: Talent,
) {
    const attack = createAttack(
        {
            id: "lappland/wolf-soul",
            count: 2,
            damageType: "ARTS",
            ranged: {
                timing: {
                    type: "ATTACK_SPEED",
                    beginTicks: 0,
                    durationTicks: 40,
                    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
                    minScale: 0.1,
                    maxScale: 1,
                },
                scale: 1,
                projectileId: "projectile_whitew_s2",
                speed: 6,
            },
        },
        talent,
    );
    const contribution = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition: SkillDefinition<object, object, Lappland> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) =>
                resetAttack(update(battle, host, contribution), host, attack),
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    };

    return { attack, skill: definition };
}
