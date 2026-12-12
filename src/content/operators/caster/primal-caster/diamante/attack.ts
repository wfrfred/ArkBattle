import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import { isInBurst } from "../trait.js";
import type { Kaitou } from "./unit.js";

const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal() {
    return createAttack<Kaitou>({
        id: "normal-attack",
        maxTargets: 1,
        timing: normalTiming,
        projectile: { id: "projectile_chr_kaitou", speedPerSecond: 10, lifetimeTicks: 300 },
    });
}

export function extraElementalDamage(scale: number) {
    return (
        battle: BattleState,
        host: Ref<Kaitou>,
        target: Ref<Unit & Vitality>,
        attackHit: AttackHit,
    ) => {
        const source = host.get(battle);
        const receiver = target.get(battle);
        if (
            source?.skill.activation?.lifecycle !== "ACTIVE" ||
            receiver === undefined ||
            !isInBurst(receiver, "NECROSIS")
        ) {
            return battle;
        }

        const request = damage.createRequest({
            attackHit,
            source: host,
            target,
            attackType: "NORMAL",
            applyWay: "NONE",
            parameters: {
                type: "ELEMENTAL",
                attack: { power: resolveAttack(battle, source), multiplier: scale },
            },
        });

        const formulated = damage.formula(battle, request, request.source, {
            exclude: [[damage.sourceFormula, null]],
        });

        return damage.apply(damage.output(formulated)).state;
    };
}

export const skillTiming = normalTiming;
