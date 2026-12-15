import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { createAttack } from "../attack.js";
import { createInjuryAttackSkill } from "../skill.js";
import { isInBurst } from "../trait.js";
import { timing, type createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Nymph } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const action = createAttack<Nymph>({
        id: "nymph/s1",
        maxTargets: 1,
        timing,
        projectile: { id: "projectile_chr_nymph_s1", speedPerSecond: 10, lifetimeTicks: 300 },
        beforeHit(battle, host, target, attackHit) {
            const source = host.get(battle);
            const receiver = target.get(battle);
            if (
                source?.skill.activation?.lifecycle !== "ACTIVE" ||
                !receiver ||
                !isInBurst(receiver, "NECROSIS")
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    parameters: {
                        type: "ELEMENTAL",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.elementalScale,
                        },
                    },
                }),
            ).state;
        },
    });

    return { action, skill: createInjuryAttackSkill(skill, "NECROSIS", normal, action) };
}
