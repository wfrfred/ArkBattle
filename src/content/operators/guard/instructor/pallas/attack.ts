import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import {
    type AttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { createMeleeAttack, strikeTargets } from "../../../common/attack.js";

export const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0.1,
    maxScale: 1,
};

export const skillTiming: SingleScaledAttackTiming = {
    ...normalTiming,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
};

export function createNormal() {
    return createMeleeAttack({ id: "normal-attack", damageType: "PHYSICAL", timing: normalTiming });
}

export function select(
    count: number,
): AttackDefinition<Sided & Blocker & Range & Occupancy>["select"] {
    return (battle, host) => {
        const source = host.get(battle)!;

        return { state: battle, value: melee(battle, source, resolveRange(source), count) };
    };
}

export function strike(multiplier: number): AttackDefinition<Offense>["output"] {
    return (battle, host, self) => strikeTargets(battle, host, self, multiplier);
}
