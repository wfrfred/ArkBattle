import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { ExecutionRef } from "../../../../../core/unit/capability/action/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createPrepared, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { impact, normalDefinition, type Hit } from "../action.js";
import type { Attachment } from "./poison.js";
import type { Thorns } from "./unit.js";

export function withPoison(attach: Attachment | null) {
    if (attach === null) {
        return impact;
    }
    return (
        battle: BattleState,
        host: Ref<Thorns>,
        target: Ref<Unit & Vitality>,
        hit: Hit,
        execution: ExecutionRef | null,
    ) => {
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        battle = attach(battle, host, target);

        return execution !== null && execution.get(battle)?.lifecycle !== "ACTIVE"
            ? battle
            : impact(battle, host, target, hit);
    };
}

export function createAttack(
    id: string,
    projectileId: string,
    rangedScale: number,
    timing: ScaledAttackTiming,
    poison: Attachment | null,
) {
    return createPrepared(
        normalDefinition<Thorns>(
            {
                id,
                type: "PHYSICAL",
                count: 1,
                meleeTiming: { ...timing, maxScale: 1.1 },
                rangedTiming: timing,
                rangedScale,
                projectileId,
                projectileSpeed: 10,
            },
            withPoison(poison),
        ),
    );
}

export function createNormal(rangedScale: number, poison: Attachment | null) {
    return createAttack(
        "normal-attack",
        "projectile_chr_thorns",
        rangedScale,
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
        poison,
    );
}
