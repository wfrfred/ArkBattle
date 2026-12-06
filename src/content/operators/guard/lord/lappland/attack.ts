import { isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import type { SingleAttackSpeedTiming } from "../../../../common/actions/timing.js";
import { impact, normalDefinition, type AttackProfile } from "../action.js";
import type { Talent } from "./talent.js";
import type { Lappland } from "./unit.js";

const meleeTiming: SingleAttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal(rangedScale: number, talent: Talent) {
    return createAttack(
        {
            id: "normal-attack",
            count: 1,
            type: "PHYSICAL",
            rangedTiming: {
                type: "ATTACK_SPEED",
                beginTicks: 0,
                durationTicks: 40,
                triggers: [{ type: "RELEASE", offsetTicks: 18 }],
                minScale: 0.1,
                maxScale: 1,
            },
            rangedScale,
            projectileId: "projectile_whitew_atk",
            projectileSpeed: 10,
        },
        talent,
    );
}

export function createAttack(mode: Omit<AttackProfile, "meleeTiming">, talent: Talent) {
    return createPrepared(
        normalDefinition<Lappland>({ ...mode, meleeTiming }, (battle, host, target, hit) => {
            battle = talent(battle, host, target);
            const receiver = target.get(battle);

            return receiver?.lifecycle === "ACTIVE" && isAlive(receiver)
                ? impact(battle, host, target, hit)
                : battle;
        }),
    );
}
