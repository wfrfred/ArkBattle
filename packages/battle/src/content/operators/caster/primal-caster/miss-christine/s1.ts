import { secondsToTicks } from "../../../../../core/tick.js";
import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import { createAttack } from "../attack.js";
import { createInjuryAttackSkill } from "../skill.js";
import type { Parameters } from "./parameters.js";
import type { Christ } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: Pick<ActionDefinition, "id">,
) {
    const attack = createAttack<Christ>({
        id: "miss-christine/s1",
        projectile: {
            id: "projectile_chr_christ_s1",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        maxTargets: skill.maxTargets,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });

    return { attack, skill: createInjuryAttackSkill(skill, "NEURAL", normal, attack) };
}
