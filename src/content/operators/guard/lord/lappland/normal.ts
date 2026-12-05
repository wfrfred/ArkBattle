import { createAttack } from "./attack.js";
import type { Talent } from "./talent.js";

export function createNormal(rangedScale: number, talent: Talent) {
    return createAttack(
        {
            id: "normal-attack",
            count: 1,
            damageType: "PHYSICAL",
            ranged: {
                timing: {
                    type: "ATTACK_SPEED",
                    beginTicks: 0,
                    durationTicks: 40,
                    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
                    minScale: 0.1,
                    maxScale: 1,
                },
                scale: rangedScale,
                projectileId: "projectile_whitew_atk",
                speed: 10,
            },
        },
        talent,
    );
}
