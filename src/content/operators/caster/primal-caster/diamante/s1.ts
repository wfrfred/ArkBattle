import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import { createAttack } from "../attack.js";
import { createInjuryAttackSkill } from "../skill.js";
import { extraElementalDamage, skillTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kaitou } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: Pick<ActionDefinition, "id">,
) {
    const attack = createAttack<Kaitou>({
        id: "diamante/s1",
        timing: skillTiming,
        projectile: { id: "projectile_chr_kaitou_s1", speedPerSecond: 10, lifetimeTicks: 300 },
        maxTargets: 1,
        beforeHit: extraElementalDamage(skill.elementalScale),
    });

    return { attack, skill: createInjuryAttackSkill(skill, "NECROSIS", normal, attack) };
}
