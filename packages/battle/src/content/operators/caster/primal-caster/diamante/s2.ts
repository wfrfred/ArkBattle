import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import { extraElementalDamage } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kaitou } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: Pick<actions.Definition, "id">,
) {
    const attack = createAttack<Kaitou>({
        id: "diamante/s2",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
        projectile: { id: "projectile_chr_kaitou_s2", speedPerSecond: 10, lifetimeTicks: 300 },
        maxTargets: 2,
        beforeHit: extraElementalDamage(skill.elementalScale),
    });
    const { id } = skill;
    const start = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: skill.speed })],
    });
    const end = actions.removeSpeedContribution(id);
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
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, attack);

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, start)
                    : battle;
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);

                return update(battle, host, end);
            },
        },
    } satisfies SkillDefinition<object, object, Kaitou>;

    return { attack, skill: definition };
}
