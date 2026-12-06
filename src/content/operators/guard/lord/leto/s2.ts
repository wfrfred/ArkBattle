import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { impact, normalDefinition } from "../action.js";
import { combatTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { attachStudentAura, triggerStudents } from "./talent.js";
import type { Leto } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talentSpeed: number,
    normal: Pick<ActionDefinition, "id">,
) {
    const attack = createPrepared(
        normalDefinition<Leto>(
            {
                id: "leto/s2",
                type: "PHYSICAL",
                count: skill.count,
                meleeTiming: combatTiming,
                rangedTiming: combatTiming,
                rangedScale: 1,
                projectileId: "projectile_chr_leto_s2",
                projectileSpeed: 10,
            },
            impact,
        ),
    );
    const contribution = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const attach = attachStudentAura(talentSpeed);
    const definition: Definition<object, object, Leto> = {
        id: skill.id,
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
            onStart(battle, host, self, ownSkill) {
                battle = resetAttack(update(battle, host, contribution), host, attack);

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = attach(battle, host, self, ownSkill);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? triggerStudents(battle)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return { attack, skill: definition };
}
